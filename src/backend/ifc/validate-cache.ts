/**
 * The IfcOpenShell validation cache (openspec change elm-99-cache-ifc-validation): a result with no
 * ERROR, recorded under the output folder by a hash of the IFC's bytes and of the validator, so an
 * unchanged IFC is not validated again. A result with an ERROR is never recorded.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { writeFileAtomic } from "../io.js";
import { PROJECT_ROOT } from "../root.js";
import type { IfcValidation } from "./validate.js";

/** The folder under the output folder that holds the records. */
export const CACHE_DIR = ".validate-cache";
/** How many records a folder keeps; the oldest beyond this are removed. */
export const MAX_RECORDS = 500;

/**
 * The files whose bytes decide what a record holds: the script, the lock that pins IfcOpenShell, and
 * the bridge that turns the script's lines into issues (which level is an ERROR, how a message reads).
 * A record holds the bridge's issues, so a change to how it reads a line must not replay old ones.
 */
export const VALIDATOR_FILES = ["validator/validate.py", "validator/validate.py.lock", "src/backend/ifc/validate.ts"];

const sha256 = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex");

/** The SHA-256 (hex) of an IFC's bytes: what the validator reports for the bytes it checked. */
export const ifcDigest = (ifc: Uint8Array): string => sha256(ifc);

/** A hash of the validator's files, read from `root`. */
export function validatorHash(root = PROJECT_ROOT): string {
  const h = createHash("sha256");
  for (const file of VALIDATOR_FILES) {
    h.update(`${file}\n`);
    h.update(readFileSync(join(root, file)));
    h.update("\n");
  }
  return h.digest("hex");
}

let projectValidatorHash: string | undefined;
/** The project's validator hash, read once per process. */
const currentValidatorHash = (): string => (projectValidatorHash ??= validatorHash());

/** The record key for these IFC bytes validated by the validator whose hash is `validator`. */
export function cacheKey(ifc: Uint8Array, validator: string = currentValidatorHash()): string {
  return sha256(`${validator}\n${sha256(ifc)}`);
}

/** The CLI flag that turns the cache off. */
export const NO_VALIDATE_CACHE_FLAG = "--no-validate-cache";

/** Whether the cache is off: `--no-validate-cache`, or `ELMSTEAD_NO_VALIDATE_CACHE=1` (CI sets it). */
export function cacheDisabled(flags: ReadonlySet<string>, env: NodeJS.ProcessEnv = process.env): boolean {
  return flags.has(NO_VALIDATE_CACHE_FLAG) || env.ELMSTEAD_NO_VALIDATE_CACHE === "1";
}

const RecordSchema = z.object({
  errors: z.literal(0),
  warnings: z.number().int().nonnegative(),
  issues: z.array(
    z.object({
      level: z.literal("WARNING"),
      id: z.string().optional(),
      message: z.string(),
    }),
  ),
});

const recordPath = (out: string, key: string): string => join(out, CACHE_DIR, `${key}.json`);

/** An issue as a record holds it, and as it is read back: its id only when it has one. */
const recordIssue = <Level extends string>(i: { level: Level; id?: string | undefined; message: string }) => ({
  level: i.level,
  ...(i.id !== undefined ? { id: i.id } : {}),
  message: i.message,
});

/** The recorded result for `key`, or undefined when there is none or it cannot be read. */
export function readCached(out: string, key: string): IfcValidation | undefined {
  let text: string;
  try {
    text = readFileSync(recordPath(out, key), "utf8");
  } catch {
    return undefined;
  }
  try {
    const parsed = RecordSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return undefined;
    const { errors, warnings, issues } = parsed.data;
    return { errors, warnings, issues: issues.map(recordIssue) };
  } catch {
    return undefined; // a truncated or hand-edited record is a miss, not a failure
  }
}

/**
 * Record `result` for `key`, only when it has no ERROR: a cached result can only ever say the IFC
 * passed. Returns whether it was recorded. A write that fails is ignored; the next build validates.
 */
export function writeCached(out: string, key: string, result: IfcValidation): boolean {
  if (result.errors !== 0 || result.issues.some((i) => i.level === "ERROR")) return false;
  const record = RecordSchema.safeParse({
    errors: 0,
    warnings: result.warnings,
    issues: result.issues.map(recordIssue),
  });
  if (!record.success) return false;
  try {
    mkdirSync(join(out, CACHE_DIR), { recursive: true });
    writeFileAtomic(recordPath(out, key), `${JSON.stringify(record.data)}\n`);
    prune(join(out, CACHE_DIR));
    return true;
  } catch {
    return false;
  }
}

/** Keep the `max` most recently written records in `dir`. */
export function prune(dir: string, max = MAX_RECORDS): void {
  const records = readdirSync(dir).filter((f) => f.endsWith(".json"));
  if (records.length <= max) return;
  const dated = records.flatMap((f) => {
    try {
      return [{ f, t: statSync(join(dir, f)).mtimeMs }];
    } catch {
      return []; // removed by another build meanwhile
    }
  });
  dated.sort((a, b) => b.t - a.t);
  for (const { f } of dated.slice(max)) {
    try {
      unlinkSync(join(dir, f));
    } catch {
      // removed by another build meanwhile
    }
  }
}
