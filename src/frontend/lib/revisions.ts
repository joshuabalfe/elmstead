/**
 * Revisions in the viewer: `/models.json` lists every IFC in out/, and a revision's name is
 * `<model>@<revision>`, or `<model>@<revision>@<nested>` for a nested revision, whose base is its
 * parent. These group the names by model for the model picker and nest them for the revision tree.
 */

/** One revision in a model's tree: its full name below the model, its own name, and its nested revisions. */
export interface RevisionNode {
  /** Every revision's name from the top down, joined by `@`: `rear-extension@roof-terrace`. */
  revision: string;
  /** Its own name, the last segment: `roof-terrace`. */
  name: string;
  /** False for a parent that is not built but has a nested revision that is, so the tree keeps its place. */
  built: boolean;
  /** Its nested revisions, in name order. */
  children: RevisionNode[];
}

/** A model's built outputs: whether the base is built, and its top-level revisions in name order. */
export interface ModelGroup {
  base: boolean;
  revisions: RevisionNode[];
}

/**
 * The revision part of the name the viewer gives a stack's composed model. Not kebab-case, so no built
 * revision can have it.
 */
export const MERGED_REVISION = "~merged";

/** `elmstead@rear-extension` → model `elmstead`, revision `rear-extension`; a base has none. */
export function splitName(name: string): { model: string; revision: string | null } {
  const at = name.indexOf("@");
  return at < 0 ? { model: name, revision: null } : { model: name.slice(0, at), revision: name.slice(at + 1) };
}

export const joinName = (model: string, revision: string | null): string =>
  revision === null ? model : `${model}@${revision}`;

/**
 * The name of a revision's base: the model for a top-level revision, the parent revision for a nested
 * one (`elmstead@a@b` → `elmstead@a`). Null for a model, which has none.
 */
export function parentName(name: string): string | null {
  const at = name.lastIndexOf("@");
  return at < 0 ? null : name.slice(0, at);
}

const byName = (a: RevisionNode, b: RevisionNode) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The names grouped by model, models in name order, each with its revision tree. A model with only
 * revisions built is listed too, and a parent that is not built gets an unbuilt node.
 */
export function groupModels(names: readonly string[]): Map<string, ModelGroup> {
  const groups = new Map<string, ModelGroup>();
  for (const name of names) {
    const { model, revision } = splitName(name);
    const group = groups.get(model) ?? { base: false, revisions: [] };
    groups.set(model, group);
    if (revision === null) {
      group.base = true;
      continue;
    }
    let level = group.revisions;
    const segments = revision.split("@");
    segments.forEach((segment, i) => {
      const chain = segments.slice(0, i + 1).join("@");
      let node = level.find((n) => n.revision === chain);
      if (!node) {
        node = { revision: chain, name: segment, built: false, children: [] };
        level.push(node);
      }
      if (i === segments.length - 1) node.built = true;
      level = node.children;
    });
  }
  const sort = (nodes: RevisionNode[]) => {
    nodes.sort(byName);
    for (const n of nodes) sort(n.children);
  };
  for (const group of groups.values()) sort(group.revisions);
  return new Map([...groups].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Every node of a model's tree, depth-first: each revision followed by its nested revisions. */
export function revisionNodes(group: ModelGroup): RevisionNode[] {
  const walk = (nodes: RevisionNode[]): RevisionNode[] => nodes.flatMap((n) => [n, ...walk(n.children)]);
  return walk(group.revisions);
}

/** The model's built revisions, depth-first. */
export const builtRevisions = (group: ModelGroup): string[] =>
  revisionNodes(group)
    .filter((n) => n.built)
    .map((n) => n.revision);

/** What a model's name opens as: the base when it is built, otherwise its first built revision. */
export function defaultName(model: string, group: ModelGroup): string {
  const first = builtRevisions(group)[0];
  return group.base || first === undefined ? model : joinName(model, first);
}

/**
 * The revision tree's entry next to `current` (null for Existing), one step in `direction`;
 * undefined past either end. Entries are Existing then every built revision, depth-first; Existing
 * and unbuilt parents are skipped when not built. No wrap.
 */
export function stepRevision(group: ModelGroup, current: string | null, direction: 1 | -1): string | null | undefined {
  const entries: (string | null)[] = [...(group.base ? [null] : []), ...builtRevisions(group)];
  const i = entries.indexOf(current);
  const next = i + direction;
  return i < 0 || next < 0 || next >= entries.length ? undefined : entries[next];
}

/** What names the second copy of an IFC kept for a stack's ghosts: `<name>#ghosts`. */
export const GHOST_COPY = "#ghosts";

/**
 * What names a context model's copy loaded for a model group: `<group>@context:<model>`. It is keyed
 * under the group, so it stays loaded while the group is shown, as its revisions do.
 */
const CONTEXT_COPY = "@context:";
export const contextCopy = (group: string, model: string): string => `${group}${CONTEXT_COPY}${model}`;
/** The context model a copy of `contextCopy` is of, or null for any other name. */
export function contextModelOf(name: string): string | null {
  const at = name.indexOf(CONTEXT_COPY);
  return at < 0 ? null : name.slice(at + CONTEXT_COPY.length);
}
