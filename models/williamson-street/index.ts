/**
 * Williamson Street. A two-storey, three-bedroom mid-terrace town house in Pembroke, with a
 * single-storey kitchen outrigger at the rear. Traced from the agent's listing: room sizes from the
 * description, layout from its floorplan, openings from its photos (see shared.ts for which
 * numbers are provisional and which are estimates).
 *
 *   shared.ts     outline, wall thicknesses, floor levels, stair dimensions
 *   components.ts door and window designs
 *   ground/       living and dining rooms, hall, stair, kitchen and its lean-to roof
 *   first/        bedrooms 1–3, bathroom with airing cupboard, landing
 *   attic/        the unconverted roof space, its gables and the main roof
 *
 *          plan north (party wall, neighbour)
 *   +--------+---------------+-------------------+
 *   |Kitchen | stair▸ hall   |   hall            |
 *   |        |---------------+-------------------+ front door
 *   +--------+ Dining  [arch]  Living room       |  ▸ east, onto Williamson Street
 *            +-------------------------------------+
 *          plan south (party wall, neighbour)
 *
 * Out of scope: the bathroom's roof window (no roof window type yet), chimneys, the front step, the rear yard and garden,
 * the shed, fireplaces and chimney breasts, and the arch's round head.
 */
import { defineBuilding, deg } from "../../src/backend/model/index.js";
import { components } from "./components.js";
import { attic } from "./attic/index.js";
import { first } from "./first/index.js";
import { groundStorey } from "./ground/index.js";

export default defineBuilding({
  project: { id: "project-williamson-street", name: "Williamson Street" },
  // Plan +y is true north. The front faces (almost) due east (user), which is 270° counter-clockwise from +y.
  site: { id: "site-williamson-street", name: "Williamson Street, Pembroke", frontAngle: deg(270) },
  building: { id: "building-williamson-street", name: "Williamson Street" },
  components,
  storeys: [groundStorey(first), first, attic],
});
