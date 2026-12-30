/**
 * The scene's plan-derived drawings: each storey's dimensions lying flat at its ceiling and its room
 * names and furnishing labels as camera-facing billboards, the plan's wall tops and floor fills, the
 * constraints as red labels and dotted spans, and the Diff's own plan layers. It owns those groups
 * and when the room and furnishing labels hide; the engine owns the model, the storey selection and
 * the site angles.
 */
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import type { ResolvedConstraint } from "../../shared/constraints/types.js";
import { wallHeight } from "../../shared/geometry/wall.js";
import {
  renderFloor,
  renderPlanAnnotations,
  furnishingTags,
  renderWallTops,
  roomTags,
  type Overlay,
} from "../../shared/render/plan.js";
import { C, FURNISHING_LABEL, ROOM_LABEL } from "../../shared/render/style.js";
import { isWallOpening } from "../../shared/schema/openings.js";
import type { BuildingModel, Storey } from "../../shared/schema/schema.js";
import {
  diffFloor,
  doorSwings,
  floorChange,
  floorOutlines,
  floorPieces,
  recolourPlan,
  removedPlan,
} from "../lib/diff.js";
import { onUnlessSnapshot } from "../lib/switches.js";
import { annotationVisibility } from "../lib/storeys.js";
import { billboard } from "./billboard.js";
import { markOverlay } from "./overlay-mark.js";
import { constraintLabels } from "./constraints.js";
import type { SceneContext } from "./context.js";
import { disposeTree, type Shared } from "./dispose.js";
import { FLOOR_LIFT, LABEL_LIFT, WALL_TOP_LIFT } from "./lifts.js";
import { createOverlayPool, overlayGroup, type OverlayLayer, type OverlayPool } from "./overlay.js";

export interface Labels {
  /** Frees and empties the label, constraint and plan layers, ready for the next model. */
  clear(): void;
  /**
   * The model's resolved constraints, or none when the file is absent: fetched once per model name,
   * until `forgetConstraints` says the model was rebuilt.
   */
  constraints(name: string): Promise<ResolvedConstraint[]>;
  /** Drop a rebuilt model's cached constraints, so the next `constraints` fetches them again. */
  forgetConstraints(name: string): void;
  /** One storey's labels, plan layers and constraints, each in its own group. */
  build(model: BuildingModel, resolved: readonly ResolvedConstraint[]): void;
  /**
   * Rebuild only what the Diff colours or adds to the plan, for the model `build` last drew: each
   * storey's wall tops and Diff layers. The dimensions, labels, floors and constraints stay. False,
   * having done nothing, when the plan drawn is not of `model`.
   */
  rebuildDiff(model: BuildingModel): boolean;
  /**
   * Show each storey's room labels, dimensions, constraints and furnishing labels only while no shown
   * storey lies above it, and hide its room and furnishing labels while its roof is drawn or
   * first-person mode is on.
   */
  updateAnnotationVisibility(): void;
  storeyLayers(): Map<string, THREE.Group[]>;
  planLayers(): THREE.Group;
  constraintLineMaterial(): LineMaterial;
  labelsVisible(): boolean;
  /** Whether the furnishing labels' own switch is on; **Room Labels** does not change it. */
  furnishingLabelsVisible(): boolean;
  constraintsVisible(): boolean;
  setLabelsVisible(on: boolean): void;
  setFurnishingLabelsVisible(on: boolean): void;
  setConstraintsVisible(on: boolean): void;
  setPlanVisible(on: boolean): void;
  /** Free everything, the shared overlay materials included: the viewer is going. */
  dispose(): void;
}

/** One storey's four drawn groups: its labels, its plan layers, its constraints and its furnishing labels. */
type StoreyGroups = [labels: THREE.Group, layers: THREE.Group, constraints: THREE.Group, furniture: THREE.Group];

export function createLabels(ctx: SceneContext): Labels {
  const labels = markOverlay(new THREE.Group());
  labels.visible = onUnlessSnapshot(ctx.params, "labels", ctx.snapshot);
  ctx.scene.add(labels);
  /**
   * Furnishing labels, under their own switch: on by default and off in snapshots, like the room
   * labels, but turned on and off by **Furniture Labels** and `?furniture=0|1`, not by `labels`.
   */
  const furnishingLabelRoot = markOverlay(new THREE.Group());
  furnishingLabelRoot.visible = onUnlessSnapshot(ctx.params, "furniture", ctx.snapshot);
  ctx.scene.add(furnishingLabelRoot);
  /** Constraint labels and dotted spans, off until the Constraints button or `?constraints=1`. */
  const constraints = markOverlay(new THREE.Group());
  constraints.visible = ctx.params.get("constraints") === "1";
  ctx.scene.add(constraints);
  /** The plan's floor fills and wall tops; hidden outside plan style. */
  const planLayers = new THREE.Group();
  planLayers.visible = false;
  ctx.scene.add(planLayers);
  /** The label and plan-layer groups drawn for each storey, so hiding it takes its drawings with it. */
  const storeyLayers = new Map<string, StoreyGroups>();
  /** The storeys built for the current model; the annotation rule needs their heights. */
  let storeys: Storey[] = [];
  /** The model `build` last drew, which `rebuildDiff` redraws the Diff of. */
  let builtModel: BuildingModel | null = null;
  /**
   * Each storey's plan layers that depend on the Diff (its wall tops, which the Diff recolours, and the
   * Diff's own layers), with the floor drawing they are drawn against.
   */
  const diffLayers = new Map<string, { group: THREE.Group; floor: Overlay }>();
  /** Each model's resolved constraints once fetched, by name, until it is rebuilt. */
  const constraintCache = new Map<string, Promise<ResolvedConstraint[]>>();

  /** A room or furnishing label and its text, for the test hooks. */
  interface LabelObject {
    id: string;
    lines: string[];
    object: THREE.Sprite;
  }
  const roomLabelObjects: LabelObject[] = [];
  const furnishingLabelObjects: LabelObject[] = [];
  /** The room labels of each storey, in their own group so hiding them leaves the dimension lines. */
  const roomTextGroups = new Map<string, THREE.Group>();
  /** Each storey's flat dimension lines, for the test hook. */
  const dimensionOverlays: { storey: string; object: THREE.Object3D }[] = [];
  /** Whether an object and every group above it is visible. */
  const isDrawn = (object: THREE.Object3D) => {
    for (let n: THREE.Object3D | null = object; n; n = n.parent) if (!n.visible) return false;
    return true;
  };
  const rowsOf = (list: LabelObject[]) =>
    list.map(({ id, lines, object }) => ({
      id,
      lines,
      y: object.position.y,
      drawn: isDrawn(object),
      sprite: object.isSprite,
      depthTest: object.material.depthTest,
    }));
  window.__elmsteadFurnishingLabels = () => rowsOf(furnishingLabelObjects);
  window.__elmsteadRoomLabelObjects = () => rowsOf(roomLabelObjects);
  window.__elmsteadDimensionOverlays = () =>
    dimensionOverlays.map(({ storey, object }) => ({ storey, drawn: isDrawn(object) }));

  /** Constraint labels draw above everything, including their dotted spans. */
  function constraintBillboard(lines: string[]): THREE.Sprite {
    const step = 14;
    return billboard(
      lines.map((text, i) => ({ text, size: 11, bold: true, dy: (i - (lines.length - 1) / 2) * step })),
      C.constraint,
      7,
      true,
    );
  }

  /** Red dotted spans: 4 cm wide in world units, at their storey's ceiling, occluded like its labels. */
  const constraintLineMaterial = new LineMaterial({
    color: C.constraint,
    linewidth: 0.04,
    worldUnits: true,
    dashed: true,
    dashSize: 0.15,
    gapSize: 0.1,
    depthWrite: false,
    transparent: true,
  });

  /** A red dotted span between two plan points, at scene height `y`, drawn over the model. */
  function constraintLine(from: { x: number; y: number }, to: { x: number; y: number }, y: number): Line2 {
    const geometry = new LineGeometry();
    geometry.setPositions([from.x / 1000, y, -from.y / 1000, to.x / 1000, y, -to.y / 1000]);
    const line = new Line2(geometry, constraintLineMaterial);
    line.computeLineDistances();
    line.frustumCulled = false; // a flat line's bounding sphere can miss the camera
    line.renderOrder = 6; // over the model, room labels and dimensions; under the red labels
    return line;
  }

  /**
   * The overlay materials each storey's drawings share, kept from model to model so a rebuilt drawing
   * reuses their shader programs (see OverlayPool). One pool per storey, because a floor change fades
   * one storey's drawings and not the others'; and one for its dimensions apart from its plan layers,
   * because Transparency fades the plan layers' materials (`fadePlan`) and not the dimensions'.
   */
  type PlanDrawing = "plan" | "dimensions";
  const pools = new Map<string, OverlayPool>();
  const poolOf = (storey: string, drawing: PlanDrawing) => {
    const key = `${drawing}|${storey}`;
    let pool = pools.get(key);
    if (!pool) pools.set(key, (pool = createOverlayPool()));
    return pool;
  };
  /** What freeing a drawing leaves alone: the constraint lines' one material and the pooled overlay materials. */
  const shared: Shared = {
    has: (resource) => resource === constraintLineMaterial || [...pools.values()].some((pool) => pool.has(resource)),
  };

  /** A storey's overlay drawing as flat scene geometry at height `y` (m), the drawing's north along −Z (IFC +Y). */
  const planGeometry = (
    storey: string,
    { nodes, bounds }: Overlay,
    y: number,
    layer: OverlayLayer,
    drawing: PlanDrawing = "plan",
  ) =>
    overlayGroup(nodes, bounds, y, layer, ctx.renderer.three.capabilities.getMaxAnisotropy(), poolOf(storey, drawing));

  /** Frees and empties the label, constraint and plan layers, ready for the next model. */
  function clear() {
    for (const obj of [
      ...labels.children,
      ...furnishingLabelRoot.children,
      ...constraints.children,
      ...planLayers.children,
    ])
      disposeTree(obj, shared);
    labels.clear();
    furnishingLabelRoot.clear();
    constraints.clear();
    planLayers.clear();
    storeyLayers.clear();
    diffLayers.clear();
    builtModel = null;
    storeys = [];
    roomLabelObjects.length = 0;
    furnishingLabelObjects.length = 0;
    roomTextGroups.clear();
    dimensionOverlays.length = 0;
  }

  function constraintsOf(name: string): Promise<ResolvedConstraint[]> {
    const cached = constraintCache.get(name);
    if (cached) return cached;
    const request = fetch(`/out/${name}.constraints.json`).then(async (res) =>
      res.ok ? ((await res.json()) as ResolvedConstraint[]) : [],
    );
    // A fetch that rejects, or a body that is not JSON, is not remembered: the next load tries again.
    // A missing file (404) is, as no constraints, until the model is rebuilt (see forgetConstraints).
    request.catch(() => {
      if (constraintCache.get(name) === request) constraintCache.delete(name);
    });
    constraintCache.set(name, request);
    return request;
  }

  /**
   * One storey's labels (dimensions and room tags at its ceiling), plan layers (wall tops and floor)
   * and constraints, each in its own group and shown or hidden with the storey.
   */
  function buildStoreyLayers(
    storey: Storey,
    model: BuildingModel,
    resolved: readonly ResolvedConstraint[],
  ): StoreyGroups {
    // Dimensions lying flat at the ceiling, over the wall tops' layer: lines drawn on the plan, not
    // text, so they stay a flat overlay while the labels are camera-facing billboards.
    const ceiling = Math.max(0, ...storey.walls.map((w) => wallHeight(w)));
    const y = (storey.elevation + ceiling + LABEL_LIFT) / 1000;
    const labelGroup = new THREE.Group();
    const dimensions = planGeometry(
      storey.id,
      renderPlanAnnotations(storey, { names: false }),
      y,
      { kind: "overlay", renderOrder: 1 },
      "dimensions",
    );
    dimensionOverlays.push({ storey: storey.id, object: dimensions });
    labelGroup.add(dimensions);
    // The room labels get their own group, so a roof or first-person mode can hide them alone.
    const roomText = new THREE.Group();
    for (const label of roomLabels(storey, y)) roomText.add(label);
    labelGroup.add(roomText);
    roomTextGroups.set(storey.id, roomText);
    const furnishingGroup = new THREE.Group();
    for (const label of furnishingLabels(storey)) furnishingGroup.add(label);
    const layerGroup = new THREE.Group();
    // What the Diff recolours or adds: rebuilt alone when the Diff changes (see rebuildDiff).
    const diffGroup = new THREE.Group();
    layerGroup.add(diffGroup);
    // Every storey's floor is its own slab and room fills, at its own level, writing depth: the floor you
    // see is the topmost one, and it hides the storeys below. Opaque, not blended, so it stays in the
    // opaque pass that runs before the walls. Built even while hidden, so the selector can show a
    // storey again without rebuilding it.
    const floor = renderFloor(storey, model.components);
    layerGroup.add(
      planGeometry(storey.id, floor, (storey.elevation + FLOOR_LIFT) / 1000, { kind: "floor", renderOrder: -1 }),
    );
    diffGroup.add(...diffLayersOf(storey, model, floor));
    diffLayers.set(storey.id, { group: diffGroup, floor });
    // Constraints live in their own per-storey group inside the constraints layer, so the
    // Constraints button and the storey selection compose.
    const constraintGroup = new THREE.Group();
    for (const label of constraintLabels(resolved, storey.id)) {
      const sprite = constraintBillboard(label.lines);
      sprite.position.set(label.at.x / 1000, y, -label.at.y / 1000);
      constraintGroup.add(sprite);
    }
    for (const c of resolved) {
      if (c.storey === storey.id) constraintGroup.add(constraintLine(c.span.from, c.span.to, y));
    }
    const groups: StoreyGroups = [labelGroup, layerGroup, constraintGroup, furnishingGroup];
    for (const g of groups) g.visible = ctx.isShown(storey.id);
    return groups;
  }

  /**
   * Each room's name and area as a camera-facing billboard at height `y`, so its text is never
   * foreshortened. It is not depth-tested, so a wall does not slice it; only the storey rule, the
   * roof and first-person mode hide it. Also records each label for the test hooks.
   */
  function roomLabels(storey: Storey, y: number): THREE.Sprite[] {
    return roomTags(storey).map((tag) => {
      window.__elmsteadRoomLabels!.push([tag.name, tag.area, tag.id]);
      const lines = [
        { text: tag.name, size: ROOM_LABEL.name.size, bold: true, dy: ROOM_LABEL.name.dy },
        { text: tag.area, size: ROOM_LABEL.area.size, dy: ROOM_LABEL.area.dy },
      ];
      const label = billboard(lines, C.ink, 2); // over the dimension lines
      label.position.set(tag.at.x / 1000, y, -tag.at.y / 1000);
      roomLabelObjects.push({ id: tag.id, lines: [tag.name, tag.area], object: label });
      return label;
    });
  }

  /**
   * Each furnishing's name or kind and size as a camera-facing billboard just above its top, in the
   * furnishing group the **Furniture Labels** switch controls. Records each for the test hook.
   */
  function furnishingLabels(storey: Storey): THREE.Sprite[] {
    const { title, size } = FURNISHING_LABEL;
    return furnishingTags(storey).map((tag) => {
      const label = billboard(
        [
          { text: tag.title, size: title.size, bold: true, dy: title.dy },
          { text: tag.size, size: size.size, dy: size.dy },
        ],
        C.ink,
        2, // with the room labels, over the dimension lines
      );
      label.position.set(tag.at.x / 1000, (tag.top + LABEL_LIFT) / 1000, -tag.at.y / 1000);
      furnishingLabelObjects.push({ id: tag.id, lines: [tag.title, tag.size], object: label });
      return label;
    });
  }

  /**
   * The wall-top poché, which lies flat, so it only fits flat-topped walls; a pitched wall's sloped
   * top is painted by patchTops instead. One overlay per flat-wall height, each at its own wall top,
   * so a taller wall's plane never floats above a shorter one (e.g. the first floor's 2.7 m walls
   * over its 2.55 m bay).
   */
  function wallTopOverlays(storey: Storey, model: BuildingModel): THREE.Object3D[] {
    const byHeight = new Map<number, Storey["walls"]>();
    for (const w of storey.walls.filter((wall) => !wall.profile)) {
      const h = wallHeight(w);
      const group = byHeight.get(h);
      if (group) group.push(w);
      else byHeight.set(h, [w]);
    }
    const diff = ctx.shownDiff();
    return [...byHeight].map(([h, walls]) => {
      const ids = new Set(walls.map((w) => w.id));
      const groupStorey = {
        ...storey,
        walls,
        openings: storey.openings.filter((o) => isWallOpening(o) && ids.has(o.wallId)),
      };
      const tops = renderWallTops(groupStorey, model.components);
      return planGeometry(
        storey.id,
        diff ? recolourPlan(tops, diff.status) : tops,
        (storey.elevation + h + WALL_TOP_LIFT) / 1000,
        { kind: "overlay", renderOrder: 0 },
      );
    });
  }

  /**
   * The diff's own plan layers for a storey, while Diff mode is on: the floor built and taken away,
   * 1 mm above the floor (coplanar fills in one floor layer do not reliably stack in drawing order: a
   * room fill can lose to the slab fill under it), the door swings and the added and changed slab
   * and room outlines above them, and what the
   * revision removed, from the base, 2 mm above its wall tops so a bricked-up window shows over the
   * wall that now runs through it.
   */
  function diffPlanLayers(storey: Storey, floor: Overlay): THREE.Object3D[] {
    const diff = ctx.shownDiff();
    if (!diff) return [];
    const { status, base } = diff;
    const out: THREE.Object3D[] = [];
    const was = base.storeys.find((s) => s.id === storey.id);
    // The floor built and taken away, drawn as rooms of this storey so they share its plan's scale;
    // its own rooms and slabs only as outlines, so floor that just changed room has no tint.
    const pieces = was ? floorPieces(floorChange(was, storey)) : [];
    const fills = pieces.length ? diffFloor(renderFloor({ ...storey, slabs: [], rooms: pieces, openings: [] })) : null;
    if (fills)
      out.push(
        planGeometry(storey.id, fills, (storey.elevation + FLOOR_LIFT + 1) / 1000, { kind: "floor", renderOrder: -1 }),
      );
    const outlines = floorOutlines(floor, status);
    if (fills || outlines)
      out.push(
        planGeometry(storey.id, doorSwings(floor), (storey.elevation + FLOOR_LIFT + 2) / 1000, {
          kind: "overlay",
          renderOrder: -1,
        }),
      );
    if (outlines)
      out.push(
        planGeometry(storey.id, outlines, (storey.elevation + FLOOR_LIFT + 2) / 1000, {
          kind: "overlay",
          renderOrder: -1,
        }),
      );
    if (was) {
      const removed = (id: string) => status.get(id) === "removed";
      const walls = was.walls.filter(
        (w) =>
          !w.profile &&
          (removed(w.id) || was.openings.some((o) => isWallOpening(o) && o.wallId === w.id && removed(o.id))),
      );
      if (walls.length) {
        const hosts = new Set(walls.map((w) => w.id));
        const drawn = removedPlan(
          renderWallTops(
            { ...was, walls, openings: was.openings.filter((o) => isWallOpening(o) && hosts.has(o.wallId)) },
            base.components,
          ),
          status,
        );
        const h = Math.max(...walls.map((w) => wallHeight(w)));
        if (drawn)
          out.push(
            planGeometry(storey.id, drawn, (storey.elevation + h + WALL_TOP_LIFT + 2) / 1000, {
              kind: "overlay",
              renderOrder: 0,
            }),
          );
      }
    }
    return out;
  }

  /**
   * Show each storey's room labels, dimensions and constraints only while it is the topmost storey
   * shown. They lie in its ceiling plane, where the floor above is what hides a lower floor's plan:
   * a wall can rise past the ceiling to carry a roof (the kitchen's lean-to), and then that plan
   * floats clear of the floor. So the storey selection, not the depth test, keeps lower floors'
   * annotations from showing over a roof.
   *
   * The room and furnishing labels are billboards that are not depth-tested, so the roof no longer
   * hides them and a walker would see every room's through the walls: they hide while their storey's
   * roof is drawn and in first-person mode. The furnishing labels also hide with their furniture. The dimension lines and constraints keep the storey rule.
   */
  function updateAnnotationVisibility() {
    const visibility = annotationVisibility({ storeys }, ctx.isShown, ctx.roofNotch(), ctx.isWalking());
    for (const [id, [labelGroup, , constraintGroup, furnishingGroup]] of storeyLayers) {
      const { drawings, text } = visibility.get(id) ?? { drawings: false, text: false };
      labelGroup.visible = drawings;
      constraintGroup.visible = drawings;
      // Furniture hidden takes its labels with it, without changing the label switch's own state.
      furnishingGroup.visible = text && ctx.viewState().furniture;
      const roomText = roomTextGroups.get(id);
      if (roomText) roomText.visible = text;
    }
  }

  /** What the Diff recolours or adds to a storey's plan: its wall tops, then the Diff's own layers. */
  function diffLayersOf(storey: Storey, model: BuildingModel, floor: Overlay): THREE.Object3D[] {
    return [...wallTopOverlays(storey, model), ...diffPlanLayers(storey, floor)];
  }

  function rebuildDiff(model: BuildingModel): boolean {
    if (model !== builtModel) return false;
    for (const storey of model.storeys) {
      const layers = diffLayers.get(storey.id);
      if (!layers) continue;
      for (const obj of layers.group.children) disposeTree(obj, shared);
      layers.group.clear();
      layers.group.add(...diffLayersOf(storey, model, layers.floor));
    }
    return true;
  }

  function build(model: BuildingModel, resolved: readonly ResolvedConstraint[]) {
    builtModel = model;
    storeys = model.storeys;
    for (const storey of model.storeys) {
      const groups = buildStoreyLayers(storey, model, resolved);
      const [labelGroup, layerGroup, constraintGroup, furnishingGroup] = groups;
      labels.add(labelGroup);
      planLayers.add(layerGroup);
      constraints.add(constraintGroup);
      furnishingLabelRoot.add(furnishingGroup);
      storeyLayers.set(storey.id, groups);
    }
    // The pools keep a text plane for every dimension text drawn; those this drawing no longer draws are
    // freed, so a session of rebuilds that change the dimensions does not keep every old texture.
    for (const pool of pools.values()) pool.sweepTexts();
    updateAnnotationVisibility();
  }

  return {
    clear,
    constraints: constraintsOf,
    forgetConstraints: (name) => {
      constraintCache.delete(name);
    },
    build,
    rebuildDiff,
    updateAnnotationVisibility,
    storeyLayers: () => storeyLayers,
    planLayers: () => planLayers,
    constraintLineMaterial: () => constraintLineMaterial,
    labelsVisible: () => labels.visible,
    furnishingLabelsVisible: () => furnishingLabelRoot.visible,
    constraintsVisible: () => constraints.visible,
    setLabelsVisible: (on) => {
      labels.visible = on;
    },
    setFurnishingLabelsVisible: (on) => {
      furnishingLabelRoot.visible = on;
    },
    setConstraintsVisible: (on) => {
      constraints.visible = on;
    },
    setPlanVisible: (on) => {
      planLayers.visible = on;
    },
    dispose: () => {
      clear();
      for (const pool of pools.values()) pool.dispose();
      pools.clear();
      constraintLineMaterial.dispose();
    },
  };
}
