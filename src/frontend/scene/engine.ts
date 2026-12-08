/**
 * Local IFC viewer on That Open Engine: loads out/<model>.ifc, converts it to Fragments in the
 * browser and shows it, with each storey's room names, areas and dimensions lying at its ceiling,
 * the model's constraints as red labels and dotted spans, a distance measurement tool, and a
 * compass pointing to true north (all from out/<model>.building.json and
 * out/<model>.constraints.json). A storey slider in the bar shows every storey up to the chosen
 * floor, and `?storeys=` shows an exact subset. A model picker chooses the building, and a revision
 * tree nests its states (Existing and its revisions) beside it; choosing one switches
 * (`?model=<model>@<revision>`) without moving the camera. The default style uses the plan's colours,
 * with the plan's walls, doors and windows laid on the wall tops, so the Top view reads like the plan.
 * Query params:
 * ?model=<name>&view=<sw|se|ne|nw|top (default)>&snapshot=1&labels=0|1&furniture=0|1&furnishings=0|1&ground=0|1&constraints=0|1&storeys=a,b
 * &measure=1&style=plan|ifc|blueprint|sketch&camera=px,py,pz,tx,ty,tz&walk=1&ids=0|1 (snapshot
 * hides the UI and sets window.__elmsteadReady once the first frame is drawn; labels, furnishing labels
 * (furniture), the furniture itself (furnishings) and the plan style are on by default and constraints
 * start off, except in snapshots, which show the IFC alone (`ifc` style); walk=1 enters first-person
 * free-fly mode and measure=1 starts the measurement tool, both ignored in snapshots). `style=` forces
 * any of the four styles in either mode, and the toolbar's Style selector changes it at any time without
 * reloading (see scene/style.ts and scene/post.ts); an unknown value is the mode's default. The `ifc` and
 * `blueprint` styles draw a grid, and both lie at the model's ground level (`building.groundLevel`, see
 * lib/ground-plane.ts), whichever storeys are shown, not at the lowest point of the model.
 * The Ids button or ?ids=1 shows each element's model id and name at the hovered point on hover, in the constraint
 * label's style and above everything. Room labels show name and area. Room and furnishing labels are camera-facing
 * billboards that hide on the Roof notch and in first-person mode.
 */
import * as OBC from "@thatopen/components";
import { LodMode, type FragmentsModel } from "@thatopen/fragments";
import workerUrl from "@thatopen/fragments/worker?url";
import CameraControls from "camera-controls";
import * as THREE from "three";
import { groundSurface } from "../../shared/geometry/ground.js";
import type { CameraView } from "../../shared/render/views.js";
import { idNodes } from "../../shared/schema/ids.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import type { SceneContext } from "./context.js";
import { createDresser, type Dresser } from "./dress.js";
import { createMeasureTool, type MeasureTool } from "./measure.js";
import { createStoreyMotion, type StoreyMotion } from "./storey-motion.js";
import { FRAGMENTS_BIAS, prepareGrid, setDepthBias } from "./grid-depth.js";
import { createStyle, type StairMesh, type Style } from "./style.js";
import { createWalkMode, type WalkMode } from "./walk.js";
import { StyledRenderer } from "./post.js";
import { createIdentify, type Identify } from "./identify.js";
import { createDiffMode, type DiffMode } from "./diff-mode.js";
import { createLabels } from "./labels.js";
import type { DiffStatus } from "../../shared/diff/index.js";
import { createModelSession, type ModelSession } from "../lib/model-session.js";
import { splitName } from "../lib/revisions.js";
import { createFrameHold, createTaskQueue } from "../lib/sequencing.js";
import { shownHeightRange, shownPlanExtent } from "../lib/framing.js";
import {
  hasRoofs,
  lowestShownElevation,
  neighbourNotch,
  notchToReveal,
  parseStoreysParam,
  ROOF_NOTCH,
  roofChangeOf,
  storeysLowestFirst,
  storeySelector,
} from "../lib/storeys.js";
import { onUnlessOff, roofNotchRequested } from "../lib/switches.js";
import { defaultStyle, drawsGround, parseStyle, type StyleId } from "../lib/view-style.js";
import {
  cameraForView,
  fitFactor,
  parseCameraSpec,
  parseOrient,
  parseView,
  turnedTopFit,
  viewLabels,
} from "../lib/view.js";
import type { ViewerStore } from "../state/store.js";

export interface ViewerApi {
  start(): Promise<void>;
  show(name: string, opts?: { keepView?: boolean }): Promise<void>;
  reloadModel(name: string): Promise<void>;
  chooseModel(model: string): Promise<void>;
  applyRevisionChoice(rev: string | null): Promise<void>;
  applyStoreyChoice(topId: string): Promise<void>;
  stepStorey(direction: 1 | -1): Promise<void>;
  stepRevision(direction: 1 | -1): Promise<void>;
  chooseView(view: CameraView): Promise<void>;
  /** Switch the viewer's style at once, keeping the model, camera, storeys, revision and every switch. */
  chooseStyle(id: StyleId): Promise<void>;
  setLabels(on: boolean): void;
  toggleLabels(): void;
  setFurnishingLabels(on: boolean): void;
  toggleFurnishingLabels(): void;
  toggleFurniture(): Promise<void>;
  toggleGround(): Promise<void>;
  setConstraints(on: boolean): void;
  toggleConstraints(): void;
  setIds(on: boolean): void;
  toggleIds(): void;
  setMeasuring(on: boolean): void;
  toggleMeasure(): Promise<void>;
  clearMeasurements(): void;
  toggleWalk(): Promise<void>;
  enterWalk(lock: boolean, keepPose?: boolean): Promise<void>;
  exitWalk(): Promise<void>;
  toggleDiff(): Promise<void>;
  setXray(on: boolean): Promise<void>;
  toggleXray(): Promise<void>;
  setChangeCategory(status: DiffStatus, on: boolean): Promise<void>;
  flyToChange(id: string, status: DiffStatus, storey: string): Promise<void>;
  onCompass(listener: (state: { visible: boolean; turn: number } | null) => void): () => void;
}

/** The counters the tests wait on: each goes up once a change has been applied and drawn. */
type DrawnCounter =
  | "__elmsteadViewChanges"
  | "__elmsteadStoreyChanges"
  | "__elmsteadViews"
  | "__elmsteadRevisionChanges"
  | "__elmsteadReloads";

/** Add one to `counter` two frames from now, so the renderer has drawn what the change did. */
function announceDrawn(counter: DrawnCounter): void {
  requestAnimationFrame(() => requestAnimationFrame(() => (window[counter] = (window[counter] ?? 0) + 1)));
}

export async function createViewer(container: HTMLElement, store: ViewerStore): Promise<ViewerApi> {
  const params = new URLSearchParams(location.search);
  const snapshot = params.has("snapshot");
  const setStatus = (status: string) => store.set({ status });

  const components = new OBC.Components();
  const world = components.get(OBC.Worlds).create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, StyledRenderer>();
  world.scene = new OBC.SimpleScene(components);
  world.scene.setup();
  world.scene.three.background = new THREE.Color(0xf4f4f2);
  world.renderer = new StyledRenderer(components, container, {
    preserveDrawingBuffer: true,
    ...(window.__elmsteadAntialias === false ? { antialias: false } : {}),
  });
  world.renderer.showLogo = false;
  const canvas = world.renderer.three.domElement;
  world.camera = new OBC.OrthoPerspectiveCamera(components);
  components.init();
  // OBC sizes the ortho frustum from the perspective pose at the moment of the switch, so the
  // frustum (and the zoom floats fitToSphere derives from it) would depend on the previous view.
  // Remember the load-time pose; setView restores it before switching, keeping output deterministic.
  const defaultPerspPosition = world.camera.threePersp.position.clone();
  const defaultPerspTarget = world.camera.controls.getTarget(new THREE.Vector3());
  setNavigationInput();
  world.camera.projection.onChanged.add(setNavigationInput);
  // A pinch spreading the fingers 4× should zoom about 4×; camera-controls' one dollySpeed also sets
  // the wheel's, so pick it per gesture. The container's capture listeners run before the canvas's.
  container.addEventListener(
    "pointerdown",
    (e) => (world.camera.controls.dollySpeed = e.pointerType === "touch" ? 1.5 : 1),
    { capture: true },
  );
  container.addEventListener("wheel", () => (world.camera.controls.dollySpeed = 1), { capture: true, passive: true });
  const grid = components.get(OBC.Grids).create(world);
  grid.config.color = new THREE.Color(0xd8d8d4);
  prepareGrid(grid.three); // lies on the ground level, ranked in the depth buffer between it and the floors

  // Declared before the material listener below so the callback never reads it in its temporal dead
  // zone; it is assigned before any model loads, and the guard covers the loader-setup window.
  let style: Style;
  const fragments = components.get(OBC.FragmentsManager);
  fragments.init(workerUrl);
  world.camera.controls.addEventListener("update", () => fragments.core.update());
  fragments.core.models.materials.list.onItemSet.add(({ value: material }) => {
    // Avoid z-fighting where faces coincide (e.g. door panels inside wall openings).
    if (!("isLodMaterial" in material && material.isLodMaterial)) {
      setDepthBias(material, FRAGMENTS_BIAS);
    }
    // Fragments also creates materials after a model has loaded: a faded copy of each one for
    // Transparency's setOpacity, for example. Patch each as it arrives, or a faded stair shows the IFC's
    // safe green instead of its tread bands.
    if (style && material instanceof THREE.MeshLambertMaterial) style.patchMaterial(material);
  });

  const ifcLoader = components.get(OBC.IfcLoader);
  // Keep IFC coordinates as they are (no shift to the origin) so the room labels line up with the model.
  await ifcLoader.setup({
    autoSetWasm: false,
    wasm: { path: "/wasm/", absolute: true },
    webIfc: { COORDINATE_TO_ORIGIN: false },
  });

  /** The loaded Fragments model, so a storey choice can update it without a reload. */
  let currentModel: FragmentsModel | null = null;

  /**
   * The view toggles: Diff and Transparency from the URL, and furniture from `?furnishings=0`
   * (on by default, snapshots included).
   */
  const viewState = {
    diff: params.get("diff") === "1",
    xray: params.get("xray") === "1",
    furniture: onUnlessOff(params, "furnishings"),
    ground: onUnlessOff(params, "ground"),
    roof: roofNotchRequested(params, snapshot),
    style: parseStyle(params, snapshot),
  };
  world.renderer.xray = () => viewState.xray;
  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.__elmsteadNote = "";
  let loadEpoch = 0;
  /** The scene modules, created below where their state used to live. */
  let measure: MeasureTool;
  let walk: WalkMode;
  let identify: Identify;
  let dresser: Dresser;
  let storeyMotion: StoreyMotion;
  let diffMode: DiffMode;
  /** Which model and revision is shown, and what a rebuild does to it (see lib/model-session.ts). */
  let session: ModelSession;

  /** True north, degrees counter-clockwise from plan +y (site.northAngle); null when there is no model JSON. */
  let northAngle: number | null = null;
  /** The front's outward direction, degrees counter-clockwise from plan +y; plan south by default. */
  let frontAngle = 180;
  /** The lowest storey's elevation in scene metres, from the model JSON; null when there is none. */
  let lowestElevation: number | null = null;
  /** The model JSON beside the IFC; null when there is none. */
  let modelJson: BuildingModel | null = null;
  /** The storey ids `?storeys=` asked for, in the model's order; null means every storey. */
  let shownStoreys: string[] | null = null;
  /** Whether a storey is shown: the `?storeys=` selection, or every storey when it is absent. */
  const isShown = (id: string): boolean => shownStoreys === null || shownStoreys.includes(id);

  /** What the extracted scene modules share (see scene/context.ts). */
  const ctx: SceneContext = {
    params,
    snapshot,
    store,
    scene: world.scene.three,
    camera: world.camera,
    renderer: world.renderer!,
    fragments,
    canvas,
    prefersReducedMotion,
    storeyLayers: () => labels.storeyLayers(),
    setPlanVisible: (on) => labels.setPlanVisible(on),
    constraintLineMaterial: () => labels.constraintLineMaterial(),
    currentModel: () => currentModel,
    currentName: () => session.currentName(),
    modelJson: () => modelJson,
    viewState: () => viewState,
    isShown,
    shownBox,
    lowestElevation: () => lowestElevation,
    ghostModel: () => dresser.ghostModel(),
    ghostLabel: (localId) => dresser.ghostLabel(localId),
    diffStatusOf: (id) => diffMode.statusOf(id),
    shownDiff: () => diffMode.shown(),
    storeyIndex: (model) => storeyIndex(model),
    loadResident: async (name, group) => (await loadResident(name, group))?.entry.model ?? null,
    planLayers: () => labels.planLayers(),
    setDiffNote: (note) => diffMode.setNote(note),
    setDressingStoreyVisibility: () => dresser.setStoreyVisibility(),
    publishChanges: () => diffMode.publish(),
    hideHover: () => identify.hide(),
    isWalking: () => walk.isWalking(),
    setMeasuring: (on) => measure.setMeasuring(on),
    clearMeasurements: () => measure.clear(),
    updateCompass,
    roofNotch: () => viewState.roof,
    updateAnnotationVisibility: () => labels.updateAnnotationVisibility(),
    onWalkExit: () => {
      updateCompass();
      labels.updateAnnotationVisibility(); // labels come back when walking ends
      identify.repick();
    },
    exitWalk: () => walk.exit(),
  };

  const labels = createLabels(ctx);
  diffMode = createDiffMode(ctx);
  store.set({
    labels: labels.labelsVisible(),
    furnishingLabels: labels.furnishingLabelsVisible(),
    furniture: viewState.furniture,
    ground: viewState.ground,
    constraints: labels.constraintsVisible(),
    diff: viewState.diff,
    xray: viewState.xray,
    style: viewState.style,
  });

  type CompassState = { visible: boolean; turn: number };
  const compassListeners = new Set<(state: CompassState | null) => void>();
  const emitCompass = (state: CompassState | null) => {
    for (const listener of compassListeners) listener(state);
  };

  /**
   * Turn the compass so its arrow lies along true north as it appears on screen: project a line
   * pointing north from the middle of the ground, so perspective views read the same as the ground.
   */
  function updateCompass() {
    if (!labels.labelsVisible() || northAngle === null) {
      emitCompass(null);
      return;
    }
    const a = (northAngle! * Math.PI) / 180;
    const centre = shownBox().getCenter(new THREE.Vector3()).setY(box.min.y);
    // Plan north (−sin a, cos a) in IFC x/y; the scene has IFC +y along −Z.
    const tip = centre.clone().add(new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)));
    const camera = world.camera.three;
    const [p, q] = [centre.project(camera), tip.project(camera)];
    const { clientWidth: w, clientHeight: h } = world.renderer!.three.domElement;
    const dx = ((q.x - p.x) * w) / 2;
    const dy = (-(q.y - p.y) * h) / 2;
    if (Math.hypot(dx, dy) < 1e-6) {
      emitCompass(null);
      return;
    }
    emitCompass({ visible: true, turn: Math.atan2(dx, -dy) }); // clockwise from screen up
  }
  world.camera.controls.addEventListener("update", updateCompass);
  // A moving camera leaves any hover label naming the wrong element. Hide while it moves, then
  // re-pick once the updates settle: a trailing update would otherwise hide a pick made at load end.
  let hoverRepickTimer = 0;
  world.camera.controls.addEventListener("update", () => {
    identify.hide();
    clearTimeout(hoverRepickTimer);
    hoverRepickTimer = window.setTimeout(identify.repick, 120);
  });
  window.addEventListener("resize", updateCompass);

  /** Walk mode stands on the lowest storey the selection still shows. */
  function updateLowestElevation() {
    if (!modelJson) return;
    lowestElevation = lowestShownElevation(modelJson, isShown) / 1000; // the JSON is millimetres, the scene metres
  }

  /**
   * The plan's drawings for each storey: dimensions, room labels and constraints at its ceiling,
   * and its plan floor and wall tops, built by the labels module once the constraints are fetched.
   */
  async function loadLabels(name: string, model: BuildingModel | null, epoch: number) {
    if (epoch !== loadEpoch) return;
    labels.clear();
    northAngle = null;
    frontAngle = 180;
    lowestElevation = null;
    modelJson = model;
    window.__elmsteadRoomLabels = [];
    if (!model) return publishViewLabels(); // no JSON next to the IFC: show the IFC without labels
    northAngle = model.site.northAngle ?? 0;
    frontAngle = model.site.frontAngle ?? 180;
    publishViewLabels();
    const resolved = await labels.constraints(name);
    if (epoch !== loadEpoch) return;
    updateLowestElevation();
    labels.build(model, resolved);
  }

  let box = new THREE.Box3();

  /** Note for the status line, set when `?storeys=` names ids the model does not have. */
  let storeysNote = "";

  /** Read `?storeys=` against the model's storeys; unknown ids fall back to showing everything. */
  function readStoreysParam(model: BuildingModel | null) {
    ({ shown: shownStoreys, note: storeysNote } = parseStoreysParam(params.get("storeys"), model));
  }

  /** Fill the selector's store state, pointing at the floor the selection reaches. */
  function populateStoreySelector(model: BuildingModel | null) {
    const { options, disabled, index, custom } = storeySelector(model, shownStoreys, viewState.roof);
    store.set({ storeys: options, storeyDisabled: disabled, storeyIndex: index, storeyCustom: custom });
  }

  /**
   * Apply the selector: show `topId` and every storey below it, hiding everything above. The Roof
   * notch shows every storey with its roofs; any storey leaves it.
   */
  async function chooseStorey(topId: string): Promise<void> {
    if (!modelJson || !currentModel || !topId) return;
    const ordered = storeysLowestFirst(modelJson);
    const roof = topId === ROOF_NOTCH;
    if (roof && !hasRoofs(modelJson)) return;
    const end = roof ? ordered.length - 1 : ordered.findIndex((s) => s.id === topId);
    if (end < 0) return;
    const ids = ordered.slice(0, end + 1).map((s) => s.id);
    shownStoreys = ids.length === ordered.length ? null : ids;
    storeysNote = "";
    viewState.roof = roof;
    if (shownStoreys === null) params.delete("storeys");
    else params.set("storeys", shownStoreys.join(","));
    if (roof) params.set("roof", "1");
    else params.delete("roof");
    history.replaceState(null, "", `?${params}`);
    populateStoreySelector(modelJson);
    await storeyMotion.apply(currentModel, true);
    // A later choice may have taken over while this one animated; that choice owns the finishing work.
    const shown = new Set(shownStoreys ?? ordered.map((s) => s.id));
    const latestTop = viewState.roof ? ROOF_NOTCH : [...ordered].reverse().find((s) => shown.has(s.id))?.id;
    if (topId !== latestTop) return;
    updateLowestElevation();
    setStatus(`${session.currentName()}.ifc`);
    // The camera stays put: only the drawings change, so floors compare from one viewpoint.
    await fragments.core.update(true);
    updateCompass();
    identify.repick();
  }

  storeyMotion = createStoreyMotion(ctx);

  /** Bounding box of the shown storeys' plan geometry, so the walk pose centres on what is visible.
   * The compass asks for it on every camera update, so it is cached until the model, the selection
   * (the storeys and the Roof notch, which decide the drawn roofs) or the fallback box changes.
   * Callers only read it (getCenter/clone). */
  let shownBoxCache: {
    model: BuildingModel | null;
    storeys: string[] | null;
    roof: boolean;
    fallback: THREE.Box3;
    result: THREE.Box3;
  } | null = null;
  function shownBox(): THREE.Box3 {
    const c = shownBoxCache;
    if (c && c.model === modelJson && c.storeys === shownStoreys && c.roof === viewState.roof && c.fallback === box)
      return c.result;
    const result = computeShownBox();
    shownBoxCache = { model: modelJson, storeys: shownStoreys, roof: viewState.roof, fallback: box, result };
    return result;
  }
  function computeShownBox(): THREE.Box3 {
    if (!modelJson) return box;
    const extent = shownPlanExtent(modelJson, isShown, viewState.roof);
    if (!extent) return box;
    return new THREE.Box3(
      new THREE.Vector3(extent.minX / 1000, 0, -extent.maxY / 1000),
      new THREE.Vector3(extent.maxX / 1000, 1, -extent.minY / 1000),
    );
  }

  /**
   * Plan colouring, in every view except snapshots (which show the IFC's own colours):
   *
   * - Floors: the slab's top face is not drawn; the plan's own floor fills (slab and rooms) and door
   *   swings are drawn first, without depth, so the model always covers them. (A wall's underside lies exactly on the slab's top
   *   face, and on real GPUs the two fight for depth.) The slab's edges still show.
   * - Walls keep their IFC colour and lighting, except faces that look upwards (wall tops, window
   *   sills), which are the plan's charcoal, unlit. A small shader patch picks those out by their
   *   world-space normal, so the material itself is unchanged.
   * - The plan's walls, door gaps and windows are laid just above the wall tops, so looking down
   *   shows what is in the walls below (open door gaps, window symbols) as the plan does.
   * - White background, no grid.
   */
  /** ?orient=project keeps the views on plan axes, for the plan-versus-3D comparison; otherwise they follow true north. */
  const orient = parseOrient(params.get("orient"));

  style = createStyle(ctx, grid.three, viewState.style);
  world.renderer.groundY = style.groundY; // the blueprint's grid lies where the viewer's does

  /**
   * Map-style input: left drag or one finger pans; the wheel or a pinch zooms; the middle or right
   * button, or three fingers, orbits. OBC's projection switch rebinds the wheel and middle button, so
   * this runs again after each switch. The pinch must be a true zoom in the orthographic views,
   * where moving the camera closer changes nothing on screen.
   */
  function setNavigationInput() {
    const { ACTION } = CameraControls;
    const controls = world.camera.controls;
    const ortho = world.camera.projection.current === "Orthographic";
    controls.mouseButtons.left = ACTION.TRUCK;
    controls.mouseButtons.middle = ACTION.ROTATE;
    controls.mouseButtons.right = ACTION.ROTATE;
    controls.touches.one = ACTION.TOUCH_TRUCK;
    controls.touches.two = ortho ? ACTION.TOUCH_ZOOM : ACTION.TOUCH_DOLLY;
    controls.touches.three = ACTION.TOUCH_ROTATE;
    // camera-controls scales each pinch step from the camera's current, still-easing zoom, so any
    // lag behind the fingers loses most of the pinch. Track drags without easing.
    controls.draggingSmoothTime = 0;
  }

  /**
   * Three.js is Y-up with plan north along −Z (IFC +Y).
   */
  async function setView(view: CameraView) {
    const frame = shownBox().clone();
    // The plan box is only 1 m tall; interactive views frame the shown storeys' real height so the
    // whole building fits. Snapshots keep the plan box and the framing their PNGs were rendered with.
    if (!snapshot && modelJson) {
      const heights = shownHeightRange(modelJson, isShown, viewState.roof);
      if (heights) {
        frame.min.y = heights.bottom / 1000;
        frame.max.y = heights.top / 1000;
      }
    }
    const centre = frame.getCenter(new THREE.Vector3());
    const angle = orient === "project" ? 0 : (northAngle ?? 0);
    const { direction, projection } = cameraForView(view, snapshot, angle, frontAngle);
    if (projection === "Orthographic" && world.camera.projection.current === "Perspective") {
      const p = defaultPerspPosition;
      const t = defaultPerspTarget;
      await world.camera.controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false);
      // setLookAt only queues the pose; OBC reads the camera itself, so apply it before the switch.
      world.camera.controls.update(0);
    }
    await world.camera.projection.set(projection);
    // Start well outside the model, then fit to its bounding sphere: fitToSphere keeps the viewing
    // direction (fitToBox would snap to the nearest face).
    const sphere = frame.getBoundingSphere(new THREE.Sphere());
    const d = new THREE.Vector3(...direction).normalize().multiplyScalar(sphere.radius * 4);
    await world.camera.controls.setLookAt(
      centre.x + d.x,
      centre.y + d.y,
      centre.z + d.z,
      centre.x,
      centre.y,
      centre.z,
      false,
    );
    // A turned Top view widens the plan box on screen, so the snapshot's tight factor widens with it.
    const { clientWidth, clientHeight } = world.renderer!.three.domElement;
    const size = frame.getSize(new THREE.Vector3());
    const turned = turnedTopFit(size.x / 2, size.z / 2, angle, clientWidth / clientHeight);
    sphere.radius *= fitFactor(view, snapshot, turned);
    await world.camera.controls.fitToSphere(sphere, false);
    await fragments.core.update(true);
    updateCompass();
  }

  /**
   * ?camera=px,py,pz,tx,ty,tz: a perspective camera at p looking at t, in the scene's metres (Y up,
   * IFC +Y along −Z), for close-ups such as one window. Overrides the view on load.
   */
  async function setCamera(spec: string) {
    const [px, py, pz, tx, ty, tz] = parseCameraSpec(spec);
    await world.camera.projection.set("Perspective");
    await world.camera.controls.setLookAt(px, py, pz, tx, ty, tz, false);
    await fragments.core.update(true);
    updateCompass();
  }

  walk = createWalkMode(ctx);

  measure = createMeasureTool(ctx);

  identify = createIdentify(ctx);

  let stairMeshes: StairMesh[] = [];

  /** A loaded model and the stair outlines added to its meshes. */
  interface Resident {
    model: FragmentsModel;
    stairs: StairMesh[];
  }

  /**
   * The shown model's loaded revisions, Existing included, by name. Loading a model into Fragments is
   * most of a switch, so each one stays loaded once shown and a switch only swaps which one is in
   * the scene. Choosing another model disposes them; a rebuilt IFC is released and fetched again
   * (see reloadModel), so nothing goes stale.
   */
  const resident = new Map<string, Resident>();
  /** The model group the latest load is for, so a load overtaken by a model change can clean up. */
  let loadingGroup = "";

  /**
   * A model of this group, loaded once and kept (see `resident`), not added to the scene; null when its
   * IFC is not in out/. `fresh` says it was loaded now, so its stair outlines are still to add.
   */
  async function loadResident(name: string, group: string): Promise<{ entry: Resident; fresh: boolean } | null> {
    const kept = resident.get(name);
    if (kept) return { entry: kept, fresh: false };
    const res = await fetch(`/out/${name}.ifc`);
    if (!res.ok) return null;
    const model = await ifcLoader.load(new Uint8Array(await res.arrayBuffer()), true, name);
    model.useCamera(world.camera.three);
    // Always full geometry. By default Fragments draws items it judges small on screen as lines (its
    // LOD), and glazing bars and window frames qualify even close up: they showed as thin lines you
    // could see through. Our models are small enough not to need it.
    await model.setLodMode(LodMode.ALL_VISIBLE);
    const entry = { model, stairs: [] };
    resident.set(name, entry);
    // Overtaken by a change to another model: this one will not be shown, so let it go.
    if (loadingGroup !== group) await disposeResident(name);
    return { entry, fresh: true };
  }

  async function disposeResident(name: string) {
    const r = resident.get(name);
    if (!r) return;
    resident.delete(name);
    // A reload disposes before `load` does its own scene sweep, so take this object out here too.
    world.scene.three.remove(r.model.object);
    for (const s of r.stairs) s.edges.geometry.dispose();
    if (currentModel === r.model) currentModel = null;
    try {
      await fragments.core.disposeModel(r.model.modelId);
    } catch {
      // a newer load may already have disposed it
    }
  }

  /**
   * Load `out/<name>.ifc` and its JSON. A revision switch keeps the view: the camera, projection and
   * framing stay as they are (`?view=` and `?camera=` only apply when a model is first opened), while
   * the ground level the grids lie at and the extent the view buttons use follow the new model.
   */
  async function load(name: string, { keepView = false }: { keepView?: boolean } = {}) {
    const epoch = ++loadEpoch;
    await storeyMotion.finish();
    storeyMotion.reset();
    currentModel = null;
    identify.reset();
    // The old model's plan layers and labels are drawings of it; clear them even if this load fails.
    labels.clear();
    window.__elmsteadRoomLabels = [];
    measure.clear();
    setStatus(`loading ${name}.ifc…`);
    // Take the shown model out of the scene; keep this model's revisions loaded, dispose the rest.
    const group = splitName(name).model;
    loadingGroup = group;
    for (const r of resident.values()) world.scene.three.remove(r.model.object);
    stairMeshes = [];
    for (const n of [...resident.keys()]) if (splitName(n).model !== group) await disposeResident(n);
    if (epoch !== loadEpoch) return;
    const res = await fetch(`/out/${name}.building.json`);
    const json = res.ok ? ((await res.json()) as BuildingModel) : null;
    if (epoch !== loadEpoch) return;
    readStoreysParam(json);
    populateStoreySelector(json);
    style.setModel(json);
    const loaded = await loadResident(name, group);
    if (!loaded) throw new Error(`out/${name}.ifc not found`);
    const { entry, fresh } = loaded;
    if (epoch !== loadEpoch) return; // a newer load owns the scene; this model stays loaded, out of it
    // The diff decides how the plan layers below are drawn, so it is worked out first.
    await diffMode.refresh(name, json);
    if (epoch !== loadEpoch) return;
    const { model } = entry;
    world.scene.three.add(model.object);
    currentModel = model;
    stairMeshes = entry.stairs;
    await fragments.core.update(true);
    if (epoch !== loadEpoch) return;
    await identify.labelsFor(model);
    if (epoch !== loadEpoch) return;
    await loadLabels(name, json, epoch);
    if (epoch !== loadEpoch) return;
    await storeyMotion.apply(model);
    if (epoch !== loadEpoch) return;
    style.apply();
    if (fresh) style.addStairEdges(model, stairMeshes);
    style.applyStairPresentation(stairMeshes);
    box = model.box.clone();
    if (keepView) {
      updateCompass();
    } else {
      await setView(parseView(params.get("view"))); // the plan view, unless the URL asks for another
      if (epoch !== loadEpoch) return;
      if (params.get("camera")) await setCamera(params.get("camera")!);
    }
    if (epoch !== loadEpoch) return;
    await dresser.dress(model, name);
    if (epoch !== loadEpoch) return;
    setStatus(`${name}.ifc${storeysNote}${diffMode.note()}`);
    window.__elmsteadNote = diffMode.note();
    identify.repick();
  }

  /** Each element id's storey in a model, from its JSON. */
  const storeyIndex = (m: BuildingModel): Map<string, string> =>
    new Map(idNodes(m).flatMap((n) => ("storey" in n ? [[n.element.id, n.storey] as const] : [])));

  dresser = createDresser(ctx);

  const setFlag = (key: string, on: boolean) => {
    if (on) params.set(key, "1");
    else params.delete(key);
    history.replaceState(null, "", `?${params}`);
  };

  /** View changes and rebuilds run one after another, so two quick clicks can't interleave their dressing. */
  const queue = createTaskQueue();
  /** Revision switches and view changes in flight; the renderer draws only when there are none. */
  const frames = createFrameHold((on) => (world.renderer!.enabled = on));

  /** How long a Diff or Transparency toggle crossfades from the previous picture to the new one. */
  const VIEW_FADE_MS = 60;

  interface ViewFade {
    play(): Promise<void>;
    remove(): void;
  }

  /** Keep the last drawn frame over the canvas, so a view change can dissolve into the new picture. */
  function beginViewFade(): ViewFade | null {
    if (!canvas.width || !canvas.height) return null;
    const fade = document.createElement("canvas");
    fade.width = canvas.width;
    fade.height = canvas.height;
    fade.dataset.viewFade = "";
    fade.setAttribute("aria-hidden", "true");
    Object.assign(fade.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
    });
    const context = fade.getContext("2d");
    if (!context) return null;
    context.drawImage(canvas, 0, 0);
    container.appendChild(fade);
    window.__elmsteadViewFades = (window.__elmsteadViewFades ?? 0) + 1;
    return {
      async play() {
        const animation = fade.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: VIEW_FADE_MS,
          easing: "ease-out",
          fill: "forwards",
        });
        await animation.finished.catch(() => {});
        fade.remove();
      },
      remove() {
        fade.remove();
      },
    };
  }

  /**
   * Apply a change to the view (a toggle, a panel checkbox) to the shown model, with the old picture
   * held until the new one is complete. A Diff or Transparency toggle then crossfades the old
   * picture away. A change to which items are drawn, such as furniture, reapplies the storey
   * selection first so the items enter and leave with their storey. Tell tests the change has been
   * drawn once the fade is done too.
   */
  function applyViewChange(change: () => void, animate = false, restageStoreys = false): Promise<void> {
    return queue.enqueue(async () => {
      await storeyMotion.finish();
      const fade = animate && !snapshot && !prefersReducedMotion() ? beginViewFade() : null;
      const model = currentModel;
      try {
        const release = frames.hold();
        try {
          change();
          if (model && modelJson) {
            const epoch = loadEpoch;
            if (restageStoreys) await storeyMotion.apply(model);
            await diffMode.refresh(model.modelId, modelJson);
            await loadLabels(model.modelId, modelJson, epoch);
            if (epoch !== loadEpoch) return;
            style.apply();
            await dresser.dress(model, model.modelId);
            setStatus(`${model.modelId}.ifc${storeysNote}${diffMode.note()}`);
            window.__elmsteadNote = diffMode.note();
          }
        } finally {
          release();
        }
        // The new picture is ready to draw under the old one; fade it in straight away.
        if (fade) await fade.play();
        else await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      } finally {
        fade?.remove();
      }
      window.__elmsteadViewChanges = (window.__elmsteadViewChanges ?? 0) + 1;
    });
  }

  const toggleDiff = () => applyViewChange(() => setFlag("diff", (viewState.diff = !viewState.diff)), true);

  /**
   * Switch the style. Nothing is reloaded and the model, camera, storeys, revision, Diff and every
   * switch stay as they were: only how the scene is drawn changes (materials, background, grid, effect;
   * see scene/style.ts). `?style=` follows the choice, and is dropped when it is the mode's default.
   * Like a Diff or Transparency toggle it holds the frame so the switch lands complete, then dissolves
   * from the old picture to the new one. Choosing the style already in use does nothing.
   *
   * The selector shows the choice at once, before the queue reaches it (a controlled select would
   * otherwise snap back to the old style and the next key press would start from that). Choices made
   * while an earlier one is still being applied are not drawn one after another: only the last is.
   */
  let latestStyle: StyleId = viewState.style;
  function chooseStyle(id: StyleId): Promise<void> {
    latestStyle = id;
    store.set({ style: id });
    return queue.enqueue(async () => {
      await storeyMotion.finish();
      if (id !== latestStyle || id === viewState.style) return;
      const fade = !snapshot && !prefersReducedMotion() ? beginViewFade() : null;
      try {
        const release = frames.hold();
        try {
          viewState.style = id;
          store.set({ style: id });
          if (id === defaultStyle(snapshot)) params.delete("style");
          else params.set("style", id);
          history.replaceState(null, "", `?${params}`);
          style.setStyle(id);
        } finally {
          release();
        }
        if (fade) await fade.play();
        else await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      } finally {
        fade?.remove();
      }
      window.__elmsteadViewChanges = (window.__elmsteadViewChanges ?? 0) + 1;
    });
  }

  /** How the picture is being drawn, for tests: the style, the effect's composer if any, and the camera pose. */
  window.__elmsteadRenderInfo = () => ({
    style: viewState.style,
    ...world.renderer!.describe(),
    camera: {
      position: world.camera.controls.getPosition(new THREE.Vector3()).toArray(),
      target: world.camera.controls.getTarget(new THREE.Vector3()).toArray(),
      zoom: world.camera.three.zoom,
      orthographic: world.camera.projection.current === "Orthographic",
    },
  });

  /**
   * Frame the camera on a change, in the direction it is looking, showing its storey first if hidden.
   * A roof is framed on its planes, since its IfcRoof has no geometry, and is shown first: on the Roof
   * notch when the selection does not already draw it. A roof window is shown with its roof the same way.
   */
  async function flyToChange(id: string, status: DiffStatus, storey: string) {
    const json = status === "removed" ? diffMode.shown()?.base : modelJson;
    const { roofChange, tags } = roofChangeOf(json, id);
    const reveal = notchToReveal(modelJson, storey, roofChange, isShown, viewState.roof);
    if (reveal !== undefined) await applyStoreyChoice(reveal);
    const model = status === "removed" ? dresser.ghostModel() : currentModel;
    if (!model) return;
    const wanted = new Set(tags);
    const ids: number[] = [];
    for (const [localId, item] of await model.getItems())
      if (wanted.has((item.data.Tag?.value ?? item.data.Name?.value) as string)) ids.push(localId);
    if (!ids.length) return;
    const sphere = (await model.getMergedBox(ids)).getBoundingSphere(new THREE.Sphere());
    sphere.radius = Math.max(sphere.radius * 1.8, 1.5); // some context round it
    await world.camera.controls.fitToSphere(sphere, false);
    await fragments.core.update(true);
    announceDrawn("__elmsteadViewChanges");
  }

  function setLabels(on: boolean) {
    labels.setLabelsVisible(on);
    store.set({ labels: on });
    updateCompass();
  }

  function toggleLabels() {
    setLabels(!labels.labelsVisible());
  }

  function setFurnishingLabels(on: boolean) {
    labels.setFurnishingLabelsVisible(on);
    store.set({ furnishingLabels: on });
  }

  function toggleFurnishingLabels() {
    setFurnishingLabels(!labels.furnishingLabelsVisible());
  }

  /** Where the current style's grid lies, in scene metres: tests compare it with the ground level. */
  window.__elmsteadGridY = () => style.gridY();

  /** Where the IFC's ground is, while it is shown: tests read it, as they read the label hooks. */
  window.__elmsteadGround = async () => {
    const shown = currentModel;
    const json = modelJson;
    if (!shown || !json || !drawsGround(viewState.style) || !(await storeyMotion.groundDrawn(shown))) return null;
    const g = groundSurface(json);
    return g
      ? { level: g.level, minX: g.minX, maxX: g.maxX, minY: g.minY, maxY: g.maxY, polygons: g.polygons.length }
      : null;
  };

  /** Show or hide every furnishing; the storey selection is reapplied so the items leave and rejoin it. */
  function toggleFurniture() {
    return applyViewChange(
      () => {
        viewState.furniture = !viewState.furniture;
        store.set({ furniture: viewState.furniture });
        setFlag("furnishings", viewState.furniture);
      },
      false,
      true,
    );
  }

  /**
   * Show or hide the IFC's ground, and keep the URL as it was asked for: `?ground=0` while it is
   * off. The storey selection is reapplied so the ground item is shown or hidden with it.
   */
  function toggleGround() {
    return applyViewChange(
      () => {
        viewState.ground = !viewState.ground;
        store.set({ ground: viewState.ground });
        if (viewState.ground) params.delete("ground");
        else params.set("ground", "0");
        history.replaceState(null, "", `?${params}`);
      },
      false,
      true,
    );
  }

  function setConstraints(on: boolean) {
    labels.setConstraintsVisible(on);
    store.set({ constraints: on });
  }

  function toggleConstraints() {
    setConstraints(!labels.constraintsVisible());
  }

  /** Name the compass snaps, the flat elevations and Top. */
  function publishViewLabels() {
    store.set({ viewLabels: viewLabels() });
  }

  /** Choose a floor, then tell tests it has been applied and drawn. */
  async function applyStoreyChoice(topId: string): Promise<void> {
    await chooseStorey(topId);
    announceDrawn("__elmsteadStoreyChanges");
  }

  /** The notch above (+1) or below (-1) the current one, the Roof notch above the topmost storey. */
  function neighbourStorey(direction: 1 | -1): string | undefined {
    if (!modelJson) return undefined;
    return neighbourNotch(modelJson, direction, viewState.roof && shownStoreys === null, isShown);
  }

  async function stepStorey(direction: 1 | -1): Promise<void> {
    if (snapshot || walk.isWalking() || store.getSnapshot().storeyDisabled) return;
    const next = neighbourStorey(direction);
    if (!next) return;
    await applyStoreyChoice(next);
  }
  /** The names of every IFC in out/, for startup and each rebuild. */
  const listModels = async () => (await (await fetch("/models.json")).json()) as string[];

  session = createModelSession({
    snapshot,
    queue,
    frames,
    ports: {
      listModels,
      load,
      disposeResident,
      exitWalk: () => walk.exit(),
      isWalking: () => walk.isWalking(),
      finishStoreyMotion: () => storeyMotion.finish(),
      forgetDiff: (name) => diffMode.forget(name),
      clearGhost: () => dresser.clearGhost(currentModel),
      diffOn: () => viewState.diff,
      publish: (state) => store.set(state),
      setModelParam: (name) => {
        params.set("model", name);
        history.replaceState(null, "", `?${params}`);
      },
      setStatus,
      announce: (kind) => {
        const counter = kind === "revision" ? "__elmsteadRevisionChanges" : "__elmsteadReloads";
        announceDrawn(counter);
      },
      logError: (message) => console.error(message),
    },
  });

  async function chooseView(view: CameraView): Promise<void> {
    await walk.exit(); // choosing a view leaves walk mode before the view changes
    await setView(view);
    announceDrawn("__elmsteadViews");
  }

  async function setXray(on: boolean): Promise<void> {
    await applyViewChange(() => setFlag("xray", (viewState.xray = on)), true);
  }

  async function toggleXray(): Promise<void> {
    await setXray(!viewState.xray);
  }

  async function setChangeCategory(status: DiffStatus, on: boolean): Promise<void> {
    await applyViewChange(() => {
      diffMode.setCategory(status, on);
    });
  }

  function onCompass(listener: (state: { visible: boolean; turn: number } | null) => void): () => void {
    compassListeners.add(listener);
    return () => compassListeners.delete(listener);
  }

  async function start(): Promise<void> {
    try {
      await session.open(await listModels(), params.get("model"));
      if (identify.requested()) identify.setIdentifying(true);
      await session.settleStartup();
      // `?walk=1` and `?measure=1` apply once, at startup, after those reloads (a reload ends walk
      // mode); a model change leaves both modes alone. Walk wins when both are present.
      // Ready waits for walk mode: entering it hides the labels and hands over the camera, and a
      // snapshot or test that reads the page at ready must see that finished state.
      if (walk.requested()) await walk.enter(false, false);
      else if (measure.requested()) measure.setMeasuring(true);
      // Two frames so the renderer has drawn the final camera position before a snapshot.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.__elmsteadReady = true;
          store.set({ ready: true });
        }),
      );
    } catch (e) {
      setStatus(String(e));
      window.__elmsteadError = String(e);
      store.set({ error: String(e) });
      // A failed start (no IFC built yet, say) still reloads when one is rebuilt.
      session.releaseStartupNotices();
    }
  }

  if (snapshot) window.__elmsteadChooseView = chooseView;
  publishViewLabels();
  return {
    start,
    show: session.show,
    reloadModel: session.reloadModel,
    chooseModel: session.chooseModel,
    applyRevisionChoice: session.applyRevisionChoice,
    applyStoreyChoice,
    stepStorey,
    stepRevision: session.stepRevision,
    chooseView,
    chooseStyle,
    setLabels,
    toggleLabels,
    setFurnishingLabels,
    toggleFurnishingLabels,
    toggleFurniture,
    toggleGround,
    setConstraints,
    toggleConstraints,
    setIds: identify.setIdentifying,
    toggleIds: () => identify.setIdentifying(!identify.isIdentifying()),
    setMeasuring: measure.setMeasuring,
    toggleMeasure: () => measure.toggle(),
    clearMeasurements: measure.clear,
    toggleWalk: () => walk.toggle(),
    enterWalk: walk.enter,
    exitWalk: walk.exit,
    toggleDiff,
    setXray,
    toggleXray,
    setChangeCategory,
    flyToChange,
    onCompass,
  };
}
