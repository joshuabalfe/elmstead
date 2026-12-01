import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { formatIssue, hasErrors, type Issue } from "../checks/issue.js";
import { checkModel } from "../checks/model.js";
import { checkConstraints } from "../constraints/check.js";
import type { ResolvedConstraint } from "../../shared/constraints/types.js";
import { diffModels, type ModelDiff } from "../../shared/diff/index.js";
import { loadConstraints, type LoadedConstraints } from "../constraints/load.js";
import { writeIfc } from "../ifc/writer.js";
import { roundTripChecks } from "../ifc/roundtrip.js";
import { validateIfc } from "../ifc/validate.js";
import { writeFileAtomic } from "../io.js";
import { render3d, renderAll } from "../render/index.js";
import { outDir } from "../root.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { formatJson } from "./json-format.js";
import { loadModel, type LoadedModel } from "./load.js";
import { NO_CONSTRAINTS, reportConstraints, reportPath, writeReport, type Report } from "./report.js";

const USAGE = `usage: elmstead <build|render|check|all> <models/name.ts | models/name/> [--ids] [--no-3d] [--report=<file>]`;
const COMMANDS = new Set(["build", "render", "check", "all"]);

function print(issues: readonly Issue[]) {
  for (const i of issues) console.log(formatIssue(i));
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Geometry round-trip and IfcOpenShell validation of an IFC already written to disk. */
async function verifyIfc(model: BuildingModel, ifc: Uint8Array, ifcPath: string, issues: Issue[]): Promise<void> {
  // Independent checks run together; issues and lines keep the round-trip-first order.
  const [rt, v] = await Promise.all([roundTripChecks(model, ifc), validateIfc(ifcPath)]);
  issues.push(...rt);
  console.log(
    `geom    ${ifcPath}: ${rt.length ? `${rt.length} problems` : "every element meshes in web-ifc; opening cuts verified by volume"}`,
  );
  issues.push(...v.issues);
  console.log(`valid   ${ifcPath}: ${v.errors} errors, ${v.warnings} warnings (ifcopenshell.validate)`);
}

/**
 * The model checks, then the model's constraints when it has them, printing how many were met.
 * Returns whether neither reported an ERROR, and the constraints' resolved geometry.
 */
function runChecks(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  issues: Issue[],
  sink?: Report,
): { ok: boolean; resolved: ResolvedConstraint[] } {
  const checked = checkModel(loaded.model);
  let resolved: ResolvedConstraint[] = [];
  if (constraints) {
    const report = checkConstraints(loaded.model, constraints.groups);
    const own = constraints.revision?.ownPath;
    // A revision checked against its base's constraints says where it can take a broken one back.
    const inherited = own !== undefined && own !== constraints.path;
    checked.push(
      ...(inherited
        ? report.issues.map((i) => ({ ...i, message: `${i.message}; the revision can remove or replace it in ${own}` }))
        : report.issues),
    );
    resolved = report.resolved;
    if (sink) sink.constraints = reportConstraints(constraints, report);
    const edits = constraints.revision?.edits;
    const tally = edits ? ` (${edits.removed} removed, ${edits.replaced} replaced, ${edits.added} added)` : "";
    console.log(`constr  ${constraints.path}: ${report.met} of ${report.total} met${tally}`);
  }
  issues.push(...checked);
  return { ok: !hasErrors(checked), resolved };
}

/** A revision's diff against its base, printed as one line; undefined for a base model. */
function printDiff(loaded: LoadedModel): ModelDiff | undefined {
  if (!loaded.base) return undefined;
  const d = diffModels(loaded.base.model, loaded.model);
  console.log(
    `diff    ${loaded.name}: ${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed`,
  );
  return d;
}

/** Returns true when the build wrote its files without an ERROR. */
async function runBuild(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  out: string,
  issues: Issue[],
  sink: Report,
): Promise<boolean> {
  const checked = runChecks(loaded, constraints, issues, sink);
  const diff = printDiff(loaded); // informational: a revision adding and removing things is the point
  if (!checked.ok) return false; // nothing written: fix the model first
  // Build every artefact in memory first, so a writer failure cannot leave new JSON beside an old IFC.
  const json = formatJson(loaded.model);
  const resolvedJson = constraints ? formatJson(checked.resolved) : undefined;
  const base = loaded.base?.name;
  const diffJson = diff && base ? formatJson({ base, revision: loaded.name, ...diff }) : undefined;
  const ifc = await writeIfc(loaded.model, { fileName: `${loaded.name}.ifc` });
  mkdirSync(out, { recursive: true });
  const jsonPath = join(out, `${loaded.name}.building.json`);
  const ifcPath = join(out, `${loaded.name}.ifc`);
  const resolvedPath = join(out, `${loaded.name}.constraints.json`);
  const diffPath = join(out, `${loaded.name}.diff.json`);
  writeFileAtomic(jsonPath, json);
  writeFileAtomic(ifcPath, ifc);
  if (resolvedJson !== undefined) writeFileAtomic(resolvedPath, resolvedJson);
  if (diffJson !== undefined) writeFileAtomic(diffPath, diffJson);
  console.log(`json    ${jsonPath}`);
  console.log(`ifc     ${ifcPath}`);
  await verifyIfc(loaded.model, ifc, ifcPath, issues);
  return !hasErrors(issues);
}

/** `constraints` is undefined in `all`, whose build step has already checked them. */
async function runRender(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  out: string,
  flags: Set<string>,
  issues: Issue[],
  sink: Report,
): Promise<void> {
  if (!runChecks(loaded, constraints, issues, sink).ok) return; // nothing written: fix the model first
  for (const p of renderAll(loaded.name, loaded.model, out, { ids: flags.has("--ids") })) console.log(`render  ${p}`);
  if (flags.has("--no-3d")) return;
  if (!existsSync(join(out, `${loaded.name}.ifc`))) {
    issues.push({ level: "WARNING", id: loaded.name, message: "3D snapshots skipped: no IFC yet — run build first" });
    return;
  }
  // A revision is also snapshotted in Diff mode; its removed elements' ghosts need the base's IFC.
  const base = loaded.base?.name;
  if (base && !existsSync(join(out, `${base}.ifc`))) {
    issues.push({
      level: "WARNING",
      id: loaded.name,
      message: `Diff snapshots drawn without removed elements: no ${base}.ifc yet — build ${loaded.base!.path} first`,
    });
  }
  const r = await render3d(loaded.name, out, { diff: base !== undefined });
  for (const p of r.written) console.log(`render  ${p}`);
  issues.push(...r.issues);
}

async function run(argv: string[], report: Report): Promise<number> {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const [command, modelPath] = argv.filter((a) => !a.startsWith("--"));
  report.command = command ?? null;
  report.model = modelPath ?? null;
  if (!command || !modelPath) {
    console.error(USAGE);
    return 2;
  }
  if (!COMMANDS.has(command)) {
    console.error(`unknown command "${command}"\n${USAGE}`);
    return 2;
  }
  const issues = report.issues;
  try {
    const result = await loadModel(modelPath);
    if (!result.ok) {
      issues.push(...result.issues);
      print(result.issues);
      console.log(`FAILED  ${modelPath}: model did not validate`);
      return 1;
    }
    const loaded = result.value;
    report.name = loaded.name;
    const constrained = await loadConstraints(modelPath);
    if (!constrained.ok) {
      issues.push(...constrained.issues);
      print(constrained.issues);
      console.log(`FAILED  ${constrained.path}: constraints did not validate`);
      return 1;
    }
    const constraints = constrained.value;
    const out = outDir();
    switch (command) {
      case "build":
        await runBuild(loaded, constraints, out, issues, report);
        break;
      case "render":
        await runRender(loaded, constraints, out, flags, issues, report);
        break;
      case "check":
        runChecks(loaded, constraints, issues, report);
        printDiff(loaded);
        break;
      case "all":
        if (await runBuild(loaded, constraints, out, issues, report))
          await runRender(loaded, undefined, out, flags, issues, report);
        break;
    }
  } catch (e) {
    issues.push({ level: "ERROR", id: modelPath, message: messageOf(e) });
  }
  print(issues);
  return hasErrors(issues) ? 1 : 0;
}

/** Runs the command, then writes the `--report` file, if one was asked for, whatever the outcome. */
async function main(argv: string[]): Promise<number> {
  const path = reportPath(argv);
  if (path === "") {
    console.error(`--report needs a file, as --report=<file>\n${USAGE}`);
    return 2;
  }
  const report: Report = {
    command: null,
    model: null,
    name: null,
    passed: false,
    issues: [],
    constraints: NO_CONSTRAINTS,
  };
  const code = await run(argv, report);
  if (path !== undefined) {
    report.passed = code === 0;
    try {
      writeReport(path, report);
    } catch (e) {
      console.error(`ERROR   ${path}: could not write the report: ${messageOf(e)}`);
      return code || 1;
    }
  }
  return code;
}

process.exitCode = await main(process.argv.slice(2));
