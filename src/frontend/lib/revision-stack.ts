/**
 * The stack of checked revisions, apart from the viewer so its rules can be tested without a browser.
 * `checked` lists revision names below the model (`rear-extension`, `rear-extension@roof-terrace`) in the
 * order they were checked, and `step` says how many of them are applied: Existing alone at 0, all of them
 * at `checked.length`. The URL keeps both as `?revisions=` and `?step=`.
 */
import { builtRevisions, parentName, splitName, type ModelGroup } from "./revisions.js";

export interface Stack {
  checked: readonly string[];
  step: number;
}

export const emptyStack: Stack = { checked: [], step: 0 };

/** The revisions that are applied, in order. */
export const applied = (stack: Stack): string[] => stack.checked.slice(0, stack.step);

/** The last applied revision, whose IFC is the one the viewer shows whole; null for Existing alone. */
export const primaryOf = (stack: Stack): string | null => applied(stack).at(-1) ?? null;

/** Whether `revision` is `ancestor` or nested somewhere beneath it. */
const within = (revision: string, ancestor: string): boolean =>
  revision === ancestor || revision.startsWith(`${ancestor}@`);

/** The revisions above a nested one, outermost first (`a@b@c` → `a`, `a@b`). */
export function ancestorsOf(revision: string): string[] {
  const segments = revision.split("@");
  return segments.slice(0, -1).map((_, i) => segments.slice(0, i + 1).join("@"));
}

/** Whether the revision and every one above it is built, so it can be checked. */
export function checkable(group: ModelGroup, revision: string): boolean {
  const built = new Set(builtRevisions(group));
  return built.has(revision) && ancestorsOf(revision).every((a) => built.has(a));
}

/**
 * Check a revision: it and each unchecked revision above it join the end of the stack, parents first,
 * and all of them are applied. Unchanged when it is already checked or cannot be checked.
 */
export function check(stack: Stack, group: ModelGroup, revision: string): Stack {
  if (stack.checked.includes(revision) || !checkable(group, revision)) return stack;
  const added = [...ancestorsOf(revision), revision].filter((r) => !stack.checked.includes(r));
  const checked = [...stack.checked, ...added];
  return { checked, step: checked.length };
}

/** Uncheck a revision and every revision nested beneath it; the step drops by how many of them were applied. */
export function uncheck(stack: Stack, revision: string): Stack {
  const gone = (r: string) => within(r, revision);
  const removedApplied = applied(stack).filter(gone).length;
  return { checked: stack.checked.filter((r) => !gone(r)), step: stack.step - removedApplied };
}

/** Arrow Right (1) applies the next checked revision, Arrow Left (-1) lifts the last; undefined at either end. */
export function stepStack(stack: Stack, direction: 1 | -1): Stack | undefined {
  const step = stack.step + direction;
  return step < 0 || step > stack.checked.length ? undefined : { checked: stack.checked, step };
}

/**
 * The applied revisions that need drawing as layers of their own: those no later applied revision is built on.
 * A nested revision's IFC already holds its parent's changes, so the parent adds nothing to the picture.
 */
export function effectiveLayers(revisions: readonly string[]): string[] {
  return revisions.filter((r, i) => !revisions.slice(i + 1).some((later) => later.startsWith(`${r}@`)));
}

/** What `?revisions=` and `?step=` hold for a stack: null removes the parameter. */
export function stackParams(stack: Stack): { revisions: string | null; step: string | null } {
  return {
    revisions: stack.checked.length ? stack.checked.join(",") : null,
    step: stack.step === stack.checked.length ? null : String(stack.step),
  };
}

/**
 * The stack a URL asks for. `?revisions=` lists names in checked order; `?model=<model>@<revision>` without it
 * is the old way to open one revision. A name that is not built, or has an unbuilt revision above it, is left
 * out and returned in `dropped`, and a nested name brings its parents in before it.
 */
export function parseStack(
  group: ModelGroup,
  { model, revisions, step }: { model: string; revisions: string | null; step: string | null },
): { stack: Stack; dropped: string[] } {
  const named =
    revisions !== null
      ? revisions.split(",").filter(Boolean)
      : (() => {
          const { revision } = splitName(model);
          return revision === null ? [] : [revision];
        })();
  let stack = emptyStack;
  const dropped: string[] = [];
  for (const name of named) {
    if (stack.checked.includes(name)) continue;
    const next = check(stack, group, name);
    if (next === stack) dropped.push(name);
    stack = next;
  }
  const asked = step === null || !/^\d+$/.test(step) ? stack.checked.length : Number(step);
  return { stack: { checked: stack.checked, step: Math.min(asked, stack.checked.length) }, dropped };
}

/** The name the viewer's `?model=` carries now: the model alone. */
export const modelOf = (name: string): string => splitName(name).model;

/** The base a revision is diffed against: its parent revision's full name, or null for Existing. */
export const parentRevision = (revision: string): string | null => {
  const parent = parentName(`x@${revision}`);
  return parent === "x" ? null : parent!.slice(2);
};
