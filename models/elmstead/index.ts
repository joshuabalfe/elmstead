/**
 * Elmstead. 9.025 m × 8.425 m stone core with a brick extension at the rear, on the party-wall side.
 *
 *   shared.ts     outline, external wall runs, thicknesses and floor levels used by every floor
 *   street.ts     external works: street level, ground slab and front steps
 *   streets.ts    the street names drawn on Picton Road, Culver Park and Trafalgar Road
 *   garden.ts     the rear garden, an outdoor level behind the patio
 *   components/   door and window designs (doors.ts, windows.ts), shared by every floor
 *   basement/     basement: traced from the owner's basement plan, with the stair up to the rear hall
 *   rear-hall/    the rear hall at the building's ground level, four steps below the lobby
 *   ground/       ground floor: walls, openings, rooms, traced from the owner's plan image
 *   first/        first floor: traced from the owner's first-floor plan, with the stair well open
 *   extension.ts  the split-level rear extension's walls, on the half-landing storeys
 *   context/      the houses beside it, Sevenoaks (No 2), Sutherlands (No 3), No 4 and Bay House (No 5): each a model of its own, built first,
 *                 that this one refers to as grey context, a plain placeholder for No 6 (06-next-house/), the pavement along its front
 *                 (06-pavement-picton-road/) and the street behind's (06-pavement-culver-park/) and 6 Culver Park (06-culver-park/), all faded out so
 *                 the terrace and the street behind dissolve instead of stopping, and the pavement along the terrace's front, round Elmstead's corner
 *                 and back along its end wall and the garden's boundary (pavement-picton-road/), and Culver Park, the street behind, whose houses
 *                 01- to 05-culver-park/ (built by back-street.ts) back onto Elmstead and Nos 2 to 5, and the rest of the pavement, along their
 *                 front (pavement-culver-park/); both pavements are cut from one outline (street-pavement.ts). The viewer shows and hides the context
 *                 the terrace across Trafalgar Road from its end wall (trafalgar-road/, with a run each side, -west/ and -east/), faded out at both
 *                 ends, in a third group of its own. The viewer shows and hides the context in groups, one for each street: Picton Road (Nos 2 to 6 and its pavement) and Culver Park (Nos 1 to 6 and its pavement).
 *   attic/        attic (top storey): traced from the owner's attic plan, with two dormers and the stair well open
 *
 * The main stair (ground/stair.ts) climbs to the first floor, and the attic stair (first/stair.ts)
 * climbs over it to the attic, each through a well left open in the slab above. Each stair's half
 * landing is a storey of its own, defined with its stair, so walls can stand on it. The rear-hall
 * storey is the same pattern for the basement stair, at the building's ground level; the street
 * storey shares its elevation, so the basement stair may name either as its target.
 *
 * Plan axes follow the traced drawing, and ids use building sides (front, rear, party, end, left,
 * right); shared.ts maps one to the other. True north is 153° counter-clockwise from plan +y, so
 * the front faces about 063° (east-north-east).
 */
import { add, contextModel, defineBuilding, deg, mm, pt, scale } from "../../src/backend/model/index.js";
import { houseDepth } from "./context/picton-road-terrace.js";
import { attic } from "./attic/index.js";
import { basement } from "./basement/index.js";
import { components } from "./components/index.js";
import { first } from "./first/index.js";
import { atticHalfLandingStorey } from "./first/stair.js";
import { garden } from "./garden.js";
import { ground } from "./ground/index.js";
import { mainHalfLandingStorey } from "./ground/stair.js";
import { rearHall } from "./rear-hall/index.js";
import { coreD, streetFloor } from "./shared.js";
import { street } from "./street.js";
import { elmsteadStreets } from "./streets.js";
import { depth, roadWidth, west, east } from "./context/trafalgar-terrace.js";
import { far, yardDepth, depth as oppositeDepth, yardY } from "./context/picton-opposite.js";
import {
  far as culverFar,
  frontY as culverOppositeFrontY,
  rearY as culverOppositeRearY,
} from "./context/culver-opposite.js";

/** Where No 6 starts: one frontage past No 5, which is the fourth after No 2's start. */
const nextHouseY = add(coreD, scale(houseDepth, 4));
/** The line down the middle of the Trafalgar Road terrace, plan y, where its fades are measured. */
const trafalgarMidY = mm(-roadWidth - depth / 2);
/** The terrace's fade: solid at No 5's party wall with No 6, and gone at the end of No 6's frontage. */
const terraceFade = { from: pt(mm(0), nextHouseY), to: pt(mm(0), add(nextHouseY, houseDepth)) };

/** The groups of context models the viewer shows and hides together: each street, with the houses and the pavement along it. */
const pictonRoad = "Picton Road";
const culverPark = "Culver Park";
const trafalgarRoad = "Trafalgar Road";
const pictonOpposite = "Picton Road (Opposite)";
/** The line down the middle of the faded run of the terrace across Picton Road, in plan x, along which its fade is measured. */
const oppositeMidX = mm(-(yardY + yardDepth + oppositeDepth / 2));
/** The line down the middle of the faded run of the terrace across Culver Park, in plan x (the run's own y is minus plan x), along which its fade is measured. */
const culverOppositeMidX = mm(-(culverOppositeFrontY + culverOppositeRearY) / 2);

export default defineBuilding({
  project: { id: "project-elmstead", name: "Elmstead" },
  // Measured from a north-up street map of Picton Rd: the terrace frontage bears about 153°/333°,
  // so the front faces about 063° (east-north-east). Good to about ±2°.
  // The front wall is plan west (see shared.ts), so the elevations' front faces plan 90°.
  site: { id: "site-default", name: "Default site", northAngle: deg(153), frontAngle: deg(90) },
  building: {
    id: "building-elmstead",
    name: "Elmstead",
    // The street is the ground (owner). Its level is provisional: four front steps at an assumed
    // 150 mm riser below the ground floor (see shared.ts), so this follows it when it is measured.
    groundLevel: streetFloor.elevation,
  },
  components,
  storeys: [basement, garden, rearHall, street, ground, mainHalfLandingStorey, first, atticHalfLandingStorey, attic],
  streets: elmsteadStreets,
  // The house attached to the party wall: a model of its own, drawn beside this one as grey context. Its
  // origin is its outside south-west corner, which stands on this house's party wall's outer face.
  context: [
    contextModel("context-neighbour", "No 2 - Sevenoaks", "02-Sevenoaks", {
      at: pt(mm(0), coreD),
      rotation: deg(0),
      group: pictonRoad,
    }),
    // The next house along, one Sevenoaks frontage further on: almost identical, with no basement extension (owner).
    contextModel("context-neighbour-3", "No 3 - Sutherlands", "03-Sutherlands", {
      at: pt(mm(0), add(coreD, houseDepth)),
      rotation: deg(0),
      group: pictonRoad,
    }),
    // And the one after: Sutherlands again, with a rear basement extension like this house's (owner).
    contextModel("context-neighbour-4", "No 4", "04", {
      at: pt(mm(0), add(coreD, add(houseDepth, houseDepth))),
      rotation: deg(0),
      group: pictonRoad,
    }),
    // And the one after that: for now a copy of No 4 (owner).
    contextModel("context-neighbour-5", "No 5 - Bay House", "05-BayHouse", {
      at: pt(mm(0), add(coreD, add(houseDepth, add(houseDepth, houseDepth)))),
      rotation: deg(0),
      group: pictonRoad,
    }),
    // The pavement along the front of the terrace, round Elmstead's corner and back along its end wall and the boundary, as far as the garden's rear wall (guessed:
    // no measurements yet). It is the pavement beside Elmstead's plot, which fronts Picton Road, so it is Picton Road's.
    contextModel("context-pavement-picton-road", "Pavement - Picton Road", "pavement-picton-road", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: pictonRoad,
    }),
    // The rest: on from the garden's rear wall beside the street behind's plot to its front, round its corner and along it, with Culver Park's houses.
    contextModel("context-pavement-culver-park", "Pavement - Culver Park", "pavement-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
    // The terrace carries on past No 5: a plain placeholder for No 6, and the pavement along its front, both fading to nothing over
    // that house's whole frontage, so the terrace dissolves instead of stopping at a party wall (openspec change elm-103-fade-out-terrace).
    contextModel("context-next-house", "No 6 (placeholder)", "06-next-house", {
      at: pt(mm(0), nextHouseY),
      rotation: deg(0),
      fade: terraceFade,
      group: pictonRoad,
    }),
    // The pavement carried on along the front of No 6 is Picton Road's, and along the front of 6 Culver Park is Culver Park's: a model for each.
    contextModel("context-next-pavement-picton-road", "Pavement (continued) - Picton Road", "06-pavement-picton-road", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      fade: terraceFade,
      group: pictonRoad,
    }),
    contextModel("context-next-pavement-culver-park", "Pavement (continued) - Culver Park", "06-pavement-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      fade: terraceFade,
      group: culverPark,
    }),
    // The street behind carries on the same way: house 6 behind the placeholder No 6, with the same fade (its pavement is 06-pavement-culver-park's).
    contextModel("context-back-street-6", "6 Culver Park", "06-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      fade: terraceFade,
      group: culverPark,
    }),
    // The terrace on the far side of Trafalgar Road, which runs along this house's end wall: plain houses 7.5 m from the end wall (owner). The middle run is
    // solid; the street continues beyond what is rendered (owner), so a run at each end fades out away from it (one fade is one line, so each end is its own model).
    contextModel("context-trafalgar-road", "Trafalgar Road terrace", "trafalgar-road", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: trafalgarRoad,
    }),
    contextModel("context-trafalgar-road-west", "Trafalgar Road terrace (west)", "trafalgar-road-west", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      fade: { from: pt(mm(west.to), trafalgarMidY), to: pt(mm(west.from), trafalgarMidY) },
      group: trafalgarRoad,
    }),
    contextModel("context-trafalgar-road-east", "Trafalgar Road terrace (east)", "trafalgar-road-east", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      fade: { from: pt(mm(east.from), trafalgarMidY), to: pt(mm(east.to), trafalgarMidY) },
      group: trafalgarRoad,
    }),
    // The terrace across Picton Road, facing Elmstead's: its first five houses (owner), solid, and a faded run carrying it on, placed a quarter turn so its x runs along the road.
    contextModel("context-picton-opposite", "Picton Road (Opposite) terrace", "picton-opposite", {
      at: pt(mm(0), mm(0)),
      rotation: deg(90),
      group: pictonOpposite,
    }),
    contextModel("context-picton-opposite-far", "Picton Road (Opposite) terrace (far end)", "picton-opposite-far", {
      at: pt(mm(0), mm(0)),
      rotation: deg(90),
      fade: { from: pt(oppositeMidX, mm(far.from)), to: pt(oppositeMidX, mm(far.to)) },
      group: pictonOpposite,
    }),
    // The terrace across Culver Park from its houses, facing them: very plain houses like Trafalgar Road's (owner), in Culver Park's group. The middle run is level with Nos 1 to 5, solid; a faded
    // run carries it on, since the street continues. Placed a quarter turn so a run's x runs along the street.
    contextModel("context-culver-opposite", "Culver Park (Opposite) terrace", "culver-opposite", {
      at: pt(mm(0), mm(0)),
      rotation: deg(90),
      group: culverPark,
    }),
    contextModel("context-culver-opposite-far", "Culver Park (Opposite) terrace (far end)", "culver-opposite-far", {
      at: pt(mm(0), mm(0)),
      rotation: deg(90),
      fade: { from: pt(culverOppositeMidX, mm(culverFar.from)), to: pt(culverOppositeMidX, mm(culverFar.to)) },
      group: culverPark,
    }),
    // The street behind: its first house, whose rear garden backs onto this one's. Its plot is this one's continued, so it is
    // drawn in this house's coordinates (indicative: see the model).
    contextModel("context-back-street-1", "1 Culver Park", "01-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
    // The next four along the street behind, each house 1 copied onto its own plot, one Picton Road frontage on each time, so each backs onto
    // the garden of the terrace's house in front of it (No 2 to No 5). Each has the extensions and shed the owner's photo shows (see the houses).
    contextModel("context-back-street-2", "2 Culver Park", "02-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
    contextModel("context-back-street-3", "3 Culver Park", "03-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
    contextModel("context-back-street-4", "4 Culver Park", "04-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
    contextModel("context-back-street-5", "5 Culver Park", "05-culver-park", {
      at: pt(mm(0), mm(0)),
      rotation: deg(0),
      group: culverPark,
    }),
  ],
});
