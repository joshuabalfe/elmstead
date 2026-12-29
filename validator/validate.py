# /// script
# requires-python = ">=3.12,<3.16"
# dependencies = ["ifcopenshell==0.9.0.post1", "pytest==9.2.0"]  # pytest: required by IfcOpenShell's EXPRESS rule executor
# ///
"""Validate IFC files with ifcopenshell.validate (schema, types, inverses and EXPRESS where-rules).

Usage: uv run validator/validate.py <file.ifc> [<file.ifc> ...]
       uv run validator/validate.py --stdin
       uv run validator/validate.py --version

Validates each file in turn, in this one process: starting Python, loading IfcOpenShell and
preparing the EXPRESS rules (see _rewrite_once) are most of the time for one file. For each file it
prints one JSON object per line:
  {"file": <path>, "level": "ERROR"|"WARNING", "id": <Tag or GlobalId or #step-id>, "entity": str|null, "message": str}
then {"file": <path>, "level": "SUMMARY", "errors": n, "warnings": n, "sha256": <hex>}. The sha256 is
the digest of the bytes that were validated, which the build compares with the bytes it hashed for its
cache; it is absent for a file that could not be read. A file whose validation raises is reported as
one ERROR and its summary, and the rest are still validated. Exit code 1 if any file has errors.
With --stdin it reads one path per line and answers each as soon as it is validated, until stdin
closes, so a build keeps one validator for all its files; it then exits 0.
This script only reports; it holds no building logic.
"""
import hashlib
import json
import os
import re
import sys
import tempfile

import ifcopenshell
import ifcopenshell.validate
from _pytest.assertion import rewrite as _assertion_rewrite


def _rewrite_once():
    """Rewrite the EXPRESS rules' asserts once per process, not once per file.

    For every file, ifcopenshell.express.rule_executor.run parses the schema's rules module afresh and
    has pytest rewrite its asserts, about 1.8 s, which is most of the time to validate a file. The
    rewrite is a pure function of the rules' source, so the first file's rewritten tree is kept and
    given to the later files; the rules run exactly as before. Only the rewrite is reused: parsing,
    compiling and running the rules still happen for every file.
    """
    rewrite = _assertion_rewrite.rewrite_asserts
    rewritten = {}

    def rewrite_asserts(mod, source=None, *args, **kwargs):
        if args or kwargs or not isinstance(source, str):
            return rewrite(mod, source, *args, **kwargs)
        if source not in rewritten:
            rewrite(mod, source)
            rewritten[source] = mod.body
        mod.body = rewritten[source]

    _assertion_rewrite.rewrite_asserts = rewrite_asserts


_rewrite_once()


STEP_ID = re.compile(r"#(\d+)\s*=")


def owner(f, instance, max_depth=8):
    """The nearest IfcRoot with a Tag or GlobalId that (transitively) references `instance`."""
    seen, frontier = {instance.id()}, [instance]
    for _ in range(max_depth):
        nxt = []
        for inst in frontier:
            for ref in f.get_inverse(inst):
                if ref.id() in seen:
                    continue
                seen.add(ref.id())
                if getattr(ref, "Tag", None) or (ref.is_a("IfcRoot") and not ref.is_a("IfcRelationship")):
                    return ref
                nxt.append(ref)
        frontier = nxt
    return None


def describe(f, instance):
    """Best LLM-readable identifier: our element id (Tag), else GlobalId, else #n — via the owning element."""
    if instance is None:
        return None, None
    if isinstance(instance, str):  # parse-level errors give the raw STEP line
        m = STEP_ID.search(instance)
        if not (f and m):
            return instance[:60], None
        try:
            instance = f.by_id(int(m.group(1)))
        except Exception:
            return f"#{m.group(1)}", None
    try:
        entity = instance.is_a()
    except Exception:
        return str(instance)[:60], None
    for attr in ("Tag", "GlobalId"):
        value = getattr(instance, attr, None)
        if value:
            return str(value), entity
    parent = owner(f, instance) if f else None
    if parent is not None:
        return str(getattr(parent, "Tag", None) or parent.GlobalId), f"{entity} #{instance.id()} in {parent.is_a()}"
    return f"#{instance.id()}", entity


def validate_one(path: str) -> tuple[list[dict], int]:
    """The finding lines and summary for one file, and its error count.

    The file is read once, hashed, and validated from a private copy of those bytes, so the summary's
    sha256 is the digest of exactly what was checked even if another build replaces `path` meanwhile.
    A file that cannot be read is given to IfcOpenShell by its path, which reports it as it always did,
    and its summary has no digest.
    """
    try:
        with open(path, "rb") as source:
            data = source.read()
    except OSError:
        return validate_at(path, path, None)
    with tempfile.TemporaryDirectory() as folder:
        copy = os.path.join(folder, os.path.basename(path))
        with open(copy, "wb") as target:
            target.write(data)
        return validate_at(copy, path, hashlib.sha256(data).hexdigest())


def validate_at(actual: str, path: str, digest: str | None) -> tuple[list[dict], int]:
    """The lines and summary for the IFC at `actual`, reported as the file `path` with its `digest`."""
    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(actual, logger, express_rules=True)
    try:
        f = ifcopenshell.open(actual)  # for mapping findings back to element ids
    except Exception:
        f = None

    lines = []
    counts = {"ERROR": 0, "WARNING": 0}
    for s in logger.statements:
        level = "ERROR" if s["level"].lower() in ("error", "critical") else "WARNING"
        counts[level] += 1
        ident, entity = describe(f, s.get("instance"))
        attribute = s.get("attribute")
        message = " ".join(s["message"].split())
        if attribute:
            message = f"{attribute}: {message}"
        lines.append({"file": path, "level": level, "id": ident, "entity": entity, "message": message})

    summary = {"file": path, "level": "SUMMARY", "errors": counts["ERROR"], "warnings": counts["WARNING"]}
    if digest is not None:
        summary["sha256"] = digest
    lines.append(summary)
    return lines, counts["ERROR"]


def report(path: str) -> int:
    """Validate one file and print its lines, its summary last; returns its error count.

    A file whose validation raises is one ERROR and its summary, so the files after it still run.
    """
    try:
        lines, errors = validate_one(path)
    except Exception as e:
        message = " ".join(f"validation raised {type(e).__name__}: {e}".split())
        lines = [
            {"file": path, "level": "ERROR", "id": path, "entity": None, "message": message},
            {"file": path, "level": "SUMMARY", "errors": 1, "warnings": 0},
        ]
        errors = 1
    for line in lines:
        print(json.dumps(line))
    sys.stdout.flush()
    return errors


def main() -> int:
    args = sys.argv[1:]
    if args == ["--version"]:
        print(f"ifcopenshell {ifcopenshell.version}")
        return 0
    if args == ["--stdin"]:
        # A long-lived validator: one path per line, each answered as soon as it is validated.
        for raw in sys.stdin:
            path = raw.rstrip("\n")
            if path:
                report(path)
        return 0
    if not args:
        print("usage: validate.py <file.ifc> [<file.ifc> ...] | --stdin", file=sys.stderr)
        return 2
    failed = False
    for path in args:
        failed = report(path) > 0 or failed
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
