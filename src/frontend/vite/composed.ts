/**
 * The IFC of a stack of revisions, composed from their built JSON: what the viewer draws the elements
 * from that two revisions changed in different fields, which neither revision's own IFC holds (elm-98).
 * It is a view of the stack, not a deliverable, so it is written without IfcOpenShell's check.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** A model or revision name as `out/` holds it; anything else cannot be a built file. */
const NAME = /^[A-Za-z0-9._-]+(@[A-Za-z0-9._-]+)*$/;

/** The composed IFC and what it was made from, so an unchanged stack is written once. */
const cache = new Map<string, { stamp: string; ifc: Uint8Array }>();

export type Composed = { ok: true; ifc: Uint8Array } | { ok: false; status: number; message: string };

/**
 * Compose `revisions` (their names below `model`, in the order they stack) on the built `model`, and write
 * the result as an IFC. A name that is not built is a 404,.
 */
export async function composedIfc(out: string, model: string, revisions: readonly string[]): Promise<Composed> {
  const names = [model, ...revisions.map((r) => `${model}@${r}`)];
  if (!revisions.length || !names.every((n) => NAME.test(n)))
    return { ok: false, status: 400, message: "a model and revisions to compose are required" };
  const files = names.map((n) => join(out, `${n}.building.json`));
  const missing = files.filter((f) => !existsSync(f));
  if (missing.length) return { ok: false, status: 404, message: `not built: ${missing.join(", ")}` };
  const stamp = files.map((f) => `${f}:${statSync(f).mtimeMs}`).join("|");
  const key = `${out}|${names.join(",")}`;
  const kept = cache.get(key);
  if (kept?.stamp === stamp) return { ok: true, ifc: kept.ifc };
  // The writer, the checks and the context are the CLI's own; loaded when first asked for.
  const [{ composeRevisions }, { writeIfc }, { contextGround }] = await Promise.all([
    import("../../shared/diff/patch.js"),
    import("../../backend/ifc/writer.js"),
    import("../../backend/cli/context.js"),
  ]);
  const [base, ...layers] = files.map((f) => JSON.parse(readFileSync(f, "utf8")));
  const { model: composed } = composeRevisions(
    base,
    layers.map((json, i) => ({ name: names[i + 1]!, model: json })),
  );
  const ifc = await writeIfc(composed, { fileName: "composed.ifc", context: await contextGround(composed) });
  cache.set(key, { stamp, ifc });
  return { ok: true, ifc };
}
