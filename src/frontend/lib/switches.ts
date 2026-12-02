/**
 * The viewer's URL switches (`?labels=`, `?furniture=`, `?furnishings=`, `?ids=`, `?measure=`,
 * `?walk=`, `?roof=`), apart from the scene so what each asks for, and what a snapshot ignores, can
 * be tested without a browser.
 */

/** A switch that is on by default and off in a snapshot: `=1` turns it on anywhere, `=0` turns it off. */
export function onUnlessSnapshot(params: URLSearchParams, key: string, snapshot: boolean): boolean {
  return params.get(key) === "1" || (!snapshot && params.get(key) !== "0");
}

/** A switch that is on by default everywhere, snapshots included: `=0` turns it off. */
export function onUnlessOff(params: URLSearchParams, key: string): boolean {
  return params.get(key) !== "0";
}

/** A switch that is off until the URL asks with `=1`, and that snapshots never honour. */
export function askedFor(params: URLSearchParams, key: string, snapshot: boolean): boolean {
  return params.get(key) === "1" && !snapshot;
}

/**
 * Whether the storey selector opens on the Roof notch. Interactively it opens on the topmost storey,
 * so the top view reads as its plan; a snapshot with no `?storeys=` opens on the Roof notch, so the
 * snapshots show the roof. `?roof=1` and `?roof=0` choose either way.
 */
export function roofNotchRequested(params: URLSearchParams, snapshot: boolean): boolean {
  return params.get("roof") === "1" || (params.get("roof") !== "0" && snapshot && !params.has("storeys"));
}
