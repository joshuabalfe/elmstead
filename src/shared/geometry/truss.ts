/**
 * Derived collar-truss geometry. The model stores the two feet, the apex, the top-chord and collar
 * heights, and one section; everything here follows. The checks, the IFC writer, the round-trip, the
 * framing and the plan all call these functions, so they agree on every member and volume.
 *
 * The two top chords are beam-like prisms from each foot to the apex. The collar is a horizontal
 * prism whose top face is at `collarTop`; it spans between the points where the two chord top lines
 * reach that height. All three members are centred on the truss's vertical plane and share `width`.
 * Members may overlap at their joints, and no boolean is performed: the round-trip sums their part
 * volumes, matching the IFC meshes.
 */
import type { Truss } from "../schema/schema.js";
import { beamGeometry, type BeamGeometry, type BeamSpec } from "./beam.js";
import { toVec, v, type Vec } from "./vec.js";

export type TrussMemberRole = "start" | "end" | "collar";

export interface TrussMember {
  role: TrussMemberRole;
  /** The derived part id, extending the truss id so it cannot collide with a model id. */
  id: string;
  /** The member's derived name, as the writer puts it in IFC. */
  name: string;
  beam: BeamSpec;
}

export interface TrussGeometry {
  members: TrussMember[];
  start: BeamGeometry;
  end: BeamGeometry;
  collar: BeamGeometry;
  /** The highest point of any member. */
  top: number;
  /** The lowest point of any member's underside. */
  bottom: number;
  /** The three members' summed volume, mm³. */
  volume: number;
  /** Every member's plan footprint, including width. */
  footprint: Vec[];
}

/** The derived part ids, all extending the truss id so they cannot collide with model ids. */
export const trussPartIds = (t: Pick<Truss, "id">) => ({
  start: `${t.id}#chord-start`,
  end: `${t.id}#chord-end`,
  collar: `${t.id}#collar`,
});

/** A plan point on the segment start→apex at fraction `t`. */
const lerp = (a: Vec, b: Vec, t: number): Vec => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/** The three members, in start-chord, end-chord, collar order. */
export function trussMembers(t: Truss): TrussMember[] {
  const ids = trussPartIds(t);
  const [start, end, apex] = [toVec(t.start), toVec(t.end), toVec(t.apex)];
  const rise = t.apexTop - t.baseTop;
  if (rise <= 0) throw new Error(`${t.id}: a truss apex must be above its feet`);
  const collarAt = (t.collarTop - t.baseTop) / rise;
  const collarStart = lerp(start, apex, collarAt);
  const collarEnd = lerp(end, apex, collarAt);
  return [
    {
      role: "start",
      id: ids.start,
      name: `${t.id} start chord`,
      beam: {
        id: ids.start,
        start,
        end: apex,
        startTop: t.baseTop,
        endTop: t.apexTop,
        width: t.width,
        depth: t.depth,
      },
    },
    {
      role: "end",
      id: ids.end,
      name: `${t.id} end chord`,
      beam: {
        id: ids.end,
        start: apex,
        end,
        startTop: t.apexTop,
        endTop: t.baseTop,
        width: t.width,
        depth: t.depth,
      },
    },
    {
      role: "collar",
      id: ids.collar,
      name: `${t.id} collar`,
      beam: {
        id: ids.collar,
        start: collarStart,
        end: collarEnd,
        startTop: t.collarTop,
        endTop: t.collarTop,
        width: t.width,
        depth: t.depth,
      },
    },
  ];
}

export function trussGeometry(t: Truss): TrussGeometry {
  const members = trussMembers(t);
  const [start, end, collar] = members.map((member) => beamGeometry(member.beam)) as [
    BeamGeometry,
    BeamGeometry,
    BeamGeometry,
  ];
  return {
    members,
    start,
    end,
    collar,
    top: Math.max(start.top, end.top, collar.top),
    bottom: Math.min(start.bottom, end.bottom, collar.bottom),
    volume: start.volume + end.volume + collar.volume,
    footprint: [...start.footprint, ...end.footprint, ...collar.footprint],
  };
}

/** The truss's highest point. */
export const trussTop = (t: Truss): number => Math.max(t.apexTop, t.collarTop);

/** The lowest point of any member's underside. */
export const trussBottom = (t: Truss): number => trussGeometry(t).bottom;

/** The truss's summed part volume. */
export const trussVolume = (t: Truss): number => trussGeometry(t).volume;

/** Every member's plan footprint, including width. */
export const trussFootprint = (t: Truss): Vec[] => trussGeometry(t).footprint;
