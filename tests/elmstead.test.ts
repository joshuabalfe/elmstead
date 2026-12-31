/**
 * Elmstead's floor structure: the upper storey sits on the walls below, and its floor gives every
 * room a floor while leaving the stairwell open.
 */
import { describe, expect, it } from "vitest";
import elmstead from "../models/elmstead/index.js";
import { stairwellOutline } from "../models/elmstead/first/index.js";
import { stairArrivalX, stairLeftY, stairRightY } from "../models/elmstead/first/walls.js";
import {
  coreD,
  coreW,
  extRearX,
  extRightY,
  halfLandingSlabT,
  handrailHeight,
  plotBoundaryY,
} from "../models/elmstead/shared.js";
import { gardenWingEdgeY, patioOuterX, patioTaperY } from "../models/elmstead/basement/patio.js";
import { checkModel } from "../src/backend/checks/model.js";
import { railingGeometry, railingIsWallMounted, railingPostFractions } from "../src/shared/geometry/railing.js";
import { roofWindowFootprint, sharedEdges, undersideAt } from "../src/shared/geometry/roof.js";
import { flightFootprint, stairLevels } from "../src/shared/geometry/stair.js";
import {
  faceOffsets,
  wallDirection,
  wallHeight,
  wallLength,
  wallPoint,
  wallTopAt,
} from "../src/shared/geometry/wall.js";
import { frontDormerBack } from "../models/elmstead/attic/dormers.js";
import { add, face, faceCrossing, m, mm } from "../src/backend/model/index.js";
import { renderFloor, renderPlan } from "../src/shared/render/plan.js";
import { C } from "../src/shared/render/style.js";
import type { Railing, Storey } from "../src/shared/schema/schema.js";
import { isWallOpening } from "../src/shared/schema/openings.js";

type Pt = { x: number; y: number };

/** A free-standing spindle handrail: posts at every spacing fraction, standing on the walking surface. */
function expectSpindleRail(rail: Railing) {
  expect(railingIsWallMounted(rail)).toBe(false);
  const posts = railingGeometry(rail).posts;
  expect(posts).toHaveLength(railingPostFractions(rail).length);
  expect(posts[0]!.base).toBe(rail.startBase ?? 0);
  expect(posts[posts.length - 1]!.base).toBe(rail.endBase ?? 0);
  expect(posts[0]!.top).toBe((rail.startBase ?? 0) + rail.height);
}

const centroid = (poly: Pt[]): Pt => {
  let x = 0;
  let y = 0;
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const cross = poly[j]!.x * poly[i]!.y - poly[i]!.x * poly[j]!.y;
    area += cross;
    x += (poly[j]!.x + poly[i]!.x) * cross;
    y += (poly[j]!.y + poly[i]!.y) * cross;
  }
  return { x: x / (3 * area), y: y / (3 * area) };
};

const contains = (poly: Pt[], p: Pt): boolean => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

// A storey's building walls, leaving out external works: the patio's retaining walls rise above the
// floor they serve, so they do not carry the storey above.
const wallTop = (s: Storey): number =>
  s.elevation +
  Math.max(0, ...s.walls.filter((w) => !w.id.startsWith("wall-patio-retaining-")).map((w) => wallHeight(w)));

describe("Elmstead's orientation", () => {
  it("declares a plan-west front for the flat elevations", () => {
    expect(elmstead.site.frontAngle).toBe(90);
  });
});

describe("Elmstead's floor structure", () => {
  const storeys = [...elmstead.storeys].sort((a, b) => a.elevation - b.elevation);

  it("tapers the attic stair's spine wall with the flights, from the landing up to the half landing", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    const half = elmstead.storeys.find((s) => s.id === "storey-attic-half-landing");
    const lower = first?.stairs
      ?.flatMap((s) => s.segments)
      .find((f) => f.kind === "flight" && f.id === "stair-flight-attic-lower");
    const spine = first?.walls.find((w) => w.id === "wall-attic-stair-spine");
    if (!first || !half || lower?.kind !== "flight" || !spine)
      throw new Error("Elmstead has no attic stair spine wall");
    expect(spine.height).toBeUndefined();
    const profile = spine.profile!;
    // It stands over the flights' run, from the first-floor landing to the half landing's front edge.
    expect(spine.start.x).toBe(lower.start.x);
    expect(spine.end.x).toBe(lower.end.x);
    expect(profile.at(-1)!.along).toBe(spine.end.x - spine.start.x);
    // Its top rises to the half landing's level, flush with the nosings, and never dips.
    expect(profile.at(-1)!.up).toBe(half.elevation - first.elevation);
    expect(profile[0]!.up).toBeLessThan(profile.at(-1)!.up);
    // It carries on in line under the half landing, flat, up to the underside of the landing's slab.
    const flat = first.walls.find((w) => w.id === "wall-attic-stair-spine-landing");
    if (!flat) throw new Error("Elmstead has no flat spine wall under the attic half landing");
    expect(flat.start).toEqual(spine.end);
    expect(flat.start.y).toBe(flat.end.y);
    expect(flat.height).toBe(half.elevation - halfLandingSlabT - first.elevation);
  });

  it("uses the owner's 2.7 m first-floor ceiling and a 150 mm lower bay", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const bay = new Set(["wall-bay-left-first", "wall-bay-front-first", "wall-bay-right-first"]);
    const extension = new Set([
      "wall-party-extension-first",
      "wall-extension-rear-first",
      "wall-extension-right-first",
    ]);
    for (const wall of first.walls) {
      if (extension.has(wall.id)) continue; // the extension roof slopes; see the taper test below
      if (wall.id.startsWith("wall-attic-stair-spine")) continue; // follows the attic stair; see its test below
      expect(wall.height, wall.id).toBe(bay.has(wall.id) ? mm(2550) : mm(2700));
    }
  });

  it("continues the main rear slope from its eaves line where the extension starts", () => {
    // The extension is split level, so its top walls stand on the attic half landing.
    const half = elmstead.storeys.find((s) => s.id === "storey-attic-half-landing");
    const attic = elmstead.storeys.find((s) => s.id === "storey-attic");
    if (!half || !attic) throw new Error("Elmstead needs the attic and the attic half landing");
    const wall = (id: string) => {
      const w = half.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's attic half landing has no ${id}`);
      return w;
    };
    const partyExt = wall("wall-party-extension-attic-half-landing");
    const extRight = wall("wall-extension-right-attic-half-landing");
    const extRear = wall("wall-extension-rear-attic-half-landing");
    // The main rear plane's underside at its eaves line (the core's rear wall).
    const rearPlane = attic.roofs!.flatMap((r) => r.planes).find((p) => p.id === "roof-attic-rear")!;
    const eaves = attic.elevation + rearPlane.eavesHeight;
    const level = (up: number) => half.elevation + up;
    // The extension roof starts level with the main rear eaves, falling towards the extension's rear.
    expect(level(partyExt.profile!.at(-1)!.up)).toBe(eaves);
    expect(level(extRight.profile![0]!.up)).toBe(eaves);
    expect(partyExt.profile![0]!.up).toBe(extRear.height);
    expect(extRight.profile!.at(-1)!.up).toBe(extRear.height); // the right wall's slope meets the rear wall flush too
    // The taper continues the attic gable's pitch, derived from the attic ridge rather than hardcoded.
    const end = attic.walls.find((w) => w.id === "wall-end-attic")!.profile!;
    const ridge = end.find((p) => p.up === 3700)!;
    const pitch = (ridge.up - end.at(-1)!.up) / (end.at(-1)!.along - ridge.along); // the rear slope
    expect(level(extRear.height!)).toBe(Math.round(eaves - pitch * (extRearX - coreW)));
  });

  it("stands the extension's walls on the half landings, one above the other", () => {
    const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
    const basement = storey("storey-basement");
    const rear = storey("storey-rear-hall");
    const main = storey("storey-main-half-landing");
    const attic = storey("storey-attic-half-landing");
    const top = (s: Storey, id: string) => s.elevation + wallHeight(s.walls.find((w) => w.id === id)!);
    for (const side of ["rear", "right"]) {
      expect(top(basement, `wall-extension-${side}-basement`), side).toBe(rear.elevation);
      expect(top(rear, `wall-extension-${side}`), side).toBe(main.elevation);
      expect(top(main, `wall-extension-${side}-main-half-landing`), side).toBe(attic.elevation);
    }
    expect(top(basement, "wall-party-extension-basement")).toBe(rear.elevation);
    expect(top(rear, "wall-party-extension")).toBe(main.elevation);
    expect(top(main, "wall-party-extension-main-half-landing")).toBe(attic.elevation);
    expect(storey("storey-ground").walls.some((w) => w.id.includes("extension"))).toBe(false);
    expect(storey("storey-first-floor").walls.some((w) => w.id.includes("extension"))).toBe(false);
  });

  it("puts the rear hall at the building's ground level, four steps below the lobby", () => {
    const rear = elmstead.storeys.find((s) => s.id === "storey-rear-hall")!;
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground")!;
    expect(rear.elevation).toBe(mm(-600));
    const steps = rear.stairs!.find((s) => s.id === "stair-rear-hall")!;
    expect(steps.toStoreyId).toBe("storey-ground");
    expect(steps.segments.map((s) => s.kind)).toEqual(["flight"]);
    expect(steps.segments.map((s) => (s.kind === "landing" ? 0 : s.risers))).toEqual([4]);
    const basementStair = basement.stairs!.find((s) => s.id === "stair-basement-rear-hall")!;
    expect(basementStair.toStoreyId).toBe("storey-rear-hall");
    expect(basementStair.segments.map((s) => s.kind)).toEqual(["winder", "flight", "winder"]);
    expect(basementStair.segments.map((s) => (s.kind === "landing" ? 0 : s.risers))).toEqual([2, 6, 2]);
    const points = basementStair.segments.flatMap((s) =>
      s.kind === "winder" ? s.outline : s.kind === "flight" ? [s.start, s.end] : [],
    );
    const xs = points.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(mm(2650)); // the owner's plan run
    expect(rear.openings.some((o) => o.id === "window-rear-hall")).toBe(true);
    expect(ground.openings.some((o) => o.id === "window-rear-hall")).toBe(false);
  });

  it("pins the attic's gable geometry: eaves-to-ridge gables, front parapet, core slab with the stair well open", () => {
    const attic = elmstead.storeys.find((s) => s.id === "storey-attic");
    if (!attic) throw new Error("Elmstead has no attic");
    const wall = (id: string) => {
      const w = attic.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's attic has no ${id}`);
      return w;
    };
    for (const id of ["wall-party-attic", "wall-end-attic"]) {
      const gable = wall(id);
      const L = wallLength(gable);
      // The gable runs down to the wall plate at the rear eaves; at the front the end wall returns the
      // parapet, and the party wall (owner) has no return, so it follows the roof's underside down to
      // the parapet's inner face, 319 mm up, and holds that height over the front wall.
      const [rearEnd, frontEnd] =
        id === "wall-end-attic"
          ? [gable.profile!.at(-1)!, gable.profile![0]!]
          : [gable.profile![0]!, gable.profile!.at(-1)!];
      expect(rearEnd.up, id).toBe(mm(200)); // the wall plate, owner
      expect(frontEnd.up, id).toBe(id === "wall-end-attic" ? mm(1000) : mm(319));
      if (id === "wall-party-attic") {
        expect(attic.walls.some((w) => w.id === "wall-return-party-attic")).toBe(false);
        expect(Math.max(...gable.profile!.map((p) => p.up))).toBe(mm(3700)); // owner's measured ridge
        continue;
      }
      // The return is flat: it holds the parapet's height until the roof's underside rises to meet it.
      const front = id === "wall-end-attic" ? gable.profile![1]! : gable.profile!.at(-2)!;
      expect(front.up, id).toBe(mm(1000));
      // Each return is as thick as the front wall (owner), flush with the gable's outer face.
      const ret = wall(id === "wall-end-attic" ? "wall-return-end-attic" : "wall-return-party-attic");
      expect(ret.thickness, id).toBe(wall("wall-front-attic").thickness);
      expect(wallLength(ret), id).toBe(mm(id === "wall-end-attic" ? front.along : Math.round(L) - front.along));
      expect(Math.max(...gable.profile!.map((p) => p.up)), id).toBe(mm(3700)); // owner's measured ridge
      expect(gable.profile!.at(-1)!.along, id).toBe(mm(Math.round(L)));
    }
    expect(wall("wall-front-attic").height).toBe(mm(1000)); // the front parapet: owner's 700 mm, raised 300 mm
    expect(wallLength(wall("wall-front-attic"))).toBe(mm(8425)); // full width
    // The rear is open above a short wall that carries the wall plate (owner), as thick as the rear
    // wall below and at the plate's height.
    const rearPlate = wall("wall-rear-attic");
    expect(rearPlate.height).toBe(mm(200));
    expect(rearPlate.thickness).toBe(mm(350));
    // The core slab, and the parapet's coping on top of the wall at the front.
    expect(attic.slabs.map((s) => s.id)).toEqual(["slab-attic", "slab-parapet-cap"]);
    const slab = attic.slabs[0]!.outline;
    const xs = slab.map((p) => p.x);
    expect(Math.min(...xs)).toBe(mm(0));
    expect(Math.max(...xs)).toBe(coreW); // core only, not the extension
    // The stair well is cut out of the rear-left corner, open to the rear edge.
    const wellCentre = { x: (stairArrivalX + coreW) / 2, y: (stairRightY + stairLeftY) / 2 };
    expect(contains(slab, wellCentre)).toBe(false);
    expect(contains(slab, { x: mm(1000), y: mm(1000) })).toBe(true); // solid core still floored
  });

  it("puts the kitchen window above the front door", () => {
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!ground || !first) throw new Error("Elmstead needs ground and first floors");
    const door = ground.openings.filter(isWallOpening).find((o) => o.id === "door-front");
    const window = first.openings.filter(isWallOpening).find((o) => o.id === "window-kitchen-front-first");
    if (!door || !window) throw new Error("Elmstead needs the front door and kitchen window");
    const doorWall = ground.walls.find((w) => w.id === door.wallId);
    const windowWall = first.walls.find((w) => w.id === window.wallId);
    if (!doorWall || !windowWall) throw new Error("The front door and kitchen window need their walls");
    expect(windowWall.start).toEqual(doorWall.start);
    expect(window.offsetAlongWall + window.width / 2).toBe(door.offsetAlongWall + door.width / 2);
    expect(window.height).toBe(mm(2100));
    expect(window.sillHeight).toBe(mm(450));
    expect(window.componentId).toBe("window-type-cross");
    const design = elmstead.components?.windows.find((c) => c.id === window.componentId);
    expect(design?.frame?.width).toBe(mm(100));
    expect(design?.glazing).toMatchObject({ columns: [1, 1], rows: [1, 1] });
  });

  it("gives the kitchen the owner's step and door position", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const wall = (id: string) => {
      const w = first.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's first floor has no ${id}`);
      return w;
    };
    const step = wall("wall-kitchen-step-first");
    expect(wallLength(step)).toBe(mm(1275));
    expect(step.end.x - face(wall("wall-kitchen-rear-lower-first"), "east")).toBe(mm(1100));
    expect(step.start.y - face(wall("wall-dining-left-first"), "north")).toBe(mm(1250));
    const door = first.openings.filter(isWallOpening).find((o) => o.id === "door-kitchen-first");
    if (!door || door.kind !== "door") throw new Error("Elmstead has no kitchen door");
    expect(wallLength(wall("wall-kitchen-rear-first")) - (door.offsetAlongWall + door.width)).toBe(mm(50));
  });

  it("leaves a 50 mm jamb between the dining doorway and the partition", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const wall = first.walls.find((w) => w.id === "wall-dining-left-first");
    const doorway = first.openings.filter(isWallOpening).find((o) => o.id === "door-dining-first");
    if (!wall || !doorway) throw new Error("Elmstead needs the dining doorway and its wall");
    expect(wallLength(wall) - (doorway.offsetAlongWall + doorway.width)).toBe(mm(50));
  });

  it("makes every internal door and both doorways 768 mm wide", () => {
    const openings = elmstead.storeys.flatMap((s) => s.openings);
    const doors = openings.filter((o) => o.kind === "door" && !o.doorway && o.componentId === "door-type-internal");
    expect(doors).toHaveLength(15);
    for (const door of doors) expect(door.width, door.id).toBe(mm(768));
    for (const id of ["door-dining-first", "door-lobby"]) {
      expect(openings.find((o) => o.id === id)).toMatchObject({ kind: "door", doorway: true, width: 768 });
    }
  });

  it("gives the ensuite the owner's size", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const ensuite = first.rooms.find((r) => r.id === "room-ensuite-first");
    if (!ensuite) throw new Error("Elmstead has no ensuite");
    const xs = ensuite.outline.map((p) => p.x);
    const ys = ensuite.outline.map((p) => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(mm(2790));
    expect(Math.max(...ys) - Math.min(...ys)).toBe(mm(1910));
  });

  it("measures the bedroom's main room, not the entrance strip", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const bedroom = first.rooms.find((r) => r.id === "room-bedroom-first");
    if (!bedroom?.dimensionOutline) throw new Error("The bedroom needs a dimension outline");
    const xs = bedroom.dimensionOutline.map((p) => p.x);
    const ys = bedroom.dimensionOutline.map((p) => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(mm(3850));
    // From the end wall's inside face to the ensuite's right wall. It was 3565 while the end wall was 250 mm; now
    // the wall is as thick as the front wall (450 mm) and there is no alcove or breast on this stretch of it,
    // so the room is 200 mm shallower.
    expect(Math.max(...ys) - Math.min(...ys)).toBe(mm(3365));
  });

  it("gives the ground-floor bedroom window the owner's size and twelve panes", () => {
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    if (!ground) throw new Error("Elmstead has no ground floor");
    const window = ground.openings.filter(isWallOpening).find((o) => o.id === "window-bedroom");
    if (!window || window.kind !== "window") throw new Error("Elmstead has no bedroom window");
    expect(window.width).toBe(mm(1200));
    expect(window.sillHeight).toBe(mm(500));
    expect(window.height).toBe(mm(2150));
    expect(window.sillHeight + window.height).toBe(mm(2650));
    expect(window.componentId).toBe("window-type-small-pane");
    const design = elmstead.components?.windows.find((c) => c.id === window.componentId);
    expect(design?.frame?.width).toBe(mm(100));
    expect(design?.glazing).toMatchObject({ columns: [1, 1, 1], rows: [1, 1, 1, 1], barWidth: mm(30) });
    expect(design!.glazing!.columns.length * design!.glazing!.rows.length).toBe(12);
  });

  it("gives the rear bedroom window the owner's size and corner", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const window = first.openings.filter(isWallOpening).find((o) => o.id === "window-bedroom-first");
    if (!window || window.kind !== "window") throw new Error("Elmstead has no rear bedroom window");
    expect(window.width).toBe(mm(1100));
    expect(window.height).toBe(mm(1950));
    expect(window.sillHeight).toBe(mm(500));
    expect(window.componentId).toBe("window-type-cross-bar");
    const design = elmstead.components?.windows.find((c) => c.id === window.componentId);
    expect(design?.frame?.width).toBe(mm(100));
    expect(design?.glazing).toMatchObject({ columns: [1], rows: [1, 1] });
    const rear = first.walls.find((w) => w.id === "wall-rear-first");
    const ensuiteRight = first.walls.find((w) => w.id === "wall-ensuite-right-first");
    if (!rear || !ensuiteRight) throw new Error("The rear bedroom window needs its wall and the ensuite's");
    expect(rear.start.y + window.offsetAlongWall + window.width).toBe(ensuiteRight.start.y);
  });

  it("gives the bay windows the owner's size and bars", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const bay = (id: string) => {
      const o = first.openings.filter(isWallOpening).find((opening) => opening.id === id);
      if (!o || o.kind !== "window") throw new Error(`Elmstead has no ${id}`);
      return o;
    };
    const middle = bay("window-bay-front-first");
    const left = bay("window-bay-left-first");
    const right = bay("window-bay-right-first");
    const walls = new Map(first.walls.map((w) => [w.id, w]));
    for (const o of [middle, left, right]) {
      expect(o.height).toBe(mm(2100));
      expect(o.sillHeight).toBe(mm(450));
      const wall = walls.get(o.wallId);
      if (!wall) throw new Error(`${o.id} has no wall`);
      expect(o.offsetAlongWall, o.id).toBe(0);
      expect(o.width, o.id).toBe(Math.floor(wallLength(wall)));
      expect(o.sillHeight + o.height, o.id).toBe(wall.height);
    }
    const designs = new Map((elmstead.components?.windows ?? []).map((c) => [c.id, c]));
    expect(designs.get(middle.componentId!)?.glazing).toMatchObject({ columns: [1, 1], rows: [1, 1] });
    expect(designs.get(left.componentId!)?.glazing).toMatchObject({ columns: [1], rows: [1, 1] });
  });

  it("gives the front door a 1 m opening with a 50 mm frame", () => {
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    if (!ground) throw new Error("Elmstead has no ground floor");
    const door = ground.openings.filter(isWallOpening).find((o) => o.id === "door-front");
    const fanlight = ground.openings.filter(isWallOpening).find((o) => o.id === "window-front-fanlight");
    const component = elmstead.components?.doors.find((c) => c.id === door?.componentId);
    if (!door || !fanlight || !component) throw new Error("Elmstead needs the front door, its frame and fanlight");
    expect(door.width).toBe(mm(1000));
    expect(component.frame?.width).toBe(mm(50));
    expect(fanlight.offsetAlongWall).toBe(door.offsetAlongWall + 50);
    expect(fanlight.width).toBe(mm(900));
  });

  // Only built floors carry the next floor on their walls; the street level and the rear garden
  // are external, and the half landings (including the rear hall at the building's ground level)
  // are platforms in the stair wells rather than floors.
  const built = storeys.filter(
    (s) =>
      s.walls.length > 0 && !s.id.endsWith("-half-landing") && s.id !== "storey-rear-hall" && s.id !== "storey-garden",
  );
  for (let i = 1; i < built.length; i++) {
    const lower = built[i - 1]!;
    const upper = built[i]!;
    it(`${upper.id} sits on ${lower.id}'s walls`, () => {
      expect(upper.slabs.length).toBeGreaterThan(0);
      // The parapet's coping is a slab on top of a wall, not a floor: it sits at the parapet's top.
      for (const slab of upper.slabs.filter((s) => s.id !== "slab-parapet-cap")) {
        expect(upper.elevation + slab.elevationOffset).toBe(upper.elevation);
        expect(upper.elevation + slab.elevationOffset - slab.thickness).toBe(wallTop(lower));
      }
    });
  }

  it("keeps the stair well on its traced edges", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const wall = (id: string) => {
      const w = first.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's first floor has no ${id}`);
      return w;
    };
    const xs = stairwellOutline.map((p) => p.x);
    const ys = stairwellOutline.map((p) => p.y);
    // The landing overhang sets the well's front edge, 165 mm behind the longer ensuite's rear face.
    expect(Math.min(...xs)).toBe(stairArrivalX);
    const main = elmstead.storeys.find((s) => s.id === "storey-main-half-landing")!;
    expect(Math.max(...xs)).toBe(
      face(
        main.walls.find((w) => w.id === "wall-extension-rear-main-half-landing")!,
        "west",
      ),
    );
    expect(Math.min(...ys)).toBe(face(wall("wall-ensuite-left-first"), "north"));
    expect(Math.max(...ys)).toBe(face(wall("wall-party-first"), "south"));
  });

  it("angles the lobby screen to the spine's left corner", () => {
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    if (!ground) throw new Error("Elmstead has no ground floor");
    const wall = (id: string) => {
      const w = ground.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's ground floor has no ${id}`);
      return w;
    };
    const screen = wall("wall-lobby-screen");
    const hall = wall("wall-hall-living");
    const spine = wall("wall-stair-spine");
    expect(screen.start.y).toBeGreaterThan(face(hall, "south"));
    expect(screen.start.y).toBeLessThan(face(hall, "north"));
    // The hallway-side face, not the centreline, meets the spine's front-left corner.
    const at = ground.rooms.find((r) => r.id === "room-hallway")!.outline[2]!;
    expect(Math.abs(at.x - spine.start.x)).toBeLessThanOrEqual(1);
    expect(at.y).toBe(face(spine, "north"));
  });

  it("keeps the lobby doorway clear of the stair spine", () => {
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    if (!ground) throw new Error("Elmstead has no ground floor");
    const wall = (id: string) => {
      const w = ground.walls.find((wall) => wall.id === id);
      if (!w) throw new Error(`Elmstead's ground floor has no ${id}`);
      return w;
    };
    const screen = wall("wall-lobby-screen");
    const spine = wall("wall-stair-spine");
    const living = wall("wall-living-bedroom");
    const door = ground.openings.filter(isWallOpening).find((o) => o.id === "door-lobby");
    if (!door) throw new Error("Elmstead has no lobby doorway");
    const along = (p: Pt): number => {
      const d = wallDirection(screen);
      return (p.x - screen.start.x) * d.x + (p.y - screen.start.y) * d.y;
    };
    const lobbyStart = along(faceCrossing(screen, "right", "x", face(living, "east")));
    const spineEntry = along(faceCrossing(screen, "right", "x", spine.start.x));
    expect(door.offsetAlongWall - lobbyStart).toBeGreaterThan(0);
    expect(spineEntry - (door.offsetAlongWall + door.width)).toBeGreaterThan(0);
  });

  it("joins the dining/bedroom partition to the bedroom's left wall", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const partition = first.walls.find((w) => w.id === "wall-dining-bedroom-first");
    const bedroomLeft = first.walls.find((w) => w.id === "wall-bedroom-left-first");
    if (!partition || !bedroomLeft)
      throw new Error("Elmstead needs the dining/bedroom partition and the bedroom's left wall");
    expect(partition.end.y).toBe(face(bedroomLeft, "north"));
  });

  it("keeps the landing floor off the dining/bedroom partition", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const landing = first.rooms.find((r) => r.id === "room-landing-first");
    const partition = first.walls.find((w) => w.id === "wall-dining-bedroom-first");
    if (!landing || !partition) throw new Error("Elmstead needs the landing and the dining/bedroom partition");
    expect(contains(landing.outline, { x: face(partition, "west") + 1, y: partition.end.y - 1 })).toBe(false);
  });

  it("gives every first-floor room a floor and leaves the stairwell open", () => {
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    for (const room of first.rooms) {
      const at = centroid(room.outline);
      expect(
        first.slabs.some((s) => contains(s.outline, at)),
        `${room.id}'s centroid is not on a slab`,
      ).toBe(true);
      expect(contains(stairwellOutline, at), `${room.id}'s centroid is inside the stairwell`).toBe(false);
    }
  });

  it("closes the party wall's floor slot across the stair well's front edge", () => {
    // The stair well cuts the first-floor slab away up to the party wall's inner face, leaving the
    // 200 mm band between the ground wall top and this floor's wall base open. Where the well runs
    // up to the party wall, the slab must carry across the wall's thickness, or the slot shows as a
    // notch on the party wall's outer face.
    const first = elmstead.storeys.find((s) => s.id === "storey-first-floor");
    if (!first) throw new Error("Elmstead has no first floor");
    const party = first.walls.find((w) => w.id === "wall-party-first");
    if (!party) throw new Error("Elmstead's first floor has no party wall");
    const y = (face(party, "south") + face(party, "north")) / 2; // mid-thickness, inside the wall
    for (let x = 1; x < coreW; x += 50) {
      expect(
        first.slabs.some((s) => contains(s.outline, { x, y })),
        `the party wall's floor slot is open at x = ${x}`,
      ).toBe(true);
    }
  });
});

describe("Elmstead's end walls", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const ground = storey("storey-ground");
  const end = ground.walls.find((w) => w.id === "wall-end")!;
  const front = ground.walls.find((w) => w.id === "wall-front")!;
  const outlineOf = (s: Storey, id: string) => s.rooms.find((r) => r.id === id)!.outline;

  it("are as thick as the front wall on every storey that has one", () => {
    for (const [storeyId, wallId] of [
      ["storey-basement", "wall-end-basement"],
      ["storey-ground", "wall-end"],
      ["storey-first-floor", "wall-end-first"],
      ["storey-attic", "wall-end-attic"],
    ] as const)
      expect(storey(storeyId).walls.find((w) => w.id === wallId)!.thickness, wallId).toBe(front.thickness);
  });

  it("have recesses only for the living room's alcoves and the dining room's above them", () => {
    for (const s of elmstead.storeys) {
      const expected = {
        "storey-ground": ["recess-alcove-front", "recess-alcove-rear"],
        "storey-first-floor": ["recess-alcove-front-first", "recess-alcove-rear-first"],
      }[s.id as string];
      expect(
        (s.recesses ?? []).map((r) => r.id),
        s.id,
      ).toEqual(expected ?? []);
    }
  });

  it("cut each alcove 700 mm wide, floor to ceiling, back to 250 mm from the outside", () => {
    for (const [s, wallId] of [
      [ground, "wall-end"],
      [storey("storey-first-floor"), "wall-end-first"],
    ] as const) {
      const wall = s.walls.find((w) => w.id === wallId)!;
      for (const alcove of s.recesses!) {
        expect(alcove, alcove.id).toMatchObject({
          wallId,
          face: "left",
          width: 700,
          sillHeight: 0,
          height: wallHeight(wall),
        });
        expect(wall.thickness - alcove.depth, alcove.id).toBe(250);
      }
    }
  });

  it("put each pair of alcoves either side of the breast above and below, beside the front wall and the partition", () => {
    for (const [s, breastId] of [
      [ground, "wall-breast-living"],
      [storey("storey-first-floor"), "wall-breast-dining-first"],
    ] as const) {
      const [frontAlcove, rearAlcove] = s.recesses!;
      const breast = s.walls.find((w) => w.id === breastId)!;
      // The end wall runs east from x = 0, so offsets along it are plan x.
      expect(frontAlcove!.offsetAlongWall, breastId).toBe(face(front, "east"));
      expect(frontAlcove!.offsetAlongWall + frontAlcove!.width, breastId).toBe(breast.start.x);
      expect(rearAlcove!.offsetAlongWall, breastId).toBe(breast.end.x);
    }
  });

  it("stand each chimney breast out to 600 mm from the outside, wherever it is", () => {
    for (const [storeyId, wallId] of [
      ["storey-basement", "wall-breast-right-basement"],
      ["storey-ground", "wall-breast-living"],
      ["storey-ground", "wall-breast-bedroom"],
      ["storey-first-floor", "wall-breast-dining-first"],
      ["storey-first-floor", "wall-breast-bedroom-first"],
    ] as const) {
      const breast = storey(storeyId).walls.find((w) => w.id === wallId)!;
      expect(breast.thickness + end.thickness, wallId).toBe(600);
    }
  });

  it("leave every room the owner measured where it was", () => {
    // The living room is 4.2 × 5.8 m from the breast's front face (600 mm from the outside) to the hall wall.
    const living = outlineOf(ground, "room-living");
    const [xs, ys] = [living.map((p) => p.x), living.map((p) => p.y)];
    expect(Math.max(...xs) - Math.min(...xs)).toBe(4200);
    expect(Math.min(...ys)).toBe(600);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(5800);
    // The dining room is 4.55 m from the kitchen wall to the same breast face.
    const dining = outlineOf(storey("storey-first-floor"), "room-dining-first").map((p) => p.y);
    expect(Math.min(...dining)).toBe(600);
    expect(Math.max(...dining) - Math.min(...dining)).toBe(4550);
  });

  it("pass the model checks", () => {
    expect(checkModel(elmstead)).toEqual([]);
  });
});

describe("Elmstead's stair", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const ground = storey("storey-ground");
  const half = storey("storey-main-half-landing");
  const first = storey("storey-first-floor");
  const lowerStair = ground.stairs?.[0];
  const upperStair = half.stairs?.[0];
  const parts = [
    half.slabs[0]!.outline,
    ...[lowerStair, upperStair]
      .flatMap((s) => s?.segments ?? [])
      .map((seg) => (seg.kind === "flight" ? flightFootprint(seg) : seg.outline)),
  ];

  // The well is a rectangle; outset it 1 mm so corners that lie exactly on its edge count as
  // inside. The stair bottom sits in front of the well's traced edge, under the landing overhang,
  // so include it.
  const xs = stairwellOutline.map((p) => p.x);
  const ys = stairwellOutline.map((p) => p.y);
  const bottom = lowerStair?.segments[0];
  const front = Math.min(...xs, bottom?.kind === "flight" ? bottom.start.x : Infinity);
  const well = [
    { x: front - 1, y: Math.min(...ys) - 1 },
    { x: Math.max(...xs) + 1, y: Math.min(...ys) - 1 },
    { x: Math.max(...xs) + 1, y: Math.max(...ys) + 1 },
    { x: front - 1, y: Math.max(...ys) + 1 },
  ];

  it("climbs to the first floor by its half landing, inside the reserved stairwell", () => {
    expect(lowerStair?.toStoreyId).toBe(half.id);
    expect(upperStair?.toStoreyId).toBe(first.id);
    for (const poly of parts) {
      for (const p of poly) expect(contains(well, p), `corner (${p.x}, ${p.y}) is outside the stairwell`).toBe(true);
    }
  });

  it("derives the owner's 9 + 8 risers and 320 mm goings, landing on each storey", () => {
    const flights = [
      { stair: lowerStair!, from: ground, to: half, risers: 9, going: 320 },
      { stair: upperStair!, from: half, to: first, risers: 8, going: 280 }, // owner: 280 mm steps above
    ];
    for (const f of flights) {
      const rise = f.to.elevation - f.from.elevation;
      const levels = stairLevels(f.stair, rise);
      const top = levels.segments.at(-1)!;
      expect(top.kind === "landing" ? top.level : top.top).toBe(rise);
      expect(levels.totalRisers).toBe(f.risers); // owner: 17 in all
      expect(levels.riser).toBeGreaterThan(170); // ~180 mm, owner
      expect(levels.riser).toBeLessThan(190);
      for (const seg of levels.segments) if (seg.kind === "flight") expect(seg.going).toBe(f.going);
    }
  });
});

describe("Elmstead's main-stair handrail", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const ground = storey("storey-ground");
  const half = storey("storey-main-half-landing");
  const first = storey("storey-first-floor");
  const groundRailings = ground.railings ?? [];
  const landingRailings = half.railings ?? [];
  const all = [...groundRailings, ...landingRailings];

  it("is a free-standing spindle handrail beside the spine, with the lower flight on the ground storey and the rest on the landing storey", () => {
    expect(groundRailings.map((r) => r.id)).toEqual(["railing-main-stair-lower"]);
    expect(landingRailings.map((r) => r.id)).toEqual([
      "railing-main-stair-landing-left",
      "railing-main-stair-landing-end",
      "railing-main-stair-transition",
      "railing-main-stair-upper",
    ]);
    for (const rail of all) expectSpindleRail(rail);
  });

  it("follows the nosing line, turns across the landing as soon as it reaches it and joins each run to the next", () => {
    const [lower] = groundRailings;
    expect(lower!.start).toEqual({ x: 5450, y: 7265 }); // 100 mm off the spine's north face
    expect(lower!.end).toEqual({ x: 8010, y: 7265 });
    expect([lower!.startBase, lower!.endBase]).toEqual([182, half.elevation - ground.elevation]); // one riser, then the landing
    for (const rail of all) expect(rail.height).toBe(handrailHeight);
    const [left, end, transition, upper] = landingRailings;
    expect([left!.start, left!.end]).toEqual([lower!.end, { x: 8110, y: 7265 }]); // 100 mm on to the landing
    expect([end!.start, end!.end]).toEqual([left!.end, { x: 8110, y: 6890 }]); // across it, through the spine
    expect([transition!.start, transition!.end]).toEqual([end!.end, { x: 8010, y: 6890 }]);
    expect([upper!.start, upper!.end]).toEqual([transition!.end, { x: 6050, y: 6890 }]);
    expect([upper!.startBase, upper!.endBase]).toEqual([182, first.elevation - half.elevation]);
    expect(transition!.endBase).toBe(182);
    for (const r of [left!, end!]) expect([r.startBase, r.endBase]).toEqual([undefined, undefined]);
  });
});

describe("Elmstead's basement-stair handrail", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const basement = storey("storey-basement");
  const rails = basement.railings ?? [];

  it("is a free-standing spindle handrail above the straight flight, 100 mm in from its open edge", () => {
    expect(rails.map((r) => r.id)).toEqual(["railing-basement-stair"]);
    const [rail] = rails;
    expect(rail).toMatchObject({
      start: { x: 8200, y: 7265 },
      end: { x: 9750, y: 7265 },
      height: handrailHeight,
      startBase: 585, // the flight's first tread, three risers up from the basement floor
      endBase: 1501,
    });
    expectSpindleRail(rail!);
  });

  it("is 1800 mm along the slope and stops short of the flight's top, leaving the top winder clear", () => {
    const [rail] = rails;
    expect(Math.round(railingGeometry(rail!).rail.length)).toBe(1800);
    const stair = basement.stairs!.find((s) => s.id === "stair-basement-rear-hall")!;
    const topWinder = stair.segments.at(-1)!;
    if (topWinder.kind !== "winder") throw new Error("the basement stair does not end in a top winder");
    const winderStartX = Math.min(...topWinder.outline.map((p) => p.x));
    expect(rail!.end.x).toBe(mm(9750)); // 100 mm short of the top winder at 9850
    expect(winderStartX).toBe(mm(9850));
    expect(mm(10350) - rail!.end.x).toBe(mm(600)); // 500 mm top winder plus the flight's top 100 mm
  });
});

describe("Elmstead's rear-hall landing handrail", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const rearHall = storey("storey-rear-hall");
  const rails = rearHall.railings ?? [];

  it("runs level along the landing's open edge above the basement stair, 100 mm in from the edge", () => {
    expect(rails.map((r) => r.id)).toEqual(["railing-rear-hall-landing"]);
    const [rail] = rails;
    expect(rail).toMatchObject({
      start: { x: 7800, y: 7065 }, // 100 mm clear of the west wall at 7700
      end: { x: 9750, y: 7065 }, // 100 mm short of the top winder at 9850
      height: handrailHeight,
    });
    expect(rail!.startBase).toBeUndefined();
    expect(rail!.endBase).toBeUndefined(); // level on the landing floor
    expectSpindleRail(rail!);
    const landing = rearHall.rooms!.find((r) => r.id === "room-rear-hall")!;
    expect(contains(landing.outline, rail!.start)).toBe(true);
    expect(contains(landing.outline, rail!.end)).toBe(true);
  });

  it("stops at the top of the flight, leaving the top winder exit clear", () => {
    const [rail] = rails;
    const stair = storey("storey-basement").stairs!.find((s) => s.id === "stair-basement-rear-hall")!;
    const topWinder = stair.segments.at(-1)!;
    if (topWinder.kind !== "winder") throw new Error("the basement stair does not end in a top winder");
    expect(Math.min(...topWinder.outline.map((p) => p.x)) - rail!.end.x).toBe(mm(100));
  });
});

describe("Elmstead's attic-stair handrail", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const first = storey("storey-first-floor");
  const half = storey("storey-attic-half-landing");
  const attic = storey("storey-attic");
  const firstRailings = first.railings ?? [];
  const landingRailings = half.railings ?? [];
  const all = [...firstRailings, ...landingRailings];

  it("is a free-standing spindle handrail on the open spine side, with the lower flight on the first floor and the rest on the landing storey", () => {
    expect(firstRailings.map((r) => r.id)).toEqual(["railing-attic-stair-lower"]);
    expect(landingRailings.map((r) => r.id)).toEqual([
      "railing-attic-stair-landing-left",
      "railing-attic-stair-landing-end",
      "railing-attic-stair-transition",
      "railing-attic-stair-upper",
    ]);
    for (const rail of all) expectSpindleRail(rail);
  });

  it("climbs the spine line above the main rail, wraps the gap's end at the landing edge and reaches the attic floor", () => {
    const [lower] = firstRailings;
    expect(lower!.start).toEqual({ x: 6050, y: 7265 }); // 100 mm in from the flight's open edge
    expect(lower!.end).toEqual({ x: 8010, y: 7265 });
    expect([lower!.startBase, lower!.endBase]).toEqual([181, half.elevation - first.elevation]); // one riser, then the landing
    for (const rail of all) expect(rail.height).toBe(handrailHeight);
    const [left, end, transition, upper] = landingRailings;
    expect([left!.start, left!.end]).toEqual([lower!.end, { x: 8110, y: 7265 }]); // 100 mm on to the landing
    expect([end!.start, end!.end]).toEqual([left!.end, { x: 8110, y: 6890 }]); // round the gap's end
    expect([transition!.start, transition!.end]).toEqual([end!.end, { x: 8010, y: 6890 }]);
    expect([upper!.start, upper!.end]).toEqual([transition!.end, { x: 6050, y: 6890 }]); // the attic landing
    expect([upper!.startBase, upper!.endBase]).toEqual([181, attic.elevation - half.elevation]);
    expect(transition!.endBase).toBe(181);
    for (const r of [left!, end!]) expect([r.startBase, r.endBase]).toEqual([undefined, undefined]);
  });
});

describe("Elmstead's main half landing window", () => {
  it("has the owner's 1.2 × 2.1 m window, 450 mm off the landing, in the extension's rear wall, framed like the bedroom window", () => {
    const half = elmstead.storeys.find((s) => s.id === "storey-main-half-landing")!;
    const win = half.openings.filter(isWallOpening).find((o) => o.id === "window-main-half-landing");
    expect(win?.wallId).toBe("wall-extension-rear-main-half-landing");
    expect([win!.width, win!.height, win!.sillHeight]).toEqual([mm(1200), mm(2100), mm(450)]); // owner
    // owner: the same frame as the first-floor bedroom window
    const bedroom = elmstead.storeys
      .find((s) => s.id === "storey-first-floor")!
      .openings.filter(isWallOpening)
      .find((o) => o.id === "window-bedroom-first");
    expect(win!.componentId).toBe(bedroom!.componentId);
  });
});

describe("Elmstead's attic stair", () => {
  const storey = (id: string) => elmstead.storeys.find((s) => s.id === id)!;
  const first = storey("storey-first-floor");
  const half = storey("storey-attic-half-landing");
  const attic = storey("storey-attic");

  it("climbs the owner's 8 + 8 risers by a half landing inside the core", () => {
    expect(first.stairs?.[0]?.toStoreyId).toBe(half.id);
    expect(half.stairs?.[0]?.toStoreyId).toBe(attic.id);
    const lower = stairLevels(first.stairs![0]!, half.elevation - first.elevation);
    const upper = stairLevels(half.stairs![0]!, attic.elevation - half.elevation);
    expect([lower.totalRisers, upper.totalRisers]).toEqual([8, 8]); // owner
    expect(lower.riser).toBe(upper.riser);
    // The smaller half landing stays inside the core, under the attic's well.
    expect(Math.max(...half.slabs[0]!.outline.map((p) => p.x))).toBe(coreW);
  });

  it("has a wall at the back of the half landing, up to the extension roof's underside", () => {
    const back = half.walls.find((w) => w.id === "wall-attic-half-landing-back");
    expect(back).toBeDefined();
    expect([back!.start.x, back!.end.x]).toEqual([coreW, coreW]);
    expect([back!.start.y, back!.end.y]).toEqual([stairRightY, stairLeftY]);
    // It stops under the extension roof at its outer face, so it never pokes through the slope.
    const plane = half.roofs![0]!.planes[0]!;
    const outer = { x: back!.start.x + back!.thickness, y: back!.start.y };
    expect(back!.height!).toBe(Math.floor(undersideAt(plane, outer)));
    // The raised extension roof meets the main rear eaves, so the wall reaches just below them.
    const rearPlane = attic.roofs!.flatMap((r) => r.planes).find((p) => p.id === "roof-attic-rear")!;
    expect(half.elevation + back!.height!).toBeLessThan(attic.elevation + rearPlane.eavesHeight);
  });

  it("floors the reduced-height space behind the back wall, out to the extension walls", () => {
    const floor = half.slabs.find((s) => s.id === "slab-attic-half-landing-behind");
    expect(floor).toBeDefined();
    const xs = floor!.outline.map((p) => p.x);
    const ys = floor!.outline.map((p) => p.y);
    const extRear = half.walls.find((w) => w.id === "wall-extension-rear-attic-half-landing")!;
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([coreW, face(extRear, "west")]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([stairRightY, stairLeftY]);
    expect(floor!.elevationOffset).toBe(0);
  });
});

describe("Elmstead's front steps", () => {
  it("has the owner's four steps from the street to the front door", () => {
    const street = elmstead.storeys.find((s) => s.id === "storey-street");
    const ground = elmstead.storeys.find((s) => s.id === "storey-ground");
    if (!street || !ground) throw new Error("Elmstead needs the street and ground storeys");
    const flight = street.stairs?.[0]?.segments[0];
    if (!flight || flight.kind !== "flight") throw new Error("The front steps should be one flight");
    expect(flight.risers).toBe(4);
    expect(ground.elevation - street.elevation).toBe(mm(600));
  });
});

describe("Elmstead's railings", () => {
  const street = elmstead.storeys.find((s) => s.id === "storey-street")!;
  const ground = elmstead.storeys.find((s) => s.id === "storey-ground")!;
  const rail = (id: string) => street.railings?.find((r) => r.id === id);

  it("has two nosing-line step rails, a level front rail and a corner return", () => {
    expect(street.railings?.map((r) => r.id).sort()).toEqual([
      "railing-front-corner",
      "railing-front-facade-right",
      "railing-front-left",
      "railing-front-right",
    ]);
    for (const [id, y] of [
      ["railing-front-left", mm(8325)],
      ["railing-front-right", mm(6525)],
    ] as const) {
      const r = rail(id)!;
      expect(r.start).toEqual({ x: mm(-880), y });
      expect(r.end).toEqual({ x: mm(0), y });
      expect([r.startBase, r.endBase, r.height]).toEqual([mm(150), mm(600), mm(900)]);
      const g = railingGeometry(r);
      expect(g.run).toBe(880);
      expect(g.posts).toHaveLength(7);
      expect([g.posts[0]!.base, g.posts[0]!.top]).toEqual([150, 1050]);
      expect([g.posts.at(-1)!.base, g.posts.at(-1)!.top]).toEqual([600, 1500]);
    }
    const front = rail("railing-front-facade-right")!;
    expect(front.start).toEqual({ x: mm(-900), y: mm(6525) });
    expect(front.end).toEqual({ x: mm(-900), y: mm(900) });
    expect([front.startBase, front.endBase, front.height]).toEqual([undefined, undefined, mm(900)]);
    expect(railingGeometry(front).run).toBe(5625);
    expect(railingGeometry(front).posts).toHaveLength(37);
    expect(railingGeometry(front).rail.up.z).toBe(1); // level

    const corner = rail("railing-front-corner")!;
    expect(corner.start).toEqual({ x: mm(0), y: mm(0) });
    expect(corner.end).toEqual({ x: mm(-900), y: mm(0) });
    expect([corner.startBase, corner.endBase, corner.height]).toEqual([undefined, undefined, mm(900)]);
    expect(railingGeometry(corner).run).toBe(900);
    expect(railingGeometry(corner).posts).toHaveLength(7);
    expect(railingGeometry(corner).rail.up.z).toBe(1); // level
  });

  it("draws all four railings on the street plan, with ids when asked, but none on the ground plan", () => {
    const plan = renderPlan(elmstead, street, { ids: false });
    for (const id of [
      "railing-front-left",
      "railing-front-right",
      "railing-front-facade-right",
      "railing-front-corner",
    ]) {
      expect(plan).toContain(`class="railing" data-id="${id}"`);
    }
    expect(plan).toContain(`stroke="${C.railing}"`);
    expect(plan.indexOf("railing-front-facade-right")).toBeLessThan(plan.indexOf('class="stair"'));
    expect(renderPlan(elmstead, street, { ids: true })).toContain(">railing-front-facade-right<");
    expect(renderPlan(elmstead, ground, { ids: false })).not.toContain("railing-front");
  });
});

describe("Elmstead's basement", () => {
  it("projects the slab 900 mm beyond the front wall, out to the pavement edge", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const slab = basement.slabs.find((s) => s.id === "slab-basement")!;
    expect(Math.min(...slab.outline.map((p) => p.x))).toBe(mm(-900));
    expect(contains(slab.outline, { x: mm(-450), y: mm(1000) })).toBe(true); // out past the front wall
    expect(contains(slab.outline, { x: mm(-901), y: mm(1000) })).toBe(false);
    expect(Math.min(...slab.outline.map((p) => p.y))).toBe(mm(0)); // end-wall edge unchanged
    expect(Math.max(...slab.outline.map((p) => p.x))).toBe(extRearX); // still covers the extension
  });

  it("glazes the front, back and patio doors", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const opening = (id: string) => basement.openings.filter(isWallOpening).find((o) => o.id === id);
    expect(opening("door-hallway-basement")?.componentId).toBe("door-type-basement-front");
    expect(opening("door-back-basement")?.componentId).toBe("door-type-back");
    expect(opening("door-garden-left-basement")?.componentId).toBe("door-type-patio");
    expect(opening("door-garden-right-basement")?.componentId).toBe("door-type-patio");
    const designs = new Map((elmstead.components?.doors ?? []).map((c) => [c.id, c]));
    expect(designs.get("door-type-basement-front")?.glazing).toMatchObject({
      columns: [1, 1, 1],
      rows: [1],
      barWidth: mm(60),
      solidHeight: mm(900),
    });
    expect(designs.get("door-type-back")?.glazing).toMatchObject({
      columns: [1, 1],
      rows: [1],
      barWidth: mm(60),
      solidHeight: mm(900),
    });
    expect(designs.get("door-type-patio")?.glazing).toMatchObject({
      columns: [1],
      rows: [1],
      barWidth: mm(60),
    });
  });

  it("widens the patio pair to the owner's 1.7 m towards the extension", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const rear = basement.walls.find((w) => w.id === "wall-rear-basement")!;
    const doorAt = (id: string) => {
      const door = basement.openings.find((o) => o.id === id);
      if (door?.kind !== "door") throw new Error(`${id} is a door`);
      return door;
    };
    const right = doorAt("door-garden-right-basement"); // the south leaf, from the rear wall's start
    const left = doorAt("door-garden-left-basement");
    const planStart = (d: typeof right) => rear.start.y + d.offsetAlongWall;
    expect(right.width).toBe(mm(850));
    expect(left.width).toBe(mm(850));
    expect(planStart(left)).toBe(planStart(right) + right.width); // the leaves meet
    // 1.7 m in all, grown 200 mm on the extension side: the south edge keeps its position.
    expect(planStart(left) + left.width - planStart(right)).toBe(m(1.7));
    expect(planStart(right)).toBe(mm(2350));
  });

  it("makes the basement's front, back and patio doors PVC, and the rest wood", () => {
    const designs = new Map((elmstead.components?.doors ?? []).map((c) => [c.id, c]));
    expect(designs.get("door-type-basement-front")?.material).toBe("pvc");
    expect(designs.get("door-type-back")?.material).toBe("pvc");
    expect(designs.get("door-type-patio")?.material).toBe("pvc");
    expect(designs.get("door-type-front")?.material).toBeUndefined();
    expect(designs.get("door-type-internal")?.material).toBeUndefined();
  });
});

describe("Elmstead's basement external stair", () => {
  const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
  const street = elmstead.storeys.find((s) => s.id === "storey-street")!;
  const stair = basement.stairs?.find((s) => s.id === "stair-basement-external")!;

  it("climbs six steps to a 900 mm square top landing at the corner", () => {
    expect(stair.toStoreyId).toBe(street.id);
    expect(stair.segments.map((s) => s.kind)).toEqual(["flight", "landing"]);
    const [flight, landing] = stair.segments;
    if (flight?.kind !== "flight" || landing?.kind !== "landing")
      throw new Error("The external stair needs a flight and a top landing");
    expect(flight.risers).toBe(6);
    expect(flight.width).toBe(mm(900));
    expect(flight.start).toEqual({ x: mm(-450), y: mm(2400) });
    expect(flight.end).toEqual({ x: mm(-450), y: mm(900) });
    const footprint = flightFootprint(flight);
    expect(Math.min(...footprint.map((p) => p.x))).toBe(mm(-900)); // fills the external path
    expect(Math.max(...footprint.map((p) => p.x))).toBe(mm(0));
    expect(landing.outline).toEqual([
      { x: mm(-900), y: mm(0) },
      { x: mm(0), y: mm(0) },
      { x: mm(0), y: mm(900) },
      { x: mm(-900), y: mm(900) },
    ]);
    // The stair is solid (masonry), so the landing is a block down to the ground, not a 150 mm slab.
    expect(landing.thickness).toBeGreaterThan(mm(150));
  });

  it("derives seven risers and leaves the last rise from the landing to the street", () => {
    const levels = stairLevels(stair, street.elevation - basement.elevation);
    expect(levels.totalRisers).toBe(7);
    expect(levels.riser).toBeCloseTo(1950 / 7, 9);
    const [flight, landing] = levels.segments;
    if (flight?.kind !== "flight" || landing?.kind !== "landing")
      throw new Error("The external stair needs a flight and a top landing");
    expect(flight.run).toBe(1500);
    expect(flight.going).toBe(300);
    expect(flight.top).toBeCloseTo((1950 * 6) / 7, 9);
    expect(landing.level).toBeCloseTo((1950 * 6) / 7, 9);
    expect(street.elevation - basement.elevation - landing.level).toBeCloseTo(levels.riser, 9);
  });
});

describe("Elmstead's rear garden", () => {
  const garden = elmstead.storeys.find((s) => s.id === "storey-garden")!;
  const slab = garden.slabs.find((s) => s.id === "slab-rear-garden")!;
  const border = garden.slabs.find((s) => s.id === "slab-rear-garden-border")!;
  const borderSouth = garden.slabs.find((s) => s.id === "slab-rear-garden-border-south")!;
  const paving = garden.slabs.find((s) => s.id === "slab-rear-garden-paving")!;

  it("is an outdoor level of its own at -1200 mm, 1.2 m below the ground floor", () => {
    expect(garden.name).toBe("Rear garden");
    expect(garden.elevation).toBe(mm(-1200));
    expect(garden.walls.map((w) => w.id)).toEqual([
      "wall-garden-boundary",
      "wall-garden-rear-boundary",
      "wall-garden-party-fence",
      "wall-garden-shed-1-back",
      "wall-garden-shed-1-gate",
      "wall-garden-shed-1-front",
      "wall-garden-shed-1-house",
      "wall-garden-shed-2-south",
      "wall-garden-shed-2-east",
      "wall-garden-shed-2-north",
      "wall-garden-shed-2-west",
    ]);
    expect(garden.openings.map((o) => o.id)).toEqual(["gate-garden"]);
    expect(garden.rooms).toEqual([]);
    expect(garden.slabs.map((s) => s.id)).toEqual([
      "slab-rear-garden",
      "slab-rear-garden-border",
      "slab-rear-garden-border-south",
      "slab-rear-garden-paving",
    ]);
    expect(slab.material).toBe("grass");
    expect(slab.thickness).toBe(mm(100));
    expect(slab.elevationOffset).toBe(mm(0)); // the slab is the storey's floor
  });

  it("runs 14 m out from the patio, its border filling the wing to the extension's rear wall", () => {
    const corners = garden.slabs.flatMap((s) => s.outline);
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    expect(Math.min(...xs)).toBe(extRearX); // the wing's edge on the extension's rear wall
    expect(Math.max(...xs)).toBe(patioOuterX + mm(14000));
    expect(Math.min(...ys)).toBe(patioTaperY); // the plot boundary has drawn in by the garden's near edge
    expect(Math.max(...ys)).toBe(coreD);
    // The soil border fills the wing, taking the extension's width less its 300 mm setback, and the
    // lawn starts at the border's inner edge rather than at the patio's far edge.
    expect(border.outline).toContainEqual({ x: extRearX, y: coreD });
    expect(border.outline).toContainEqual({ x: extRearX, y: gardenWingEdgeY });
    expect(border.outline).toContainEqual({ x: patioOuterX, y: gardenWingEdgeY });
    expect(Math.min(...slab.outline.map((p) => p.x))).toBe(patioOuterX + mm(1500));
    expect(gardenWingEdgeY - extRightY).toBe(mm(300));
  });

  it("tapers from the house's rear corner to a 7.4 m rear boundary", () => {
    const rear = paving.outline.filter((p) => p.x === patioOuterX + mm(14000)).map((p) => p.y);
    expect(Math.max(...rear)).toBe(coreD);
    expect(Math.max(...rear) - Math.min(...rear)).toBe(mm(7400)); // the owner's ~7.4 m at the far end

    // The boundary runs from the house's rear corner across the patio, so the patio's edge leans
    // in with it instead of the taper starting at the garden.
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const patio = basement.slabs.find((s) => s.id === "slab-basement-patio")!;
    expect(patio.outline).toContainEqual({ x: coreW, y: mm(0) });
    expect(patio.outline).toContainEqual({ x: patioOuterX, y: patioTaperY });
    expect(borderSouth.outline).toContainEqual({ x: patioOuterX, y: patioTaperY });
  });

  it("paves the garden's rear end about 5 m deep and a step above the lawn", () => {
    expect(paving.material).toBe("paving");
    expect(paving.thickness).toBe(mm(200)); // the build-up down to the garden's level
    expect(paving.elevationOffset).toBe(mm(200)); // about 200 mm above the lawn
    expect(garden.elevation + paving.elevationOffset).toBe(mm(-1000)); // the paved surface
    // Its underside sits on the garden's level, so it reads as a solid platform, not a floating slab.
    expect(garden.elevation + paving.elevationOffset - paving.thickness).toBe(garden.elevation);
    const farX = patioOuterX + mm(14000);
    const nearX = farX - mm(5000); // the owner's about 5 m deep
    const xs = paving.outline.map((p) => p.x);
    expect(Math.min(...xs)).toBe(nearX);
    expect(Math.max(...xs)).toBe(farX);
    // At the garden's far edge it spans the garden's full width there, boundary to party line.
    const far = paving.outline.filter((p) => p.x === farX).map((p) => p.y);
    expect(Math.max(...far)).toBe(coreD);
    expect(Math.max(...far) - Math.min(...far)).toBe(mm(7400));
    // Its near edge is the lawn's far edge between the side borders, so the slabs tile the garden:
    // the paving's corners meet the borders, and the lawn spans between their inner edges.
    const near = paving.outline.filter((p) => p.x === nearX);
    expect(near).toHaveLength(2);
    for (const point of near) expect([...border.outline, ...borderSouth.outline]).toContainEqual(point);
    const nearYs = near.map((p) => p.y).sort((a, b) => a - b);
    expect(
      slab.outline
        .filter((p) => p.x === nearX)
        .map((p) => p.y)
        .sort((a, b) => a - b),
    ).toEqual([nearYs[0]! + mm(800), nearYs[1]! - mm(800)]);
  });

  it("stands two thin-walled sheds on the paving, the small one leaning against the end-wall boundary", () => {
    // The owner has sheds on the paving (11 December 2026): a 4 m x 3 m shed, its long side along
    // the rear boundary wall, in the party-fence corner 400 mm from the rear wall and the fence,
    // and a 2 m x 1 m shed leaning against the tapered end-wall boundary beside the gate.
    const rear = garden.walls.find((w) => w.id === "wall-garden-rear-boundary")!;
    const fence = garden.walls.find((w) => w.id === "wall-garden-party-fence")!;
    const boundary = garden.walls.find((w) => w.id === "wall-garden-boundary")!;
    const farX = patioOuterX + mm(14000);
    const rearInX = mm(farX - rear.thickness);

    const shed = (n: number) => garden.walls.filter((w) => w.id.startsWith(`wall-garden-shed-${n}-`));
    expect(shed(1).map((w) => w.id)).toEqual([
      "wall-garden-shed-1-back",
      "wall-garden-shed-1-gate",
      "wall-garden-shed-1-front",
      "wall-garden-shed-1-house",
    ]);
    expect(shed(2).map((w) => w.id)).toEqual([
      "wall-garden-shed-2-south",
      "wall-garden-shed-2-east",
      "wall-garden-shed-2-north",
      "wall-garden-shed-2-west",
    ]);
    for (const n of [1, 2]) for (const wall of shed(n)) expect(wall.thickness).toBe(mm(50)); // ordinary thin walls
    // The small shed's walls are flat at the eaves; the large shed's gable walls rise to its ridge.
    for (const wall of shed(1)) expect(wallHeight(wall)).toBe(mm(2200)); // 2 m clear above the paving
    for (const wall of shed(2))
      expect(wallHeight(wall)).toBe(wall.id.endsWith("-south") || wall.id.endsWith("-north") ? mm(2650) : mm(2200));

    // The small shed (1): set square to the tapered boundary, 2 m along it and 1 m out, its back
    // 25 mm off the wall's inner face, and its gate-side end at the gate's near jamb.
    const boundaryLength = Math.hypot(boundary.end.x - boundary.start.x, boundary.end.y - boundary.start.y);
    const ux = (boundary.end.x - boundary.start.x) / boundaryLength;
    const uy = (boundary.end.y - boundary.start.y) / boundaryLength;
    const along = (p: Pt) => (p.x - boundary.start.x) * ux + (p.y - boundary.start.y) * uy;
    const inside = (p: Pt) => (p.x - boundary.start.x) * -uy + (p.y - boundary.start.y) * ux;
    const length = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
    const small = shed(1);
    const gate = garden.openings.filter(isWallOpening).find((o) => o.id === "gate-garden")!;
    expect(Math.round(length(small[0]!.start, small[0]!.end))).toBe(2000); // the owner's 2 m
    expect(Math.round(length(small[1]!.start, small[1]!.end))).toBe(1000); // the owner's 1 m
    expect(Math.round(inside(small[0]!.start))).toBe(525); // the wall's 500 mm plus a 25 mm gap
    expect(Math.round(inside(small[2]!.start))).toBe(1525); // 1 m out from its back face
    expect(Math.round(along(small[0]!.end))).toBe(gate.offsetAlongWall); // against the gate's near jamb

    // The large shed (2) in the party-fence corner: 3 m out, 4 m along the rear wall, 400 mm from
    // the rear boundary wall and the party fence (the owner's spacing).
    const large = shed(2);
    const partyBackX = mm(rearInX - mm(400));
    const partyFrontX = mm(partyBackX - mm(3000));
    const partyInY = coreD - fence.thickness;
    const partyNorthY = partyInY - mm(400);
    const partySouthY = partyNorthY - mm(4000);
    expect(face(large[1]!, "east")).toBe(partyBackX);
    expect(face(large[3]!, "west")).toBe(partyFrontX);
    expect(face(large[2]!, "north")).toBe(partyNorthY);
    expect(face(large[0]!, "south")).toBe(partySouthY);
    expect(partyNorthY + mm(50)).toBeLessThan(partyInY); // the roof overhang stays clear of the fence
    const smallMaxY = Math.max(...small.flatMap((w) => [w.start.y, w.end.y]));
    expect(partySouthY - smallMaxY).toBeGreaterThan(mm(0)); // no overlap

    // The large shed's short walls are its gable ends: their tops rise from the eaves to the ridge
    // over mid-depth, and the long walls sit at the eaves.
    for (const wall of large.filter((w) => w.id.endsWith("-south") || w.id.endsWith("-north"))) {
      expect(wall.height).toBeUndefined();
      expect(wall.profile).toEqual([
        { along: mm(0), up: mm(2200) },
        { along: mm(1500), up: mm(2650) },
        { along: mm(3000), up: mm(2200) },
      ]);
    }
    for (const wall of large.filter((w) => w.id.endsWith("-east") || w.id.endsWith("-west")))
      expect(wall.profile).toBeUndefined();

    // The small shed's roof is flat and sits on its wall tops.
    expect(garden.roofs!.map((r) => r.id)).toEqual(["roof-garden-shed-1", "roof-garden-shed-2"]);
    const smallRoof = garden.roofs!.find((r) => r.id === "roof-garden-shed-1")!.planes[0]!;
    expect(smallRoof.pitch).toBe(0);
    expect(smallRoof.eavesHeight).toBe(mm(2200));
    expect(smallRoof.thickness).toBe(mm(50));
    expect(garden.elevation + smallRoof.eavesHeight).toBe(garden.elevation + paving.elevationOffset + m(2));
    // It stops flush at the wall and the gate end, overhanging the front and the house side.
    const roofAlongs = smallRoof.outline.map(along);
    const roofInsides = smallRoof.outline.map(inside);
    expect(Math.round(Math.max(...roofAlongs))).toBe(gate.offsetAlongWall);
    expect(Math.round(Math.min(...roofAlongs))).toBe(gate.offsetAlongWall - 2050);
    expect(Math.round(Math.min(...roofInsides))).toBe(525);
    expect(Math.round(Math.max(...roofInsides))).toBe(1575);

    // The large shed's roof is pitched to a ridge over mid-depth: one plane from each long wall's
    // eaves, the two meeting along the ridge, both overhanging the eaves and gable ends by 50 mm.
    const largeRoof = garden.roofs!.find((r) => r.id === "roof-garden-shed-2")!;
    expect(largeRoof.planes.map((p) => p.id)).toEqual(["roof-garden-shed-2-front", "roof-garden-shed-2-back"]);
    for (const plane of largeRoof.planes) {
      expect(plane.eavesHeight).toBe(mm(2200));
      expect(plane.thickness).toBe(mm(50));
      expect(plane.pitch).toBeGreaterThan(0);
    }
    expect(largeRoof.planes[0]!.pitch).toBe(largeRoof.planes[1]!.pitch);
    const roofXs = largeRoof.planes.flatMap((p) => p.outline.map((q) => q.x));
    const roofYs = largeRoof.planes.flatMap((p) => p.outline.map((q) => q.y));
    expect(Math.min(...roofXs)).toBe(partyFrontX - mm(50));
    expect(Math.max(...roofXs)).toBe(partyBackX + mm(50));
    expect(Math.min(...roofYs)).toBe(partySouthY - mm(50));
    expect(Math.max(...roofYs)).toBe(partyNorthY + mm(50));
    const ridgeX = (partyFrontX + partyBackX) / 2;
    for (const plane of largeRoof.planes) expect(plane.outline.map((q) => q.x)).toContain(ridgeX);

    // Both stand wholly on the paving.
    expect(partyFrontX).toBeGreaterThan(farX - mm(5000)); // inside the paving's 5 m depth
    expect(Math.min(...small.flatMap((w) => [w.start.x, w.end.x]))).toBeGreaterThan(farX - mm(5000));
  });

  it("climbs from the patio to the garden opposite the patio doors", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const steps = basement.stairs!.find((s) => s.id === "stair-patio-garden")!;
    expect(steps.toStoreyId).toBe("storey-garden");
    const flight = steps.segments[0]!;
    if (flight.kind !== "flight") throw new Error("the garden steps are one flight");

    // The patio doors' plan span: the two leaves meet in the middle, and the flight matches their
    // outer edges, so the steps face the pair across the paving.
    const rear = basement.walls.find((w) => w.id === "wall-rear-basement")!;
    const doorPlanY = (id: string) => {
      const door = basement.openings.find((o) => o.id === id);
      if (door?.kind !== "door") throw new Error(`${id} is a door`);
      const start = rear.start.y + door.offsetAlongWall; // the rear wall runs plan south to north
      return [start, start + door.width] as const;
    };
    const [rightSouth, rightNorth] = doorPlanY("door-garden-right-basement");
    const [leftSouth, leftNorth] = doorPlanY("door-garden-left-basement");
    expect(leftSouth).toBe(rightNorth); // the leaves meet
    expect(flight.start.y - flight.width / 2).toBe(rightSouth);
    expect(flight.start.y + flight.width / 2).toBe(leftNorth);

    // From the paving at the retaining wall's patio face to about 1.5 m into the garden.
    expect(flight.start.x).toBe(patioOuterX - mm(175));
    expect(flight.end.x).toBe(patioOuterX + mm(1500));
    expect(flight.risers).toBe(5); // the owner's count: five rises, all told
    expect(stairLevels(steps, garden.elevation - basement.elevation).riser).toBeCloseTo(1350 / 5, 9);
  });

  it("returns the garden-side retaining wall around the steps instead of opening it", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const steps = basement.stairs!.find((s) => s.id === "stair-patio-garden")!;
    const flight = steps.segments[0]!;
    if (flight.kind !== "flight") throw new Error("the garden steps are one flight");
    const south = flight.start.y - flight.width / 2;
    const north = flight.start.y + flight.width / 2;
    const wallAt = (id: string) => basement.walls.find((w) => w.id === id)!;
    const main = wallAt("wall-patio-retaining-garden");

    // The patio-side wall stops at the flight's edges; its two runs flank the gap the steps pass.
    expect(wallAt("wall-patio-retaining-garden-south").end).toEqual({ x: patioOuterX, y: south });
    expect(main.start).toEqual({ x: patioOuterX, y: north });
    // No wall opening cuts it: the wall itself returns around the well.
    expect(basement.openings.some((o) => isWallOpening(o) && o.wallId.startsWith("wall-patio-retaining-"))).toBe(false);

    // The wall returns along both sides of the flight, its body in the lawn, its top at the garden.
    const cheekSouth = wallAt("wall-patio-retaining-steps-south");
    const cheekNorth = wallAt("wall-patio-retaining-steps-north");
    expect(cheekSouth.start).toEqual({ x: patioOuterX, y: south });
    expect(cheekSouth.end).toEqual({ x: flight.end.x, y: south });
    expect(cheekNorth.start).toEqual({ x: patioOuterX, y: north });
    expect(cheekNorth.end).toEqual({ x: flight.end.x, y: north });
    expect(cheekSouth.justification).toBe("right"); // body south, in the lawn outside the flight
    expect(cheekNorth.justification).toBe("left"); // body north
    for (const cheek of [cheekSouth, cheekNorth]) {
      expect(cheek.thickness).toBe(main.thickness);
      expect(garden.elevation).toBe(basement.elevation + wallHeight(cheek)); // top flush with the lawn
    }
  });

  it("keeps the lawn clear of the steps' well", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const steps = basement.stairs!.find((s) => s.id === "stair-patio-garden")!;
    const flight = steps.segments[0]!;
    if (flight.kind !== "flight") throw new Error("the garden steps are one flight");
    // The borders take the whole west edge, so the lawn starts at the border's inner edge, clear of
    // the well and the cheek walls.
    const innerX = add(patioOuterX, mm(1500));
    expect(slab.outline.filter((p) => p.x < innerX)).toEqual([]);
    expect(slab.outline).toContainEqual({
      x: innerX,
      y: plotBoundaryY(innerX, add(patioOuterX, mm(14000))) + mm(800),
    });
    expect(slab.outline).toContainEqual({ x: innerX, y: coreD - mm(800) });
    expect(contains(slab.outline, { x: flight.start.x, y: flight.start.y })).toBe(false);
    expect(contains(slab.outline, { x: patioOuterX + mm(750), y: flight.start.y })).toBe(false);
  });

  it("fills the borders with soil, 1.5 m beside the steps and 800 mm down both sides", () => {
    // The owner's borders (11 December 2026): 1.5 m beside the stairs, 800 mm down both sides of
    // the lawn's full length, and the whole width of the area by the extension.
    for (const soil of [border, borderSouth]) {
      expect(soil.material).toBe("soil");
      expect(soil.thickness).toBe(slab.thickness); // tiling with the lawn at the same level
      expect(soil.elevationOffset).toBe(mm(0));
    }

    const innerX = add(patioOuterX, mm(1500));
    const farX = add(patioOuterX, mm(14000));
    const pavingX = add(patioOuterX, mm(9000)); // the 14 m garden less the 5 m paving
    const taperY = plotBoundaryY(innerX, farX);
    const pavingY = plotBoundaryY(pavingX, farX);
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const cheekSouth = basement.walls.find((w) => w.id === "wall-patio-retaining-steps-south")!;
    const cheekNorth = basement.walls.find((w) => w.id === "wall-patio-retaining-steps-north")!;
    const south = cheekSouth.start.y - cheekSouth.thickness;
    const north = cheekNorth.start.y + cheekNorth.thickness;

    // The south border: the 1.5 m strip by the steps, then 800 mm along the tapered side to the
    // paving's near edge.
    expect(borderSouth.outline).toEqual([
      { x: patioOuterX, y: patioTaperY },
      { x: pavingX, y: pavingY },
      { x: pavingX, y: pavingY + mm(800) },
      { x: innerX, y: taperY + mm(800) },
      { x: innerX, y: south },
      { x: patioOuterX, y: south },
    ]);

    // The north border: the 1.5 m strip by the steps, 800 mm along the party side to the paving,
    // and the whole wing to the extension's rear wall.
    expect(border.outline).toEqual([
      { x: patioOuterX, y: north },
      { x: innerX, y: north },
      { x: innerX, y: coreD - mm(800) },
      { x: pavingX, y: coreD - mm(800) },
      { x: pavingX, y: coreD },
      { x: extRearX, y: coreD },
      { x: extRearX, y: gardenWingEdgeY },
      { x: patioOuterX, y: gardenWingEdgeY },
    ]);

    // The lawn fills exactly between the borders and the paving.
    expect(slab.outline).toEqual([
      { x: innerX, y: taperY + mm(800) },
      { x: pavingX, y: pavingY + mm(800) },
      { x: pavingX, y: coreD - mm(800) },
      { x: innerX, y: coreD - mm(800) },
    ]);
  });

  it("runs over the patio's end wall from the house's rear corner to the garden's far corner", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const patioWall = basement.walls.find((w) => w.id === "wall-patio-retaining-end")!;
    const boundary = garden.walls.find((w) => w.id === "wall-garden-boundary")!;
    expect(boundary.start).toEqual(patioWall.start); // both begin at the house's rear corner
    expect(boundary.end).toEqual({ x: patioOuterX + mm(14000), y: coreD - mm(7400) }); // the garden's far corner
    expect(boundary.thickness).toBe(patioWall.thickness);
    // The patio wall stops at the garden's level; the garden wall carries the boundary on above it.
    expect(basement.elevation + wallHeight(patioWall)).toBe(garden.elevation);
    expect(garden.elevation + wallHeight(boundary)).toBe(mm(1500)); // 2.1 m above the outside ground
  });

  it("turns the garden's far corner and runs the rear boundary to the party line", () => {
    const boundary = garden.walls.find((w) => w.id === "wall-garden-boundary")!;
    const rear = garden.walls.find((w) => w.id === "wall-garden-rear-boundary")!;
    expect(rear.start).toEqual(boundary.end); // both meet at the garden's far corner
    expect(rear.end).toEqual({ x: patioOuterX + mm(14000), y: coreD }); // the party boundary
    expect(rear.thickness).toBe(boundary.thickness);
    expect(garden.elevation + wallHeight(rear)).toBe(mm(1500)); // the same top as the end-wall-side run
  });

  it("opens a small gate in the end-wall-side boundary near the garden's rear corner", () => {
    const boundary = garden.walls.find((w) => w.id === "wall-garden-boundary")!;
    const gate = garden.openings.filter(isWallOpening).find((o) => o.id === "gate-garden")!;
    expect(gate).toMatchObject({
      kind: "door",
      doorway: true, // the opening only, with no leaf, frame or swing
      wallId: "wall-garden-boundary",
      width: mm(900),
      height: wallHeight(boundary), // the wall's full height
      sillHeight: mm(0),
    });
    // It starts at the garden's level and leaves a short pier at the rear corner. The model floors
    // the wall's length to whole mm, so the pier is measured against the floored length.
    expect(gate.offsetAlongWall + gate.width).toBe(mm(Math.floor(wallLength(boundary)) - 300));
  });

  it("runs a thin fence along the party garden boundary", () => {
    const fence = garden.walls.find((w) => w.id === "wall-garden-party-fence")!;
    expect(fence.start).toEqual({ x: extRearX, y: coreD }); // from the extension's rear corner
    expect(fence.end).toEqual({ x: patioOuterX + mm(14000), y: coreD }); // to the garden's far corner
    expect(fence.thickness).toBe(mm(50)); // a close-board fence, modelled as a thin wall; provisional
    expect(fence.justification).toBe("right"); // its face on the party line, body inside the plot
    expect(garden.elevation + wallHeight(fence)).toBe(mm(600)); // 1.8 m above the garden
  });

  it("leaves the paving to wrap the extension's rear corner by the wing's setback", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const patio = basement.slabs.find((s) => s.id === "slab-basement-patio")!;
    expect(Math.max(...patio.outline.map((p) => p.y))).toBe(gardenWingEdgeY);
    expect(Math.max(...patio.outline.map((p) => p.x))).toBe(patioOuterX);
  });

  it("retains the ground around the patio with walls to the garden and the ground", () => {
    const basement = elmstead.storeys.find((s) => s.id === "storey-basement")!;
    const retaining = basement.walls.filter((w) => w.id.startsWith("wall-patio-retaining-"));
    expect(retaining.map((w) => w.id)).toEqual([
      "wall-patio-retaining-end",
      "wall-patio-retaining-garden-south",
      "wall-patio-retaining-steps-south",
      "wall-patio-retaining-steps-north",
      "wall-patio-retaining-garden",
      "wall-patio-retaining-wing",
    ]);
    const top = (id: string) => basement.elevation + wallHeight(retaining.find((w) => w.id === id)!);
    for (const wall of retaining) expect(top(wall.id)).toBe(mm(-1200)); // the garden's level
    expect(retaining.find((w) => w.id === "wall-patio-retaining-end")!.thickness).toBe(mm(500));
  });

  it("sits below the building's ground level, so the derived ground is cut over it", () => {
    expect(garden.elevation).toBeLessThan(elmstead.building.groundLevel!);
  });
});

describe("Elmstead's external works", () => {
  it("passes the model checks", () => {
    expect(checkModel(elmstead)).toEqual([]);
  });

  it("renders the street plan with the front steps and no ground fill", () => {
    const street = elmstead.storeys.find((s) => s.id === "storey-street");
    if (!street) throw new Error("Elmstead needs the street storey");
    const plan = renderPlan(elmstead, street, { ids: false });
    expect(plan).toContain('class="stair-flight" data-id="stair-flight-front"');
    expect(plan).not.toContain(`fill="${C.ground}"`);
    expect(renderFloor(street).svg).not.toContain(`fill="${C.ground}"`);
  });

  it("is a storey of its own with no ground slab: the ground is the building's ground level", () => {
    const street = elmstead.storeys.find((s) => s.id === "storey-street")!;
    expect(street.slabs).toEqual([]);
    expect(street.railings!.length).toBeGreaterThan(0);
    expect(elmstead.building.groundLevel).toBe(street.elevation);
  });
});

describe("Elmstead's attic roof", () => {
  const attic = elmstead.storeys.find((s) => s.id === "storey-attic")!;
  const roof = attic.roofs![0]!;

  it("is a gable of two planes meeting at the ridge, with no check issues", () => {
    expect(roof.planes.map((p) => p.id)).toEqual(["roof-attic-front", "roof-attic-rear"]);
    expect(sharedEdges(roof)).toHaveLength(1);
    const { a, b } = sharedEdges(roof)[0]!;
    for (const p of roof.planes) for (const q of [a, b]) expect(undersideAt(p, q)).toBeCloseTo(3700, 6);
    expect(checkModel(elmstead).filter((i) => i.id?.startsWith("roof-"))).toEqual([]);
  });

  it("lays each plane's underside along the gable walls' top edges", () => {
    const returnLength = wallLength(attic.walls.find((w) => w.id === "wall-return-end-attic")!);
    for (const w of attic.walls.filter((w) => w.id === "wall-party-attic" || w.id === "wall-end-attic")) {
      for (let along = 0; along <= wallLength(w); along += 500) {
        const at = wallPoint(w, along, 0);
        const plane = roof.planes.find((p) => (at.x <= 4512 ? p.id.endsWith("front") : p.id.endsWith("rear")))!;
        // At the front, the parapet's return stands above the underside, up through the roof.
        if (at.x < returnLength) {
          expect(wallTopAt(w, along), `${w.id} at ${along}`).toBeGreaterThanOrEqual(undersideAt(plane, at) - 1e-6);
          continue;
        }
        // Within the roof check's 1 mm: the gable's whole-millimetre points cannot all lie on the slope.
        expect(Math.abs(undersideAt(plane, at) - wallTopAt(w, along)), `${w.id} at ${along}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("stops every attic partition at the 2.4 m ceiling or the roof underside, whichever is lower", () => {
    const outer = new Set(["wall-party-attic", "wall-end-attic", "wall-front-attic", "wall-return-end-attic"]);
    const dormers = attic.dormers ?? [];
    expect(dormers.map((d) => d.id)).toEqual(["dormer-front-attic", "dormer-rear-attic"]);
    // The wall into the front dormer stands at the ceiling under the dormer roof, as far as its back,
    // then drops through the host roof's cut edge, which runs back to `undersideX`.
    const inDormer = (w: { id: string }, x: number) =>
      w.id === "wall-small-room-right-attic" && x <= frontDormerBack.undersideX;
    const partitions = attic.walls.filter((w) => !outer.has(w.id));
    expect(partitions.length).toBeGreaterThan(0);
    for (const w of partitions) {
      const { left, right } = faceOffsets(w);
      for (let along = 0; along <= wallLength(w); along += 250) {
        for (const across of [left, right]) {
          const at = wallPoint(w, along, across);
          const plane = roof.planes.find((p) => (at.x <= 4512 ? p.id.endsWith("front") : p.id.endsWith("rear")))!;
          const limit = inDormer(w, at.x) ? 2400 : Math.min(2400, Math.max(0, undersideAt(plane, at)));
          expect(wallTopAt(w, along), `${w.id} at ${along}`).toBeLessThanOrEqual(limit + 1);
        }
      }
    }
  });

  it("stands the knee walls at the owner's 900 mm, the dormers' front walls in line", () => {
    const knees = attic.walls.filter((w) => w.id.startsWith("wall-knee-"));
    expect(knees).toHaveLength(4);
    for (const w of knees) expect(Math.abs((w.height ?? 0) - 900), w.id).toBeLessThanOrEqual(1);
    for (const [side, x] of [
      ["front", knees[0]!.start.x],
      ["rear", knees[2]!.start.x],
    ] as const) {
      const d = (attic.dormers ?? []).find((d) => d.id === `dormer-${side}-attic`)!;
      const plane = roof.planes.find((p) => p.id === d.roofPlaneId)!;
      const p = (plane.pitch * Math.PI) / 180;
      const fromEaves = d.offsetUpSlope * Math.cos(p) - plane.thickness * Math.sin(p);
      // The front eaves line is the parapet's 450 mm inner face; the rear's the core's rear edge.
      expect(Math.abs(fromEaves - (side === "front" ? x - 450 : 9025 - x)), side).toBeLessThanOrEqual(1);
    }
  });

  it("keeps every attic door clear of the walls that meet its wall, either face", () => {
    // Every attic wall runs square to the axes, so each body is a plan box.
    const box = (w: (typeof attic.walls)[number], from: number, to: number) => {
      const { left, right } = faceOffsets(w);
      const [a, b] = [wallPoint(w, from, left), wallPoint(w, to, right)];
      return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
    };
    const doors = attic.openings.filter(isWallOpening).filter((o) => o.kind === "door");
    // Four internal doors, and the doorway the front parapet gutter drains through, which has to
    // stay clear of the parapet's party-side return.
    expect(doors).toHaveLength(5);
    for (const d of doors) {
      const host = attic.walls.find((w) => w.id === d.wallId)!;
      const door = box(host, d.offsetAlongWall, d.offsetAlongWall + d.width);
      for (const w of attic.walls.filter((w) => w.id !== host.id)) {
        const body = box(w, 0, wallLength(w));
        const across = Math.min(door.x1, body.x1) - Math.max(door.x0, body.x0);
        const along = Math.min(door.y1, body.y1) - Math.max(door.y0, body.y0);
        // A wall that only touches the door's face still stands in the doorway, so touching counts.
        const touches = across > -1 && along > 1;
        // A hole above the floor only runs into a wall that stands up to its sill there.
        const sill = d.sillHeight ?? 0;
        const tall =
          sill === 0 ||
          Array.from({ length: Math.ceil(wallLength(w) / 25) + 1 }, (_, i) => i * 25).some((at) => {
            const p = wallPoint(w, Math.min(at, wallLength(w)), 0);
            return (
              p.x >= door.x0 - 1 &&
              p.x <= door.x1 + 1 &&
              p.y >= door.y0 - 1 &&
              p.y <= door.y1 + 1 &&
              wallTopAt(w, Math.min(at, wallLength(w))) > sill
            );
          });
        expect(touches && tall, `${d.id} runs into ${w.id}`).toBe(false);
      }
    }
  });

  it("stays off the attic plan", () => {
    const plan = renderPlan(elmstead, attic, { ids: true });
    expect(plan).not.toContain("roof");
  });
});

describe("Elmstead's attic roof windows", () => {
  const attic = elmstead.storeys.find((s) => s.id === "storey-attic")!;
  const planes = attic.roofs![0]!.planes;
  const footprint = (id: string) => {
    const w = attic.openings.find((o) => o.id === id);
    if (w?.kind !== "roofWindow") throw new Error(`Elmstead's attic has no roof window ${id}`);
    const plane = planes.find((p) => p.id === w.roofPlaneId)!;
    return { w, plane, points: roofWindowFootprint(plane, w) };
  };
  const bounds = (points: { x: number; y: number }[]) => ({
    x: [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))],
    y: [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))],
  });

  it("puts a Velux in the front slope, centred in the shower room", () => {
    const { w, plane, points } = footprint("roof-window-shower-attic");
    expect(plane.id).toBe("roof-attic-front");
    expect([w.width, w.height]).toEqual([780, 980]);
    const b = bounds(points);
    expect((b.x[0]! + b.x[1]!) / 2).toBeCloseTo(2474, -1); // centred front to back (knee wall to landing)
    expect((b.y[0]! + b.y[1]!) / 2).toBeCloseTo(7000, 0); // centred across the room (5925 to 8075)
  });

  it("puts a Velux in the rear slope over the attic stair well", () => {
    const { w, plane, points } = footprint("roof-window-stair-attic");
    expect(plane.id).toBe("roof-attic-rear");
    expect([w.width, w.height]).toEqual([780, 980]);
    const b = bounds(points);
    expect(b.x[0]).toBeGreaterThanOrEqual(stairArrivalX);
    expect(b.x[1]).toBeLessThanOrEqual(coreW);
    expect(b.y[0]).toBeGreaterThanOrEqual(stairRightY);
    expect(b.y[1]).toBeLessThanOrEqual(stairLeftY);
  });
});
