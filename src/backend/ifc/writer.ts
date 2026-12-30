/**
 * Building JSON → IFC4, via web-ifc. Translation only: every number here comes from the model; the
 * only things decided here are how our concepts map onto IFC entities (documented inline).
 *
 * Coordinates: IFC length unit is the millimetre, so model values are written as-is. Plan x/y map to
 * IFC X/Y, Z is up. Every IfcRoot gets a GlobalId from ifcGuid(key); see guid.ts for the key scheme.
 */
import * as WebIFC from "web-ifc";
import type { GroundContext } from "../../shared/geometry/placement.js";
import { beamGeometry, beamSpec, type BeamSpec } from "../../shared/geometry/beam.js";
import { canopyGeometry } from "../../shared/geometry/canopy.js";
import { surroundGeometry } from "../../shared/geometry/surround.js";
import { chimneyGeometry, chimneySpec } from "../../shared/geometry/chimney.js";
import { downpipeGeometry, downpipeSpec } from "../../shared/geometry/downpipe.js";
import { gutterGeometry, gutterSpec } from "../../shared/geometry/gutter.js";
import {
  doorDivision,
  doorLeafAcross,
  INSET_PANEL_THICKNESS,
  isFramed,
  isInternalDoor,
} from "../../shared/geometry/door.js";
import { dormerCheeks, dormerFrontWall, dormerOpeningRect, dormerRoof } from "../../shared/geometry/dormer.js";
import type { PrismSolid } from "../../shared/geometry/prism.js";
import { trussMembers } from "../../shared/geometry/truss.js";
import { treeGeometry, type TreePart } from "../../shared/geometry/tree.js";
import { FURNISHING_IFC, furnishingAngle, furnishingGeometry } from "../../shared/geometry/furnishing.js";
import {
  GROUND_ELEMENT_ID,
  groundInfillGroup,
  groundInfillPieces,
  GROUND_THICKNESS,
  groundLevel,
  groundStatuses,
  groundSurface,
  type GroundStatus,
} from "../../shared/geometry/ground.js";
import {
  coveringArchHeads,
  coveringBoxes,
  coveringDrop,
  coveringProfile,
  coveringSpan,
  coveringTag,
} from "../../shared/geometry/covering.js";
import { isSplayed, openingProfile } from "../../shared/geometry/opening.js";
import { dormerSill, wallSill, type DormerSill, type WallSill } from "../../shared/geometry/sill.js";
import {
  POST_SIZE,
  RAIL_DEPTH,
  RAIL_WIDTH,
  railingGeometry,
  railingIsWallMounted,
} from "../../shared/geometry/railing.js";
import {
  extrusionDirection,
  planeFrame,
  profileOutline,
  roofWindowRect,
  verticalDepth,
  type FrameRect,
} from "../../shared/geometry/roof.js";
import {
  flightDirection,
  flightProfile,
  flightRun,
  stairLevels,
  turnBetween,
  winderFan,
  winderFrame,
  type FlightLevel,
  type WinderLevel,
} from "../../shared/geometry/stair.js";
import { v, type Vec } from "../../shared/geometry/vec.js";
import { faceOffsets, wallDirection, wallHeight, wallLength, wallSideProfile } from "../../shared/geometry/wall.js";
import { GLAZING_BAR_DEPTH, PANEL_THICKNESS, windowDivision, type Rect } from "../../shared/geometry/window.js";
import {
  archClipRectOutline,
  archGeometry,
  archOpeningOutline,
  type ArchGeometry,
} from "../../shared/geometry/arch.js";
import { FURNISHING_KINDS } from "../../shared/schema/schema.js";
import type { StoreyCollection } from "../../shared/schema/kinds.js";
import { isRoofWindow, isWallOpening } from "../../shared/schema/openings.js";
import type {
  Beam,
  BuildingModel,
  Canopy,
  Chimney,
  Surround,
  Door,
  DoorComponent,
  Dormer,
  Downpipe,
  Furnishing,
  Tree,
  FurnishingKind,
  Gutter,
  WallOpening,
  Railing,
  Recess,
  Roof,
  RoofPlane,
  RoofWindow,
  Room,
  Slab,
  Stair,
  StairFlight,
  StairLanding,
  StairSegment,
  StairWinder,
  Storey,
  Truss,
  Wall,
  Window,
  WindowComponent,
} from "../../shared/schema/schema.js";
import { ifcApi } from "./api.js";
import { ifcGuid } from "./guid.js";
import { STYLES, type StyleName } from "../../shared/ifc/styles.js";

const { IFC4 } = WebIFC;
type Line = WebIFC.IfcLineObject;

/** Opening solids extend this far past each wall face so the boolean cut is clean. */
const OPENING_CLEARANCE = 10;
/** web-ifc stamps the current time into FILE_NAME; we fix it so rebuilding is byte-identical. */
const FIXED_TIMESTAMP = "1970-01-01T00:00:00";
/** FILE_NAME.authorization must be a STRING; web-ifc writes an empty one as $ (null). */
const AUTHORIZATION = "none";

/** A slab's IFC surface style, by its material: presentation only. */
const SLAB_STYLES: Record<NonNullable<Slab["material"]>, StyleName> = {
  concrete: "slab",
  ground: "ground",
  paving: "paving",
  grass: "grass",
  soil: "soil",
};

/** A door leaf's framing and panel IFC surface styles, by its component's material: presentation only. */
const DOOR_MATERIAL_STYLES: Record<NonNullable<DoorComponent["material"]>, { framing: StyleName; panel: StyleName }> = {
  wood: { framing: "door", panel: "doorPanel" },
  pvc: { framing: "doorPvc", panel: "doorPvcPanel" },
};

/** A wall's IFC surface style, by its material. Unset stays the generic wall colour. */
const WALL_STYLES: Record<NonNullable<Wall["material"]>, StyleName> = {
  stone: "stone",
  brick: "brick",
  timber: "timber",
};
const wallStyle = (w: Wall): StyleName => (w.material ? WALL_STYLES[w.material] : "wall");
/** IFC4 has no bare SLIDING: a set of sliding leaves is DOUBLE_DOOR_SLIDING, one leaf SLIDING_TO_LEFT. */
function slidingOperation(leaves: number) {
  return leaves > 1 ? IFC4.IfcDoorTypeOperationEnum.DOUBLE_DOOR_SLIDING : IFC4.IfcDoorTypeOperationEnum.SLIDING_TO_LEFT;
}

/**
 * IFC4 partitions its window types into one, two or three panels; larger grids are USERDEFINED.
 * The enum names describe the arrangement of the panels: VERTICAL is side by side, HORIZONTAL is
 * stacked (matching TRIPLE_PANEL_TOP's "two panels vertically and the third horizontally at the top").
 */
function windowPartitioning(
  design?: Pick<WindowComponent, "glazing">,
  arched = false,
): { value: any; userDefined: string | null } {
  // An arched instance fans its grid into the curve, which no single-grid enum names; its shared type
  // keeps the design-based value (the arch is the instance's, not the component's).
  if (arched) return { value: IFC4.IfcWindowTypePartitioningEnum.USERDEFINED, userDefined: "ARCHED" };
  const g = design?.glazing;
  const rows = g?.rows.length ?? 1;
  // With rowColumns each row carries its own split: the single-grid enum names only fit when
  // every row agrees, otherwise the label lists the rows' pane counts bottom to top.
  const perRow = g?.rowColumns?.map((r) => r.length) ?? Array.from({ length: rows }, () => g?.columns.length ?? 1);
  const columns = perRow.every((n) => n === perRow[0]) ? perRow[0]! : 0;
  if (columns === 1 && rows === 1) return { value: IFC4.IfcWindowTypePartitioningEnum.SINGLE_PANEL, userDefined: null };
  if (rows === 1 && columns === 2)
    return { value: IFC4.IfcWindowTypePartitioningEnum.DOUBLE_PANEL_VERTICAL, userDefined: null };
  if (columns === 1 && rows === 2)
    return { value: IFC4.IfcWindowTypePartitioningEnum.DOUBLE_PANEL_HORIZONTAL, userDefined: null };
  if (rows === 1 && columns === 3)
    return { value: IFC4.IfcWindowTypePartitioningEnum.TRIPLE_PANEL_VERTICAL, userDefined: null };
  if (columns === 1 && rows === 3)
    return { value: IFC4.IfcWindowTypePartitioningEnum.TRIPLE_PANEL_HORIZONTAL, userDefined: null };
  return {
    value: IFC4.IfcWindowTypePartitioningEnum.USERDEFINED,
    userDefined: columns ? `${columns}x${rows} grid` : `${perRow.join("/")} panes per row`,
  };
}

export interface WriteOptions {
  /** Used for FILE_NAME in the header. */
  fileName: string;
  /** What the model's context models add to its ground: a hole where each stands. */
  context?: readonly GroundContext[];
}

/**
 * An IfcStair's PredefinedType, from the turning angle between its flights. IFC4 has no ShapeType on
 * IfcStair; the IFC2x3 name for this is the enum's, and the enum values are the same in both.
 */
function stairType(flights: readonly StairFlight[]) {
  if (flights.length === 1) return IFC4.IfcStairTypeEnum.STRAIGHT_RUN_STAIR;
  if (flights.length === 2) {
    const turn = turnBetween(flights[0]!, flights[1]!);
    if (Math.abs(turn) < 1e-6) return IFC4.IfcStairTypeEnum.TWO_STRAIGHT_RUN_STAIR;
    if (Math.abs(turn - 90) < 1e-6) return IFC4.IfcStairTypeEnum.QUARTER_TURN_STAIR;
    if (Math.abs(turn - 180) < 1e-6) return IFC4.IfcStairTypeEnum.HALF_TURN_STAIR;
  }
  return IFC4.IfcStairTypeEnum.NOTDEFINED;
}

/**
 * How far a winder's turn may be from a right angle and still be a quarter turn. Looser than the
 * flights' 1e-6° above: a flight's direction is a drawn line, but a winder's angle comes from an
 * outline of whole millimetres, so a true right angle can come out a fraction of a degree off.
 */
const QUARTER_TURN_TOLERANCE = 1;

/**
 * The IfcStairTypeEnum of a stair with a winder. One winder at either end and one flight, with the
 * winder turning through a right angle, is a quarter winding stair. A winder, a flight and a second
 * winder, with both turning through right angles, is a two quarter winding stair. Anything else with
 * a winder may go on to turn again, which the name would not say, so it is NOTDEFINED, as is any
 * other angle.
 */
const isQuarterTurn = (winder: StairWinder): boolean => {
  const frame = winderFrame(winder);
  return typeof frame !== "string" && Math.abs(frame.turn - 90) <= QUARTER_TURN_TOLERANCE;
};

function winderStairType(segments: readonly StairSegment[]) {
  const [a, b, c] = segments;
  if (segments.length === 2 && a?.kind === "winder" && b?.kind === "flight" && isQuarterTurn(a))
    return IFC4.IfcStairTypeEnum.QUARTER_WINDING_STAIR;
  if (segments.length === 2 && a?.kind === "flight" && b?.kind === "winder" && isQuarterTurn(b))
    return IFC4.IfcStairTypeEnum.QUARTER_WINDING_STAIR;
  if (
    segments.length === 3 &&
    a?.kind === "winder" &&
    b?.kind === "flight" &&
    c?.kind === "winder" &&
    isQuarterTurn(a) &&
    isQuarterTurn(c)
  )
    return IFC4.IfcStairTypeEnum.TWO_QUARTER_WINDING_STAIR;
  return IFC4.IfcStairTypeEnum.NOTDEFINED;
}

export async function writeIfc(model: BuildingModel, opts: WriteOptions): Promise<Uint8Array> {
  const api = await ifcApi();
  const id = api.CreateModel({
    schema: WebIFC.Schemas.IFC4,
    name: opts.fileName,
    description: ["ViewDefinition [DesignTransferView]"],
    authors: [""],
    organizations: [""],
  });
  try {
    new Writer(api, id, opts.context ?? []).building(model);
    return fixHeader(api.SaveModel(id));
  } finally {
    api.CloseModel(id);
  }
}

/** Rewrites the two FILE_NAME fields web-ifc gives us no control over; fails loudly if the format changes. */
function fixHeader(bytes: Uint8Array): Uint8Array {
  const text = new TextDecoder().decode(bytes);
  const re = /FILE_NAME\(('[^']*'),'[^']*',(.*),\$\);/;
  if (!re.test(text)) throw new Error("unexpected FILE_NAME header from web-ifc; update fixHeader()");
  return new TextEncoder().encode(text.replace(re, `FILE_NAME($1,'${FIXED_TIMESTAMP}',$2,'${AUTHORIZATION}');`));
}

// ── Value helpers ─────────────────────────────────────────────────────────────

const label = (s: string) => new IFC4.IfcLabel(s);
const ident = (s: string) => new IFC4.IfcIdentifier(s);
const guid = (key: string) => new IFC4.IfcGloballyUniqueId(ifcGuid(key));
const len = (n: number) => new IFC4.IfcLengthMeasure(n);
const posLen = (n: number) => new IFC4.IfcPositiveLengthMeasure(n);
const real = (n: number) => new IFC4.IfcReal(n);
/** The IfcLogical a storey's status is written as: above ground .T., below .F., partly above .U. */
/** How thick the roof-coloured finish on a dormer cheek's outer face is, mm. */
const CHEEK_SKIN = 15;
const LOGICAL: Record<GroundStatus, string> = { above: "T", below: "F", partly: "U" };

/**
 * Whether and when `Writer.storey` writes each storey collection: hosts before what they host. The
 * table records the decision and storey() carries it out, so an entry says only that, not how the
 * entity is built (the code says that, and the two would drift). Typed over every collection, so a
 * new one fails typecheck here until the writer decides; tests/every-kind.test.ts and the round
 * trip's body coverage check that every element with a body reaches the IFC.
 */
export const STOREY_WRITES = {
  walls: "written first: they host openings and recesses",
  openings: "written after their wall; a roof window after the roofs",
  recesses: "written after their wall",
  slabs: "written",
  rooms: "written after the storey's contained elements, as the spaces it aggregates",
  stairs: "written",
  railings: "written",
  beams: "written",
  trusses: "written",
  gutters: "written",
  downpipes: "written",
  chimneys: "written",
  canopies: "written after their wall, which they cover",
  surrounds: "written after their wall, which they cover",
  furnishings: "written",
  trees: "written",
  roofs: "written before what they host: roof windows and dormers",
  dormers: "written after the roofs",
} as const satisfies Record<StoreyCollection, string>;

class Writer {
  // Shared geometry, written once and referenced by every placement.
  private readonly origin3 = new IFC4.IfcCartesianPoint([len(0), len(0), len(0)]);
  private readonly zAxis = new IFC4.IfcDirection([real(0), real(0), real(1)]);
  private bodyCtx!: InstanceType<typeof IFC4.IfcGeometricRepresentationSubContext>;
  /** Doors and windows written so far, by the componentId they are an instance of. */
  private readonly instances = new Map<string, InstanceType<typeof IFC4.IfcObject>[]>();
  /** Door components (their frames), by id. */
  private doorDesigns = new Map<string, DoorComponent>();
  /** Window components (their frames and glazing bars), by id. */
  private windowDesigns = new Map<string, WindowComponent>();
  /** Window components used by a wall window, and by a roof window: a type is SKYLIGHT when only roof windows use it. */
  private readonly usedInWalls = new Set<string>();
  private readonly usedInRoofs = new Set<string>();
  /** Wall and dormer windows by whether they carry an external sill, for Pset_WindowCommon. */
  private readonly sillWindows = {
    true: [] as InstanceType<typeof IFC4.IfcWindow>[],
    false: [] as InstanceType<typeof IFC4.IfcWindow>[],
  };
  private axisCtx!: InstanceType<typeof IFC4.IfcGeometricRepresentationSubContext>;
  private footprintCtx!: InstanceType<typeof IFC4.IfcGeometricRepresentationSubContext>;

  constructor(
    private readonly api: WebIFC.IfcAPI,
    private readonly modelID: number,
    private readonly context: readonly GroundContext[] = [],
  ) {}

  private write<T extends Line>(line: T): T {
    this.api.WriteLine(this.modelID, line);
    return line;
  }

  private pt3(x: number, y: number, z: number) {
    return new IFC4.IfcCartesianPoint([len(x), len(y), len(z)]);
  }

  private pt2(x: number, y: number) {
    return new IFC4.IfcCartesianPoint([len(x), len(y)]);
  }

  /** Local placement at (x, y, z) with its X axis along (dx, dy) in the parent's XY plane. */
  private placement(
    parent: InstanceType<typeof IFC4.IfcLocalPlacement> | null,
    x: number,
    y: number,
    z: number,
    dx = 1,
    dy = 0,
  ) {
    const location = x === 0 && y === 0 && z === 0 ? this.origin3 : this.pt3(x, y, z);
    const refDirection = dx === 1 && dy === 0 ? null : new IFC4.IfcDirection([real(dx), real(dy), real(0)]);
    const axis = new IFC4.IfcAxis2Placement3D(location, refDirection ? this.zAxis : null, refDirection);
    return new IFC4.IfcLocalPlacement(parent, axis);
  }

  private closedPolyline(points: readonly Vec[]) {
    const pts = points.map((p) => this.pt2(p.x, p.y));
    return new IFC4.IfcPolyline([...pts, pts[0]!]);
  }

  private readonly styles = new Map<StyleName, InstanceType<typeof IFC4.IfcSurfaceStyle>>();
  private readonly colourStyles = new Map<string, InstanceType<typeof IFC4.IfcSurfaceStyle>>();

  private surfaceStyle(name: StyleName) {
    let style = this.styles.get(name);
    if (!style) {
      const { rgb, transparency } = STYLES[name];
      const ratio = (n: number) => new IFC4.IfcNormalisedRatioMeasure(n);
      const colour = new IFC4.IfcColourRgb(null, ratio(rgb[0]), ratio(rgb[1]), ratio(rgb[2]));
      style = new IFC4.IfcSurfaceStyle(label(name), IFC4.IfcSurfaceSide.BOTH, [
        new IFC4.IfcSurfaceStyleShading(colour, ratio(transparency)),
      ]);
      this.styles.set(name, style);
    }
    return style;
  }

  /** A surface style in a free `#rrggbb` colour, as a covering's, written once per colour. */
  private colourStyle(hex: string) {
    const key = hex.toLowerCase();
    let style = this.colourStyles.get(key);
    if (!style) {
      const ratio = (n: number) => new IFC4.IfcNormalisedRatioMeasure(n);
      const c = (i: number) => ratio(Number.parseInt(key.slice(i, i + 2), 16) / 255);
      style = new IFC4.IfcSurfaceStyle(label(`covering ${key}`), IFC4.IfcSurfaceSide.BOTH, [
        new IFC4.IfcSurfaceStyleShading(new IFC4.IfcColourRgb(null, c(1), c(3), c(5)), ratio(0)),
      ]);
      this.colourStyles.set(key, style);
    }
    return style;
  }

  /** Extrusion of a profile straight up by `depth`, as a Body/SweptSolid shape, optionally coloured. */
  private body(profile: InstanceType<typeof IFC4.IfcProfileDef>, depth: number, style?: StyleName) {
    return this.bodyOf([{ profile, depth }], style);
  }

  /** A body of several extruded solids, each with its own profile, depth and height in the frame. */
  private bodyOf(
    parts: { profile: InstanceType<typeof IFC4.IfcProfileDef>; depth: number; at?: number }[],
    style?: StyleName,
  ) {
    const solids = parts.map(({ profile, depth, at }) => {
      const position = at === undefined ? null : new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, at), null, null);
      const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, this.zAxis, posLen(depth));
      if (style) this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
      return solid;
    });
    return new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), solids);
  }

  private rectangle(cx: number, cy: number, xDim: number, yDim: number) {
    return new IFC4.IfcRectangleProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      new IFC4.IfcAxis2Placement2D(this.pt2(cx, cy), null),
      posLen(xDim),
      posLen(yDim),
    );
  }

  /** One leaf/frame/pane box: local X runs along the wall from the opening's centre, rects from its left edge. */
  private piece(r: Rect, depth: number, style: StyleName, width: number) {
    const profile = this.rectangle(r.x + r.w / 2 - width / 2, 0, r.w, depth);
    const at = r.z === 0 ? null : new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, r.z), null, null);
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, at, this.zAxis, posLen(r.h));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
    return solid;
  }

  /** A wall window's sill board: its plan rectangle swept up from its underside, just below the opening's bottom. */
  private sillBoard(s: WallSill) {
    const profile = this.rectangle(s.centreX, s.centreY, s.width, s.depth);
    const at = new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, s.bottom), null, null);
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, at, this.zAxis, posLen(s.thickness));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle("sill")], null));
    return solid;
  }

  /** A dormer window's sill board, in the front wall's frame: its elevation swept through the wall from its outer end. */
  private dormerSillBoard(s: DormerSill) {
    const profile = this.rectangle(s.centreX, s.bottom + s.thickness / 2, s.width, s.thickness);
    const at = new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, s.z), null, null);
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, at, this.zAxis, posLen(s.depth));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle("sill")], null));
    return solid;
  }

  /**
   * Pset_WindowCommon.HasSillExternal on every wall and dormer window: TRUE when a sill board is
   * written, FALSE otherwise. One set per value, shared by its windows and written only if used, so
   * the GlobalIds depend on the value alone. Roof windows never reach here.
   */
  private sillProperties() {
    for (const value of [true, false]) {
      const windows = this.sillWindows[String(value) as "true" | "false"];
      if (!windows.length) continue;
      const property = this.write(
        new IFC4.IfcPropertySingleValue(ident("HasSillExternal"), null, new IFC4.IfcBoolean(value), null),
      );
      const set = this.write(
        new IFC4.IfcPropertySet(
          guid(`Pset_WindowCommon#HasSillExternal#${value}`),
          null,
          label("Pset_WindowCommon"),
          null,
          [property],
        ),
      );
      this.write(
        new IFC4.IfcRelDefinesByProperties(
          guid(`Pset_WindowCommon#HasSillExternal#${value}#properties`),
          null,
          null,
          null,
          windows,
          set,
        ),
      );
    }
  }

  // ── Spatial structure ─────────────────────────────────────────────────────

  building(model: BuildingModel): void {
    const units = new IFC4.IfcUnitAssignment([
      new IFC4.IfcSIUnit(IFC4.IfcUnitEnum.LENGTHUNIT, IFC4.IfcSIPrefix.MILLI, IFC4.IfcSIUnitName.METRE),
      new IFC4.IfcSIUnit(IFC4.IfcUnitEnum.AREAUNIT, null, IFC4.IfcSIUnitName.SQUARE_METRE),
      new IFC4.IfcSIUnit(IFC4.IfcUnitEnum.VOLUMEUNIT, null, IFC4.IfcSIUnitName.CUBIC_METRE),
      new IFC4.IfcSIUnit(IFC4.IfcUnitEnum.PLANEANGLEUNIT, null, IFC4.IfcSIUnitName.RADIAN),
    ]);

    // northAngle is degrees counter-clockwise from plan +y; TrueNorth is that direction as a vector.
    const north = ((model.site.northAngle ?? 0) * Math.PI) / 180;
    const trueNorth =
      north === 0 ? null : new IFC4.IfcDirection([real(round9(-Math.sin(north))), real(round9(Math.cos(north)))]);
    const context = new IFC4.IfcGeometricRepresentationContext(
      null,
      label("Model"),
      new IFC4.IfcDimensionCount(3),
      real(1e-5),
      new IFC4.IfcAxis2Placement3D(this.origin3, null, null),
      trueNorth,
    );
    const sub = (name: string, view: InstanceType<typeof IFC4.IfcGeometricProjectionEnum>) =>
      new IFC4.IfcGeometricRepresentationSubContext(label(name), label("Model"), context, null, view, null);
    this.bodyCtx = sub("Body", IFC4.IfcGeometricProjectionEnum.MODEL_VIEW);
    this.axisCtx = sub("Axis", IFC4.IfcGeometricProjectionEnum.GRAPH_VIEW);
    this.footprintCtx = sub("FootPrint", IFC4.IfcGeometricProjectionEnum.PLAN_VIEW);

    const project = this.write(
      new IFC4.IfcProject(
        guid(model.project.id),
        null,
        label(model.project.name),
        null,
        null,
        null,
        null,
        [context],
        units,
      ),
    );
    // Sub-contexts are only reachable by inverse, so write them explicitly.
    for (const c of [this.bodyCtx, this.axisCtx, this.footprintCtx]) this.write(c);

    const sitePlacement = this.placement(null, 0, 0, 0);
    const site = this.write(
      new IFC4.IfcSite(
        guid(model.site.id),
        null,
        label(model.site.name),
        null,
        null,
        sitePlacement,
        null,
        null,
        IFC4.IfcElementCompositionEnum.ELEMENT,
        null,
        null,
        null,
        null,
        null,
      ),
    );
    const buildingPlacement = this.placement(sitePlacement, 0, 0, 0);
    const building = this.write(
      new IFC4.IfcBuilding(
        guid(model.building.id),
        null,
        label(model.building.name),
        null,
        null,
        buildingPlacement,
        null,
        null,
        IFC4.IfcElementCompositionEnum.ELEMENT,
        null,
        // ElevationOfTerrain: where the ground is against the building. ElevationOfRefHeight and
        // the address stay unset.
        len(groundLevel(model)),
        null,
      ),
    );

    this.write(new IFC4.IfcRelAggregates(guid(`${model.project.id}#aggregates`), null, null, null, project, [site]));
    this.write(new IFC4.IfcRelAggregates(guid(`${model.site.id}#aggregates`), null, null, null, site, [building]));

    this.doorDesigns = new Map((model.components?.doors ?? []).map((c) => [c.id, c]));
    this.windowDesigns = new Map((model.components?.windows ?? []).map((c) => [c.id, c]));
    const elevations = new Map(model.storeys.map((s) => [s.id, s.elevation]));
    const statuses = groundStatuses(model);
    const storeys = model.storeys.map((s) => this.storey(s, buildingPlacement, elevations, statuses.get(s.id)!));
    this.write(new IFC4.IfcRelAggregates(guid(`${model.building.id}#aggregates`), null, null, null, building, storeys));
    this.ground(model, site, sitePlacement);
    this.components(model, project);
    this.sillProperties();
  }

  /**
   * The ground: one IfcGeographicElement TERRAIN in the site, a thin slab whose top is at the
   * building's ground level, wider than the building, with a hole where the building stands and
   * over a sunken slab, so a storey below the ground or a sunken area is not covered by it. It is
   * derived from the model (see `groundSurface`), so it has no id of its own: its Tag is
   * GROUND_ELEMENT_ID. Nothing is written for a model with nothing to size it by.
   */
  private ground(
    model: BuildingModel,
    site: InstanceType<typeof IFC4.IfcSite>,
    sitePlacement: InstanceType<typeof IFC4.IfcLocalPlacement>,
  ) {
    const surface = groundSurface(model, this.context);
    if (!surface) return;
    // polygon-clipping closes its rings; closedPolyline closes them itself.
    const ring = (r: readonly [number, number][]) => this.closedPolyline(r.slice(0, -1).map(([x, y]) => v(x, y)));
    const parts = surface.polygons.map(([outline, ...holes]) => ({
      profile: holes.length
        ? new IFC4.IfcArbitraryProfileDefWithVoids(IFC4.IfcProfileTypeEnum.AREA, null, ring(outline!), holes.map(ring))
        : new IFC4.IfcArbitraryClosedProfileDef(IFC4.IfcProfileTypeEnum.AREA, null, ring(outline!)),
      depth: GROUND_THICKNESS,
    }));
    const element = this.write(
      new IFC4.IfcGeographicElement(
        guid(`${model.building.id}#ground`),
        null,
        label("Ground"),
        null,
        null,
        this.placement(sitePlacement, 0, 0, surface.level - GROUND_THICKNESS),
        new IFC4.IfcProductDefinitionShape(null, null, [this.bodyOf(parts, "terrain")]),
        ident(GROUND_ELEMENT_ID),
        IFC4.IfcGeographicElementTypeEnum.TERRAIN,
      ),
    );
    const contained = [element];
    // What the context models' holes cut out, as pieces of their own (one for each context group when there is more than one), so
    // the viewer can fill them when Context, or the group, is off.
    for (const piece of groundInfillPieces(model, this.context)) {
      const group = groundInfillGroup(piece.id);
      const parts = piece.polygons.map(([outline, ...holes]) => ({
        profile: holes.length
          ? new IFC4.IfcArbitraryProfileDefWithVoids(
              IFC4.IfcProfileTypeEnum.AREA,
              null,
              ring(outline!),
              holes.map(ring),
            )
          : new IFC4.IfcArbitraryClosedProfileDef(IFC4.IfcProfileTypeEnum.AREA, null, ring(outline!)),
        depth: GROUND_THICKNESS,
      }));
      contained.push(
        this.write(
          new IFC4.IfcGeographicElement(
            guid(`${model.building.id}#ground-infill${group === null ? "" : `:${group}`}`),
            null,
            label(group === null ? "Ground at context" : `Ground at context (${group})`),
            null,
            null,
            this.placement(sitePlacement, 0, 0, surface.level - GROUND_THICKNESS),
            new IFC4.IfcProductDefinitionShape(null, null, [this.bodyOf(parts, "terrain")]),
            ident(piece.id),
            IFC4.IfcGeographicElementTypeEnum.TERRAIN,
          ),
        ),
      );
    }
    this.write(
      new IFC4.IfcRelContainedInSpatialStructure(
        guid(`${model.building.id}#ground-contains`),
        null,
        null,
        null,
        contained,
        site,
      ),
    );
  }

  /**
   * A property set of single values on one object: the set, its properties and the
   * IfcRelDefinesByProperties that attaches it. `key` is the object's id and gives the set's
   * GlobalIds their derived keys (`<id>#<suffix>` and `<id>#<suffix>-rel`).
   */
  private propertySet(
    owner: Line,
    key: string,
    suffix: string,
    name: string,
    properties: { name: string; value: any }[],
  ) {
    const written = properties.map((p) =>
      this.write(new IFC4.IfcPropertySingleValue(ident(p.name), null, p.value, null)),
    );
    const set = this.write(new IFC4.IfcPropertySet(guid(`${key}#${suffix}`), null, label(name), null, written));
    this.write(new IFC4.IfcRelDefinesByProperties(guid(`${key}#${suffix}-rel`), null, null, null, [owner as any], set));
  }

  private storey(
    s: Storey,
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
    elevations: Map<string, number>,
    status: GroundStatus,
  ) {
    const placement = this.placement(parent, 0, 0, s.elevation);
    const storey = this.write(
      new IFC4.IfcBuildingStorey(
        guid(s.id),
        null,
        label(s.name),
        null,
        null,
        placement,
        null,
        null,
        IFC4.IfcElementCompositionEnum.ELEMENT,
        len(s.elevation),
      ),
    );
    // AboveGround is an IfcLogical: .U. says the storey is partly above ground.
    this.propertySet(storey, s.id, "common", "Pset_BuildingStoreyCommon", [
      { name: "AboveGround", value: new IFC4.IfcLogical(LOGICAL[status]) },
    ]);

    // Every collection is written as STOREY_WRITES says, in this order: hosts before what they host.
    const contained: InstanceType<typeof IFC4.IfcProduct>[] = [];
    const written = new Map<
      string,
      { wall: Wall; entity: InstanceType<typeof IFC4.IfcWall>; placement: InstanceType<typeof IFC4.IfcLocalPlacement> }
    >();
    for (const w of s.walls) {
      const { wall, placement: wp } = this.wall(w, placement);
      written.set(w.id, { wall: w, entity: wall, placement: wp });
      contained.push(wall);
    }
    for (const o of s.openings.filter(isWallOpening)) {
      const host = written.get(o.wallId);
      if (!host) throw new Error(`${o.id}: wallId "${o.wallId}" is not a wall on ${s.id}`);
      const filling = this.opening(o, host.wall, host.placement, host.entity, s.rooms);
      if (filling) contained.push(filling);
    }
    for (const r of s.recesses ?? []) {
      const host = written.get(r.wallId);
      if (!host) throw new Error(`${r.id}: wallId "${r.wallId}" is not a wall on ${s.id}`);
      this.recess(r, host.wall, host.placement, host.entity);
    }
    for (const host of written.values()) {
      if (!host.wall.covering) continue;
      const openings = s.openings.filter(isWallOpening).filter((o) => o.wallId === host.wall.id);
      const recesses = (s.recesses ?? []).filter((r) => r.wallId === host.wall.id);
      contained.push(this.covering(host.wall, host.entity, host.placement, openings, recesses, s.walls, s.slabs));
    }
    for (const c of s.canopies ?? []) {
      const host = written.get(c.wallId);
      if (!host) throw new Error(`${c.id}: wallId "${c.wallId}" is not a wall on ${s.id}`);
      contained.push(this.canopy(c, host));
    }
    for (const sr of s.surrounds ?? []) {
      const host = written.get(sr.wallId);
      if (!host) throw new Error(`${sr.id}: wallId "${sr.wallId}" is not a wall on ${s.id}`);
      contained.push(this.surround(sr, host));
    }
    for (const slab of s.slabs) contained.push(this.slab(slab, placement));
    for (const stair of s.stairs ?? []) {
      const to = elevations.get(stair.toStoreyId);
      if (to === undefined)
        throw new Error(`${stair.id}: toStoreyId "${stair.toStoreyId}" is not a storey in the model`);
      contained.push(this.stair(stair, placement, to - s.elevation));
    }
    for (const railing of s.railings ?? []) contained.push(this.railing(railing, placement));
    for (const beam of s.beams ?? []) contained.push(this.beam(beam, placement));
    for (const truss of s.trusses ?? []) contained.push(this.truss(truss, placement));
    for (const gutter of s.gutters ?? []) contained.push(this.gutter(gutter, placement));
    for (const pipe of s.downpipes ?? []) contained.push(this.downpipe(pipe, placement));
    for (const c of s.chimneys ?? []) contained.push(this.chimney(c, placement));
    for (const furnishing of s.furnishings ?? []) contained.push(this.furnishing(furnishing, placement));
    for (const tree of s.trees ?? []) contained.push(this.tree(tree, placement));
    const planes = new Map<string, WrittenPlane>();
    for (const roof of s.roofs ?? []) contained.push(this.roof(roof, placement, planes));
    for (const w of s.openings.filter(isRoofWindow)) {
      const host = planes.get(w.roofPlaneId);
      if (!host) throw new Error(`${w.id}: roofPlaneId "${w.roofPlaneId}" is not a roof plane on ${s.id}`);
      contained.push(this.roofWindow(w, host));
    }
    for (const d of s.dormers ?? []) {
      const host = planes.get(d.roofPlaneId);
      if (!host) throw new Error(`${d.id}: roofPlaneId "${d.roofPlaneId}" is not a roof plane on ${s.id}`);
      contained.push(this.dormer(d, host, placement));
    }

    if (contained.length) {
      this.write(
        new IFC4.IfcRelContainedInSpatialStructure(guid(`${s.id}#contains`), null, null, null, contained, storey),
      );
    }
    if (s.rooms.length) {
      const spaces = s.rooms.map((r) => this.space(r, placement));
      this.write(new IFC4.IfcRelAggregates(guid(`${s.id}#spaces`), null, null, null, storey, spaces));
    }
    return storey;
  }

  // ── Elements ──────────────────────────────────────────────────────────────

  /** Wall placed at its start point with local X along the wall; body is a rectangle swept up. */
  private wall(w: Wall, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const L = wallLength(w);
    if (L === 0) throw new Error(`${w.id}: zero-length wall cannot be written to IFC`);
    const d = wallDirection(w);
    const placement = this.placement(parent, w.start.x, w.start.y, 0, round9(d.x), round9(d.y));
    const { left, right } = faceOffsets(w);
    const axis = new IFC4.IfcShapeRepresentation(this.axisCtx, label("Axis"), label("Curve2D"), [
      new IFC4.IfcPolyline([this.pt2(0, 0), this.pt2(L, 0)]),
    ]);
    const body = w.profile
      ? this.pitchedWallBody(w, left)
      : this.body(this.rectangle(L / 2, (left + right) / 2, L, w.thickness), wallHeight(w), wallStyle(w));
    const wall = this.write(
      new IFC4.IfcWall(
        guid(w.id),
        null,
        label(w.name ?? w.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [axis, body]),
        ident(w.id),
        IFC4.IfcWallTypeEnum.NOTDEFINED,
      ),
    );
    return { wall, placement };
  }

  /**
   * A wall's covering: an IfcCovering CLADDING lying outside the wall's covered face, related to the
   * wall by IfcRelCoversBldgElements. Its body is the face's outline (the wall's side elevation, with
   * a notch where a door reaches the floor and a hole for every other opening or recess on that face)
   * extruded across the covering's thickness, in the covering's own colour. It carries its own Tag,
   * so the round trip counts it apart from its wall.
   */
  private covering(
    w: Wall,
    wallEntity: InstanceType<typeof IFC4.IfcWall>,
    wallPlacement: InstanceType<typeof IFC4.IfcLocalPlacement>,
    openings: readonly WallOpening[],
    recesses: readonly Recess[],
    walls: readonly Wall[],
    slabs: readonly Slab[],
  ) {
    const drop = coveringDrop(slabs);
    const { outer, holes } = coveringProfile(w, openings, recesses, drop);
    const ring = (pts: readonly Vec[]) => this.closedPolyline(pts.map((p) => v(round9(p.x), round9(p.y))));
    const profile = holes.length
      ? new IFC4.IfcArbitraryProfileDefWithVoids(IFC4.IfcProfileTypeEnum.AREA, null, ring(outer), holes.map(ring))
      : new IFC4.IfcArbitraryClosedProfileDef(IFC4.IfcProfileTypeEnum.AREA, null, ring(outer));
    // As pitchedWallBody: local X along the wall, Y up, and the extrusion running across to the right
    // from the covering's left-most face.
    const { from, to } = coveringSpan(w);
    const position = new IFC4.IfcAxis2Placement3D(
      this.pt3(0, round9(to), 0),
      new IFC4.IfcDirection([real(0), real(-1), real(0)]),
      new IFC4.IfcDirection([real(1), real(0), real(0)]),
    );
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, this.zAxis, posLen(round9(to - from)));
    const style = this.colourStyle(w.covering!.colour);
    this.write(new IFC4.IfcStyledItem(solid, [style], null));
    // The returns lining its openings and the wraps round its free ends, each a box in wall coordinates.
    const pieces = coveringBoxes(w, openings, walls, drop).map((b) => {
      const rect = this.rectangle(
        (b.along[0] + b.along[1]) / 2,
        (b.across[0] + b.across[1]) / 2,
        b.along[1] - b.along[0],
        b.across[1] - b.across[0],
      );
      const at = new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, round9(b.up[0])), null, null);
      const piece = new IFC4.IfcExtrudedAreaSolid(rect, at, this.zAxis, posLen(round9(b.up[1] - b.up[0])));
      this.write(new IFC4.IfcStyledItem(piece, [style], null));
      return piece;
    });
    const heads = coveringArchHeads(w, openings, drop).map((h) => {
      const profile = new IFC4.IfcArbitraryClosedProfileDef(IFC4.IfcProfileTypeEnum.AREA, null, ring(h.outline));
      const position = new IFC4.IfcAxis2Placement3D(
        this.pt3(0, round9(h.across[1]), 0),
        new IFC4.IfcDirection([real(0), real(-1), real(0)]),
        new IFC4.IfcDirection([real(1), real(0), real(0)]),
      );
      const piece = new IFC4.IfcExtrudedAreaSolid(
        profile,
        position,
        this.zAxis,
        posLen(round9(h.across[1] - h.across[0])),
      );
      this.write(new IFC4.IfcStyledItem(piece, [style], null));
      return piece;
    });
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [
      solid,
      ...pieces,
      ...heads,
    ]);
    const covering = this.write(
      new IFC4.IfcCovering(
        guid(coveringTag(w.id)),
        null,
        label(`${w.name ?? w.id} covering`),
        null,
        null,
        wallPlacement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(coveringTag(w.id)),
        IFC4.IfcCoveringTypeEnum.CLADDING,
      ),
    );
    this.write(new IFC4.IfcRelCoversBldgElements(guid(`${w.id}#covers`), null, null, null, wallEntity, [covering]));
    return covering;
  }

  /**
   * A wall's canopy: an IfcCovering ROOFING standing on the wall's face, related to the wall by
   * IfcRelCoversBldgElements. Its body is the board's plan rectangle swept up from its underside,
   * plus one console per corbel — its side elevation (across, up) swept along the wall — all in the
   * canopy colour and embedded into the wall (src/shared/geometry/canopy.ts). It carries its own
   * Tag, so the round trip counts it apart from its wall.
   */
  private canopy(
    c: Canopy,
    host: {
      wall: Wall;
      entity: InstanceType<typeof IFC4.IfcWall>;
      placement: InstanceType<typeof IFC4.IfcLocalPlacement>;
    },
  ) {
    const g = canopyGeometry(host.wall, c);
    const style = this.surfaceStyle("canopy");
    const board = new IFC4.IfcExtrudedAreaSolid(
      this.rectangle(
        (g.board.along[0] + g.board.along[1]) / 2,
        (g.board.across[0] + g.board.across[1]) / 2,
        g.board.along[1] - g.board.along[0],
        g.board.across[1] - g.board.across[0],
      ),
      new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, round9(g.board.bottom)), null, null),
      this.zAxis,
      posLen(round9(c.depth)),
    );
    this.write(new IFC4.IfcStyledItem(board, [style], null));
    const solids = [board];
    for (const corbel of g.corbels) {
      const profile = new IFC4.IfcArbitraryClosedProfileDef(
        IFC4.IfcProfileTypeEnum.AREA,
        null,
        this.closedPolyline(corbel.profile.map((p) => v(round9(p.x), round9(p.y)))),
      );
      // The profile's plane is (across, up): extrude along the wall from the corbel's near end.
      const position = new IFC4.IfcAxis2Placement3D(
        this.pt3(round9(corbel.along[0]), 0, 0),
        new IFC4.IfcDirection([real(1), real(0), real(0)]),
        new IFC4.IfcDirection([real(0), real(1), real(0)]),
      );
      const solid = new IFC4.IfcExtrudedAreaSolid(
        profile,
        position,
        this.zAxis,
        posLen(round9(corbel.along[1] - corbel.along[0])),
      );
      this.write(new IFC4.IfcStyledItem(solid, [style], null));
      solids.push(solid);
    }
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), solids);
    const covering = this.write(
      new IFC4.IfcCovering(
        guid(c.id),
        null,
        label(c.name ?? c.id),
        null,
        null,
        host.placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(c.id),
        IFC4.IfcCoveringTypeEnum.ROOFING,
      ),
    );
    this.write(new IFC4.IfcRelCoversBldgElements(guid(`${c.id}#covers`), null, null, null, host.entity, [covering]));
    return covering;
  }

  /**
   * A wall's surround: an IfcCovering MOLDING standing proud of the wall's face around a rectangle,
   * related to the wall by IfcRelCoversBldgElements. Its body is the band's non-overlapping boxes
   * (src/shared/geometry/surround.ts), each a plan rectangle swept up, all in the surround colour
   * and embedded into the wall. It carries its own Tag, so the round trip counts it apart from its
   * wall.
   */
  private surround(
    s: Surround,
    host: {
      wall: Wall;
      entity: InstanceType<typeof IFC4.IfcWall>;
      placement: InstanceType<typeof IFC4.IfcLocalPlacement>;
    },
  ) {
    const g = surroundGeometry(host.wall, s);
    const parts = g.boxes.map((b) => ({
      profile: this.rectangle(
        (b.along[0] + b.along[1]) / 2,
        (b.across[0] + b.across[1]) / 2,
        b.along[1] - b.along[0],
        b.across[1] - b.across[0],
      ),
      depth: round9(b.up[1] - b.up[0]),
      at: round9(b.up[0]),
    }));
    const covering = this.write(
      new IFC4.IfcCovering(
        guid(s.id),
        null,
        label(s.name ?? s.id),
        null,
        null,
        host.placement,
        new IFC4.IfcProductDefinitionShape(null, null, [this.bodyOf(parts, "surround")]),
        ident(s.id),
        IFC4.IfcCoveringTypeEnum.MOLDING,
      ),
    );
    this.write(new IFC4.IfcRelCoversBldgElements(guid(`${s.id}#covers`), null, null, null, host.entity, [covering]));
    return covering;
  }

  /**
   * A pitched wall's body: its side elevation extruded across the thickness. The solid carries its
   * own rotated position (X along the wall, Y up, Z across to the right) so the wall's product
   * placement stays in plan axes and its openings keep working. Extruding from the left face by the
   * thickness spans the justification's [right, left] offsets.
   */
  private pitchedWallBody(w: Wall, left: number) {
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(wallSideProfile(w).map((p) => v(round9(p.x), round9(p.y)))),
    );
    const position = new IFC4.IfcAxis2Placement3D(
      this.pt3(0, round9(left), 0),
      new IFC4.IfcDirection([real(0), real(-1), real(0)]),
      new IFC4.IfcDirection([real(1), real(0), real(0)]),
    );
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, this.zAxis, posLen(w.thickness));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(wallStyle(w))], null));
    return new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [solid]);
  }

  /**
   * An arched window's void: its elevation outline (rectangle to the springing, arc to the apex)
   * extruded across the wall, as pitchedWallBody extrudes a side elevation. It starts a clearance
   * outside the left face and runs through the thickness plus a clearance each side, so the cut is clean.
   */
  private archedVoidBody(width: number, height: number, rise: number, w: Wall) {
    const { left } = faceOffsets(w);
    const a = archGeometry(width, height, rise);
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(archOpeningOutline(a).map((p) => v(round9(p.x), round9(p.y)))),
    );
    const position = new IFC4.IfcAxis2Placement3D(
      this.pt3(0, round9(left + OPENING_CLEARANCE), 0),
      new IFC4.IfcDirection([real(0), real(-1), real(0)]),
      new IFC4.IfcDirection([real(1), real(0), real(0)]),
    );
    const solid = new IFC4.IfcExtrudedAreaSolid(
      profile,
      position,
      this.zAxis,
      posLen(w.thickness + 2 * OPENING_CLEARANCE),
    );
    return new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [solid]);
  }

  /**
   * One arched filling piece: its rect clipped to the arc, extruded across its depth (centred in the
   * wall like piece's boxes). A piece wholly above the arc clips to nothing and is left out. Local X
   * runs from the window's centre, the outline's x from its left edge.
   */
  private archedPiece(r: Rect, depth: number, style: StyleName, width: number, a: ArchGeometry) {
    const outline = archClipRectOutline(a, r.x, r.x + r.w, r.z, r.z + r.h);
    if (!outline.length) return undefined;
    return this.outlinePiece(outline, depth, style, width);
  }

  /** An elevation outline (x from the window's left edge, z up) extruded across its depth, centred in the wall. */
  private outlinePiece(outline: readonly Vec[], depth: number, style: StyleName, width: number) {
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(outline.map((p) => v(round9(p.x - width / 2), round9(p.y)))),
    );
    const position = new IFC4.IfcAxis2Placement3D(
      this.pt3(0, round9(depth / 2), 0),
      new IFC4.IfcDirection([real(0), real(-1), real(0)]),
      new IFC4.IfcDirection([real(1), real(0), real(0)]),
    );
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, this.zAxis, posLen(depth));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
    return solid;
  }

  /**
   * An opening becomes IfcOpeningElement (voids the wall) + IfcDoor/IfcWindow (fills the opening).
   * The opening is placed in wall coordinates at (offsetAlongWall, 0, sillHeight). A box, or for a
   * window with a reveal its splayed plan outline (src/geometry/opening.ts) extruded up its height.
   */
  private opening(
    o: WallOpening,
    w: Wall,
    wallPlacement: InstanceType<typeof IFC4.IfcLocalPlacement>,
    wallEntity: InstanceType<typeof IFC4.IfcElement>,
    rooms: readonly Room[],
  ): InstanceType<typeof IFC4.IfcDoor> | InstanceType<typeof IFC4.IfcWindow> | undefined {
    const { left, right } = faceOffsets(w);
    const mid = (left + right) / 2;
    const placement = this.placement(wallPlacement, o.offsetAlongWall, 0, o.sillHeight);
    const profile = isSplayed(o)
      ? new IFC4.IfcArbitraryClosedProfileDef(
          IFC4.IfcProfileTypeEnum.AREA,
          null,
          this.closedPolyline(
            openingProfile(w, o, OPENING_CLEARANCE).map((p) => ({
              x: round9(p.x - o.offsetAlongWall),
              y: round9(p.y),
            })),
          ),
        )
      : this.rectangle(o.width / 2, mid, o.width, w.thickness + 2 * OPENING_CLEARANCE);
    const body =
      o.kind === "window" && o.arch
        ? this.archedVoidBody(o.width, o.height, o.arch.rise, w)
        : this.body(profile, o.height);
    const doorway = o.kind === "door" && o.doorway === true;
    const opening = this.write(
      new IFC4.IfcOpeningElement(
        doorway ? guid(o.id) : guid(`${o.id}#opening`),
        null,
        doorway ? label(o.name ?? o.id) : label(`${o.id} opening`),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        doorway ? ident(o.id) : null,
        IFC4.IfcOpeningElementTypeEnum.OPENING,
      ),
    );
    this.write(new IFC4.IfcRelVoidsElement(guid(`${o.id}#voids`), null, null, null, wallEntity, opening));
    if (doorway) return undefined;
    const sill = o.kind === "window" ? wallSill(w, o, rooms) : undefined;
    const filling =
      o.kind === "door"
        ? this.door(
            o,
            doorLeafAcross(w, o, isFramed(o.componentId ? this.doorDesigns.get(o.componentId) : undefined)),
            placement,
            isInternalDoor(w, o, rooms),
          )
        : this.window(o, mid, placement, sill);
    if (o.kind === "window")
      this.sillWindows[String(sill !== undefined) as "true" | "false"].push(
        filling as InstanceType<typeof IFC4.IfcWindow>,
      );
    if (o.componentId) {
      this.instances.set(o.componentId, [...(this.instances.get(o.componentId) ?? []), filling]);
      if (o.kind === "window") this.usedInWalls.add(o.componentId);
    }
    this.write(new IFC4.IfcRelFillsElement(guid(`${o.id}#fills`), null, null, null, opening, filling));
    return filling;
  }

  /**
   * A recess is a blind void: an IfcOpeningElement RECESS that voids the wall and has no filling. Its
   * box runs along the wall from `offsetAlongWall` for `width`, from the host face inward by `depth`,
   * and a little past the face so the cut is clean, up from `sillHeight` for `height`. It carries
   * the recess's id as its Tag, as a doorway's opening does, but a viewer builds no mesh for an
   * unfilled opening, so the id is only in the file.
   */
  private recess(
    r: Recess,
    w: Wall,
    wallPlacement: InstanceType<typeof IFC4.IfcLocalPlacement>,
    wallEntity: InstanceType<typeof IFC4.IfcElement>,
  ): void {
    const { left, right } = faceOffsets(w);
    const [from, to] =
      r.face === "left" ? [left - r.depth, left + OPENING_CLEARANCE] : [right - OPENING_CLEARANCE, right + r.depth];
    const placement = this.placement(wallPlacement, r.offsetAlongWall, 0, r.sillHeight);
    const body = this.body(this.rectangle(r.width / 2, (from + to) / 2, r.width, to - from), r.height);
    const opening = this.write(
      new IFC4.IfcOpeningElement(
        guid(r.id),
        null,
        label(r.name ?? r.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(r.id),
        IFC4.IfcOpeningElementTypeEnum.RECESS,
      ),
    );
    this.write(new IFC4.IfcRelVoidsElement(guid(`${r.id}#voids`), null, null, null, wallEntity, opening));
  }

  /**
   * IFC4 defines door handing looking along the door's local +Y (the opening direction): hinges on
   * the left are SINGLE_SWING_LEFT. We place the door with +Y pointing to the side it swings to.
   * The leaf fills the opening unless its component has a frame: that adds jambs and a head, and
   * the leaf shrinks to what is left. Frame boxes stand proud of the leaf like window frames.
   * An internal door's leaf is a four-panel door (src/shared/geometry/door.ts): a framework as deep as
   * the plain leaf, with thinner panels between. All pieces are centred in the leaf's depth, so the
   * panels are recessed on both faces. A door whose design has glazing instead has 50 mm deep
   * framing and 20 mm deep glazing-coloured panes, centred the same way; a sliding door's glazing
   * columns are its leaves, each with its own stiles, head rail, solid panel and pane grid (rows
   * and rowColumns within the leaf), abutting stile to stile. The framing and panels use
   * the design's material colour: `door` and `doorPanel` for wood (the default), `doorPvc` and
   * `doorPvcPanel` for pvc. A rolling door's leaf is a slatted curtain: its slats are the members, at
   * the framing depth and colour, and the grooves between them panels, at the panel depth and colour.
   */
  private door(d: Door, mid: number, openingPlacement: InstanceType<typeof IFC4.IfcLocalPlacement>, internal: boolean) {
    const swing = d.swing ?? { hinge: "start", side: "left" };
    const opensLeft = swing.side === "left"; // wall-local +Y is the wall's left
    const placement = this.placement(openingPlacement, d.width / 2, mid, 0, opensLeft ? 1 : -1, 0);
    const hingeOnDoorLeft = (swing.hinge === "start") === opensLeft;
    const design = d.componentId ? this.doorDesigns.get(d.componentId) : undefined;
    const styles = DOOR_MATERIAL_STYLES[design?.material ?? "wood"];
    const { leaf, frame, members, panels, glazing } = doorDivision(d, design, internal);
    const leafPieces = glazing.length
      ? [
          ...members.map((m) => this.piece(m, PANEL_THICKNESS, styles.framing, d.width)),
          ...glazing.map((p) => this.piece(p, INSET_PANEL_THICKNESS, "glazing", d.width)),
        ]
      : panels.length
        ? [
            ...members.map((m) => this.piece(m, PANEL_THICKNESS, styles.framing, d.width)),
            ...panels.map((p) => this.piece(p, INSET_PANEL_THICKNESS, styles.panel, d.width)),
          ]
        : [this.piece(leaf, PANEL_THICKNESS, styles.framing, d.width)];
    const items = [...leafPieces, ...frame.map((f) => this.piece(f, GLAZING_BAR_DEPTH, "frame", d.width))];
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), items);
    return this.write(
      new IFC4.IfcDoor(
        guid(d.id),
        null,
        label(d.name ?? d.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(d.id),
        posLen(d.height),
        posLen(d.width),
        IFC4.IfcDoorTypeEnum.DOOR,
        d.rolling
          ? IFC4.IfcDoorTypeOperationEnum.ROLLINGUP
          : d.sliding
            ? slidingOperation(design?.glazing?.columns.length ?? 2)
            : hingeOnDoorLeft
              ? IFC4.IfcDoorTypeOperationEnum.SINGLE_SWING_LEFT
              : IFC4.IfcDoorTypeOperationEnum.SINGLE_SWING_RIGHT,
        null,
      ),
    );
  }

  /**
   * Glass panes and, if its component has them, a frame and glazing bars (src/geometry/window.ts),
   * each a box swept up from its own height. A plain window is one pane filling the opening. An
   * external sill (src/shared/geometry/sill.ts) is one more box, below the opening and outside its wall.
   */
  private window(
    win: Window,
    mid: number,
    openingPlacement: InstanceType<typeof IFC4.IfcLocalPlacement>,
    sill?: WallSill,
  ) {
    const placement = this.placement(openingPlacement, win.width / 2, mid, 0);
    const design = win.componentId ? this.windowDesigns.get(win.componentId) : undefined;
    const division = windowDivision(win, design);
    const { panes, bars, frame } = division;
    const arch = division.arch;
    const glazingArc = division.innerArch ?? arch;
    const partitioning = windowPartitioning(design, arch !== undefined);
    const pieceOf = (r: Rect, depth: number, style: StyleName, a: ArchGeometry | undefined) =>
      a ? this.archedPiece(r, depth, style, win.width, a) : this.piece(r, depth, style, win.width);
    const items = [
      ...panes.map((p) => pieceOf(p, PANEL_THICKNESS, "glazing", glazingArc)),
      ...[...frame, ...bars].map((b) => pieceOf(b, GLAZING_BAR_DEPTH, "frame", frame.includes(b) ? arch : glazingArc)),
      ...(division.archHead ? [this.outlinePiece(division.archHead, GLAZING_BAR_DEPTH, "frame", win.width)] : []),
      ...(sill ? [this.sillBoard(sill)] : []),
    ].filter((s): s is NonNullable<typeof s> => s !== undefined);
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), items);
    return this.write(
      new IFC4.IfcWindow(
        guid(win.id),
        null,
        label(win.name ?? win.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(win.id),
        posLen(win.height),
        posLen(win.width),
        IFC4.IfcWindowTypeEnum.WINDOW,
        partitioning.value,
        partitioning.userDefined === null ? null : label(partitioning.userDefined),
      ),
    );
  }

  /**
   * Door and window components become IfcDoorType / IfcWindowType, declared in the project and
   * linked to the doors and windows that use them. A door type's operation is ROLLINGUP when every door
   * using it rolls, the sliding value when every door using it slides, else NOTDEFINED: handing (left or right) varies door by door, and each
   * IfcDoor keeps its own.
   */
  private components(model: BuildingModel, project: InstanceType<typeof IFC4.IfcProject>) {
    const types: InstanceType<typeof IFC4.IfcTypeObject>[] = [];
    const define = (id: string, type: InstanceType<typeof IFC4.IfcTypeObject>) => {
      types.push(this.write(type));
      const used = this.instances.get(id);
      if (used?.length) this.write(new IFC4.IfcRelDefinesByType(guid(`${id}#instances`), null, null, null, used, type));
    };
    for (const c of model.components?.doors ?? []) {
      const users = model.storeys
        .flatMap((s) => s.openings)
        .filter((o): o is Door => o.kind === "door" && o.componentId === c.id);
      const operation = !users.length
        ? IFC4.IfcDoorTypeOperationEnum.NOTDEFINED
        : users.every((o) => o.rolling)
          ? IFC4.IfcDoorTypeOperationEnum.ROLLINGUP
          : users.every((o) => o.sliding)
            ? slidingOperation(c.glazing?.columns.length ?? 2)
            : IFC4.IfcDoorTypeOperationEnum.NOTDEFINED;
      define(
        c.id,
        new IFC4.IfcDoorType(
          guid(c.id),
          null,
          label(c.name),
          null,
          null,
          null,
          null,
          label(c.id),
          null,
          IFC4.IfcDoorTypeEnum.DOOR,
          operation,
          null,
          null,
        ),
      );
    }
    for (const c of model.components?.windows ?? []) {
      const partitioning = windowPartitioning(c);
      define(
        c.id,
        new IFC4.IfcWindowType(
          guid(c.id),
          null,
          label(c.name),
          null,
          null,
          null,
          null,
          label(c.id),
          null,
          this.usedInRoofs.has(c.id) && !this.usedInWalls.has(c.id)
            ? IFC4.IfcWindowTypeEnum.SKYLIGHT
            : IFC4.IfcWindowTypeEnum.WINDOW,
          partitioning.value,
          null,
          partitioning.userDefined === null ? null : label(partitioning.userDefined),
        ),
      );
    }
    for (const kind of FURNISHING_KINDS) {
      const key = furnishingTypeKey(kind);
      if (!this.instances.has(key)) continue;
      define(key, this.furnishingType(kind, key));
    }
    if (types.length)
      this.write(new IFC4.IfcRelDeclares(guid(`${model.project.id}#types`), null, null, null, project, types));
  }

  /**
   * One type per furnishing kind used, written as an IfcFurnitureType or IfcSanitaryTerminalType
   * with the kind's predefined type. It holds no geometry because the size varies per instance, as
   * a door or window type does.
   */
  private furnishingType(kind: FurnishingKind, key: string) {
    const ifc = FURNISHING_IFC[kind];
    const name = label(kind.charAt(0).toUpperCase() + kind.slice(1).replace("-", " "));
    return ifc.class === "furniture"
      ? new IFC4.IfcFurnitureType(
          guid(key),
          null,
          name,
          null,
          null,
          null,
          null,
          label(kind),
          label(kind),
          IFC4.IfcAssemblyPlaceEnum.NOTDEFINED,
          IFC4.IfcFurnitureTypeEnum[ifc.predefined],
        )
      : new IFC4.IfcSanitaryTerminalType(
          guid(key),
          null,
          name,
          null,
          null,
          null,
          null,
          label(kind),
          label(kind),
          IFC4.IfcSanitaryTerminalTypeEnum[ifc.predefined],
        );
  }

  /** Slab top is at storey + elevationOffset; it is swept upwards from (top − thickness). */
  private slab(s: Slab, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const placement = this.placement(parent, 0, 0, s.elevationOffset - s.thickness);
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(s.outline),
    );
    return this.write(
      new IFC4.IfcSlab(
        guid(s.id),
        null,
        label(s.name ?? s.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [
          this.body(profile, s.thickness, SLAB_STYLES[s.material ?? "concrete"]),
        ]),
        ident(s.id),
        IFC4.IfcSlabTypeEnum.FLOOR,
      ),
    );
  }

  /**
   * A stair: an IfcStair container in the storey, with its flights and landings aggregated under it.
   * The container carries no body, so the stair's geometry is counted once, through its parts.
   * `rise` is what it climbs, from the containing storey to the one it names.
   */
  private stair(s: Stair, parent: InstanceType<typeof IFC4.IfcLocalPlacement>, rise: number) {
    const placement = this.placement(parent, 0, 0, 0);
    const flights = s.segments.filter((seg): seg is StairFlight => seg.kind === "flight");
    const stair = this.write(
      new IFC4.IfcStair(
        guid(s.id),
        null,
        label(s.name ?? s.id),
        null,
        null,
        placement,
        null,
        ident(s.id),
        s.segments.some((seg) => seg.kind === "winder") ? winderStairType(s.segments) : stairType(flights),
      ),
    );
    const levels = stairLevels(s, rise);
    const parts = levels.segments.map((l) => {
      if (l.kind === "winder") return this.stairWinder(l.segment, l, levels.riser, placement);
      return l.kind === "flight"
        ? this.stairFlight(l.segment, l, levels.riser, placement)
        : this.stairLanding(l.segment, l.level, placement);
    });
    this.write(new IFC4.IfcRelAggregates(guid(`${s.id}#aggregates`), null, null, null, stair, parts));
    return stair;
  }

  /**
   * A flight: its stepped side profile extruded across its width. The placement's X runs along the
   * flight and its Y is up, so the profile's (along, up) lands in the placement's (X, Y) and the
   * extrusion along the placement's Z spans the width, centred on the start→end line.
   */
  private stairFlight(
    f: StairFlight,
    level: FlightLevel,
    riser: number,
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
  ) {
    if (flightRun(f) === 0) throw new Error(`${f.id}: zero-run flight cannot be written to IFC`);
    const d = flightDirection(f);
    // The placement's Z, across the flight to the right of the run; the origin sits half a width to
    // the left so the extrusion is centred.
    const across = v(round9(d.y), round9(-d.x));
    const origin = v(f.start.x - across.x * (f.width / 2), f.start.y - across.y * (f.width / 2));
    const axis = new IFC4.IfcAxis2Placement3D(
      this.pt3(round9(origin.x), round9(origin.y), round9(level.base)),
      new IFC4.IfcDirection([real(across.x), real(across.y), real(0)]),
      new IFC4.IfcDirection([real(round9(d.x)), real(round9(d.y)), real(0)]),
    );
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(flightProfile(f, level.going, riser).map((p) => v(round9(p.x), round9(p.y)))),
    );
    return this.write(
      new IFC4.IfcStairFlight(
        guid(f.id),
        null,
        label(f.id),
        null,
        null,
        new IFC4.IfcLocalPlacement(parent, axis),
        new IFC4.IfcProductDefinitionShape(null, null, [this.body(profile, f.width, "stair")]),
        ident(f.id),
        new IFC4.IfcInteger(f.risers),
        new IFC4.IfcInteger(f.risers - 1),
        posLen(round9(riser)),
        posLen(round9(level.going)),
        IFC4.IfcStairFlightTypeEnum.STRAIGHT,
      ),
    );
  }

  /**
   * A railing: an IfcRailing in the storey with a swept top rail and, unless it is wall-mounted,
   * vertical posts. The rail solid is oriented with its local Z along the 3D run and its local X
   * across it, and positioned so its top surface is `height` above the walking surface. Each post
   * is a vertical box. A wall-mounted railing's body is the rail alone. All solids are positioned
   * in storey coordinates.
   */
  private railing(r: Railing, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const g = railingGeometry(r);
    const placement = this.placement(parent, 0, 0, 0);
    const railAt = new IFC4.IfcAxis2Placement3D(
      this.pt3(round9(g.rail.start.x), round9(g.rail.start.y), round9(g.rail.start.z)),
      new IFC4.IfcDirection([
        real(round9(g.rail.direction.x)),
        real(round9(g.rail.direction.y)),
        real(round9(g.rail.direction.z)),
      ]),
      new IFC4.IfcDirection([real(round9(g.rail.across.x)), real(round9(g.rail.across.y)), real(0)]),
    );
    const rail = new IFC4.IfcExtrudedAreaSolid(
      this.rectangle(0, 0, RAIL_WIDTH, RAIL_DEPTH),
      railAt,
      this.zAxis,
      posLen(round9(g.rail.length)),
    );
    this.write(new IFC4.IfcStyledItem(rail, [this.surfaceStyle("railing")], null));
    const posts = g.posts.map((p) => {
      const at = new IFC4.IfcAxis2Placement3D(this.pt3(round9(p.at.x), round9(p.at.y), round9(p.base)), null, null);
      const solid = new IFC4.IfcExtrudedAreaSolid(
        this.rectangle(0, 0, POST_SIZE, POST_SIZE),
        at,
        this.zAxis,
        posLen(round9(p.top - p.base)),
      );
      this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle("railing")], null));
      return solid;
    });
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [rail, ...posts]);
    const predefinedType =
      railingIsWallMounted(r) || g.startBase !== g.endBase
        ? IFC4.IfcRailingTypeEnum.HANDRAIL
        : IFC4.IfcRailingTypeEnum.GUARDRAIL;
    return this.write(
      new IFC4.IfcRailing(
        guid(r.id),
        null,
        label(r.name ?? r.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(r.id),
        predefinedType,
      ),
    );
  }

  /**
   * A straight structural member: an IfcBeam in the storey, with the top-face prism from the shared
   * beam geometry and the `structure` colour.
   */
  private beam(b: Beam, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const part = beamGeometry(beamSpec(b)).solid;
    const placement = this.prismFrame(part, parent);
    return this.write(
      new IFC4.IfcBeam(
        guid(b.id),
        null,
        label(b.name ?? b.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [this.prismBody(part, "structure")]),
        ident(b.id),
        IFC4.IfcBeamTypeEnum.BEAM,
      ),
    );
  }

  /**
   * An open gutter: an IfcPipeSegment (GUTTER) in the storey, the U section from the shared gutter
   * geometry extruded along its run, in the `drainage` colour.
   */
  private gutter(g: Gutter, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const part = gutterGeometry(gutterSpec(g)).solid;
    return this.write(
      new IFC4.IfcPipeSegment(
        guid(g.id),
        null,
        label(g.name ?? g.id),
        null,
        null,
        this.prismFrame(part, parent),
        new IFC4.IfcProductDefinitionShape(null, null, [this.prismBody(part, "drainage")]),
        ident(g.id),
        IFC4.IfcPipeSegmentTypeEnum.GUTTER,
      ),
    );
  }

  /**
   * A vertical downpipe: an IfcPipeSegment (RIGIDSEGMENT) in the storey, a hollow circle extruded up
   * from its bottom, in the `drainage` colour.
   */
  private downpipe(d: Downpipe, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const g = downpipeGeometry(downpipeSpec(d));
    const profile = new IFC4.IfcCircleHollowProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      null,
      posLen(round9(g.outerRadius)),
      posLen(round9(d.thickness)),
    );
    const body = this.body(profile, round9(g.length), "drainage");
    return this.write(
      new IFC4.IfcPipeSegment(
        guid(d.id),
        null,
        label(d.name ?? d.id),
        null,
        null,
        this.placement(parent, round9(d.at.x), round9(d.at.y), round9(d.bottom)),
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(d.id),
        IFC4.IfcPipeSegmentTypeEnum.RIGIDSEGMENT,
      ),
    );
  }

  /**
   * A rectangular chimney stack: an IfcChimney in the storey, the shared prism swept up from its
   * bottom, in the `chimney` colour.
   */
  /**
   * A chimney stack: an IfcChimney in the storey whose body is the masonry, with the cap and the pots
   * as further solids in the same body representation and the same placement, so the whole stack is
   * one element with one Tag and one colour.
   */
  private chimney(c: Chimney, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const g = chimneyGeometry(chimneySpec(c));
    const parts: { profile: InstanceType<typeof IFC4.IfcProfileDef>; depth: number; at?: number }[] = [
      { profile: this.outlineProfile(g.body.solid.outline), depth: round9(g.body.solid.depth) },
    ];
    if (g.cap) {
      parts.push({
        profile: this.outlineProfile(g.cap.solid.outline),
        depth: round9(g.cap.solid.depth),
        at: round9(g.height),
      });
    }
    const potsAt = round9(g.height + (c.cap?.thickness ?? 0));
    for (const centre of g.pots.centres) {
      parts.push({
        profile: new IFC4.IfcCircleProfileDef(
          IFC4.IfcProfileTypeEnum.AREA,
          null,
          new IFC4.IfcAxis2Placement2D(this.pt2(round9(centre.x), round9(centre.y)), null),
          posLen(round9(g.pots.radius)),
        ),
        depth: round9(g.pots.height),
        at: potsAt,
      });
    }
    return this.write(
      new IFC4.IfcChimney(
        guid(c.id),
        null,
        label(c.name ?? c.id),
        null,
        null,
        this.prismFrame(g.body.solid, parent),
        new IFC4.IfcProductDefinitionShape(null, null, [this.bodyOf(parts, "chimney")]),
        ident(c.id),
        IFC4.IfcChimneyTypeEnum.NOTDEFINED,
      ),
    );
  }

  /**
   * An A-shaped collar truss: an IfcElementAssembly (TRUSS) with no body, aggregating its two
   * RAFTER top chords and one COLLAR member. Every member carries the truss's Tag and a derived
   * GlobalId, so the round-trip sums their volumes under the truss id and the viewer and diff treat
   * the truss as one element.
   */
  private truss(t: Truss, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const assembly = this.write(
      new IFC4.IfcElementAssembly(
        guid(t.id),
        null,
        label(t.name ?? t.id),
        null,
        null,
        this.placement(parent, 0, 0, 0),
        null,
        ident(t.id),
        IFC4.IfcAssemblyPlaceEnum.SITE,
        IFC4.IfcElementAssemblyTypeEnum.TRUSS,
      ),
    );
    const members = trussMembers(t).map((member) =>
      this.member(
        member.beam,
        parent,
        t.id,
        member.name,
        member.role === "collar" ? IFC4.IfcMemberTypeEnum.COLLAR : IFC4.IfcMemberTypeEnum.RAFTER,
      ),
    );
    this.write(new IFC4.IfcRelAggregates(guid(`${t.id}#aggregates`), null, null, null, assembly, members));
    return assembly;
  }

  /** A truss member: an IfcMember carrying its truss's Tag, with a derived GlobalId and name. */
  private member(
    part: BeamSpec,
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
    tag: string,
    name: string,
    predefinedType: (typeof IFC4.IfcMemberTypeEnum)[keyof typeof IFC4.IfcMemberTypeEnum],
  ) {
    const solid = beamGeometry(part).solid;
    return this.write(
      new IFC4.IfcMember(
        guid(part.id),
        null,
        label(name),
        null,
        null,
        this.prismFrame(solid, parent),
        new IFC4.IfcProductDefinitionShape(null, null, [this.prismBody(solid, "structure")]),
        ident(tag),
        predefinedType,
      ),
    );
  }

  /**
   * A furnishing: an IfcFurniture or IfcSanitaryTerminal in the storey, placed at the centre of its
   * footprint with its local X turned by the rotation and its base at the storey floor plus
   * `elevationOffset`. The body is one extruded rectangle per part, in the furniture or sanitary
   * colour, with the overall outline as a FootPrint curve in the same placement. It is related to
   * its kind's type by IfcRelDefinesByType (see components()).
   */
  private furnishing(f: Furnishing, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const g = furnishingGeometry(f);
    const ifc = FURNISHING_IFC[f.kind];
    const angle = furnishingAngle(f);
    const placement = this.placement(
      parent,
      round9(f.at.x),
      round9(f.at.y),
      round9(g.base),
      round9(Math.cos(angle)),
      round9(Math.sin(angle)),
    );
    const style = ifc.class;
    const solids = g.parts.map((p) => {
      const solid = new IFC4.IfcExtrudedAreaSolid(
        this.rectangle(round9(p.x + p.width / 2), round9(p.y + p.depth / 2), round9(p.width), round9(p.depth)),
        p.z === 0 ? null : new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, round9(p.z)), null, null),
        this.zAxis,
        posLen(round9(p.height)),
      );
      this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
      return solid;
    });
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), solids);
    const { width, depth } = g.size;
    const footprint = new IFC4.IfcShapeRepresentation(this.footprintCtx, label("FootPrint"), label("Curve2D"), [
      this.closedPolyline([
        v(round9(-width / 2), round9(-depth / 2)),
        v(round9(width / 2), round9(-depth / 2)),
        v(round9(width / 2), round9(depth / 2)),
        v(round9(-width / 2), round9(depth / 2)),
      ]),
    ]);
    const shape = new IFC4.IfcProductDefinitionShape(null, null, [body, footprint]);
    const args = [guid(f.id), null, label(f.name ?? f.id), null, null, placement, shape, ident(f.id)] as const;
    const element =
      ifc.class === "furniture"
        ? new IFC4.IfcFurniture(...args, IFC4.IfcFurnitureTypeEnum[ifc.predefined])
        : new IFC4.IfcSanitaryTerminal(...args, IFC4.IfcSanitaryTerminalTypeEnum[ifc.predefined]);
    this.write(element);
    const key = furnishingTypeKey(f.kind);
    this.instances.set(key, [...(this.instances.get(key) ?? []), element]);
    return element;
  }

  /**
   * A tree (proof of concept): an IfcGeographicElement (VEGETATION) in the storey, placed at the
   * trunk's centre. The body is one extruded solid per part: bark for the trunk, foliage for the rest.
   */
  private tree(t: Tree, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const g = treeGeometry(t);
    const placement = this.placement(parent, round9(t.at.x), round9(t.at.y), round9(g.base));
    const solids = g.parts.map((p: TreePart) => {
      const profile =
        p.profile.kind === "circle"
          ? new IFC4.IfcCircleProfileDef(IFC4.IfcProfileTypeEnum.AREA, null, null, posLen(round9(p.profile.radius)))
          : this.rectangle(0, 0, round9(p.profile.width), round9(p.profile.thick));
      const position = new IFC4.IfcAxis2Placement3D(
        this.pt3(round9(p.origin.x), round9(p.origin.y), round9(p.origin.z)),
        new IFC4.IfcDirection([real(round9(p.axis.x)), real(round9(p.axis.y)), real(round9(p.axis.z))]),
        new IFC4.IfcDirection([real(round9(p.ref.x)), real(round9(p.ref.y)), real(round9(p.ref.z))]),
      );
      const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, this.zAxis, posLen(round9(p.length)));
      this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(p.role === "trunk" ? "bark" : "foliage")], null));
      return solid;
    });
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), solids);
    return this.write(
      new IFC4.IfcGeographicElement(
        guid(t.id),
        null,
        label(t.name ?? t.id),
        null,
        label("Tree"), // ObjectType: IFC4 has no VEGETATION, so USERDEFINED names it here
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(t.id),
        IFC4.IfcGeographicElementTypeEnum.USERDEFINED,
      ),
    );
  }

  /**
   * A winder: an IfcStairFlight of type WINDER with one solid per tread. An opening winder's tread
   * k is a solid block from its base to k risers above it. A closing winder's treads start one riser
   * below its base, so its first tread is the level the flight before it arrives at; its tread k's
   * block still rises k risers. The attributes count its treads, which are its risers; a fan of
   * wedges has no single tread length, so that one is left out.
   */
  private stairWinder(
    w: StairWinder,
    level: WinderLevel,
    riser: number,
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
  ) {
    const placement = this.placement(parent, 0, 0, round9(level.base - (level.closing ? riser : 0)));
    const parts = winderFan(w).treads.map((tread, k) => ({
      profile: new IFC4.IfcArbitraryClosedProfileDef(
        IFC4.IfcProfileTypeEnum.AREA,
        null,
        this.closedPolyline(tread.map((p) => v(round9(p.x), round9(p.y)))),
      ),
      depth: round9((k + 1) * riser),
    }));
    return this.write(
      new IFC4.IfcStairFlight(
        guid(w.id),
        null,
        label(w.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [this.bodyOf(parts, "stair")]),
        ident(w.id),
        new IFC4.IfcInteger(w.risers),
        new IFC4.IfcInteger(w.risers),
        posLen(round9(riser)),
        null,
        IFC4.IfcStairFlightTypeEnum.WINDER,
      ),
    );
  }

  /** A landing: its outline swept down from its level by its thickness, as an IfcSlab LANDING. */
  private stairLanding(l: StairLanding, level: number, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const placement = this.placement(parent, 0, 0, round9(level - l.thickness));
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(l.outline),
    );
    return this.write(
      new IFC4.IfcSlab(
        guid(l.id),
        null,
        label(l.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [this.body(profile, l.thickness, "stair")]),
        ident(l.id),
        IFC4.IfcSlabTypeEnum.LANDING,
      ),
    );
  }

  /**
   * A roof: an IfcRoof container in the storey, with each plane an IfcSlab ROOF aggregated under it.
   * The container carries no body, so the roof's geometry is counted once, through its planes. Telling
   * a gable from a hipped roof is not attempted: two or more pitched planes are NOTDEFINED.
   */
  private roof(r: Roof, parent: InstanceType<typeof IFC4.IfcLocalPlacement>, written: Map<string, WrittenPlane>) {
    const placement = this.placement(parent, 0, 0, 0);
    const pitched = r.planes.filter((p) => p.pitch > 0).length;
    const shape =
      pitched === 0
        ? IFC4.IfcRoofTypeEnum.FLAT_ROOF
        : pitched === 1 && r.planes.length === 1
          ? IFC4.IfcRoofTypeEnum.SHED_ROOF
          : IFC4.IfcRoofTypeEnum.NOTDEFINED;
    const roof = this.write(
      new IFC4.IfcRoof(guid(r.id), null, label(r.name ?? r.id), null, null, placement, null, ident(r.id), shape),
    );
    const planes = r.planes.map((p) => {
      const plane = this.roofPlane(p, placement);
      written.set(p.id, plane);
      return plane.entity;
    });
    this.write(new IFC4.IfcRelAggregates(guid(`${r.id}#aggregates`), null, null, null, roof, planes));
    return roof;
  }

  /**
   * A roof plane: placed in its underside, with local X along the eaves, Y up the slope and Z the
   * upward normal. Its profile is the outline's true shape in that plane, extruded along global +Z
   * (oblique in the local frame) by thickness / cos(pitch), so its edges are plumb and planes sharing
   * an edge share a vertical face (see src/shared/geometry/roof.ts).
   */
  private roofPlane(p: RoofPlane, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const f = planeFrame(p);
    const dir = (d: { x: number; y: number; z: number }) =>
      new IFC4.IfcDirection([real(round9(d.x)), real(round9(d.y)), real(round9(d.z))]);
    const axis = new IFC4.IfcAxis2Placement3D(
      this.pt3(round9(f.origin.x), round9(f.origin.y), round9(f.origin.z)),
      dir(f.z),
      dir(f.x),
    );
    const profile = new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(profileOutline(p).map((q) => v(round9(q.x), round9(q.y)))),
    );
    const solid = new IFC4.IfcExtrudedAreaSolid(
      profile,
      null,
      dir(extrusionDirection(p)),
      posLen(round9(verticalDepth(p))),
    );
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle("roof")], null));
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [solid]);
    const placement = new IFC4.IfcLocalPlacement(parent, axis);
    const entity = this.write(
      new IFC4.IfcSlab(
        guid(p.id),
        null,
        label(p.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(p.id),
        IFC4.IfcSlabTypeEnum.ROOF,
      ),
    );
    return { plane: p, entity, placement };
  }

  /**
   * A rectangular hole through a roof plane, square to the slope: an IfcOpeningElement placed in the
   * plane's frame at the rectangle's near-bottom corner, OPENING_CLEARANCE below the underside, and
   * extruded along the normal to OPENING_CLEARANCE above the top surface, voiding the plane's slab.
   * Returns the opening and its placement, whose X runs along the eaves, Y up the slope and Z out.
   * A roof window fills it; a dormer (ELM-33) will cut one with no filling.
   */
  private roofOpening(host: WrittenPlane, rect: FrameRect, id: string) {
    const [w, h] = [rect.x1 - rect.x0, rect.y1 - rect.y0];
    const placement = this.placement(host.placement, rect.x0, rect.y0, -OPENING_CLEARANCE);
    const body = this.body(this.rectangle(w / 2, h / 2, w, h), host.plane.thickness + 2 * OPENING_CLEARANCE);
    const opening = this.write(
      new IFC4.IfcOpeningElement(
        guid(`${id}#opening`),
        null,
        label(`${id} opening`),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        null,
        IFC4.IfcOpeningElementTypeEnum.OPENING,
      ),
    );
    this.write(new IFC4.IfcRelVoidsElement(guid(`${id}#voids`), null, null, null, host.entity, opening));
    return { opening, placement };
  }

  /**
   * A roof window: the plane's opening, filled by a SKYLIGHT IfcWindow made of a wall window's pieces
   * laid in the slope. The window's own axes are the wall window's: X along the eaves, Z up the
   * slope (a wall window's up), Y into the roof (its depth). Its depth is centred so the frame's
   * outer face lies in the plane's top surface, where a roof window sits at the tile line.
   */
  private roofWindow(win: RoofWindow, host: WrittenPlane) {
    const { opening, placement: openingPlacement } = this.roofOpening(host, roofWindowRect(win), win.id);
    const depthCentre = host.plane.thickness - GLAZING_BAR_DEPTH / 2 + OPENING_CLEARANCE;
    const placement = new IFC4.IfcLocalPlacement(
      openingPlacement,
      new IFC4.IfcAxis2Placement3D(
        this.pt3(win.width / 2, 0, depthCentre),
        new IFC4.IfcDirection([real(0), real(1), real(0)]),
        new IFC4.IfcDirection([real(1), real(0), real(0)]),
      ),
    );
    const design = win.componentId ? this.windowDesigns.get(win.componentId) : undefined;
    const { panes, bars, frame } = windowDivision(win, design);
    const partitioning = windowPartitioning(design);
    const items = [
      ...panes.map((p) => this.piece(p, PANEL_THICKNESS, "glazing", win.width)),
      ...[...frame, ...bars].map((b) => this.piece(b, GLAZING_BAR_DEPTH, "frame", win.width)),
    ];
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), items);
    const filling = this.write(
      new IFC4.IfcWindow(
        guid(win.id),
        null,
        label(win.name ?? win.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(win.id),
        posLen(win.height),
        posLen(win.width),
        IFC4.IfcWindowTypeEnum.SKYLIGHT,
        partitioning.value,
        partitioning.userDefined === null ? null : label(partitioning.userDefined),
      ),
    );
    if (win.componentId) {
      this.instances.set(win.componentId, [...(this.instances.get(win.componentId) ?? []), filling]);
      this.usedInRoofs.add(win.componentId);
    }
    this.write(new IFC4.IfcRelFillsElement(guid(`${win.id}#fills`), null, null, null, opening, filling));
    return filling;
  }

  /** A prism's placement: profile origin, profile X, and local Z (the extrusion direction). */
  private prismFrame(part: PrismSolid, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const dir = (v: { x: number; y: number; z: number }) =>
      new IFC4.IfcDirection([real(round9(v.x)), real(round9(v.y)), real(round9(v.z))]);
    return new IFC4.IfcLocalPlacement(
      parent,
      new IFC4.IfcAxis2Placement3D(
        this.pt3(round9(part.origin.x), round9(part.origin.y), round9(part.origin.z)),
        dir(part.z),
        dir(part.x),
      ),
    );
  }

  /** A prism's body: its closed profile extruded along the frame's local Z by `depth`. */
  private prismBody(part: PrismSolid, style: StyleName) {
    return new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [
      this.prismSolid(part, style, null),
    ]);
  }

  /** A closed outline in a profile frame's XY as an area profile. */
  private outlineProfile(outline: readonly Vec[]) {
    return new IFC4.IfcArbitraryClosedProfileDef(
      IFC4.IfcProfileTypeEnum.AREA,
      null,
      this.closedPolyline(outline.map((q) => v(round9(q.x), round9(q.y)))),
    );
  }

  /**
   * A prism's extruded solid, at `position` in its placement (null: the placement itself), along
   * the part's oblique `direction` when it has one, else its local Z.
   */
  private prismSolid(
    part: PrismSolid,
    style: StyleName,
    position: InstanceType<typeof IFC4.IfcAxis2Placement3D> | null,
  ) {
    const profile = this.outlineProfile(part.outline);
    const along = part.direction ? this.direction(part.direction) : this.zAxis;
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, position, along, posLen(round9(part.depth)));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
    return solid;
  }

  private direction(v: { x: number; y: number; z: number }) {
    return new IFC4.IfcDirection([real(round9(v.x)), real(round9(v.y)), real(round9(v.z))]);
  }

  /** A prism's frame as a position inside a placement at the storey origin. */
  private prismPosition(part: PrismSolid) {
    return new IFC4.IfcAxis2Placement3D(
      this.pt3(round9(part.origin.x), round9(part.origin.y), round9(part.origin.z)),
      this.direction(part.z),
      this.direction(part.x),
    );
  }

  /** A dormer wall: an IfcWall carrying the dormer's Tag, with a derived GlobalId. */
  private dormerWall(
    part: PrismSolid,
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
    tag: string,
    name: string,
    skin?: { style: StyleName; thickness: number; outerAtStart: boolean },
  ) {
    const placement = this.prismFrame(part, parent);
    // A part with a skin is its own colour through and a finish on its outer face, a slice of the
    // extrusion in its own colour: the first slice when the outer face is where the extrusion starts,
    // else the last.
    const body = skin
      ? new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), [
          this.prismSolid(
            { ...part, depth: skin.thickness },
            skin.style,
            skin.outerAtStart
              ? null
              : new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, part.depth - skin.thickness), null, null),
          ),
          this.prismSolid(
            { ...part, depth: part.depth - skin.thickness },
            "wall",
            skin.outerAtStart ? new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, skin.thickness), null, null) : null,
          ),
        ])
      : this.prismBody(part, "wall");
    const entity = this.write(
      new IFC4.IfcWall(
        guid(part.id),
        null,
        label(name),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(tag),
        IFC4.IfcWallTypeEnum.NOTDEFINED,
      ),
    );
    return { entity, placement };
  }

  /**
   * A dormer roof slab: an IfcSlab ROOF carrying the dormer's Tag. A shed roof is one prism placed
   * at its own frame; a gabled roof's two sides are two solids, each at its own position.
   */
  private dormerSlab(
    parts: PrismSolid[],
    parent: InstanceType<typeof IFC4.IfcLocalPlacement>,
    tag: string,
    name: string,
  ) {
    const [only] = parts;
    const single = parts.length === 1 && only;
    const placement = single ? this.prismFrame(only, parent) : this.placement(parent, 0, 0, 0);
    const body = single
      ? this.prismBody(only, "roof")
      : new IFC4.IfcShapeRepresentation(
          this.bodyCtx,
          label("Body"),
          label("SweptSolid"),
          parts.map((part) => this.prismSolid(part, "roof", this.prismPosition(part))),
        );
    return this.write(
      new IFC4.IfcSlab(
        guid(`${tag}#roof`),
        null,
        label(name),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(tag),
        IFC4.IfcSlabTypeEnum.ROOF,
      ),
    );
  }

  /** A pane or frame box in the dormer's front wall, centred in its thickness. */
  private dormerPiece(r: Rect, depth: number, style: StyleName, width: number, wallThickness: number) {
    const profile = this.rectangle(r.x + r.w / 2 - width / 2, r.z + r.h / 2, r.w, r.h);
    const at = new IFC4.IfcAxis2Placement3D(this.pt3(0, 0, wallThickness / 2 - depth / 2), null, null);
    const solid = new IFC4.IfcExtrudedAreaSolid(profile, at, this.zAxis, posLen(depth));
    this.write(new IFC4.IfcStyledItem(solid, [this.surfaceStyle(style)], null));
    return solid;
  }

  /**
   * The dormer's window: an IfcOpeningElement voids the front wall, and an IfcWindow WINDOW fills
   * it. Both carry the dormer's Tag on the window, and their own derived GlobalIds.
   */
  private dormerWindow(
    d: Dormer,
    front: { entity: InstanceType<typeof IFC4.IfcWall>; placement: InstanceType<typeof IFC4.IfcLocalPlacement> },
  ) {
    const win = d.window;
    const x = (d.width - win.width) / 2;
    const openingPlacement = new IFC4.IfcLocalPlacement(
      front.placement,
      new IFC4.IfcAxis2Placement3D(this.pt3(round9(x), round9(win.sillHeight), -OPENING_CLEARANCE), null, null),
    );
    const openingBody = this.body(
      this.rectangle(win.width / 2, win.height / 2, win.width, win.height),
      d.wallThickness + 2 * OPENING_CLEARANCE,
    );
    const opening = this.write(
      new IFC4.IfcOpeningElement(
        guid(`${d.id}#window#opening`),
        null,
        label(`${d.id} window opening`),
        null,
        null,
        openingPlacement,
        new IFC4.IfcProductDefinitionShape(null, null, [openingBody]),
        null,
        IFC4.IfcOpeningElementTypeEnum.OPENING,
      ),
    );
    this.write(new IFC4.IfcRelVoidsElement(guid(`${d.id}#window#voids`), null, null, null, front.entity, opening));

    const winPlacement = new IFC4.IfcLocalPlacement(
      front.placement,
      new IFC4.IfcAxis2Placement3D(this.pt3(round9(x + win.width / 2), round9(win.sillHeight), 0), null, null),
    );
    const design = win.componentId ? this.windowDesigns.get(win.componentId) : undefined;
    const { panes, bars, frame } = windowDivision(win, design);
    const partitioning = windowPartitioning(design);
    const sill = dormerSill(d);
    const items = [
      ...panes.map((p) => this.dormerPiece(p, PANEL_THICKNESS, "glazing", win.width, d.wallThickness)),
      ...[...frame, ...bars].map((b) => this.dormerPiece(b, GLAZING_BAR_DEPTH, "frame", win.width, d.wallThickness)),
      ...(sill ? [this.dormerSillBoard(sill)] : []),
    ];
    const body = new IFC4.IfcShapeRepresentation(this.bodyCtx, label("Body"), label("SweptSolid"), items);
    const window = this.write(
      new IFC4.IfcWindow(
        guid(`${d.id}#window`),
        null,
        label(`${d.id} window`),
        null,
        null,
        winPlacement,
        new IFC4.IfcProductDefinitionShape(null, null, [body]),
        ident(d.id),
        posLen(win.height),
        posLen(win.width),
        IFC4.IfcWindowTypeEnum.WINDOW,
        partitioning.value,
        partitioning.userDefined === null ? null : label(partitioning.userDefined),
      ),
    );
    if (win.componentId) {
      this.instances.set(win.componentId, [...(this.instances.get(win.componentId) ?? []), window]);
      this.usedInWalls.add(win.componentId);
    }
    this.write(new IFC4.IfcRelFillsElement(guid(`${d.id}#window#fills`), null, null, null, opening, window));
    this.sillWindows[String(sill !== undefined) as "true" | "false"].push(window);
    return window;
  }

  /**
   * A dormer: its host-plane opening (no filling), an IfcBuildingElementProxy aggregating the front
   * wall, two cheeks, roof slab and window. Every part carries the dormer's Tag, so the viewer and
   * the diff see one element.
   */
  private dormer(d: Dormer, host: WrittenPlane, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    this.roofOpening(host, dormerOpeningRect(d), d.id);
    const proxy = this.write(
      new IFC4.IfcBuildingElementProxy(
        guid(d.id),
        null,
        label(d.name ?? d.id),
        null,
        label("Dormer"),
        this.placement(parent, 0, 0, 0),
        null,
        ident(d.id),
        IFC4.IfcBuildingElementProxyTypeEnum.USERDEFINED,
      ),
    );
    const front = this.dormerWall(dormerFrontWall(d, host.plane), parent, d.id, `${d.id} front`);
    const [cheekStart, cheekEnd] = dormerCheeks(d, host.plane);
    // The cheeks' outer faces are the roof's finish, so they take its colour; their inside and the front
    // wall are the house's.
    // Each cheek is extruded from its profile plane; the outer face is that plane when the extrusion runs
    // towards the other cheek, and the far end when it runs away.
    const skinOf = (part: PrismSolid, other: PrismSolid) => {
      const toward =
        part.z.x * (other.origin.x - part.origin.x) +
        part.z.y * (other.origin.y - part.origin.y) +
        part.z.z * (other.origin.z - part.origin.z);
      return { style: "roof" as const, thickness: CHEEK_SKIN, outerAtStart: toward > 0 };
    };
    const start = this.dormerWall(cheekStart, parent, d.id, `${d.id} cheek start`, skinOf(cheekStart, cheekEnd));
    const end = this.dormerWall(cheekEnd, parent, d.id, `${d.id} cheek end`, skinOf(cheekEnd, cheekStart));
    const roof = this.dormerSlab(dormerRoof(d, host.plane), parent, d.id, `${d.id} roof`);
    const window = this.dormerWindow(d, front);
    this.write(
      new IFC4.IfcRelAggregates(guid(`${d.id}#aggregates`), null, null, null, proxy, [
        front.entity,
        start.entity,
        end.entity,
        roof,
        window,
      ]),
    );
    return proxy;
  }

  /**
   * Rooms have no height in the schema yet, so spaces carry only a 2D FootPrint. Name holds our id
   * (IFC convention: Name is the space number), LongName the room name.
   */
  private space(r: Room, parent: InstanceType<typeof IFC4.IfcLocalPlacement>) {
    const placement = this.placement(parent, 0, 0, 0);
    const footprint = new IFC4.IfcShapeRepresentation(this.footprintCtx, label("FootPrint"), label("Curve2D"), [
      this.closedPolyline(r.outline),
    ]);
    return this.write(
      new IFC4.IfcSpace(
        guid(r.id),
        null,
        label(r.id),
        null,
        null,
        placement,
        new IFC4.IfcProductDefinitionShape(null, null, [footprint]),
        label(r.name),
        IFC4.IfcElementCompositionEnum.ELEMENT,
        IFC4.IfcSpaceTypeEnum.INTERNAL,
        null,
      ),
    );
  }
}

/** A roof plane as written: its model value, its IfcSlab and the placement that is its frame. */
interface WrittenPlane {
  plane: RoofPlane;
  entity: InstanceType<typeof IFC4.IfcSlab>;
  placement: InstanceType<typeof IFC4.IfcLocalPlacement>;
}

/** The GlobalId key of a furnishing kind's type; the `#` keeps it clear of every model id. */
const furnishingTypeKey = (kind: FurnishingKind): string => `furnishing-type#${kind}`;

/** Trim float noise from unit vectors (cos 90° etc.) so output is stable and readable. */
const round9 = (n: number): number => {
  const r = Math.round(n * 1e9) / 1e9;
  return r === 0 ? 0 : r;
};
