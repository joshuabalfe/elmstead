import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { formatIssue, hasErrors, type Issue } from "../checks/issue.js";
import { checkModel } from "../checks/model.js";
import { checkConstraints } from "../constraints/check.js";
import type { ResolvedConstraint } from "../../shared/constraints/types.js";
import { diffModels, type ModelDiff } from "../../shared/diff/index.js";
import { changedParts } from "../../shared/diff/parts.js";
import { loadConstraints, type LoadedConstraints } from "../constraints/load.js";
import { writeIfc } from "../ifc/writer.js";
import { roundTripChecks } from "../ifc/roundtrip.js";
import { validateIfc } from "../ifc/validate.js";
import { writeFileAtomic } from "../io.js";
import { render3d, renderAll } from "../render/index.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { revisionsOf } from "../paths.js";
import { contextGround, loadedContext, referencedModels } from "./context.js";
import { formatJson } from "./json-format.js";
import { loadModel, type LoadedModel } from "./load.js";

/** Where a run writes and reports. `log` takes stdout lines, `error` stderr lines. */
export interface CliIo {
  out: string;
  log: (line: string) => void;
  error: (line: string) => void;
}

/** The two slow steps of a run, so a test can leave out the IfcOpenShell check and the browser. */
export interface CliDeps {
  /** Geometry round-trip and IfcOpenShell validation of an IFC already written to disk; returns its issues. */
  verifyIfc: (model: BuildingModel, ifc: Uint8Array, ifcPath: string, log: CliIo["log"]) => Promise<Issue[]>;
  render3d: typeof render3d;
}

const USAGE = `usage: elmstead <build|render|check|all> <models/name.ts | models/name/> [--ids] [--no-3d] [--no-revisions]`;
const COMMANDS = new Set(["build", "render", "check", "all"]);

function print(issues: readonly Issue[], log: CliIo["log"]) {
  for (const i of issues) log(formatIssue(i));
}

/** Print the issues so far and forget them, returning whether any was an ERROR. */
function flush(issues: Issue[], log: CliIo["log"]): boolean {
  print(issues, log);
  const errored = hasErrors(issues);
  issues.length = 0;
  return errored;
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The real check: web-ifc's geometry round-trip and IfcOpenShell's validator, each reported on a line. */
export async function verifyIfc(
  model: BuildingModel,
  ifc: Uint8Array,
  ifcPath: string,
  log: CliIo["log"],
): Promise<Issue[]> {
  // Independent checks run together; issues and lines keep the round-trip-first order.
  const [rt, v] = await Promise.all([roundTripChecks(model, ifc), validateIfc(ifcPath)]);
  log(
    `geom    ${ifcPath}: ${rt.length ? `${rt.length} problems` : "every element meshes in web-ifc; opening cuts verified by volume"}`,
  );
  log(`valid   ${ifcPath}: ${v.errors} errors, ${v.warnings} warnings (ifcopenshell.validate)`);
  return [...rt, ...v.issues];
}

const REAL: CliDeps = { verifyIfc, render3d };

/**
 * The model checks, then the model's constraints when it has them, printing how many were met.
 * Returns whether neither reported an ERROR, and the constraints' resolved geometry.
 */
function runChecks(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  issues: Issue[],
  log: CliIo["log"],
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
    const edits = constraints.revision?.edits;
    const tally = edits ? ` (${edits.removed} removed, ${edits.replaced} replaced, ${edits.added} added)` : "";
    log(`constr  ${constraints.path}: ${report.met} of ${report.total} met${tally}`);
  }
  issues.push(...checked);
  return { ok: !hasErrors(checked), resolved };
}

/** A revision's diff against its base, printed as one line; undefined for a base model. */
function printDiff(loaded: LoadedModel, log: CliIo["log"]): ModelDiff | undefined {
  if (!loaded.base) return undefined;
  const d = diffModels(loaded.base.model, loaded.model);
  log(`diff    ${loaded.name}: ${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed`);
  return d;
}

/** Returns true when the build wrote its files without an ERROR. */
async function runBuild(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  { out, log }: CliIo,
  deps: CliDeps,
  issues: Issue[],
): Promise<boolean> {
  const checked = runChecks(loaded, constraints, issues, log);
  const diff = printDiff(loaded, log); // informational: a revision adding and removing things is the point
  if (!checked.ok) return false; // nothing written: fix the model first
  // Build every artefact in memory first, so a writer failure cannot leave new JSON beside an old IFC.
  const json = formatJson(loaded.model);
  const resolvedJson = constraints ? formatJson(checked.resolved) : undefined;
  const base = loaded.base?.name;
  const parts = diff && loaded.base ? changedParts(loaded.base.model, loaded.model) : undefined;
  const diffJson = diff && base ? formatJson({ base, revision: loaded.name, ...diff, parts }) : undefined;
  const ifc = await writeIfc(loaded.model, {
    fileName: `${loaded.name}.ifc`,
    context: await contextGround(loaded.model),
  });
  mkdirSync(out, { recursive: true });
  const jsonPath = join(out, `${loaded.name}.building.json`);
  const ifcPath = join(out, `${loaded.name}.ifc`);
  const resolvedPath = join(out, `${loaded.name}.constraints.json`);
  const diffPath = join(out, `${loaded.name}.diff.json`);
  writeFileAtomic(jsonPath, json);
  writeFileAtomic(ifcPath, ifc);
  if (resolvedJson !== undefined) writeFileAtomic(resolvedPath, resolvedJson);
  if (diffJson !== undefined) writeFileAtomic(diffPath, diffJson);
  log(`json    ${jsonPath}`);
  log(`ifc     ${ifcPath}`);
  issues.push(...(await deps.verifyIfc(loaded.model, ifc, ifcPath, log)));
  return !hasErrors(issues);
}

/** `constraints` is undefined in `all`, whose build step has already checked them. */
async function runRender(
  loaded: LoadedModel,
  constraints: LoadedConstraints | undefined,
  { out, log }: CliIo,
  deps: CliDeps,
  flags: Set<string>,
  issues: Issue[],
): Promise<void> {
  if (!runChecks(loaded, constraints, issues, log).ok) return; // nothing written: fix the model first
  const context = await loadedContext(loaded.model);
  for (const p of renderAll(loaded.name, loaded.model, out, { ids: flags.has("--ids"), context })) log(`render  ${p}`);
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
  const r = await deps.render3d(loaded.name, out, { diff: base !== undefined });
  for (const p of r.written) log(`render  ${p}`);
  issues.push(...r.issues);
}

/**
 * Build every model the loaded model refers to, and the models those refer to, before it: a context
 * model is a model of its own, found by output name. `stack` holds the models being built, so a
 * reference back to one of them is a cycle. Returns whether every one built.
 */
async function buildContext(
  loaded: LoadedModel,
  io: CliIo,
  deps: CliDeps,
  issues: Issue[],
  stack: readonly string[],
): Promise<boolean> {
  let ok = true;
  for (const ref of referencedModels(loaded.model)) {
    if ("issue" in ref.found) {
      issues.push(ref.found.issue);
      ok = false;
    } else if (stack.includes(ref.name) || ref.name === loaded.name) {
      issues.push({
        level: "ERROR",
        id: ref.id,
        message: `context models refer to each other in a cycle: ${[...stack, loaded.name, ref.name].join(" → ")}`,
      });
      ok = false;
    } else {
      io.log(`context ${ref.name}: building first, for ${loaded.name}`);
      const status = await runCli(["build", ref.found.path, "--no-revisions"], io, deps, [...stack, loaded.name]);
      if (status !== 0) {
        issues.push({ level: "ERROR", id: ref.id, message: `context model ${ref.name} did not build` });
        ok = false;
      }
    }
  }
  return ok;
}

const countRevisions = (modelPath: string): number =>
  revisionsOf(modelPath).reduce((n, r) => n + 1 + countRevisions(r), 0);

/** Say that the revisions of a model that did not build, nested ones included, were not built. Returns whether there were any. */
function skipRevisions(modelPath: string, log: CliIo["log"]): boolean {
  const n = countRevisions(modelPath);
  if (n) log(`skipped ${n} ${n === 1 ? "revision" : "revisions"} of ${modelPath}: the model did not build`);
  return n > 0;
}

/**
 * Build each revision of the model at `modelPath`, after the model: each as `build` on it, which builds
 * its own revisions in turn. A failing one does not stop the rest. Nothing is built, and one line says
 * so, when the model itself did not build. Returns whether every revision built.
 */
async function buildRevisions(modelPath: string, modelBuilt: boolean, io: CliIo, deps: CliDeps): Promise<boolean> {
  if (!modelBuilt) return !skipRevisions(modelPath, io.log);
  const revisions = revisionsOf(modelPath);
  let ok = true;
  for (const path of revisions) {
    io.log(`revision ${path}: building after ${modelPath}`);
    if ((await runCli(["build", path], io, deps, [], true)) !== 0) ok = false;
  }
  return ok;
}

/** Runs one command and returns the exit status: 0, 1 when it reported an ERROR, 2 for bad usage. */
export async function runCli(
  argv: string[],
  io: CliIo,
  deps: CliDeps = REAL,
  stack: readonly string[] = [],
  /** Set for a revision built with its model, whose context the model has just built. */
  contextBuilt = false,
): Promise<number> {
  const { log, error } = io;
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const [command, modelPath] = argv.filter((a) => !a.startsWith("--"));
  if (!command || !modelPath) {
    error(USAGE);
    return 2;
  }
  if (!COMMANDS.has(command)) {
    error(`unknown command "${command}"\n${USAGE}`);
    return 2;
  }
  const issues: Issue[] = [];
  let failed = false;
  /** A build that stops before building the model builds none of its revisions, and says so. */
  const stopped = (): number => {
    if ((command === "build" || command === "all") && !flags.has("--no-revisions")) skipRevisions(modelPath, log);
    return 1;
  };
  try {
    const result = await loadModel(modelPath);
    if (!result.ok) {
      print(result.issues, log);
      log(`FAILED  ${modelPath}: model did not validate`);
      return stopped();
    }
    const loaded = result.value;
    const constrained = await loadConstraints(modelPath);
    if (!constrained.ok) {
      print(constrained.issues, log);
      log(`FAILED  ${constrained.path}: constraints did not validate`);
      return stopped();
    }
    const constraints = constrained.value;
    // A model that refers to others builds them first, so the viewer finds their IFCs.
    if (
      (command === "build" || command === "all") &&
      !contextBuilt &&
      !(await buildContext(loaded, io, deps, issues, stack))
    ) {
      print(issues, log);
      return stopped();
    }
    const withRevisions = !flags.has("--no-revisions");
    switch (command) {
      case "build": {
        const built = await runBuild(loaded, constraints, io, deps, issues);
        failed = flush(issues, log);
        if (withRevisions && !(await buildRevisions(modelPath, built, io, deps))) failed = true;
        break;
      }
      case "render":
        await runRender(loaded, constraints, io, deps, flags, issues);
        break;
      case "check":
        runChecks(loaded, constraints, issues, log);
        printDiff(loaded, log);
        break;
      case "all":
        if (await runBuild(loaded, constraints, io, deps, issues)) {
          await runRender(loaded, undefined, io, deps, flags, issues);
          failed = flush(issues, log);
          if (withRevisions && !(await buildRevisions(modelPath, true, io, deps))) failed = true;
        } else {
          failed = flush(issues, log);
          if (withRevisions) await buildRevisions(modelPath, false, io, deps);
        }
        break;
    }
  } catch (e) {
    issues.push({ level: "ERROR", id: modelPath, message: messageOf(e) });
  }
  print(issues, log);
  return hasErrors(issues) || failed ? 1 : 0;
}
