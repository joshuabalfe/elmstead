/**
 * Hosts as the diff modules use them, read from the element-kind table's `host` (see `hostOf`): the id a host
 * names, and the element that draws it, since a roof plane is drawn, compared and redrawn with its roof.
 */
import { hostOf, type Host } from "../schema/kinds.js";
import { idNodes, type IdNode } from "../schema/ids.js";
import type { BuildingModel } from "../schema/schema.js";

export { hostOf, type Host };

/** The id a host names: its wall's, or its roof plane's. */
export const hostId = (host: Host): string => ("wallId" in host ? host.wallId : host.roofPlaneId);

/** The roof each roof plane belongs to, among some nodes. */
export function roofOfPlaneIn(nodes: Iterable<IdNode>): Map<string, string> {
  const out = new Map<string, string>();
  for (const n of nodes) if (n.kind === "roof") for (const p of n.element.planes) out.set(p.id, n.element.id);
  return out;
}

/** The roof each roof plane belongs to, in a model. */
export const roofOfPlane = (model: BuildingModel): Map<string, string> => roofOfPlaneIn(idNodes(model));

/** The element that draws a node's host: its wall, or its plane's roof; undefined for a node with no host. */
export function drawnHostOf(n: IdNode, roofs: ReadonlyMap<string, string>): string | undefined {
  const host = hostOf(n);
  if (!host) return undefined;
  return "wallId" in host ? host.wallId : roofs.get(host.roofPlaneId);
}
