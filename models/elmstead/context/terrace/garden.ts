/**
 * The garden: the sunken patio behind the house (or behind its extension), the lawn past it, the steps up to the lawn that the
 * basement extension has, the rear boundary wall and fence, and a garden shed.
 *
 * `patioDepth` is the sunken patio's depth from the rear wall or from the basement extension's rear face (mm), at the basement
 * floor with retaining walls up to the garden; none when 0. A split extension fixes the patio instead, running it to the
 * extension's rear face (owner), so `patioDepth` is left out with one.
 */
import {
  add,
  div,
  doorway,
  m,
  mm,
  pitchFrom,
  pt,
  roof,
  roofPlane,
  slab,
  stair,
  stairFlight,
  sub,
  wall,
  type Storey,
} from "../../../../src/backend/model/index.js";
import { endWallT } from "../../basement/patio.js";
import { gardenOuterX } from "../../garden.js";
import { gardenTop } from "../../shared.js";
import type { Extension } from "./extension.js";
import type { Shell } from "./shell.js";

export interface GardenOptions {
  /** How deep the sunken patio is (mm); 0 for none. Leave it out with a split extension, which sets it. */
  patioDepth?: number;
  /** How high the rear boundary wall stands above the garden (owner), in mm; 3500 when omitted. */
  rearWallHeight?: number;
  /** The garden wall on the high-y side (the party fence with the next house) is as high and thick as the rear boundary wall, not a thin 1.8 m fence (owner: Bay House's, with No 6). */
  sideWallLikeRear?: boolean;
  /** A garden shed (owner), `length` along the garden by `width` across it, `clearance` from the rear boundary wall's inner face, moved `towardsPrevious` from the middle of the garden towards the house before it (mm), or null for none. `rotated` turns it 90 degrees (owner): its long side is then across the garden, facing the rear wall, with the ridge across the garden too. */
  shed: { length: number; width: number; clearance: number; towardsPrevious: number; rotated?: boolean } | null;
}

/** Adds the patio to the basement and returns the garden storey, with the rest of the garden on it. */
export function garden(s: Shell, ext: Extension, g: GardenOptions, basement: Storey, slug: string): Storey {
  const { n, D, wallT } = s;
  if (ext.splitDepth !== undefined && g.patioDepth !== undefined)
    throw new RangeError(
      `${slug}: with a split extension the patio runs to its rear face, so patioDepth must be left out (its depth is ${ext.splitDepth} mm)`,
    );
  if (ext.splitDepth === undefined && g.patioDepth === undefined)
    throw new RangeError(`${slug}: patioDepth is needed without a split extension (0 for no patio)`);

  if (g.patioDepth !== undefined && !(g.patioDepth >= 0))
    throw new RangeError(`${slug}: patioDepth must be 0 or more, not ${g.patioDepth}`);

  // ── The sunken patio (owner): behind the extension, the full width, at the basement floor's level ──
  // Retaining walls on the open sides rise to Elmstead's garden level (owner), 1.35 m up; the ground has a hole over the floor.
  const hasPatio = ext.splitDepth !== undefined || (g.patioDepth ?? 0) > 0;
  // Without an extension the garden starts at the rear wall. Beside a split extension the patio runs to its rear face (owner), so the
  // garden's level joins the extension there.
  const patioStartX = ext.patioStartX;
  const patioEndX = ext.patioEndX ?? add(patioStartX, mm(g.patioDepth ?? 0));
  // Its north side: the party wall's, or the split extension's right wall.
  const patioNorthY = ext.patioNorthY;
  const patioWallHeight = sub(gardenTop, s.basementFloor);
  const patioEastWall = wall(`wall-${n}-patio-east`, pt(patioEndX, mm(0)), pt(patioEndX, patioNorthY), {
    thickness: wallT,
    height: patioWallHeight,
    justification: "left",
  });
  if (hasPatio)
    basement.walls.push(
      wall(`wall-${n}-patio-south`, pt(patioStartX, mm(0)), pt(patioEndX, mm(0)), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "left",
      }),
      patioEastWall,
      ...(ext.patioEndX !== undefined
        ? []
        : [
            wall(`wall-${n}-patio-north`, pt(patioEndX, D), pt(patioStartX, D), {
              thickness: wallT,
              height: patioWallHeight,
              justification: "left",
            }),
          ]),
    );
  if (hasPatio)
    basement.slabs.push(
      slab(
        `slab-${n}-patio`,
        [pt(patioStartX, mm(0)), pt(patioEndX, mm(0)), pt(patioEndX, patioNorthY), pt(patioStartX, patioNorthY)],
        { thickness: mm(150), name: "Patio floor" },
      ),
    );

  // ── The garden behind the patio (owner): at Elmstead's garden level, out to the line of Elmstead's rear wall ──
  // Lawn, flat, the full width of the house, as a storey of its own (as Elmstead's) so the patio steps have one to climb to.
  // The boundary taper, borders, sheds and paving are Elmstead's own and not copied.
  const gardenStorey: Storey = {
    id: `storey-${n}-garden`,
    name: "Rear garden",
    elevation: gardenTop,
    walls: [],
    openings: [],
    slabs: [],
    rooms: [],
  };

  // ── Steps up from the patio's south end (owner): one straight flight through a gap in the patio's garden-side wall ──
  // Five risers share the 1350 mm rise as Elmstead's, but 1.5 times as wide and twice as deep (owner), so 1.8 m by 3.35 m. The garden's lawn is cut around the flight, and a cheek wall on
  // each side holds the lawn back, its top at the garden's level.
  const stepsWidth = mm(1800);
  const stepsRun = mm(3350);
  // At the patio's south end (owner), the end away from Elmstead: the plan's high-y side, beside that side's wall.
  const stepsNorthY = sub(D, wallT);
  const stepsSouthY = sub(stepsNorthY, stepsWidth);
  const stepsStartX = sub(patioEndX, wallT); // the retaining wall's patio face
  const stepsTopX = add(stepsStartX, stepsRun);
  if (ext.gardenSteps) {
    basement.openings.push(
      doorway(`gap-${n}-patio-steps`, patioEastWall, stepsSouthY, { width: stepsWidth, height: patioWallHeight }),
    );
    basement.walls.push(
      wall(`wall-${n}-patio-steps-south`, pt(patioEndX, stepsSouthY), pt(stepsTopX, stepsSouthY), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "right",
      }),
      wall(`wall-${n}-patio-steps-north`, pt(patioEndX, stepsNorthY), pt(stepsTopX, stepsNorthY), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "left",
      }),
      // The last riser: the flight's top tread is one riser below the garden and the lawn slab is thin, so a wall under its edge
      // closes the riser, as Elmstead's does (a 100 mm wall to the slab's underside).
      wall(`wall-${n}-patio-steps-riser`, pt(stepsTopX, stepsSouthY), pt(stepsTopX, stepsNorthY), {
        thickness: mm(100),
        height: sub(patioWallHeight, mm(100)),
        justification: "right",
      }),
    );
    basement.stairs = [
      ...(basement.stairs ?? []),
      stair(
        `stair-${n}-patio-garden`,
        gardenStorey,
        [
          stairFlight(
            `stair-flight-${n}-patio-garden`,
            pt(stepsStartX, div(add(stepsSouthY, stepsNorthY), 2)),
            pt(stepsTopX, div(add(stepsSouthY, stepsNorthY), 2)),
            { width: stepsWidth, risers: 5 },
          ),
        ],
        { name: "Garden steps" },
      ),
    ];
  }
  gardenStorey.slabs.push(
    slab(
      `slab-${n}-garden`,
      [
        pt(patioEndX, mm(0)),
        pt(gardenOuterX, mm(0)),
        pt(gardenOuterX, D),
        pt(patioEndX, D),
        // The lawn is cut around the steps' flight, where there is one.
        ...(ext.gardenSteps
          ? [
              pt(patioEndX, stepsNorthY),
              pt(stepsTopX, stepsNorthY),
              pt(stepsTopX, stepsSouthY),
              pt(patioEndX, stepsSouthY),
            ]
          : []),
      ],
      { thickness: mm(100), material: "grass", name: "Rear garden" },
    ),
  );

  // The rear boundary wall (owner): `rearWallHeight` above the garden (3.5 m when omitted), much taller than Elmstead's. It stands on the garden's far
  // edge, its body inside the plot like Elmstead's, and stands on the garden's level.
  gardenStorey.walls.push(
    wall(`wall-${n}-garden-rear-boundary`, pt(gardenOuterX, mm(0)), pt(gardenOuterX, D), {
      thickness: endWallT,
      height: mm(g.rearWallHeight ?? 3500),
      justification: "left",
      name: "Rear boundary wall",
    }),
    // The boundary fence along the garden's compass-south side (owner), the plan's high-y side: Elmstead's party fence, a
    // thin wall 1.8 m high (the model has no fence type), with its face on the boundary and its body inside the plot. It
    // runs from the extension's rear wall (the house's own, with none), along the top of the patio's wall, to the rear boundary wall's inner face.
    wall(`wall-${n}-garden-fence-south`, pt(patioStartX, D), pt(sub(gardenOuterX, endWallT), D), {
      thickness: g.sideWallLikeRear ? endWallT : mm(50),
      height: g.sideWallLikeRear ? mm(g.rearWallHeight ?? 3500) : m(1.8),
      justification: "right",
      name: g.sideWallLikeRear ? "Garden wall (south)" : "Garden fence (south)",
    }),
  );

  if (g.shed) shed(s, g.shed, gardenStorey);
  return gardenStorey;
}

// ── A garden shed (owner): `length` along the garden, its `width` end towards the rear boundary wall, `clearance` from it, across the garden ──
// As Elmstead's sheds: thin 50 mm walls on the lawn under a 50 mm gable roof that overhangs them by 50 mm, with no door
// modelled. Its height is an estimate.
function shed(s: Shell, o: NonNullable<GardenOptions["shed"]>, gardenStorey: Storey) {
  const { n, D } = s;
  const shedWallT = mm(50);
  const shedHeight = m(2.2);
  const overhang = mm(50);
  const backX = sub(sub(gardenOuterX, endWallT), mm(o.clearance));
  // Rotated, the long side runs across the garden (y) and the short side along it (x); the clearance and the middle stay as they were.
  const rotated = o.rotated === true;
  const spanX = mm(rotated ? o.width : o.length);
  const spanY = mm(rotated ? o.length : o.width);
  const frontX = sub(backX, spanX);
  const y0 = mm(Math.round(D / 2 - spanY / 2 - o.towardsPrevious));
  const y1 = add(y0, spanY);
  // The roof is a shedGable, as Elmstead's large shed's: the long walls stand at the eaves and the two short walls rise to the
  // ridge, which runs the length of the shed along its middle. The rise gives Elmstead's slope (about 17 degrees); provisional.
  const rise = mm(375);
  const halfWidth = mm(o.width / 2);
  const yMid = add(y0, halfWidth);
  const shedGable = [
    { along: mm(0), up: shedHeight },
    { along: halfWidth, up: add(shedHeight, rise) },
    { along: mm(o.width), up: shedHeight },
  ];
  const shedWall = (id: string, from: ReturnType<typeof pt>, to: ReturnType<typeof pt>, profile?: typeof shedGable) =>
    wall(`wall-${n}-garden-shed-${id}`, from, to, {
      thickness: shedWallT,
      ...(profile ? { profile } : { height: shedHeight }),
      justification: "left",
      name: "Garden shed wall",
    });
  const xMid = add(frontX, halfWidth);
  const [rx0, rx1, ry0, ry1] = [sub(frontX, overhang), add(backX, overhang), sub(y0, overhang), add(y1, overhang)];
  const shedPitch = pitchFrom(rise, halfWidth);
  const roofPlanes = rotated
    ? [
        // The ridge runs along y, at the middle of the short side: the slopes fall towards the front and back walls.
        roofPlane(`roof-${n}-garden-shed-front`, [pt(rx0, ry0), pt(xMid, ry0), pt(xMid, ry1), pt(rx0, ry1)], {
          eaves: { start: pt(frontX, y1), end: pt(frontX, y0) },
          eavesHeight: shedHeight,
          pitch: shedPitch,
          thickness: mm(50),
        }),
        roofPlane(`roof-${n}-garden-shed-back`, [pt(xMid, ry0), pt(rx1, ry0), pt(rx1, ry1), pt(xMid, ry1)], {
          eaves: { start: pt(backX, y0), end: pt(backX, y1) },
          eavesHeight: shedHeight,
          pitch: shedPitch,
          thickness: mm(50),
        }),
      ]
    : [
        roofPlane(`roof-${n}-garden-shed-south`, [pt(rx0, ry0), pt(rx1, ry0), pt(rx1, yMid), pt(rx0, yMid)], {
          eaves: { start: pt(frontX, y0), end: pt(backX, y0) },
          eavesHeight: shedHeight,
          pitch: shedPitch,
          thickness: mm(50),
        }),
        roofPlane(`roof-${n}-garden-shed-north`, [pt(rx0, yMid), pt(rx1, yMid), pt(rx1, ry1), pt(rx0, ry1)], {
          eaves: { start: pt(backX, y1), end: pt(frontX, y1) },
          eavesHeight: shedHeight,
          pitch: shedPitch,
          thickness: mm(50),
        }),
      ];
  gardenStorey.walls.push(
    ...(rotated
      ? [
          // The short walls, along x, carry the gables; the long ones, along y, stand at the eaves and run between them.
          shedWall("south", pt(frontX, y0), pt(backX, y0), shedGable),
          shedWall("back", pt(backX, add(y0, shedWallT)), pt(backX, sub(y1, shedWallT))),
          shedWall("north", pt(backX, y1), pt(frontX, y1), shedGable),
          shedWall("front", pt(frontX, sub(y1, shedWallT)), pt(frontX, add(y0, shedWallT))),
        ]
      : [
          shedWall("south", pt(add(frontX, shedWallT), y0), pt(sub(backX, shedWallT), y0)),
          shedWall("back", pt(backX, y0), pt(backX, y1), shedGable),
          shedWall("north", pt(sub(backX, shedWallT), y1), pt(add(frontX, shedWallT), y1)),
          shedWall("front", pt(frontX, y1), pt(frontX, y0), shedGable),
        ]),
  );
  gardenStorey.roofs = [roof(`roof-${n}-garden-shed`, roofPlanes, { name: "Garden shed roof" })];
}
