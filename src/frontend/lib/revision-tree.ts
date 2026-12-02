/**
 * The revision tree's rules, apart from the React component so what a row says, which rows open and
 * what Diff compares against can be tested without a browser. Row ids are `revision:<full name>`,
 * and `revision:existing` for Existing.
 */
import type { RevisionOption } from "../state/store.js";

export const EXISTING_ROW = "revision:existing";

/** The tree row id of a revision (`a@b` → `revision:a@b`). */
export const rowId = (revision: string): string => `revision:${revision}`;

/** What the shown revision is diffed against: its parent revision's own name, or Existing. */
export function diffBase(chain: string | null): string {
  const segments = chain?.split("@") ?? [];
  return segments.length > 1 ? segments.at(-2)! : "Existing";
}

/** The rows above revision `chain` (`a@b` → Existing and `a`), which must be open to show it. */
export function ancestorIds(chain: string | null): string[] {
  if (chain === null) return [];
  const segments = chain.split("@");
  return [EXISTING_ROW, ...segments.slice(0, -1).map((_, i) => rowId(segments.slice(0, i + 1).join("@")))];
}

/**
 * The collapsed rows after the selection moves to `revision` (null for Existing): the rows above it
 * reopen, and the rest stay as the user left them.
 */
export function reopenAbove(collapsed: ReadonlySet<string>, revision: string | null): Set<string> {
  const open = new Set(revision === null ? [EXISTING_ROW] : ancestorIds(revision));
  return new Set([...collapsed].filter((id) => !open.has(id)));
}

/** The collapsed rows after a row is opened or closed. */
export function toggled(collapsed: ReadonlySet<string>, id: string, open: boolean): Set<string> {
  const next = new Set(collapsed);
  if (open) next.delete(id);
  else next.add(id);
  return next;
}

/** The first row that is built, depth-first: what a disabled Existing opens. */
export function firstBuilt(rows: readonly RevisionOption[]): RevisionOption | undefined {
  for (const row of rows) {
    const found = row.disabled ? firstBuilt(row.children) : row;
    if (found) return found;
  }
  return undefined;
}

/** A revision row's tooltip: that it is not built, or its name and the shortcut that steps revisions. */
export function revisionTitle(revision: RevisionOption): string {
  return revision.disabled ? `${revision.text} is not built` : `${revision.text} (Left / Right arrows step revisions)`;
}

/** Existing's tooltip: what a disabled Existing opens instead, or the shortcut when there are revisions. */
export function existingTitle(existing: RevisionOption, revisions: readonly RevisionOption[]): string {
  return existing.disabled
    ? `Existing is not built; opens ${firstBuilt(revisions)?.text ?? "no revision"}`
    : `Existing${revisions.length ? " (Left / Right arrows step revisions)" : ""}`;
}
