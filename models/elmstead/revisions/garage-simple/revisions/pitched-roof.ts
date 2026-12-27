/**
 * Elmstead, "Garage - Pitched Roof": a proposal (owner, 27 December 2026) built on Garage - Simple,
 * swapping its flat roof for an asymmetric pitched one. Only the roof and the walls under it change.
 *
 *            parapet       ridge
 *              ┌┐            ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾───___
 *              ││   30° ╱                        15°                  ‾‾‾───___
 *              ││    ╱                                                          ‾│ 2.2 m over the garage floor
 *              ││ ╱                                                              │
 *              ├┤ gutter                                                         │
 *         street│←──── 25% ────→│←──────────────────── 75% ───────────────────────→│party
 *
 *        (a section across the garage, from the side street, plan south, to the party line, north)
 *
 * The owner's decisions:
 *   - the street wall thickened to 450 mm, enough to carry the parapet;
 *   - a parapet in the street wall, above the roller door, standing 450 mm above the roof where
 *     they meet, at the gutter behind it;
 *   - from the gutter the roof rises, at 30° (owner: 45° was too steep), to a ridge about a
 *     quarter of the way across;
 *   - from the ridge it falls gently, at 15°, the remaining three quarters to the party wall, where
 *     its underside is 2.2 m above the garage floor (the owner lowered it from level with No 2's
 *     rear boundary wall, which Garage - Simple's flat roof meets).
 *
 * Provisional, not the owner's: the ridge is a quarter of the way from the street wall's outer
 * face to the party line, measured at the middle of the garage. The steep slope's gutter runs
 * along the street wall's inner face, so it follows the tapered boundary and the parapet is the
 * same 450 mm all along. The ridge is where the two slopes meet, so the taper turns it too: it
 * runs about 180 mm out of square to the party line over the garage's 5 m, and falls about 45 mm
 * from the lawn end to the rear wall. Both slopes are 150 mm thick, as the flat roof was, so
 * their tops step about 18 mm at the ridge, where a ridge capping would cover it.
 *
 * Every height below is measured from the garden storey's floor, as the parent's are.
 */
import {
  deg,
  mm,
  pt,
  replace,
  revise,
  riseOver,
  roof,
  roofPlane,
  slabOf,
  storeyOf,
  update,
  wallOf,
  type Door,
  type Mm,
  type Point,
  type Room,
  type RoofPlane,
  type Slab,
  type Wall,
} from "../../../../../src/backend/model/index.js";
import parent from "../index.js";

/** Rounds down to the mm, so a wall top set from an underside stays under the roof (float noise aside). */
const floorMm = (v: number): Mm => mm(Math.floor(v + 1e-6));

// ── What the parent built ────────────────────────────────────────────────────
const flatRoof = storeyOf(parent, "storey-garden").roofs?.find((r) => r.id === "roof-garage");
if (!flatRoof) throw new Error("garage-simple@pitched-roof: the parent has no roof-garage to replace");
const flat = flatRoof.planes[0]!;
/** The flat roof's outline, the walls' outer faces: near and far on the street boundary, far and near on the party line. */
const [nearStreet, farStreet, farParty, nearParty] = flat.outline as [Point, Point, Point, Point];

/**
 * The street wall thickened from the boundary's 350 mm to 450 mm (owner, 27 December 2026), so
 * it is thick enough to carry the parapet. Its outer face stays on the boundary, so its inner face,
 * and the garage's floor and room with it, move 100 mm into the garage.
 */
const streetT = mm(450);

/** The roof's thickness, square to each slope, as the flat roof's (provisional). */
const roofT = flat.thickness;
const steepPitch = deg(30);
const shallowPitch = deg(15);
/** The parapet's height above the roof's top surface where they meet, at the gutter (owner). */
const parapet = mm(450);

// ── The shallow slope: from the ridge down to the party line ─────────────────
/**
 * Its eaves run along the party line, as the flat roof's did: the roof's lowest point, its
 * underside 2.2 m above the garage floor (owner, 27 December 2026), the headroom inside at the
 * low side. That brings the roof below No 2's rear boundary wall, which it no longer meets. The
 * party wall's top comes down with it. Running west, it rises to its left: south, towards the
 * street.
 */
const shallowEaves = { start: farParty, end: nearParty };
/** The garage floor's top above the garden storey's floor: the parent's 600 mm build-up. */
const garageFloorTop = slabOf(parent, "slab-garage-floor").elevationOffset ?? mm(0);
const lowHeadroom = mm(2200);
const partyEavesHeight: Mm = mm(garageFloorTop + lowHeadroom);
const plumbDepth = (pitch: number): number => roofT / Math.cos((pitch * Math.PI) / 180);
/** The shallow slope's underside at plan y: rising away from the party line. */
const shallowUnderside = (y: number): number => partyEavesHeight + riseOver(nearParty.y - y, shallowPitch);

// ── The steep slope: from the gutter behind the parapet up to the ridge ──────
/**
 * The gutter runs along the street wall's inner face, the tapered boundary moved the wall's
 * thickness into the plot, square to it: at the outer faces' x, rounded to the mm.
 */
const streetDir = { x: farStreet.x - nearStreet.x, y: farStreet.y - nearStreet.y };
const streetRun = Math.hypot(streetDir.x, streetDir.y);
const innerFaceAt = (x: number): Point => {
  const y = nearStreet.y + (streetDir.y * (x - nearStreet.x)) / streetDir.x + (streetT * streetRun) / streetDir.x;
  return pt(mm(x), mm(Math.round(y)));
};
const gutterNear = innerFaceAt(nearStreet.x);
const gutterFar = innerFaceAt(farStreet.x);
/** The steep slope's plan distance uphill of the gutter line (towards the party line). */
const gutterLen = Math.hypot(gutterFar.x - gutterNear.x, gutterFar.y - gutterNear.y);
const uphillOfGutter = (p: { x: number; y: number }): number =>
  (-(gutterFar.y - gutterNear.y) * (p.x - gutterNear.x) + (gutterFar.x - gutterNear.x) * (p.y - gutterNear.y)) /
  gutterLen;

/**
 * The ridge, a quarter of the way across (owner): from the street wall's outer face to the party
 * line, measured at the middle of the garage. The two slopes meet there, which sets the gutter's
 * height: the steep slope rises from it to the shallow slope's underside at the ridge.
 */
const midX = (nearStreet.x + farStreet.x) / 2;
const streetMidY = (nearStreet.y + farStreet.y) / 2;
const ridgeMidY = streetMidY + (nearParty.y - streetMidY) / 4;
const gutterHeight: Mm = floorMm(
  shallowUnderside(ridgeMidY) - riseOver(uphillOfGutter({ x: midX, y: ridgeMidY }), steepPitch),
);
const steepUnderside = (p: { x: number; y: number }): number => gutterHeight + riseOver(uphillOfGutter(p), steepPitch);

/** The roof's underside at a plan point: the lower of the two slopes, which meet at the ridge. */
const undersideAt = (x: number, y: number): number => Math.min(steepUnderside({ x, y }), shallowUnderside(y));

/**
 * Where the slopes meet at plan x: the y at which their undersides agree, to the nearer whole mm.
 * Both are straight in y, so two samples find it.
 */
function ridgeYAt(x: number): Mm {
  const gap = (y: number) => steepUnderside({ x, y }) - shallowUnderside(y);
  const [a, b] = [gutterNear.y, nearParty.y];
  return mm(Math.round(a - (gap(a) * (b - a)) / (gap(b) - gap(a))));
}
const ridgeNear = pt(nearStreet.x, ridgeYAt(nearStreet.x));
const ridgeFar = pt(farStreet.x, ridgeYAt(farStreet.x));

// ── The roof ─────────────────────────────────────────────────────────────────
/** Its eaves run east along the gutter, so it rises to their left: north, to the ridge. */
const steep: RoofPlane = roofPlane("roof-garage-steep", [gutterNear, gutterFar, ridgeFar, ridgeNear], {
  eaves: { start: gutterNear, end: gutterFar },
  eavesHeight: gutterHeight,
  pitch: steepPitch,
  thickness: roofT,
});
const shallow: RoofPlane = roofPlane("roof-garage-shallow", [ridgeNear, ridgeFar, farParty, nearParty], {
  eaves: shallowEaves,
  eavesHeight: partyEavesHeight,
  pitch: shallowPitch,
  thickness: roofT,
});
const pitchedRoof = roof("roof-garage", [steep, shallow], { name: "Garage pitched roof" });

// ── Walls under it ───────────────────────────────────────────────────────────
/**
 * A wall along y (the front and rear walls, gables now): its top edge follows the roof's underside
 * from the street end, over the ridge, to the party end, under it at both faces. At each face the
 * underside is the lower of two straight slopes, so a straight top between points under it at
 * the street end, the ridge over either face and the party end stays under it everywhere.
 */
function gableProfile(w: Readonly<Wall>): Wall["profile"] {
  // Its faces and length below assume a wall drawn north (+y) along a constant x, its body to one
  // side; anything else would sample the roof at the wrong faces, so say so (review).
  if (w.start.x !== w.end.x || w.end.y <= w.start.y || w.justification === "centre")
    throw new Error(
      `garage-simple@pitched-roof: ${w.id} must run north along a constant x with left or right justification for its gable profile`,
    );
  const faces =
    w.justification === "right" ? [w.start.x, w.start.x + w.thickness] : [w.start.x - w.thickness, w.start.x];
  const length = w.end.y - w.start.y;
  const ys = [w.start.y, ...faces.map(ridgeYAt), w.end.y]
    .filter((y, i, all) => all.indexOf(y) === i)
    .sort((a, b) => a - b);
  return ys
    .map((y) => ({ along: mm(y - w.start.y), up: floorMm(Math.min(...faces.map((x) => undersideAt(x, y)))) }))
    .filter((p) => p.along >= 0 && p.along <= length);
}

/**
 * The street wall: level, its top the parapet's, 450 mm over the roof's top surface at the gutter,
 * rounded up so the parapet is never less.
 */
const parapetTop = mm(Math.ceil(gutterHeight + plumbDepth(steepPitch) - 1e-6) + parapet);

/** The garage's room and floor outlines with their street edge (the first two corners) on the thicker wall's inner face. */
const toStreetInnerFace = (outline: readonly Point[]): Point[] => outline.map((p, i) => (i < 2 ? innerFaceAt(p.x) : p));

/**
 * The roller door recessed as deep as it goes (owner, 27 December 2026): its guides and head
 * against the street wall's inner face, the garage side, as a shutter fitted behind the opening, so
 * the wall's full depth shows as a reveal from the street. The wall's body is to its left (its
 * justification), so that is its inner face.
 */
const streetWall = wallOf(parent, "wall-garage-street");
if (streetWall.justification !== "left")
  throw new Error("garage-simple@pitched-roof: expected the street wall's body to its left, the garage side");

export default revise(parent, [
  replace(pitchedRoof),
  update("wall-garage-street", (w: Wall): Wall => ({
    ...w,
    thickness: streetT,
    height: parapetTop,
    name: "Garage street wall and parapet",
  })),
  update("door-garage", (d: Door): Door => ({ ...d, leafAt: { face: "left" } })),
  update("wall-garage-front", (w: Wall): Wall => ({ ...w, profile: gableProfile(w) })),
  update("wall-garden-rear-boundary", (w: Wall): Wall => ({ ...w, profile: gableProfile(w) })),
  update("wall-garage-party", (w: Wall): Wall => ({ ...w, height: partyEavesHeight })),
  update("room-garage", (r: Room): Room => ({ ...r, outline: toStreetInnerFace(r.outline) })),
  update("slab-garage-floor", (s: Slab): Slab => ({ ...s, outline: toStreetInnerFace(s.outline) })),
]);
