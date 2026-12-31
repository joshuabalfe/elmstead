/**
 * A house on Elmstead's terrace, other than Elmstead itself, as a model of its own that Elmstead refers to as grey context
 * (openspec change elm-79-add-context-models). `terraceHouse` builds one; each house is a folder of its own that calls it.
 * See ./02-Sevenoaks (No 2), ./03-Sutherlands (No 3), ./04 (No 4) and ./05-BayHouse (No 5).
 *
 * The houses share their front (owner) and differ in three features, each its own module in ./terrace, picked by a house's options:
 * - `extension` (./terrace/extension.ts): none, Sevenoaks's full-width one at basement level, or Elmstead's split-level kind,
 *   sloped or flat-roofed;
 * - `dormers` (./terrace/dormers.ts): flat-roofed boxes or Elmstead's gables, with a Velux in the rear slope;
 * - `garden` (./terrace/garden.ts): the sunken patio, the lawn, the rear boundary wall and a shed.
 * Each takes only the options that apply to it, so most options cannot be set on a house whose feature does not have them; the rest
 * (a flush rear box dormer needs a flat extension, the rear basement door needs a clear patio) are refused when the house is built.
 * ./terrace/shell.ts holds what they share: the outline, the levels and the main roof.
 *
 * INDICATIVE, NOT MEASURED, except that the owner says No 2 is about 1 m narrower along the street
 * than Elmstead (so its frontage is about 7.4 m, not 8.4 m). Nothing else here is a measurement. The plan is
 * Elmstead's core mirrored across the party wall, with that narrower frontage, on Elmstead's own levels,
 * under a roof with Elmstead's ridge, eaves and pitches; the box dormers are 6 m wide with their
 * tops 2.8 m above the attic floor; their places along the slope are a guess. Replace each with a measurement as it is known.
 * The houses further along are taken to be No 2 again (owner: "almost identical"), one frontage on each time.
 *
 * Plan axes are Elmstead's: x is plan east (the street is at x = 0, on the west), y is plan north. The
 * origin is the house's outside south-west corner, which stands on the party wall's outer face with the house before it,
 * so the model that places it puts it one `houseDepth` further along for each house. Its south wall therefore touches
 * the house before it.
 *
 * Levels, as Elmstead's: street 0.6 m below the ground floor, a basement 2.55 m below it, the first floor
 * at 3.1 m and the attic at 6.0 m.
 *
 * The front is Elmstead's, not mirrored (owner): the door is at the far end of the front, away from the
 * party wall, with the same fanlight, the same four steps up to it, the same railings up the steps, and the same
 * railing along the front of the house, which stops 900 mm short of the party wall and has no return
 * there (owner). The basement is
 * reached as Elmstead's is: a 900 mm sunken strip along the front, and six steps with a top landing at the
 * party-wall corner, leaving a 900 mm gap in the railing onto the pavement.
 */
import {
  add,
  chimney,
  defineBuilding,
  divRound,
  door,
  deg,
  m,
  mm,
  pt,
  railing,
  rectWalls,
  wallLength,
  roof,
  runFor,
  slab,
  stair,
  stairFlight,
  stairLanding,
  sub,
  wall,
  window,
  type Storey,
} from "../../../src/backend/model/index.js";
import { bayWindow, crossBarWindow, crossWindow, fanlight, frontDoor, frontWindow } from "../components/index.js";
import { bayFrontLeftY, bayFrontRightY, bayLeftY, bayOutX, bayRightY } from "../first/walls.js";
import { bayRoof } from "../first/roof.js";
import {
  frontRailingEdgeInset,
  frontRailingGap,
  frontRailingEndInset,
  frontRailingHeight,
  frontStepGoing,
  frontStepRiser,
  frontStepRisers,
  frontStepWidth,
  studT,
} from "../shared.js";
import { boxDormers, gabledDormers, type DormerOptions } from "./terrace/dormers.js";
import {
  basementExtension,
  flatExtensionTop,
  noExtension,
  splitExtension,
  type ExtensionOptions,
} from "./terrace/extension.js";
import { garden, type GardenOptions } from "./terrace/garden.js";
import { houseDepth, terraceShell } from "./terrace/shell.js";

export { houseDepth };
export type { DormerOptions, ExtensionOptions, GardenOptions };

export interface HouseOptions {
  /** Names the house in every id: `wall-<slug>-ground`, `building-elmstead-<slug>`. */
  slug: string;
  /** The house's name, as the plan and the viewer show it. */
  name: string;
  /** Its rear extension, or none when omitted. */
  extension?: ExtensionOptions;
  /** Its dormers. */
  dormers: DormerOptions;
  /** Its patio, lawn, rear boundary wall and shed. */
  garden: GardenOptions;
  /**
   * A door and a window in the rear basement wall onto the patio, in line with the windows above (owner), or none when omitted.
   * `doorAtHighY` swaps them (owner): the door at the 73% position and the window at the 27% one. With a split extension the
   * window is left out, as the extension stands there.
   */
  basementRear?: { doorAtHighY?: boolean };
}

export function terraceHouse(o: HouseOptions) {
  const s = terraceShell(o.slug);
  const { n, W, D, wallT, frontT, footprint, partyClear, verge } = s;
  const { basementFloor, streetLevel, firstFloor, atticFloor } = s;
  const { ridgeX, frontEaves, rearEaves, ridgeHeight, pitch } = s;
  const split = o.extension?.kind === "split" ? o.extension : undefined;
  const flushRear = o.dormers.kind === "box" && o.dormers.rearFlush === true;
  const frontWindowSize = { width: m(2.5), height: sub(m(2.6), mm(500)), sillHeight: mm(500) };
  const bayWindowSize = { height: mm(2100), sillHeight: mm(450) };
  const { rearWindowSize, rearWindowAlong, bayY } = s;

  // ── The basement, then the features that add to it ───────────────────────────────────────────────────────────
  // The house's walls stand a `verge` in from each party wall (5 mm), so neighbours show a thin line between them on the facade as their roofs do. The openings are
  // placed along these walls from the owner's photo and plans (27% and 73% across, a bay 1 m from the party wall's inner face), which are indicative to far more than
  // 5 mm, so they are not moved back to compensate. The attic's gables and the parapet's return stand on the party line (Elmstead's centres on it), so they and the floor slabs stay.
  const basementWalls = rectWalls(`wall-${n}-basement`, pt(mm(0), verge), W, sub(D, add(verge, verge)), {
    thickness: wallT,
    height: m(2.4),
  });
  // The rear wall's door and window (owner), in line with the two windows above (27% and 73% across the clear width, as
  // theirs), opening onto the patio. The rear wall runs from its south end, so each is measured along from there.
  if (o.basementRear && o.extension?.kind === "basement")
    throw new RangeError(
      `${o.slug}: the rear basement door and window open onto the patio, which a basement extension covers`,
    );
  if (o.basementRear?.doorAtHighY && split)
    throw new RangeError(`${o.slug}: a split extension stands where the door would be with doorAtHighY`);
  const basementRearAlong = (fraction: number, width: number) => mm(Math.round((D - 2 * wallT) * fraction - width / 2));
  const doorAtHigh = o.basementRear?.doorAtHighY === true;
  const basementRear: Storey["openings"] = o.basementRear
    ? [
        door(
          `door-${n}-rear-basement`,
          basementWalls.east,
          basementRearAlong(doorAtHigh ? 0.73 : 0.27, 1000),
          { width: mm(1000), height: mm(2100) },
          { opensInto: "west", hingeAt: "south" },
        ),
        // The window at 73% stands where Elmstead's extension does, when there is one.
        ...(split
          ? []
          : [
              window(
                `window-${n}-rear-basement`,
                basementWalls.east,
                basementRearAlong(doorAtHigh ? 0.27 : 0.73, 1100),
                crossWindow,
                { width: mm(1100), height: mm(1500), sillHeight: mm(450) },
              ),
            ]),
      ]
    : [];
  const basement: Storey = {
    id: `storey-${n}-basement`,
    name: "Basement",
    elevation: basementFloor,
    walls: [...Object.values(basementWalls)],
    openings: [...basementRear],
    slabs: [
      // Out to the pavement edge, 900 mm beyond the front wall, as Elmstead's: below the ground, so the ground has
      // a hole over this strip and the basement's front is open to the sky.
      slab(`slab-${n}-basement`, [pt(mm(-900), mm(0)), pt(W, mm(0)), pt(W, D), pt(mm(-900), D)], {
        thickness: mm(150),
        name: "Basement slab",
      }),
    ],
    rooms: [],
  };
  const extension =
    o.extension?.kind === "basement"
      ? basementExtension(s, basement)
      : split
        ? splitExtension(s, split, basement, flushRear, o.slug)
        : noExtension(s);
  const gardenStorey = garden(s, extension, o.garden, basement, o.slug);

  // ── The front: door, fanlight, steps and railings, Elmstead's, at the far end of the front ──
  const groundWalls = rectWalls(`wall-${n}-ground`, pt(mm(0), verge), W, sub(D, add(verge, verge)), {
    thickness: wallT,
    height: m(2.9),
  });
  const doorWidth = mm(1000);
  const doorOffset = mm(150); // from the far end of the front wall, as Elmstead's is from its party-wall end
  const doorHeight = m(2.1);
  const doorFrame = mm(50);
  /** The front wall runs from its far (north) end, so the door is measured along from there. */
  const doorAlong = doorOffset;
  /** Plan y of the door's centre: down from the far wall's outer face, past its thickness, the offset and half the door. */
  const doorY = mm(D - wallT - doorOffset - doorWidth / 2);
  const frontHead = m(2.6);
  const fanlightSill = mm(doorHeight + 100);

  const rearWindows = (idPrefix: string, rearWall: ReturnType<typeof wall>, lift = mm(0)) =>
    [0.27, 0.73]
      // A split extension covers the second, when there is one.
      .filter((_, i) => !(extension.coversSecondRearWindow && i === 1))
      .map((fraction) =>
        window(`${idPrefix}-${fraction === 0.27 ? 1 : 2}`, rearWall, rearWindowAlong(fraction), crossWindow, {
          ...rearWindowSize,
          sillHeight: add(rearWindowSize.sillHeight, lift),
        }),
      );

  const ground: Storey = {
    id: `storey-${n}-ground`,
    name: "Ground floor",
    elevation: mm(0),
    walls: Object.values(groundWalls),
    openings: [
      // The ground floor's pair stand 200 mm higher (owner), clear of the extension roof they back onto; with no extension they stand as the first floor's.
      ...rearWindows(`window-${n}-rear-ground`, groundWalls.east, o.extension?.kind === "basement" ? mm(200) : mm(0)),
      door(
        `door-${n}-front`,
        groundWalls.west,
        doorAlong,
        frontDoor,
        { width: doorWidth, height: doorHeight },
        {
          opensInto: "east",
          hingeAt: "north",
        },
      ),
      // Elmstead's large front-room window: 2.5 m wide, 500 mm sill, its near edge 1 m from the party wall. The wall runs from
      // the far end, so it is measured along from there.
      window(
        `window-${n}-living`,
        groundWalls.west,
        sub(sub(D, wallT), add(add(wallT, partyClear), frontWindowSize.width)),
        frontWindow,
        frontWindowSize,
        { face: "east", angle: deg(45) },
      ),
      window(`window-${n}-fanlight`, groundWalls.west, mm(doorAlong + doorFrame), fanlight, {
        width: mm(doorWidth - 2 * doorFrame),
        height: mm(frontHead - fanlightSill),
        sillHeight: fanlightSill,
        externalSill: false,
      }),
    ],
    slabs: [slab(`slab-${n}-ground`, footprint, { thickness: mm(150) })],
    rooms: [],
  };

  // Four risers from the street to the threshold, as Elmstead's, climbing towards the front wall.
  const stepOut = mm(frontStepGoing * (frontStepRisers - 1));
  const railY = mm(frontStepWidth / 2 - frontRailingEdgeInset);
  const railBottomX = mm(-stepOut + frontRailingEndInset);
  const railTopBase = mm(frontStepRiser * frontStepRisers);
  const frontGap = frontRailingGap; // the facade railing stands this far clear of the front wall
  const cornerGap = mm(900);

  const stepRailing = (id: string, y: number) =>
    railing(id, pt(railBottomX, mm(y)), pt(mm(0), mm(y)), {
      height: frontRailingHeight,
      startBase: frontStepRiser,
      endBase: railTopBase,
    });

  /** Street level: the steps, the railings beside them, and the railing along the front of the house; and a split extension's walls. */
  const street: Storey = {
    id: `storey-${n}-street`,
    name: "Street level",
    elevation: streetLevel,
    walls: extension.street?.walls ?? [],
    openings: extension.street?.openings ?? [],
    ...(extension.street?.roofs ? { roofs: extension.street.roofs } : {}),
    slabs: extension.street?.slabs ?? [],
    rooms: [],
    stairs: [
      stair(`stair-${n}-front`, ground, [
        stairFlight(`stair-flight-${n}-front`, pt(mm(-stepOut), doorY), pt(mm(0), doorY), {
          width: frontStepWidth,
          risers: frontStepRisers,
        }),
      ]),
    ],
    railings: [
      stepRailing(`railing-${n}-front-far`, doorY + railY),
      stepRailing(`railing-${n}-front-party`, doorY - railY),
      // Along the front from the party-side step railing towards the party-wall corner, stopping short of it.
      railing(`railing-${n}-facade`, pt(mm(-frontGap), mm(doorY - railY)), pt(mm(-frontGap), cornerGap), {
        height: frontRailingHeight,
      }),
    ],
  };

  // ── Elmstead's front windows (owner): its canted bay and its large front-room window, exactly, the near edge of each
  // 1 m from the party wall's inner face. The bay is Elmstead's dining-room bay, shifted along the front; it is symmetrical, so
  // it needs no mirroring. The first floor's front wall is split around it, as Elmstead's is.
  const firstWalls = rectWalls(`wall-${n}-first`, pt(mm(0), verge), W, sub(D, add(verge, verge)), {
    thickness: wallT,
    height: m(2.7),
  });
  const firstWallH = m(2.7);
  const bayH = sub(firstWallH, mm(150));
  const bayNear = bayY(bayRightY);
  const bayFar = bayY(bayLeftY);
  const bayWalls = [
    wall(`wall-${n}-bay-left-first`, pt(mm(0), bayFar), pt(bayOutX, bayY(bayFrontLeftY)), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
    wall(`wall-${n}-bay-front-first`, pt(bayOutX, bayY(bayFrontLeftY)), pt(bayOutX, bayY(bayFrontRightY)), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
    wall(`wall-${n}-bay-right-first`, pt(bayOutX, bayY(bayFrontRightY)), pt(mm(0), bayNear), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
  ];
  const bayRoofShifted = roof(
    `roof-${n}-bay`,
    bayRoof.planes.map((pl) => ({
      ...pl,
      id: pl.id.replace("roof-bay", `roof-${n}-bay`),
      outline: pl.outline.map((q) => pt(q.x, bayY(q.y))),
      eaves: { start: pt(pl.eaves.start.x, bayY(pl.eaves.start.y)), end: pt(pl.eaves.end.x, bayY(pl.eaves.end.y)) },
    })),
    { name: "Bay roof" },
  );
  const firstFrontFar = wall(`wall-${n}-first-west-far`, pt(mm(0), sub(D, wallT)), pt(mm(0), bayFar), {
    thickness: wallT,
    height: firstWallH,
    justification: "left",
  });
  const first: Storey = {
    id: `storey-${n}-first`,
    name: "First floor",
    elevation: firstFloor,
    walls: [
      firstWalls.south,
      firstWalls.east,
      firstWalls.north,
      firstFrontFar,
      wall(`wall-${n}-first-west-near`, pt(mm(0), bayNear), pt(mm(0), wallT), {
        thickness: wallT,
        height: firstWallH,
        justification: "left",
      }),
      ...bayWalls,
    ],
    openings: [
      ...rearWindows(`window-${n}-rear-first`, firstWalls.east),
      // Elmstead's kitchen window (owner): 1.21 x 2.1 m with a 450 mm sill, centred over the front door and so close to the
      // far corner. The front wall here runs from that corner, so it is measured along from there.
      window(
        `window-${n}-front-first`,
        firstFrontFar,
        add(doorOffset, divRound(sub(doorWidth, mm(1210)), 2)),
        crossWindow,
        { width: mm(1210), height: mm(2100), sillHeight: mm(450) },
      ),
      window(`window-${n}-bay-front-first`, bayWalls[1]!, mm(0), bayWindow, {
        width: wallLength(bayWalls[1]!),
        ...bayWindowSize,
      }),
      window(`window-${n}-bay-left-first`, bayWalls[0]!, mm(0), crossBarWindow, {
        ...bayWindowSize,
        width: wallLength(bayWalls[0]!),
      }),
      window(`window-${n}-bay-right-first`, bayWalls[2]!, mm(0), crossBarWindow, {
        ...bayWindowSize,
        width: wallLength(bayWalls[2]!),
      }),
    ],
    roofs: [bayRoofShifted],
    slabs: [slab(`slab-${n}-first`, footprint, { thickness: mm(200) })],
    rooms: [],
  };

  // ── Attic: Elmstead's roof, one party wall further along ─────────────────────
  const { frontPlane, rearPlane } = s;
  const dormers =
    o.dormers.kind === "gable"
      ? gabledDormers(s, o.dormers)
      : boxDormers(s, o.dormers, split?.roof === "flat" ? flatExtensionTop(s, flushRear) : undefined, o.slug);

  // The front parapet is Elmstead's: a 1000 mm wall at the front edge across the whole front, with a stone
  // coping on it. The far end has no return (owner). On the party line the return is this model's alone (below).
  const parapetHeight = mm(1000);
  // The party line's parapet return (owner) and chimney both belong to this model, not Elmstead's. The return is
  // 400 mm thick (owner), centred on the line and on the chimney, so it stands 200 mm over Elmstead's side too.
  // That covers the inner 25 mm of the front gutter's outlet hole there (its edge is 175 mm in from the line).
  const partyReturnHalf = 200;
  const returnLength = Math.floor(frontT + runFor(parapetHeight - frontEaves, pitch.front));

  /** A gable's top edge in (along from the front, up). */
  const gableProfile = [
    { along: mm(0), up: frontEaves },
    { along: frontT, up: frontEaves },
    { along: ridgeX, up: ridgeHeight },
    { along: W, up: rearEaves },
  ];

  const capOverhang = 20;
  const parapetCap = slab(
    `slab-${n}-parapet-cap`,
    [
      pt(mm(-capOverhang), mm(D + capOverhang)),
      pt(mm(frontT + capOverhang), mm(D + capOverhang)),
      pt(mm(frontT + capOverhang), mm(partyReturnHalf + capOverhang)),
      pt(mm(returnLength), mm(partyReturnHalf + capOverhang)),
      pt(mm(returnLength), mm(-partyReturnHalf - capOverhang)),
      pt(mm(-capOverhang), mm(-partyReturnHalf - capOverhang)),
    ],
    // A slab hangs down from its top: the top is the parapet's top plus the 50 mm.
    { thickness: mm(50), elevationOffset: mm(parapetHeight + 50), material: "paving", name: "Parapet coping" },
  );

  const attic: Storey = {
    id: `storey-${n}-attic`,
    name: "Attic",
    elevation: atticFloor,
    // The gable ends: the party wall (this house's south wall) and its far end wall.
    walls: [
      ...dormers.walls,
      // The short wall the rear slope's underside meets, Elmstead's: the rear wall carried up through the attic floor to the
      // roof's eaves height, between the two gables. Without it the slab and the roof leave a 200 mm slit along the rear.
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
      wall(
        `wall-${n}-attic-return-party`,
        pt(mm(0), mm(-partyReturnHalf)),
        pt(mm(returnLength), mm(-partyReturnHalf)),
        {
          thickness: mm(2 * partyReturnHalf),
          height: parapetHeight,
          justification: "left",
        },
      ),
    ],
    openings: dormers.openings,
    slabs: [slab(`slab-${n}-attic`, footprint, { thickness: mm(200) }), parapetCap],
    rooms: [],
    roofs: [roof(`roof-${n}`, [frontPlane, rearPlane], { name: "Main roof" })],
    // The party wall's chimney, shared with Elmstead and so straddling the line (owner): 2000 mm wide front to back
    // and 690 mm deep (each wall's 350 mm, less 5 mm inset on both outer faces), on the ridge's line. Its height, cap and
    // pots are the end stack's at Elmstead, again provisional.
    chimneys: [
      chimney(`chimney-${n}-party`, pt(sub(ridgeX, mm(1000)), mm(-345)), pt(add(ridgeX, mm(1000)), mm(-345)), {
        thickness: mm(690),
        bottom: mm(-200),
        top: mm(4460),
        justification: "left",
        cap: { projection: mm(75), thickness: mm(150) },
        pots: { count: 4, diameter: mm(250), height: mm(300) },
        name: "Party chimney",
      }),
    ],
    dormers: dormers.dormers,
  };

  // ── Steps down to the basement, Elmstead's, at the party-wall corner ──────────────────────────────
  // Six steps climb from the basement's front strip to a 900 mm square top landing at the corner, one riser
  // below the street, and a final rise steps out through the railing gap onto the pavement.
  const basementStairWidth = mm(900);
  // The stair is solid, as Elmstead's is: the flight is filled under its treads, and the landing is a block as deep
  // as its top is high above the basement floor (six of the seven risers from the basement to the street).
  const basementStairRiser = (streetLevel - basementFloor) / 7;
  const basementStairCentreX = mm(-450);
  const basementStairBottomY = mm(basementStairWidth + frontStepGoing * 5);
  basement.stairs = [
    ...(basement.stairs ?? []),
    stair(`stair-${n}-basement`, street, [
      stairFlight(
        `stair-flight-${n}-basement`,
        pt(basementStairCentreX, basementStairBottomY),
        pt(basementStairCentreX, basementStairWidth),
        { width: basementStairWidth, risers: 6, solid: true },
      ),
      stairLanding(
        `stair-landing-${n}-basement`,
        [
          pt(mm(-basementStairWidth), mm(0)),
          pt(mm(0), mm(0)),
          pt(mm(0), basementStairWidth),
          pt(mm(-basementStairWidth), basementStairWidth),
        ],
        { thickness: mm(Math.ceil(basementStairRiser * 6)) },
      ),
    ]),
  ];

  // Window types the features use, once each.
  const featureTypes = new Map([...extension.windowTypes, ...dormers.windowTypes].map((t) => [t.id, t]));
  return defineBuilding({
    project: { id: `project-elmstead-${n}`, name: o.name },
    site: { id: `site-elmstead-${n}`, name: `${o.name} site` },
    building: {
      id: `building-elmstead-${n}`,
      name: o.name,
      // The street is the ground, as at Elmstead.
      groundLevel: streetLevel,
    },
    components: {
      doors: [frontDoor],
      windows: [fanlight, ...featureTypes.values(), frontWindow, bayWindow, crossBarWindow, crossWindow],
    },
    storeys: [basement, gardenStorey, street, ground, first, attic],
  });
}
