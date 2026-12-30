/**
 * Which context groups the viewer draws (openspec change elm-105-add-context-groups).
 *
 * A model's context models are in groups (`group` on each reference, see `contextGroupId`), and the viewer shows
 * and hides each group on its own. The **Context** switch is the master: it is on while any group is drawn. This
 * module holds the rules for the switch, a group's checkbox and the URL (`?context=0` and `?contextOff=`), so the
 * engine only applies the selection they give.
 */
import { contextGroupId, OTHER_CONTEXT_GROUP } from "../../shared/geometry/placement.js";
import { onUnlessOff } from "./switches.js";

/** A group of a model's context: its identifier (URL, IFC) and the name the checkbox shows. */
export interface ContextGroup {
  id: string;
  name: string;
}

/**
 * What is drawn. `context` is the master switch: false hides every group, whatever `contextOff` holds. While it is true, the
 * groups named in `contextOff` are hidden and the rest are drawn.
 */
export interface ContextSelection {
  context: boolean;
  contextOff: ReadonlySet<string>;
}

/** The groups of a model's context references, once each in the order they first appear, with the first name given. */
export function contextGroupsOf(references: readonly { group?: string | undefined }[]): ContextGroup[] {
  const groups = new Map<string, ContextGroup>();
  for (const { group } of references) {
    const id = contextGroupId(group);
    if (!groups.has(id)) groups.set(id, { id, name: group ?? OTHER_CONTEXT_GROUP });
  }
  return [...groups.values()];
}

/** Whether a group is drawn. */
export const groupDrawn = (selection: ContextSelection, id: string): boolean =>
  selection.context && !selection.contextOff.has(id);

/** What the URL asks for: `?context=0` hides everything, and `?contextOff=a,b` starts the named groups off. */
export function parseSelection(params: URLSearchParams): ContextSelection {
  const off = (params.get("contextOff") ?? "")
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter((id) => id !== "");
  return { context: onUnlessOff(params, "context"), contextOff: new Set(off) };
}

/**
 * A selection judged against the model's groups, once they are known: an identifier the model has no group for is
 * dropped, and with every group off the switch is off (with nothing else to remember). A model with no groups leaves
 * the selection as it is.
 */
export function normaliseSelection(selection: ContextSelection, groups: readonly ContextGroup[]): ContextSelection {
  if (!groups.length) return selection;
  const known = new Set(groups.map((g) => g.id));
  const off = new Set([...selection.contextOff].filter((id) => known.has(id)));
  if (!selection.context || groups.every((g) => off.has(g.id))) return { context: false, contextOff: new Set() };
  return { context: true, contextOff: off };
}

/** The **Context** switch: off hides every group, and on, with every group hidden, shows every group. */
export const toggleMaster = (selection: ContextSelection): ContextSelection => ({
  context: !selection.context,
  contextOff: new Set(),
});

/**
 * A group's checkbox. Unchecking the last drawn group turns the switch off. Checking a group while the switch is off
 * turns it on with that group alone drawn.
 */
export function toggleGroup(
  selection: ContextSelection,
  groups: readonly ContextGroup[],
  id: string,
): ContextSelection {
  if (groupDrawn(selection, id))
    return normaliseSelection({ context: true, contextOff: new Set([...selection.contextOff, id]) }, groups);
  if (!selection.context)
    return { context: true, contextOff: new Set(groups.filter((g) => g.id !== id).map((g) => g.id)) };
  return { context: true, contextOff: new Set([...selection.contextOff].filter((hidden) => hidden !== id)) };
}

/** The URL's `context` and `contextOff` for a selection (null: leave the parameter out), the hidden groups in the model's order. */
export function selectionParams(
  selection: ContextSelection,
  groups: readonly ContextGroup[],
): { context: string | null; contextOff: string | null } {
  if (!selection.context) return { context: "0", contextOff: null };
  const hidden = groups.filter((g) => selection.contextOff.has(g.id)).map((g) => g.id);
  return { context: null, contextOff: hidden.length ? hidden.join(",") : null };
}
