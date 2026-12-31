/**
 * No 6: the house after No 5 - Bay House on Elmstead's terrace, as a model of its own that Elmstead refers to as grey context, faded
 * out (openspec change elm-103-fade-out-terrace). It is only there to say the terrace carries on: a plain massing of one more house, with no
 * openings, extension, dormers or chimney, and a plain lawn for a garden (see below). Elmstead refers to it with a `fade` over its whole frontage, so it goes from as solid
 * as No 5 at the party wall between them to nothing at its far end, and its detail would not be seen.
 *
 * INDICATIVE, NOT MEASURED: nothing about it is known, so it is the terrace's shell (./terrace/shell.ts) as it is for Nos 2 to 5:
 * - the same outline and frontage (about 7.4 m, owner) and Elmstead's levels, from the street up to the attic floor in one storey of walls;
 * - the same gabled party and end walls, front parapet and roof, with Elmstead's ridge, eaves and pitches;
 * - a plain lawn behind the house, as far as the other gardens go (Elmstead's garden's outer edge): so No 5's garden does not end in a hard edge where this house
 *   begins, but carries on and fades out with it. It is at street level, in the ground's plane, as a fading model's floor slabs are, with no wall or fence.
 *
 * Its origin is its outside south-west corner, on the party wall's outer face with No 5, so Elmstead places it one frontage past No 5's
 * origin: (0, 8425 + 4 x 7425).
 */
import {
  defineBuilding,
  rectWalls,
  roof,
  slab,
  sub,
  pt,
  mm,
  wall,
  type Storey,
} from "../../../../src/backend/model/index.js";
import { gardenOuterX } from "../../garden.js";
import { terraceShell } from "../terrace/shell.js";

const s = terraceShell("no6");
const { n, W, D, wallT, frontT, footprint, streetLevel, atticFloor, ridgeX, frontEaves, rearEaves, ridgeHeight } = s;

/** The front parapet's height above the attic floor, as the other houses'. */
const parapetHeight = mm(1000);

/** A gable's top edge in (along from the front, up). */
const gableProfile = [
  { along: mm(0), up: frontEaves },
  { along: frontT, up: frontEaves },
  { along: ridgeX, up: ridgeHeight },
  { along: W, up: rearEaves },
];

/** Every storey below the attic in one: the walls stand from the street, which is the ground, to the attic floor. */
const walls = rectWalls(`wall-${n}-massing`, pt(mm(0), mm(0)), W, D, {
  thickness: wallT,
  height: mm(atticFloor - streetLevel),
});

const massing: Storey = {
  id: `storey-${n}-massing`,
  name: "Massing",
  elevation: streetLevel,
  walls: Object.values(walls),
  openings: [],
  slabs: [],
  rooms: [],
};

/** The garden: one plain lawn from the house's rear wall to the end of the gardens. */
const lawn: Storey = {
  id: `storey-${n}-garden`,
  name: "Garden",
  elevation: streetLevel,
  walls: [],
  openings: [],
  slabs: [
    slab(`slab-${n}-garden`, [pt(W, mm(0)), pt(gardenOuterX, mm(0)), pt(gardenOuterX, D), pt(W, D)], {
      thickness: mm(100),
      material: "grass",
      name: "Garden",
    }),
  ],
  rooms: [],
};

const attic: Storey = {
  id: `storey-${n}-attic`,
  name: "Attic",
  elevation: atticFloor,
  walls: [
    wall(`wall-${n}-attic-rear`, pt(W, wallT), pt(W, sub(D, wallT)), {
      thickness: wallT,
      height: rearEaves,
      justification: "left",
    }),
    wall(`wall-${n}-attic-south`, pt(mm(0), mm(0)), pt(W, mm(0)), {
      thickness: wallT,
      justification: "left",
      profile: gableProfile,
    }),
    wall(`wall-${n}-attic-north`, pt(W, D), pt(mm(0), D), {
      thickness: wallT,
      justification: "left",
      profile: gableProfile.map((p) => ({ ...p, along: mm(W - p.along) })).reverse(),
    }),
    wall(`wall-${n}-attic-front`, pt(mm(0), D), pt(mm(0), mm(0)), {
      thickness: frontT,
      height: parapetHeight,
      justification: "left",
    }),
  ],
  openings: [],
  slabs: [slab(`slab-${n}-attic`, footprint, { thickness: mm(200) })],
  rooms: [],
  roofs: [roof(`roof-${n}`, [s.frontPlane, s.rearPlane], { name: "Main roof" })],
};

export default defineBuilding({
  project: { id: `project-elmstead-${n}`, name: "No 6 (placeholder)" },
  site: { id: `site-elmstead-${n}`, name: "No 6 site" },
  building: { id: `building-elmstead-${n}`, name: "No 6 (placeholder)", groundLevel: streetLevel },
  components: { doors: [], windows: [] },
  storeys: [massing, lawn, attic],
});
