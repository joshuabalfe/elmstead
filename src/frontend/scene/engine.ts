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
 * ?model=<name>&view=<sw|se|ne|nw|top (default)>&snapshot=1&labels=0|1&furniture=0|1&furnishings=0|1&ground=0|1&context=0|1&contextOff=a,b&exterior=0|1&constraints=0|1&storeys=a,b
 * &measure=1&style=plan|ifc|blueprint|drawing-wash|drawing-shade&sun=0..1&perf=1&camera=px,py,pz,tx,ty,tz[,zoom]&proj=ortho&walk=1&ids=0|1 (snapshot
 * hides the UI and sets window.__elmsteadReady once the first frame is drawn; labels, furnishing labels
 * (furniture), the furniture itself (furnishings) and the plan style are on by default and constraints
 * start off, except in snapshots, which show the IFC alone (`ifc` style); walk=1 enters first-person
 * free-fly mode and measure=1 starts the measurement tool, both ignored in snapshots). `style=` forces
 * any of the five styles in either mode, and the toolbar's Style selector changes it at any time without
 * reloading (see scene/style.ts and scene/post.ts); an unknown value is the mode's default. The `ifc` and
 * `blueprint` styles draw a grid, and both lie at the model's ground level (`building.groundLevel`, see
 * lib/ground-plane.ts), whichever storeys are shown, not at the lowest point of the model.
 * The **Show FPS** control in the Tools section, or `?perf=1`, shows a panel in the corner of
 * how the renderer spent the last second, its recent drawing rate and why it draws (scene/perf-overlay.ts).
 * The viewer writes `camera` and `proj` back to the URL a moment after the camera stops moving (and drops `view`),
 * so the address bar reproduces the view; see writeCamera. The Orthographic switch converts the view between
 * projections, keeping what it looks at and how tall that is.
 * The Ids button or ?ids=1 shows each element's model id and name at the hovered point on hover, in the constraint
 * label's style and above everything. Room labels show name and area. Room and furnishing labels are camera-facing
 * billboards that hide on the Roof notch and in first-person mode.
 */
import * as OBC from "@thatopen/components";
import { LodMode, type FragmentsModel } from "@thatopen/fragments";
import workerUrl from "@thatopen/fragments/worker?url";
import CameraControls from "camera-controls";
import * as THREE from "three";
import { buildingPlanExtent, groundSurface } from "../../shared/geometry/ground.js";
import { CAMERA_DEPTH_M } from "../lib/camera-range.js";
import type { CameraView } from "../../shared/render/views.js";
import { idNodes } from "../../shared/schema/ids.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import type { SceneContext } from "./context.js";
import { fetchContextGround } from "../lib/context-ground.js";
import type { GroundContext } from "../../shared/geometry/placement.js";
import {
  groupDrawn,
  normaliseSelection,
  parseSelection,
  selectionParams,
  toggleGroup,
  toggleMaster,
  type ContextSelection,
} from "../lib/context-groups.js";
import { createContextModels } from "./context-models.js";
import { createDresser, type Dresser } from "./dress.js";
import { createMeasureTool, type MeasureTool } from "./measure.js";
import { createStoreyMotion, type StoreyMotion } from "./storey-motion.js";
import { FRAGMENTS_BIAS, prepareGrid, setDepthBias } from "./grid-depth.js";
import { createStyle, type StairMesh, type Style } from "./style.js";
import { createSunRig, type SunRig } from "./sun.js";
import { createWalkMode, type WalkMode } from "./walk.js";
import { StyledRenderer } from "./post.js";
import { createPerfOverlay } from "./perf-overlay.js";
import { createIdentify, type Identify } from "./identify.js";
import { createInspect, type Inspect } from "./inspect.js";
import { createDiffMode, type DiffMode } from "./diff-mode.js";
import { createLabels } from "./labels.js";
import { waitFrames, type FrameClock } from "../lib/frames.js";
import type { DiffStatus } from "../../shared/diff/index.js";
import { planLayers, type LayerPlan } from "../lib/layer-plan.js";
import { createModelSession, type LoadOptions, type ModelSession } from "../lib/model-session.js";
import { GHOST_COPY, MERGED_REVISION, contextModelOf, joinName, splitName } from "../lib/revisions.js";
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
import { createStatusNotes, SNAPSHOT_NOTE_SOURCES } from "../lib/status-notes.js";
import { onUnlessOff, roofNotchRequested } from "../lib/switches.js";
import { clampSun, parseSun, SUN_DEFAULT } from "../lib/sun.js";
import { defaultStyle, drawsGround, drawsSheet, parseStyle, type StyleId } from "../lib/view-style.js";
import {
  cameraForView,
  fitFactor,
  formatCameraSpec,
  parseCameraSpec,
  parseOrient,
  parseProjection,
  parseView,
  turnedTopFit,
  viewLabels,
} from "../lib/view.js";
import { guardedStore, type ViewerStore } from "../state/store.js";
import { ownerOfTag } from "../../shared/geometry/covering.js";

export interface ViewerApi {
  start(): Promise<void>;
  reloadModel(name: string): Promise<void>;
  chooseModel(model: string): Promise<void>;
  applyRevisionChoice(rev: string | null): Promise<void>;
  /** Check a revision, with those above it, and apply it. */
  checkRevision(rev: string): Promise<void>;
  /** Uncheck a revision and those nested beneath it. */
  uncheckRevision(rev: string): Promise<void>;
  applyStoreyChoice(topId: string): Promise<void>;
  stepStorey(direction: 1 | -1): Promise<void>;
  stepRevision(direction: 1 | -1): Promise<void>;
  chooseView(view: CameraView): Promise<void>;
  /** Switch the viewer's style at once, keeping the model, camera, storeys, revision and every switch. */
  chooseStyle(id: StyleId): Promise<void>;
  toggleLabels(): void;
  toggleFurnishingLabels(): void;
  toggleFurniture(): Promise<void>;
  toggleGround(): Promise<void>;
  /** Show or hide every context group: `?context=0` while they are off. */
  toggleContext(): Promise<void>;
  /** Show or hide one context group, by its identifier: `?contextOff=` names the hidden ones. */
  toggleContextGroup(group: string): Promise<void>;
  toggleConstraints(): void;
  toggleIds(): void;
  /** Show or hide the renderer's debug panel: frames a second, and why it draws. */
  togglePerf(): void;
  toggleMeasure(): Promise<void>;
  clearMeasurements(): void;
  toggleWalk(): Promise<void>;
  toggleDiff(): Promise<void>;
  toggleXray(): Promise<void>;
  /** Convert the camera between orthographic and perspective, keeping what it looks at and how tall that is. */
  toggleOrthographic(): Promise<void>;
  /** Turn the sun on at its middle, or off; turning it on from another style switches to ifc. */
  toggleSun(): Promise<void>;
  /** Move the sun along its arc, 0..1, keeping it on. */
  setSun(value: number): void;
  setChangeCategory(status: DiffStatus, on: boolean): Promise<void>;
  flyToChange(id: string, status: DiffStatus, storey: string): Promise<void>;
  /** Move the camera to a `?camera=` spec (position, target, optional zoom) in the given projection (default: the current one). */
  setCamera(spec: string, projection?: "orthographic" | "perspective"): Promise<void>;
  /** Show exactly these storeys (the `?storeys=` list); an empty list shows every storey, an unknown id is an error. */
  setStoreys(ids: string[]): Promise<void>;
  /** The scene inspection the MCP bridge's query and capture tools read. */
  inspect: Inspect;
  onCompass(listener: (state: { visible: boolean; turn: number } | null) => void): () => void;
  /**
   * Tear the viewer down: remove its listeners, stop its timers and frame loops, let queued work
   * finish, and dispose its models, renderer and Fragments worker. React calls it when the effect
   * that created the viewer is cleaned up (Fast Refresh, a remount).
   */
  dispose(): Promise<void>;
}

/** The counters the tests wait on: each goes up once a change has been applied and drawn. */
type DrawnCounter =
  | "__elmsteadViewChanges"
  | "__elmsteadStoreyChanges"
  | "__elmsteadViews"
  | "__elmsteadRevisionChanges"
  | "__elmsteadReloads";

/**
 * Add one to `counter` two frames from now, so the renderer has drawn what the change did, unless
 * the viewer is torn down by then.
 */
function announceDrawn(counter: DrawnCounter, disposed: () => boolean): void {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (!disposed()) window[counter] = (window[counter] ?? 0) + 1;
    }),
  );
}

/**
 * The camera's near plane in scene metres. Low enough that an eye at street level does not clip the
 * ground in front of it, close to the `WALK_NEAR` first-person mode uses (scene/walk.ts); far
 * enough to keep the depth buffer's millimetres at the building for the coplanar surfaces the
 * polygon offsets rank.
 */
const CAMERA_NEAR_M = 0.1;

/**
 * The step, in scene metres, of the perspective far plane the field asks for. Quantised, the far
 * plane is a function of the pose alone (two views at the same pose draw identically) and a small
 * orbit does not rebuild the projection matrix.
 */
const FAR_PLANE_STEP_M = 10_000;

/** How long the camera must be still before the URL follows it. */
const CAMERA_WRITE_MS = 250;

export async function createViewer(container: HTMLElement, sharedStore: ViewerStore): Promise<ViewerApi> {
  const params = new URLSearchParams(location.search);
  const snapshot = params.has("snapshot");
  /** Set once dispose starts: a stale task must not write the store, URL or hooks the next viewer shares. */
  let disposed = false;
  /**
   * Set `?key=value` in the address bar, or drop it for null, without a navigation. A disposed
   * viewer writes nothing: its copy of the query would overwrite the next viewer's.
   */
  const writeParams = (updates: Record<string, string | null>) => {
    if (disposed) return;
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    // A comma is legal in a query, and a camera or a storey list is read and edited by hand, so keep
    // the commas URLSearchParams would write as %2C.
    history.replaceState(null, "", `?${params}`.replaceAll("%2C", ","));
  };
  const writeParam = (key: string, value: string | null) => writeParams({ [key]: value });
  // The camera the URL asked for, as it was at start. `params` follows the live camera from here on
  // (see writeCamera), so a model change must not read it back: it frames its own model instead.
  // The `view` is kept too, as it always was, so that framing does not depend on a camera move.
  const requestedView = params.get("view");
  let urlCamera = params.get("camera");
  /** The model the URL opened, without a revision: only it takes the URL's camera. Null when it named none. */
  const urlModelGroup = params.get("model")?.split("@")[0] ?? null;
  const urlProjection = parseProjection(params.get("proj"));
  // A projection alone says nothing: the view decides. A snapshot URL is a recipe, left as it is.
  if (!urlCamera && !snapshot && params.has("proj")) writeParam("proj", null);
  /** A switch written as `=1` while on and left out while off. */
  const flag = (on: boolean) => (on ? "1" : null);
  /** The store the viewer and its scene modules write to: writes stop once dispose starts. */
  const store = guardedStore(sharedStore, () => disposed);
  const setStatus = (status: string) => store.set({ status });
  const announce = (counter: DrawnCounter) => {
    world.renderer?.requestDraw(); // the frames announceDrawn waits for are drawn, not skipped as idle
    announceDrawn(counter, () => disposed);
  };
  /** Aborts every DOM listener the viewer and its scene modules add (see dispose). */
  const lifetime = new AbortController();
  const { signal } = lifetime;
  /** Undo the subscriptions an AbortSignal cannot reach: camera-controls and OBC events. */
  const disposers: (() => void)[] = [];
  const onControlsUpdate = (listener: () => void) => {
    world.camera.controls.addEventListener("update", listener);
    disposers.push(() => world.camera.controls.removeEventListener("update", listener));
  };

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
  // The horizon field reaches kilometres past the building, so both cameras must see further than
  // OBC's 1 km default or the far part of the ground would be clipped away.
  for (const camera of [world.camera.threePersp, world.camera.threeOrtho]) {
    camera.far = CAMERA_DEPTH_M;
    camera.updateProjectionMatrix();
  }
  // OBC's perspective near plane is 1 m. With the eye at street level, a fraction of a metre above
  // the ground, that clips the ground within a metre of the camera and leaves a band of backdrop
  // across the foot of the picture. First-person mode already lowers it to 0.05 m for the same
  // reason (scene/walk.ts), and the building's few-millimetre detail still resolves.
  world.camera.threePersp.near = CAMERA_NEAR_M;
  world.camera.threePersp.updateProjectionMatrix();
  // The orthographic camera is different: zooming it out widens the frustum but leaves the camera
  // where it is, so the ground on the viewer's side of it comes inside the frustum while lying
  // behind its near plane. OBC's 0.1 m near plane would clip it, leaving a band of page across the
  // foot of every zoomed-out view. An orthographic projection has no perspective divide, so the
  // near plane can sit behind the camera and still give a linear, precise depth range.
  world.camera.threeOrtho.near = -CAMERA_DEPTH_M;
  world.camera.threeOrtho.updateProjectionMatrix();
  components.init();
  // OBC sizes the ortho frustum from the perspective pose at the moment of the switch, so the
  // frustum (and the zoom floats fitToSphere derives from it) would depend on the previous view.
  // Remember the load-time pose; setView restores it before switching, keeping output deterministic.
  const defaultPerspPosition = world.camera.threePersp.position.clone();
  const defaultPerspTarget = world.camera.controls.getTarget(new THREE.Vector3());
  setNavigationInput();
  world.camera.projection.onChanged.add(setNavigationInput);
  disposers.push(() => world.camera.projection.onChanged.remove(setNavigationInput));
  // The Orthographic switch reads the camera's projection, whoever changed it: the switch, a camera
  // snap, a URL camera or walk mode. A projection change moves nothing the controls report, so it
  // also schedules the URL write itself.
  /** The orthographic frustum's height when the camera last became orthographic, in scene metres at zoom 1. */
  let orthoReferenceHeight = 1;
  const frustumHeight = () => world.camera.threeOrtho.top - world.camera.threeOrtho.bottom;
  /**
   * The orthographic zoom the URL carries: the zoom the camera would have in the frustum it was
   * born with, for the same height at the target (frustum ÷ zoom). OBC rescales the frustum with
   * the window's height on every resize, so the raw zoom means different metres in a window that
   * has been resized than in a fresh one; this does not. setCamera converts it back.
   */
  const urlZoom = () => (world.camera.three.zoom * orthoReferenceHeight) / frustumHeight();
  const syncProjection = () => {
    const ortho = world.camera.projection.current === "Orthographic";
    // OBC has just sized the frustum afresh: that height is what a URL's zoom is measured against.
    if (ortho) orthoReferenceHeight = frustumHeight();
    store.set({ orthographic: ortho });
    scheduleCameraWrite();
  };
  world.camera.projection.onChanged.add(syncProjection);
  disposers.push(() => world.camera.projection.onChanged.remove(syncProjection));

  /**
   * Keep ?camera= and ?proj= at the camera's pose once it has been still for CAMERA_WRITE_MS, so the
   * address bar always reproduces the view. Whatever moved the camera is covered, a drag, the wheel,
   * a snap or a fly-to, because it is the camera that is watched. It is armed when the first model
   * is ready, so the URL a person opened stays as it is until something moves the camera. `view`
   * goes: the camera supersedes it. Nothing is written for a snapshot, whose URL is a recipe, or in
   * first-person mode, whose pose is not an orbit camera's (leaving it schedules a write).
   */
  let cameraWriteTimer: ReturnType<typeof setTimeout> | undefined;
  let cameraWriteArmed = false;
  function scheduleCameraWrite() {
    if (!cameraWriteArmed || disposed || snapshot) return;
    clearTimeout(cameraWriteTimer);
    cameraWriteTimer = setTimeout(writeCamera, CAMERA_WRITE_MS);
  }
  function writeCamera() {
    if (disposed || walk.isWalking()) return;
    // A model is loading: the camera still frames the last one, and the URL already names the
    // next. The load's end schedules the write again (see trackedLoad).
    if (loads.size > 0) return;
    const controls = world.camera.controls;
    const ortho = world.camera.projection.current === "Orthographic";
    const position = controls.getPosition(new THREE.Vector3()).toArray();
    const target = controls.getTarget(new THREE.Vector3()).toArray();
    const zoom = ortho ? urlZoom() : undefined;
    // A degenerate camera (a zero-size container, say) must not put NaN in an address that then
    // fails to open.
    if (![...position, ...target, zoom ?? 1].every(Number.isFinite)) return;
    const spec = formatCameraSpec(position, target, zoom);
    const proj = ortho ? "ortho" : null;
    if (params.get("camera") === spec && params.get("proj") === proj && !params.has("view")) return;
    writeParams({ camera: spec, proj, view: null });
  }
  /** Write the camera to the URL now rather than at the end of its debounce (for calls that report the URL). */
  function flushCameraWrite(): void {
    if (!cameraWriteArmed || disposed || snapshot || walk.isWalking() || loads.size > 0) return;
    clearTimeout(cameraWriteTimer);
    writeCamera();
  }
  onControlsUpdate(scheduleCameraWrite);
  disposers.push(() => clearTimeout(cameraWriteTimer));
  // A pinch spreading the fingers 4× should zoom about 4×; camera-controls' one dollySpeed also sets
  // the wheel's, so pick it per gesture. The container's capture listeners run before the canvas's.
  container.addEventListener(
    "pointerdown",
    (e) => (world.camera.controls.dollySpeed = e.pointerType === "touch" ? 1.5 : 1),
    { capture: true, signal },
  );
  container.addEventListener("wheel", () => (world.camera.controls.dollySpeed = 1), {
    capture: true,
    passive: true,
    signal,
  });
  // Input changes the picture in ways the renderer's fingerprint of the frame may not show at once (a
  // drag the controls have not applied yet): keep it drawing through the input and a moment after. Not
  // for the pointer merely moving: that changes nothing until a hover result puts something in the scene,
  // which the fingerprint sees, and a pointer resting on the canvas that jitters would keep it drawing
  // every frame for nothing.
  const stirred = () => world.renderer?.invalidate();
  for (const type of ["pointerdown", "pointerup", "pointercancel", "wheel"] as const)
    container.addEventListener(type, stirred, { capture: true, passive: true, signal });
  for (const type of ["keydown", "keyup"] as const) window.addEventListener(type, stirred, { passive: true, signal });
  const grid = components.get(OBC.Grids).create(world);
  grid.config.color = new THREE.Color(0xd8d8d4);
  prepareGrid(grid.three); // lies on the ground level, ranked in the depth buffer between it and the floors

  // Declared before the material listener below so the callback never reads it in its temporal dead
  // zone; it is assigned before any model loads, and the guard covers the loader-setup window.
  let style: Style;
  /** The sun's light and shadows; created once the style exists, applied when a model or the setting changes. */
  let sunRig: SunRig | null = null;
  const fragments = components.get(OBC.FragmentsManager);
  fragments.init(workerUrl);
  // Fragments streams geometry in from its worker after each camera update, with no event of its own:
  // draw when the update has landed.
  onControlsUpdate(() => void fragments.core.update().then(() => world.renderer?.invalidate()));
  const patchMaterial = ({ value: material }: { value: THREE.Material }) => {
    // Avoid z-fighting where faces coincide (e.g. door panels inside wall openings).
    if (!("isLodMaterial" in material && material.isLodMaterial)) {
      setDepthBias(material, FRAGMENTS_BIAS);
    }
    // Fragments also creates materials after a model has loaded: a faded copy of each one for
    // Transparency's setOpacity, for example. Patch each as it arrives, or a faded stair shows the IFC's
    // safe green instead of its tread bands.
    if (style && material instanceof THREE.MeshLambertMaterial) style.patchMaterial(material);
    // New shell materials need the section plane too, for shadow clipping (see scene/sun.ts).
    sunRig?.patchMaterial(material);
  };
  const materials = fragments.core.models.materials.list;
  materials.onItemSet.add(patchMaterial);
  disposers.push(() => materials.onItemSet.remove(patchMaterial));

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
   * (on by default, snapshots included). `?sun=` is a position on the sun's arc, not a style: it
   * leaves the default style alone, and the Sun control writes `style=ifc` when it switches.
   */
  const sun = parseSun(params);
  if (sun === null) {
    if (params.has("sun")) writeParam("sun", null); // an invalid value is not a link to keep
  } else if (params.get("sun") !== `${sun}`) {
    writeParam("sun", `${sun}`); // a clamped value, as the URL should read
  }
  const urlContext = parseSelection(params);
  /**
   * What the URL, or the last context checkbox or switch, asked for, kept as it was asked across models: each model judges it against its
   * own groups (see `normaliseSelection`) into `viewState`, so a model with other groups does not lose a group another model has.
   */
  let requestedContext: ContextSelection = urlContext;
  const viewState = {
    diff: params.get("diff") === "1",
    xray: params.get("xray") === "1",
    furniture: onUnlessOff(params, "furnishings"),
    ground: onUnlessOff(params, "ground"),
    context: urlContext.context,
    contextOff: urlContext.contextOff,
    sun,
    roof: roofNotchRequested(params, snapshot),
    style: parseStyle(params, snapshot),
  };
  world.renderer.xray = () => viewState.xray;
  world.renderer.windowsEnabled = window.__elmsteadDrawWindows !== false;
  // The debug panel is created hidden; the **Show FPS** control or `?perf=1` shows it.
  const perfOverlay = createPerfOverlay(world.renderer, document.body, signal);
  perfOverlay.setVisible(params.has("perf"));
  store.set({ perf: perfOverlay.visible() });
  window.__elmsteadRedraw = () => (world.renderer!.needsUpdate = true);
  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden;
  /** The page's frame clock: a hidden tab pauses frames, so waits resolve at once there (see lib/frames.ts). */
  const clock: FrameClock = {
    get hidden() {
      return document.hidden;
    },
    requestAnimationFrame: (callback) => requestAnimationFrame(callback),
    onVisibilityChange: (listener) => {
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    },
  };
  window.__elmsteadNote = "";
  let loadEpoch = 0;
  /** Set once startup has finished (successfully or with an error); later successful loads mark the viewer ready. */
  let startupSettled = false;
  /** The scene modules, created below where their state used to live. */
  let measure: MeasureTool;
  let walk: WalkMode;
  let identify: Identify;
  let dresser: Dresser;
  /** The models this one refers to, drawn beside it as grey context (see scene/context-models.ts). */
  let contextModels: ReturnType<typeof createContextModels>;
  /** What the shown model's context models add to its ground: holes where they stand. */
  let contextGround: GroundContext[] = [];
  /** The ground's holes for the context models drawn now: none for a group that is off, so the ground and its line are whole there. */
  const activeContext = () => contextGround.filter((c) => groupDrawn(viewState, c.group));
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
  /**
   * The building the plan, labels and storeys read: the shown revision's JSON beside its IFC, or, when
   * revisions are stacked, Existing with every layer applied. Null when there is none.
   */
  let modelJson: BuildingModel | null = null;
  /** The models beneath the shown one when stacked, Existing last. */
  let layerModelList: FragmentsModel[] = [];
  /** The items each stacked model hides because another draws them, by model id. */
  const hiddenByLayer = new Map<string, Set<number>>();
  const NO_ITEMS: ReadonlySet<number> = new Set();
  /**
   * The status line's notes, each from its own source: unknown `?storeys=` ids, a stack's layers, clashes
   * and anything that could not be stacked, what Diff could not draw, context models not built, and a stale
   * ground infill. Each source sets only its own, so one refreshing leaves the others in place.
   */
  const notes = createStatusNotes();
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
    cameraPose: () => world.camera.three.position,
    metresPerPixel: () => viewHeightAtTarget() / Math.max(1, canvas.clientHeight || 1),
    renderer: world.renderer!,
    fragments,
    canvas,
    signal,
    prefersReducedMotion,
    storeyLayers: () => labels.storeyLayers(),
    setPlanVisible: (on) => labels.setPlanVisible(on),
    constraintLineMaterial: () => labels.constraintLineMaterial(),
    currentModel: () => currentModel,
    isLoading: () => loads.size > 0,
    layerHidden: (model) => hiddenByLayer.get(model.modelId) ?? NO_ITEMS,
    layerModels: () => layerModelList,
    currentName: () => session.currentName(),
    modelJson: () => modelJson,
    viewState: () => viewState,
    isShown,
    updateStoreyShadows: (model, hidden) => sunRig?.setHiddenUnits(model, hidden) ?? Promise.resolve(),
    shownBox,
    lowestElevation: () => lowestElevation,
    contextModels: () => contextModels.models(),
    ghostModel: () => dresser.ghostModel(),
    ghostLabel: (localId) => dresser.ghostLabel(localId),
    diffStatusOf: (id) => diffMode.statusOf(id),
    shownDiff: () => diffMode.shown(),
    storeyIndex: (model) => storeyIndex(model),
    loadResident: async (name, group, as) => (await loadResident(name, group, as))?.entry.model ?? null,
    planLayers: () => labels.planLayers(),
    setNote: (source, text) => notes.set(source, text),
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
      flushCameraWrite(); // the camera was not written while walking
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
    context: viewState.context,
    sun: viewState.sun,
    constraints: labels.constraintsVisible(),
    diff: viewState.diff,
    xray: viewState.xray,
    orthographic: world.camera.projection.current === "Orthographic",
    style: viewState.style,
    // A viewer made after a disposed one (Fast Refresh, a remount) shares its store: start with the
    // modes off, as this viewer is, until start() turns on what the URL asks for.
    walking: false,
    walkHint: false,
    measuring: false,
    measureHint: false,
    ids: false,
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
    // The drawing's sheet always shows its north arrow, whatever the labels do.
    if ((!labels.labelsVisible() && !drawsSheet(viewState.style)) || northAngle === null) {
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
  onControlsUpdate(updateCompass);

  // A moving camera leaves any hover label naming the wrong element. Hide while it moves, then
  // re-pick once the updates settle: a trailing update would otherwise hide a pick made at load end.
  let hoverRepickTimer = 0;
  onControlsUpdate(() => {
    identify.hide();
    clearTimeout(hoverRepickTimer);
    hoverRepickTimer = window.setTimeout(identify.repick, 120);
  });
  window.addEventListener("resize", updateCompass, { signal });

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

  /**
   * Show the model's name in the status line, with every source's note. The snapshot note
   * (__elmsteadNote) gets what could not be drawn (Diff's and the context's notes) too, so the two agree.
   */
  function publishStatus(name: string) {
    setStatus(`${name}.ifc${notes.text()}`);
    if (!disposed) window.__elmsteadNote = notes.text(SNAPSHOT_NOTE_SOURCES);
  }

  /** Read `?storeys=` against the model's storeys; unknown ids fall back to showing everything. */
  function readStoreysParam(model: BuildingModel | null) {
    const parsed = parseStoreysParam(params.get("storeys"), model);
    shownStoreys = parsed.shown;
    notes.set("storeys", parsed.note);
  }

  /** Fill the selector's store state, pointing at the floor the selection reaches. */
  function populateStoreySelector(model: BuildingModel | null) {
    const { options, disabled, index, custom } = storeySelector(model, shownStoreys, viewState.roof);
    store.set({ storeys: options, storeyDisabled: disabled, storeyIndex: index, storeyCustom: custom });
  }

  /** The selection a storey choice asks for, as a string that changes whenever it differs. */
  const selectionKey = (shown: string[] | null, roof: boolean): string =>
    `${roof ? "roof" : ""}|${(shown ?? []).join(",")}`;

  /** Show exactly the storeys of `shown` (null: all), with the roofs only for the Roof notch. */
  async function applyStoreySelection(shown: string[] | null, roof: boolean): Promise<void> {
    if (!modelJson || !currentModel) return;
    const key = selectionKey(shown, roof);
    shownStoreys = shown;
    notes.set("storeys", "");
    viewState.roof = roof;
    writeParam("storeys", shownStoreys?.join(",") ?? null);
    writeParam("roof", flag(roof));
    populateStoreySelector(modelJson);
    await storeyMotion.apply(currentModel, true);
    if (disposed) return; // dispose is taking the models down: leave them alone
    // A later choice may have taken over while this one animated; that choice owns the finishing work.
    if (selectionKey(shownStoreys, viewState.roof) !== key) return;
    updateLowestElevation();
    publishStatus(session.currentName());
    // The camera stays put: only the drawings change, so floors compare from one viewpoint.
    await fragments.core.update(true);
    sunRig?.invalidate(); // a storey change has settled: the shadow map must take its new casters
    updateCompass();
    identify.repick();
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
    await applyStoreySelection(ids.length === ordered.length ? null : ids, roof);
  }

  /**
   * Show exactly the storeys named (the same list `?storeys=` takes), in the model's order; an empty
   * list shows every storey and a custom list leaves the Roof notch. An unknown storey is an error.
   */
  async function setStoreys(ids: string[]): Promise<void> {
    if (!modelJson || !currentModel) throw new Error("no model is shown");
    const ordered = storeysLowestFirst(modelJson);
    const valid = ordered.map((s) => s.id);
    const unknown = ids.filter((id) => !valid.includes(id));
    if (unknown.length)
      throw new Error(
        `unknown storey ${unknown.map((id) => `"${id}"`).join(", ")}; valid storeys: ${valid.join(", ")}`,
      );
    const wanted = new Set(ids);
    const shown = ordered.map((s) => s.id).filter((id) => wanted.has(id));
    await applyStoreySelection(shown.length === 0 || shown.length === ordered.length ? null : shown, false);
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
  style.setExterior(onUnlessOff(params, "exterior")); // ?exterior=0 leaves wall coverings out
  // The ground field follows the eye: its far edge stays beyond the horizon in every direction as
  // the camera moves and rises, with the far plane growing to see it. The renderer reports every
  // frame it draws, so orbit navigation and first-person free flight both keep up.
  const followGround = () => {
    const far = style.followCamera();
    const camera = world.camera.threePersp;
    // Round the far plane up in 10 km steps. It is then a function of the pose alone, so two views
    // at the same pose draw with the same matrix, and a small orbit does not rebuild the projection.
    const wanted = Math.ceil(far / FAR_PLANE_STEP_M) * FAR_PLANE_STEP_M;
    if (wanted === camera.far) return;
    camera.far = wanted;
    camera.updateProjectionMatrix();
  };
  world.renderer!.onBeforeUpdate.add(followGround);
  disposers.push(() => world.renderer!.onBeforeUpdate.remove(followGround));
  sunRig = createSunRig({
    scene: world.scene.three,
    renderer: world.renderer,
    canvas,
    sun: () => viewState.sun,
    style: () => style.current(),
    northAngle: () => northAngle ?? 0,
    modelBox: () => box,
    groundY: () => style.groundY(),
  });
  world.renderer.sunShadow = () => sunRig?.shadowState() ?? null;
  world.renderer.sunActive = () => sunRig?.enabled() ?? false;
  world.renderer.groundY = style.groundY; // the blueprint's grid lies where the viewer's does
  const cameraTarget = new THREE.Vector3();
  world.renderer.cameraTarget = () => world.camera.controls.getTarget(cameraTarget);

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
   * Switch the camera to `projection`. Entering orthographic first puts the perspective camera back
   * at its load-time pose: OBC sizes the orthographic frustum from the perspective pose at the
   * moment of the switch, so from any other pose the frustum, and with it the zoom floats the
   * views derive from it, would depend on where the camera had been.
   */
  async function setProjection(projection: "Orthographic" | "Perspective") {
    if (projection === "Orthographic" && world.camera.projection.current === "Perspective") {
      const p = defaultPerspPosition;
      const t = defaultPerspTarget;
      await world.camera.controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false);
      // setLookAt only queues the pose; OBC reads the camera itself, so apply it before the switch.
      world.camera.controls.update(0);
    }
    await world.camera.projection.set(projection);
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
    await setProjection(projection);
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
    world.camera.controls.update(0); // the fit is queued; apply it before the field reads the eye
    style.snapHorizon(); // the field belongs at the view's own pose, whatever the follow thresholds allow
    await fragments.core.update(true);
    updateCompass();
  }

  /**
   * ?camera=px,py,pz,tx,ty,tz[,zoom] with ?proj=ortho or not: a camera at p looking at t, in the
   * scene's metres (Y up, IFC +Y along −Z), for close-ups such as one window or a view someone
   * shared. Overrides the view on load. An orthographic camera is set by its zoom (1 when the URL
   * gives none), a perspective one by its distance, so a perspective zoom is ignored.
   */
  async function setCamera(spec: string, projection: "Orthographic" | "Perspective") {
    const { position: p, target: t, zoom } = parseCameraSpec(spec);
    await setProjection(projection);
    await world.camera.controls.setLookAt(...p, ...t, false);
    if (projection === "Orthographic")
      await world.camera.controls.zoomTo(((zoom ?? 1) * frustumHeight()) / orthoReferenceHeight, false);
    world.camera.controls.update(0); // the pose is queued; apply it before the field reads the eye
    style.snapHorizon(); // build the field at the camera the URL asks for, not the default view's
    await fragments.core.update(true);
    updateCompass();
    flushCameraWrite();
  }

  /** `setCamera` for the viewer API: map the projection name, keeping the current one when omitted, and queue it. */
  function setCameraApi(spec: string, projection?: "orthographic" | "perspective"): Promise<void> {
    const current = world.camera.projection.current === "Orthographic" ? "Orthographic" : "Perspective";
    const next = projection === undefined ? current : projection === "orthographic" ? "Orthographic" : "Perspective";
    return queue.enqueue(async () => {
      if (disposed) return;
      await walk.exit(); // first-person mode refuses projection changes and takes the camera
      if (disposed) return;
      await setCamera(spec, next);
    });
  }

  /**
   * How many scene metres tall the picture is at the camera's target: an orthographic frustum over
   * its zoom, or the perspective cone's width at the target's distance.
   */
  function viewHeightAtTarget(): number {
    const camera = world.camera;
    if (camera.projection.current === "Orthographic") {
      const ortho = camera.threeOrtho;
      return (ortho.top - ortho.bottom) / ortho.zoom;
    }
    const controls = camera.controls;
    const distance = controls.getPosition(new THREE.Vector3()).distanceTo(controls.getTarget(new THREE.Vector3()));
    return 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.threePersp.fov) / 2);
  }

  /**
   * Convert the camera between the two projections, keeping its direction, its target and the height
   * of the view at the target, so the picture changes by perspective alone. The camera snaps are not
   * affected: each still chooses its own projection (see setView).
   */
  async function toggleOrthographic(): Promise<void> {
    if (walk.isWalking()) return; // first-person mode is perspective, and OBC refuses to leave it
    const camera = world.camera;
    const controls = camera.controls;
    controls.update(0); // read the pose the camera has, not the one still queued
    if (camera.projection.current === "Orthographic") {
      // OBC then sets the distance whose perspective view is as tall at the target as this one.
      camera.projection.matchOrthoDistanceEnabled = true;
      try {
        await camera.projection.set("Perspective");
      } finally {
        camera.projection.matchOrthoDistanceEnabled = false;
      }
    } else {
      const position = controls.getPosition(new THREE.Vector3());
      const target = controls.getTarget(new THREE.Vector3());
      const height = viewHeightAtTarget();
      if (!(height > 0)) return; // an eye on its target has no height to keep
      await setProjection("Orthographic");
      const frustum = camera.threeOrtho.top - camera.threeOrtho.bottom;
      await controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, false);
      await controls.zoomTo(frustum / height, false);
    }
    controls.update(0);
    style.snapHorizon();
    await fragments.core.update(true);
    updateCompass();
    flushCameraWrite();
  }

  walk = createWalkMode(ctx);

  measure = createMeasureTool(ctx);

  identify = createIdentify(ctx);
  /** The scene inspection exposed to the MCP bridge. */
  const inspect = createInspect(ctx, { identify, constraints: (name) => labels.constraints(name) });

  let stairMeshes: StairMesh[] = [];

  /** A loaded model and the stair outlines added to its meshes. */
  interface Resident {
    model: FragmentsModel;
    stairs: StairMesh[];
  }

  /**
   * The shown model's loaded revisions, Existing included, and its context models, by name. Loading a
   * model into Fragments is most of a switch, so each one stays loaded once shown and a switch only
   * swaps which one is in the scene. Choosing another model disposes them; a rebuilt IFC is released
   * and fetched again (see reloadModel), so nothing goes stale. A context model is keyed under the
   * group it was loaded for (`contextCopy`), so a revision step keeps it.
   */
  const resident = new Map<string, Resident>();
  /** The model group the latest load is for, so a load overtaken by a model change can clean up. */
  let loadingGroup = "";

  /**
   * A model of this group, loaded once and kept (see `resident`), not added to the scene; null when its
   * IFC is not in out/. `fresh` says it was loaded now, so its stair outlines are still to add.
   */
  async function loadResident(
    name: string,
    group: string,
    /** The key and model id, when a second copy of `name`'s IFC is wanted beside the first (a stack's ghosts). */
    as = name,
    /** The IFC itself, when it is not `out/<name>.ifc`: a stack's composed model. */
    bytes?: Uint8Array,
  ): Promise<{ entry: Resident; fresh: boolean } | null> {
    const kept = resident.get(as);
    if (kept) return { entry: kept, fresh: false };
    let source = bytes;
    if (!source) {
      const res = await fetch(`/out/${name}.ifc`);
      if (!res.ok) return null;
      source = new Uint8Array(await res.arrayBuffer());
    }
    const model = await ifcLoader.load(source, true, as);
    model.useCamera(world.camera.three);
    // The model's own changes (an item shown or hidden, tiles streamed in) reach the scene through
    // buffers the renderer's fingerprint of the frame does not see: draw when a view update has landed.
    model.onViewUpdated.add(() => world.renderer?.requestDraw());
    // Always full geometry. By default Fragments draws items it judges small on screen as lines (its
    // LOD), and glazing bars and window frames qualify even close up: they showed as thin lines you
    // could see through. Our models are small enough not to need it.
    await model.setLodMode(LodMode.ALL_VISIBLE);
    const entry = { model, stairs: [] };
    resident.set(as, entry);
    // Overtaken by a change to another model: this one will not be shown, so let it go.
    if (loadingGroup !== group) await disposeResident(as);
    return { entry, fresh: true };
  }

  async function disposeResident(name: string) {
    jsonCache.delete(name);
    hiddenByLayer.delete(name);
    // The second copy kept for a stack's ghosts is of the same IFC: a rebuilt IFC makes it stale too.
    if (!name.endsWith(GHOST_COPY)) await disposeResident(`${name}${GHOST_COPY}`);
    // So are the copies of it loaded as a context model, under whichever group they were loaded for.
    if (contextModelOf(name) === null)
      for (const n of [...resident.keys()]) if (contextModelOf(n) === name) await disposeResident(n);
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

  /** Each built model's JSON, read once, for planning a stack; a rebuilt model's is dropped with its IFC. */
  const jsonCache = new Map<string, Promise<BuildingModel | null>>();
  function jsonOf(name: string): Promise<BuildingModel | null> {
    let json = jsonCache.get(name);
    if (!json) {
      json = fetch(`/out/${name}.building.json`).then(async (res) =>
        res.ok ? ((await res.json()) as BuildingModel) : null,
      );
      jsonCache.set(name, json);
    }
    return json;
  }

  /** The server's IFC of `layers` (full names, in order) stacked on `group`, or null where it cannot make one. */
  async function fetchComposed(group: string, layers: readonly string[]): Promise<Uint8Array | null> {
    const revisions = layers.map((n) => splitName(n).revision).filter((r): r is string => r !== null);
    try {
      const res = await fetch(
        `/composed.ifc?model=${encodeURIComponent(group)}&revisions=${encodeURIComponent(revisions.join(","))}`,
      );
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    } catch {
      return null;
    }
  }

  /** The stack of `layers` (full names, in order) on `group`'s Existing, or null when a building is missing. */
  async function planStack(group: string, layers: readonly string[]): Promise<LayerPlan | null> {
    const [base, ...own] = await Promise.all([jsonOf(group), ...layers.map(jsonOf)]);
    if (!base || own.some((j) => !j)) return null;
    return planLayers(
      base,
      group,
      layers.map((name, i) => ({ name, json: own[i]! })),
    );
  }

  /** What the status line says of a stack: its layers, its clashes, and what the URL asked for that is not built. */
  function layerNoteFor(
    group: string,
    layers: readonly string[],
    plan: LayerPlan | null,
    stacked: boolean,
    dropped: readonly string[],
    mergedDrawn = false,
  ): string {
    const notBuilt = dropped.length ? ` · not built: ${dropped.join(", ")}` : "";
    if (session.groups().get(group)?.base === false) return ` · build ${group} to stack revisions${notBuilt}`;
    if (!stacked) return notBuilt;
    if (!plan) return ` · stacking needs ${group} built; showing the last revision alone${notBuilt}`;
    const clashes = plan.clashes.length
      ? ` · clash: ${plan.clashes
          .map(
            (c) =>
              `${c.id}${c.fields.length ? `.${c.fields.join("+")}` : ""} (${c.layers.join(", ")}: ${c.winner} wins)`,
          )
          .join("; ")}`
      : "";
    const merged = !plan.merged.size
      ? ""
      : mergedDrawn
        ? ` · merged: ${[...plan.merged].join(", ")}`
        : ` · merged geometry not available: ${[...plan.merged].join(", ")} drawn whole from the later revision`;
    return ` · stacked on ${group}: ${layers.map((n) => splitName(n).revision ?? n).join(", ")}${clashes}${merged}${notBuilt}`;
  }

  /** Show again what the last stack hid, so a model shown on its own or in another stack starts whole. */
  async function releaseLayers(): Promise<void> {
    const hidden = [...hiddenByLayer];
    hiddenByLayer.clear();
    layerModelList = [];
    for (const [modelId, items] of hidden) {
      const kept = resident.get(modelId);
      if (kept && items.size) await kept.model.setVisible([...items], true).catch(() => {});
    }
  }

  /**
   * Hide in a model every item another model of the stack draws. `shown` is the model that owns what
   * it has no name for (the last revision, which is drawn whole): beneath it, such an item is hidden.
   */
  async function hideOtherLayers(plan: LayerPlan, model: FragmentsModel, shown: boolean): Promise<void> {
    const hidden = new Set<number>();
    for (const [localId, item] of await model.getItems()) {
      const key = ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string | undefined);
      if (key ? plan.ownerOf(key) !== model.modelId : !shown) hidden.add(localId);
    }
    hiddenByLayer.set(model.modelId, hidden);
    if (hidden.size) await model.setVisible([...hidden], false);
  }

  /**
   * Load `out/<name>.ifc` and its JSON. A revision switch keeps the view: the camera, projection and
   * framing stay as they are (`?view=` and `?camera=` only apply when a model is first opened), while
   * the ground level the grids lie at and the extent the view buttons use follow the new model.
   */
  async function load(name: string, { keepView = false, layers = [], dropped = [] }: LoadOptions = {}) {
    const epoch = ++loadEpoch;
    currentModel = null;
    await storeyMotion.finish();
    storeyMotion.reset();
    await releaseLayers();
    await sunRig?.setHiddenUnits(null, []); // the old model's proxy casters cannot outlive it
    sunRig?.attachContext([]);
    contextModels.detach();
    store.set({ contextAvailable: false, contextGroups: [] });
    // Every note is the old model's: this load sets its own as it goes, and a load that fails leaves none.
    notes.clear();
    if (!disposed) window.__elmsteadNote = "";
    // The horizon field is the model's, not the scene's: hide it with the model it belongs to,
    // before the scene loses that model, so a model change never shows the old field alone.
    style.setModel(null);
    identify.reset();
    // The old model's plan layers and labels are drawings of it; clear them even if this load fails.
    labels.clear();
    window.__elmsteadRoomLabels = [];
    measure.clear();
    setStatus(`loading ${name}.ifc…`);
    // Take the shown model out of the scene; keep this model's revisions and context models loaded, dispose the rest.
    const group = splitName(name).model;
    loadingGroup = group;
    for (const r of resident.values()) world.scene.three.remove(r.model.object);
    // The composed model belongs to one stack and is written afresh each time.
    await disposeResident(joinName(group, MERGED_REVISION));
    stairMeshes = [];
    for (const n of [...resident.keys()])
      if (splitName(n.replace(GHOST_COPY, "")).model !== group) await disposeResident(n);
    if (epoch !== loadEpoch) return;
    const res = await fetch(`/out/${name}.building.json`);
    const ownJson = res.ok ? ((await res.json()) as BuildingModel) : null;
    if (epoch !== loadEpoch) return;
    // Revisions that are stacked are drawn from several IFCs, with Existing beneath them, and read as one building.
    const stacked = layers.length > 1;
    const plan = stacked && ownJson && session.groups().get(group)?.base ? await planStack(group, layers) : null;
    if (epoch !== loadEpoch) return;
    // Elements two revisions changed in different fields are in neither IFC: the server composes one.
    const mergedBytes = plan?.merged.size ? await fetchComposed(group, layers) : null;
    if (epoch !== loadEpoch) return;
    const json = plan?.model ?? ownJson;
    notes.set("layers", layerNoteFor(group, layers, plan, stacked, dropped, mergedBytes !== null));
    store.set({ clashes: plan?.clashes ?? [] });
    readStoreysParam(json);
    populateStoreySelector(json);
    contextGround = await fetchContextGround(json);
    if (epoch !== loadEpoch) return;
    style.setModel(json, activeContext());
    const loaded = await loadResident(name, group);
    if (!loaded) throw new Error(`out/${name}.ifc not found`);
    const { entry, fresh } = loaded;
    if (epoch !== loadEpoch) return; // a newer load owns the scene; this model stays loaded, out of it
    const beneath: Resident[] = [];
    if (plan) {
      for (const layer of [...layers.filter((n) => n !== name).reverse(), group]) {
        const under = await loadResident(layer, group);
        if (!under) throw new Error(`out/${layer}.ifc not found`);
        beneath.push(under.entry);
        if (epoch !== loadEpoch) return;
      }
      if (mergedBytes) {
        const id = joinName(group, MERGED_REVISION);
        // A body the loader cannot read is the same as no composed model: draw the element whole.
        const composed = await loadResident(id, group, id, mergedBytes).catch(() => null);
        if (composed) {
          beneath.push(composed.entry);
          plan.drawMergedFrom(id);
        } else {
          await disposeResident(id);
          notes.set("layers", layerNoteFor(group, layers, plan, stacked, dropped, false));
        }
        if (epoch !== loadEpoch) return;
      }
    }
    // The diff decides how the plan layers below are drawn, so it is worked out first. A revision shown
    // is compared with Existing, whether alone, nested or stacked.
    await diffMode.refresh(name, json);
    if (epoch !== loadEpoch) return;
    const { model } = entry;
    world.scene.three.add(model.object);
    currentModel = model;
    delete window.__elmsteadLayerKeys;
    if (plan) {
      layerModelList = beneath.map((r) => r.model);
      for (const r of beneath) world.scene.three.add(r.model.object);
      await hideOtherLayers(plan, model, true);
      for (const r of beneath) await hideOtherLayers(plan, r.model, false);
      const stack = [model, ...layerModelList];
      window.__elmsteadLayerKeys = async () => {
        const drawn: Record<string, string[]> = {};
        for (const m of stack) {
          const items = [...(await m.getItems())];
          const visible = items.length ? await m.getVisible(items.map(([localId]) => localId)) : [];
          const keys = items.flatMap(([, item], i) => {
            const key = ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string | undefined);
            return visible[i] && key ? [key] : [];
          });
          drawn[m.modelId] = [...new Set(keys)];
        }
        return { order: stack.map((m) => m.modelId), drawn };
      };
    }
    stairMeshes = entry.stairs;
    await fragments.core.update(true);
    if (epoch !== loadEpoch) return;
    style.refreshHorizon(); // the slab's material is here now: draw the field with it, not after the load
    for (const m of [model, ...layerModelList]) await identify.labelsFor(m);
    if (epoch !== loadEpoch) return;
    await loadLabels(name, json, epoch);
    if (epoch !== loadEpoch) return;
    await storeyMotion.apply(model);
    if (epoch !== loadEpoch) return;
    await contextModels.attach(json);
    if (epoch !== loadEpoch) return;
    store.set({ contextAvailable: contextModels.available() });
    await settleContext();
    if (epoch !== loadEpoch) return;
    // Checked before it is set: a newer load has cleared the notes, and this model's must not land in them.
    const infillNote = await staleInfillNote(model);
    if (epoch !== loadEpoch) return;
    notes.set("infill", infillNote);
    // Flush the storey selection into the tiles before the first shadow map is drawn. The hidden
    // units' shadows come from the sun rig's own proxies, not from Fragments' removed tiles.
    await fragments.core.update(true);
    if (epoch !== loadEpoch) return;
    style.apply();
    if (fresh) style.addStairEdges(model, stairMeshes);
    style.applyStairPresentation(stairMeshes);
    box = model.box.clone();
    for (const r of beneath) box.union(r.model.box);
    // The sun shadows the building, not the ground it stands on: the ground slab grows with the
    // building's height, and fitting the shadow camera to it would spend the map on empty terrain.
    const sunExtent = json ? buildingPlanExtent(json) : null;
    const sunBox = sunExtent
      ? new THREE.Box3(
          new THREE.Vector3(sunExtent.minX / 1000, box.min.y, -sunExtent.maxY / 1000),
          new THREE.Vector3(sunExtent.maxX / 1000, box.max.y, -sunExtent.minY / 1000),
        )
      : box;
    // The sun's shadow camera covers this model's building and ground: refit it, hook its tiles, and
    // light it if the setting and style ask for that. The ground surface shapes the shadow the
    // ground draws.
    // The neighbours cast shadows over this model, so the shadow camera covers them too.
    for (const placed of contextModels.boxes()) sunBox.union(placed);
    sunRig?.setGround(json ? groundSurface(json, activeContext()) : null);
    sunRig?.fit(sunBox);
    sunRig?.attach(model, layerModelList);
    sunRig?.attachContext(contextModels.models().map((m) => m.model));
    await sunRig?.apply();
    if (keepView) {
      updateCompass();
    } else {
      // Only the model the URL opened takes its camera, once. Any other model frames itself, so a
      // URL for a model that failed to load does not leave its camera for the next one chosen.
      if (urlCamera && urlModelGroup !== null && name.split("@")[0] !== urlModelGroup) urlCamera = null;
      // A model with no camera of the URL's frames itself, so the last model's camera must not sit
      // in the URL until the new framing is written, where a reload would apply it to this model.
      if (!urlCamera && !snapshot && (params.has("camera") || params.has("proj"))) {
        clearTimeout(cameraWriteTimer); // a write for the last model's pose must not land after this
        writeParams({ camera: null, proj: null });
      }
      await setView(parseView(requestedView)); // the plan view, unless the URL asks for another
      if (epoch !== loadEpoch) return;
      if (urlCamera) {
        const spec = urlCamera;
        urlCamera = null;
        await setCamera(spec, urlProjection);
      }
    }
    if (epoch !== loadEpoch) return;
    await dresser.dress(model, name);
    if (epoch !== loadEpoch) return;
    publishStatus(name);
    identify.repick();
    // A load after startup settled marks the viewer ready again and clears a failed start's error.
    if (!disposed && startupSettled) {
      window.__elmsteadReady = true;
      delete window.__elmsteadError;
      store.set({ ready: true, error: null });
    }
  }

  /** Loads in flight, on the task queue or not (the first open, a model choice), for dispose. */
  const loads = new Set<Promise<void>>();
  function trackedLoad(name: string, opts: { keepView?: boolean }): Promise<void> {
    const run = load(name, opts);
    loads.add(run);
    const forget = () => {
      loads.delete(run);
      scheduleCameraWrite(); // a write that waited for this load, or the camera it framed
    };
    run.then(forget, forget);
    return run;
  }

  /** Each element id's storey in a model, from its JSON. */
  const storeyIndex = (m: BuildingModel): Map<string, string> =>
    new Map(idNodes(m).flatMap((n) => ("storey" in n ? [[n.element.id, n.storey] as const] : [])));

  dresser = createDresser(ctx);
  contextModels = createContextModels(ctx);
  contextModels.setDrawn((group) => groupDrawn(viewState, group));
  window.__elmsteadContext = () => contextModels.drawn();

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
    // A disposed viewer must not add a canvas to the container the next viewer shares.
    if (disposed || !canvas.width || !canvas.height) return null;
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
    if (!disposed) window.__elmsteadViewFades = (window.__elmsteadViewFades ?? 0) + 1;
    return {
      async play() {
        const animation = fade.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: VIEW_FADE_MS,
          easing: "ease-out",
          fill: "forwards",
        });
        // A hidden tab stops the animation's clock; finish the wait so a hidden page's action settles.
        let stopWatching: (() => void) | undefined;
        const hidden = new Promise<void>((resolve) => {
          if (document.hidden) {
            resolve();
            return;
          }
          const listener = () => {
            if (document.hidden) resolve();
          };
          document.addEventListener("visibilitychange", listener);
          stopWatching = () => document.removeEventListener("visibilitychange", listener);
        });
        try {
          await Promise.race([animation.finished.catch(() => {}), hidden]);
        } finally {
          stopWatching?.();
          fade.remove();
        }
      },
      remove() {
        fade.remove();
      },
    };
  }

  /**
   * What a view change changed, which decides what is redone after it (see the design of
   * elm-100-incremental-view-changes): `diff` (Diff on or off, a changes-panel category) works the diff
   * out again, rebuilds the plan layers it colours and redresses the model; `xray` refades what is drawn;
   * `items` (Furniture, Ground) restages the storeys, and redresses while Diff draws, since hidden
   * furnishings take no Diff colour; `context` applies its own change and needs nothing more.
   */
  type ViewChangeKind = "diff" | "xray" | "items" | "context";

  /**
   * Apply a change to the view (a toggle, a panel checkbox) to the shown model, with the old picture
   * held until the new one is complete, redoing only what `kind` says the change affects. A Diff or
   * Transparency toggle then crossfades the old picture away. A change to which items are drawn, such
   * as furniture, reapplies the storey selection first so the items enter and leave with their storey.
   * Tell tests the change has been drawn once the fade is done too.
   */
  function applyViewChange(change: () => void | Promise<void>, kind: ViewChangeKind, animate = false): Promise<void> {
    return queue.enqueue(async () => {
      if (disposed) return; // queued before dispose: the scene is going, so leave it and the URL alone
      await storeyMotion.finish();
      const fade = animate && !snapshot && !prefersReducedMotion() ? beginViewFade() : null;
      const model = currentModel;
      // Before `change()`, which may await: a load that starts meanwhile must be seen as newer than this.
      const epoch = loadEpoch;
      try {
        const release = frames.hold();
        try {
          await change();
          if (epoch !== loadEpoch) return;
          if (model && modelJson) {
            const name = model.modelId;
            if (kind === "items") await storeyMotion.apply(model);
            if (kind === "diff") {
              await diffMode.refresh(name, modelJson);
              if (!labels.rebuildDiff(modelJson)) await loadLabels(name, modelJson, epoch);
            }
            if (epoch !== loadEpoch) return;
            style.apply();
            // Dressing ends by flushing what it changed into Fragments' tiles; without it, a restage's
            // or the Context switch's visibility changes still need that flush to be drawn.
            if (kind === "diff" || (kind === "items" && diffMode.shown())) await dresser.dress(model, name);
            else if (kind === "xray") await dresser.refade(model, name);
            else await fragments.core.update(true);
            publishStatus(name);
          }
          // The change has settled: let the sun's shadow map take the new casters before this frame.
          await sunRig?.apply();
        } finally {
          release();
        }
        // The new picture is ready to draw under the old one; fade it in straight away.
        if (fade) await fade.play();
        else await waitFrames(clock);
      } finally {
        fade?.remove();
      }
      if (!disposed) window.__elmsteadViewChanges = (window.__elmsteadViewChanges ?? 0) + 1;
    });
  }

  const toggleDiff = () => {
    // Diff compares a revision with Existing; without one shown it would only flip the URL and viewState.
    if (!store.getSnapshot().diffAvailable) return Promise.resolve();
    return applyViewChange(() => writeParam("diff", flag((viewState.diff = !viewState.diff))), "diff", true);
  };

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
      if (disposed) return; // queued before dispose: leave the scene, the URL and the hooks to the next viewer
      await storeyMotion.finish();
      if (disposed || id !== latestStyle || id === viewState.style) return;
      const fade = !snapshot && !prefersReducedMotion() ? beginViewFade() : null;
      try {
        const release = frames.hold();
        try {
          viewState.style = id;
          store.set({ style: id });
          writeParam("style", id === defaultStyle(snapshot) ? null : id);
          style.setStyle(id);
          updateCompass();
          await sunRig?.apply(); // the sun is drawn in every style: re-place its light and shadows for this one
        } finally {
          release();
        }
        if (fade) await fade.play();
        else await waitFrames(clock);
      } finally {
        fade?.remove();
      }
      if (!disposed) window.__elmsteadViewChanges = (window.__elmsteadViewChanges ?? 0) + 1;
    });
  }

  /** The sun's light, shadow bounds and caster counts, for tests. */
  window.__elmsteadSun = () =>
    sunRig?.info() ?? {
      active: false,
      value: viewState.sun,
      bounds: null,
      casters: 0,
      contextCasters: 0,
      receivers: 0,
      overlays: 0,
      glazing: 0,
      glazingCasters: 0,
      grass: 0,
      grassCasters: 0,
      soil: 0,
      soilCasters: 0,
      hiddenCasters: 0,
      hiddenTriangles: 0,
      hiddenGlazing: 0,
      hiddenStructure: 0,
      hiddenOutside: 0,
      bounce: 0,
    };

  /** How the picture is being drawn, for tests: the style, the effect's composer if any, and the camera pose. */
  window.__elmsteadRenderInfo = () => ({
    style: viewState.style,
    ...world.renderer!.describe(),
    camera: {
      position: world.camera.controls.getPosition(new THREE.Vector3()).toArray(),
      target: world.camera.controls.getTarget(new THREE.Vector3()).toArray(),
      zoom: world.camera.three.zoom,
      orthographic: world.camera.projection.current === "Orthographic",
      viewHeight: viewHeightAtTarget(),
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
      if (wanted.has(ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string))) ids.push(localId);
    if (!ids.length) return;
    const sphere = (await model.getMergedBox(ids)).getBoundingSphere(new THREE.Sphere());
    sphere.radius = Math.max(sphere.radius * 1.8, 1.5); // some context round it
    await world.camera.controls.fitToSphere(sphere, false);
    world.camera.controls.update(0);
    style.snapHorizon(); // the framing moved the eye: the field belongs around the new pose
    await fragments.core.update(true);
    flushCameraWrite();
    announce("__elmsteadViewChanges");
  }

  function toggleLabels() {
    const on = !labels.labelsVisible();
    labels.setLabelsVisible(on);
    store.set({ labels: on });
    updateCompass();
  }

  function toggleFurnishingLabels() {
    const on = !labels.furnishingLabelsVisible();
    labels.setFurnishingLabelsVisible(on);
    store.set({ furnishingLabels: on });
  }

  /** Where the current style's grid lies, in scene metres: tests compare it with the ground level. */
  window.__elmsteadGridY = () => style.gridY();

  /** Where the IFC's ground is, while it is shown: tests read it, as they read the label hooks. */
  window.__elmsteadGround = async () => {
    const shown = currentModel;
    const json = modelJson;
    if (!shown || !json || !drawsGround(viewState.style) || !(await storeyMotion.groundDrawn(shown))) return null;
    const g = groundSurface(json, activeContext());
    return g
      ? {
          level: g.level,
          minX: g.minX,
          maxX: g.maxX,
          minY: g.minY,
          maxY: g.maxY,
          polygons: g.polygons.length,
          outlines: g.polygons,
        }
      : null;
  };

  /** The pieces of the ground's context infill and whether each is shown, by context group: tests read it. */
  window.__elmsteadInfill = async () => (currentModel ? storeyMotion.infillDrawn(currentModel) : []);

  /** The viewer-only ground beyond the IFC's slab, while it is drawn: tests read it, as they read the ground. */
  window.__elmsteadHorizon = () => {
    const h = style.horizon();
    if (!h) return null;
    return {
      ...h,
      level: Math.round(style.groundY() * 1000),
      farPerspective: world.camera.threePersp.far,
      farOrthographic: world.camera.threeOrtho.far,
    };
  };

  /**
   * Flip a switch that decides which items are drawn, and write it to the URL as `param`. The storey
   * selection is reapplied so the items leave and rejoin it.
   */
  function toggleRestaged(key: "furniture" | "ground", param: string, value: (on: boolean) => string | null) {
    return applyViewChange(() => {
      const on = (viewState[key] = !viewState[key]);
      store.set(key === "furniture" ? { furniture: on } : { ground: on });
      writeParam(param, value(on));
    }, "items");
  }

  /** Show or hide every furnishing: `?furnishings=1` while on. */
  const toggleFurniture = () => toggleRestaged("furniture", "furnishings", flag);

  /** Show or hide the IFC's ground, keeping the URL as it was asked for: `?ground=0` while it is off. */
  const toggleGround = () => toggleRestaged("ground", "ground", (on) => (on ? null : "0"));

  /** The groups of the context models loaded now, each with whether it is drawn, for the group checkboxes. */
  const publishContext = () =>
    store.set({
      context: viewState.context,
      contextGroups: contextModels.groups().map((g) => ({ ...g, on: groupDrawn(viewState, g.id) })),
    });

  /**
   * Draw the context groups a selection says: every model's visibility, the ground's holes and the infill that fills
   * the rest, the ground line, the horizon and the sun's ground, and the shadows. The selection is judged against the
   * groups loaded first (see `normaliseSelection`). A choice of the user (`remember`) is kept as the one asked for and written to
   * the URL as it reads; the settling of one already asked for, for another model, is neither.
   */
  async function applyContext(next: ContextSelection, remember = true) {
    const groups = contextModels.groups();
    const settled = normaliseSelection(next, groups);
    if (remember) requestedContext = settled;
    viewState.context = settled.context;
    viewState.contextOff = settled.contextOff;
    contextModels.setDrawn((group) => groupDrawn(viewState, group));
    // With a group gone, the holes it cut in the ground are filled.
    if (currentModel) await storeyMotion.applyGround(currentModel);
    style.setContext(modelJson, activeContext());
    sunRig?.setGround(modelJson ? groundSurface(modelJson, activeContext()) : null);
    sunRig?.invalidate(); // the neighbours cast shadows only while they are drawn
    publishContext();
    if (remember) writeParams(selectionParams(settled, groups));
  }

  /**
   * A model's context has been loaded, so its groups are known: judge what was asked for against them (a group the model does not
   * have is ignored, and every group off is Context off) without changing what was asked for or rewriting the URL.
   */
  async function settleContext() {
    const settled = normaliseSelection(requestedContext, contextModels.groups());
    const same =
      settled.context === viewState.context &&
      settled.contextOff.size === viewState.contextOff.size &&
      [...settled.contextOff].every((id) => viewState.contextOff.has(id));
    if (same) publishContext();
    else await applyContext(requestedContext, false);
  }

  /**
   * The status line's `infill` note: said while the shown model's IFC has the one plain ground infill piece but its context has
   * more than one group.
   *
   * The IFC writes one infill piece for each context group when there is more than one, so a model whose context is in several groups
   * now but whose IFC has the plain piece was built before they were: unchecking a group could not fill its holes alone.
   */
  async function staleInfillNote(shown: FragmentsModel) {
    if (contextModels.groups().length < 2) return "";
    const pieces = await storeyMotion.infillDrawn(shown);
    return pieces.some((piece) => piece.group === null) ? " · ground infill is out of date: rebuild this model" : "";
  }

  /** Show or hide every context group, keeping the URL as it was asked for: `?context=0` while they are off. */
  const toggleContext = () => applyViewChange(() => applyContext(toggleMaster(viewState)), "context");
  /** Show or hide one context group: `?contextOff=` names the hidden ones, and `?context=0` stands for all of them. */
  const toggleContextGroup = (group: string) =>
    applyViewChange(() => applyContext(toggleGroup(viewState, contextModels.groups(), group)), "context");

  function toggleConstraints() {
    const on = !labels.constraintsVisible();
    labels.setConstraintsVisible(on);
    store.set({ constraints: on });
  }

  /** Show or hide the renderer's debug panel, keeping `?perf=1` in the URL while it is shown. */
  function togglePerf() {
    const on = !perfOverlay.visible();
    perfOverlay.setVisible(on);
    store.set({ perf: on });
    writeParam("perf", flag(on));
  }

  /** Name the compass snaps, the flat elevations and Top. */
  function publishViewLabels() {
    store.set({ viewLabels: viewLabels() });
  }

  /** Choose a floor, then tell tests it has been applied and drawn. */
  async function applyStoreyChoice(topId: string): Promise<void> {
    await chooseStorey(topId);
    announce("__elmsteadStoreyChanges");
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
      load: trackedLoad,
      disposeResident,
      contextNames: () => contextModels.referenced(),
      exitWalk: () => walk.exit(),
      isWalking: () => walk.isWalking(),
      finishStoreyMotion: () => storeyMotion.finish(),
      forgetDiff: (name) => {
        diffMode.forget(name);
        labels.forgetConstraints(name);
      },
      clearGhost: () => dresser.clearGhost(currentModel),
      diffOn: () => viewState.diff,
      publish: (state) => store.set(state),
      setModelParam: (name) => writeParam("model", name),
      setStackParams: ({ revisions, step }) => {
        writeParam("revisions", revisions);
        writeParam("step", step);
      },
      setStatus,
      announce: (kind) => {
        const counter = kind === "revision" ? "__elmsteadRevisionChanges" : "__elmsteadReloads";
        announce(counter);
      },
      logError: (message) => console.error(message),
    },
  });

  async function chooseView(view: CameraView): Promise<void> {
    await walk.exit(); // choosing a view leaves walk mode before the view changes
    await setView(view);
    flushCameraWrite();
    announce("__elmsteadViews");
  }

  async function toggleXray(): Promise<void> {
    await applyViewChange(() => writeParam("xray", flag((viewState.xray = !viewState.xray))), "xray", true);
  }

  /**
   * Turn the sun on at its middle, or off. Turning it on from another style switches to ifc through
   * the normal style path, which writes `style=ifc`; turning it off leaves the style alone.
   */
  async function toggleSun(): Promise<void> {
    if (viewState.sun === null) {
      viewState.sun = SUN_DEFAULT;
      store.set({ sun: viewState.sun });
      writeParam("sun", `${viewState.sun}`);
      await sunRig?.apply();
    } else {
      viewState.sun = null;
      store.set({ sun: null });
      writeParam("sun", null);
      await sunRig?.apply();
    }
  }

  /** Move the sun along its arc, 0..1, keeping it on. */
  function setSun(value: number): void {
    const next = clampSun(value);
    viewState.sun = next;
    store.set({ sun: next });
    writeParam("sun", `${next}`);
    // The proxies do not depend on the sun's position, so there is nothing to await here.
    void sunRig?.apply();
  }

  async function setChangeCategory(status: DiffStatus, on: boolean): Promise<void> {
    await applyViewChange(() => {
      diffMode.setCategory(status, on);
    }, "diff");
  }

  function onCompass(listener: (state: { visible: boolean; turn: number } | null) => void): () => void {
    compassListeners.add(listener);
    return () => compassListeners.delete(listener);
  }

  async function start(): Promise<void> {
    try {
      await session.open(await listModels(), params.get("model"), {
        revisions: params.get("revisions"),
        step: params.get("step"),
      });
      if (disposed) return; // torn down mid-start: the next viewer reports ready
      if (identify.requested()) identify.setIdentifying(true);
      await session.settleStartup();
      if (disposed) return;
      // `?walk=1` and `?measure=1` apply once, at startup, after those reloads (a reload ends walk
      // mode); a model change leaves both modes alone. Walk wins when both are present.
      // Ready waits for walk mode: entering it hides the labels and hands over the camera, and a
      // snapshot or test that reads the page at ready must see that finished state.
      if (walk.requested()) await walk.enter(false, false);
      else if (measure.requested()) measure.setMeasuring(true);
      cameraWriteArmed = true; // from here the URL follows the camera (see scheduleCameraWrite)
      // Two frames so the renderer has drawn the final camera position before a snapshot; a hidden
      // page resolves without waiting for frames, which it does not draw.
      await waitFrames(clock);
      if (disposed) return;
      startupSettled = true;
      window.__elmsteadReady = true;
      store.set({ ready: true, error: null });
    } catch (e) {
      if (disposed) return; // a load torn down by dispose is not an error to show
      // A failed start (the URL's model is missing, say) still lets the next model chosen be
      // written to the URL.
      cameraWriteArmed = true;
      startupSettled = true;
      setStatus(String(e));
      window.__elmsteadError = String(e);
      store.set({ error: String(e) });
      // A failed start (no IFC built yet, say) still reloads when one is rebuilt.
      session.releaseStartupNotices();
    }
  }

  async function dispose(): Promise<void> {
    if (disposed) return;
    disposed = true;
    loadEpoch++; // an in-flight load stops at its next epoch check
    lifetime.abort();
    for (const undo of disposers.splice(0)) undo();
    clearTimeout(hoverRepickTimer);
    walk.dispose();
    compassListeners.clear();
    // Let queued view changes and reloads, loads off the queue (each stops at its next epoch check)
    // and a running floor sweep finish before the scene goes.
    await queue.idle().catch(() => {});
    await Promise.allSettled([...loads]);
    await storeyMotion.finish().catch(() => {});
    sunRig?.dispose();
    sunRig = null;
    for (const name of [...resident.keys()]) await disposeResident(name);
    labels.dispose();
    style.dispose();
    components.dispose(); // the world, its renderer and canvas, and the Fragments worker
  }

  if (snapshot) window.__elmsteadChooseView = chooseView;
  publishViewLabels();
  const api: ViewerApi = {
    start,
    reloadModel: session.reloadModel,
    chooseModel: session.chooseModel,
    applyRevisionChoice: session.applyRevisionChoice,
    checkRevision: session.checkRevision,
    uncheckRevision: session.uncheckRevision,
    applyStoreyChoice,
    stepStorey,
    stepRevision: session.stepRevision,
    chooseView,
    chooseStyle,
    toggleLabels,
    toggleFurnishingLabels,
    toggleFurniture,
    toggleGround,
    toggleContext,
    toggleContextGroup,
    toggleConstraints,
    toggleIds: () => identify.setIdentifying(!identify.isIdentifying()),
    togglePerf,
    toggleMeasure: () => measure.toggle(),
    clearMeasurements: measure.clear,
    toggleWalk: () => walk.toggle(),
    toggleDiff,
    toggleXray,
    // Queued like the other view changes: a second click while the first is converting would
    // otherwise convert the half-converted camera back.
    toggleOrthographic: () =>
      queue.enqueue(async () => {
        if (!disposed) await toggleOrthographic();
      }),
    toggleSun,
    setSun,
    setChangeCategory,
    flyToChange,
    setCamera: setCameraApi,
    setStoreys,
    inspect,
    onCompass,
    dispose,
  };
  // A call into the viewer changes the picture, at once or once its work finishes: keep the renderer
  // drawing through it and a moment after, whatever the call did to the scene.
  const wrapped = {} as Record<string, unknown>;
  for (const [name, fn] of Object.entries(api)) {
    if (typeof fn !== "function" || name === "dispose" || name === "onCompass") {
      wrapped[name] = fn;
      continue;
    }
    wrapped[name] = (...args: unknown[]) => {
      world.renderer?.invalidate();
      const result = fn(...args) as unknown;
      if (result instanceof Promise) {
        const done = () => world.renderer?.invalidate();
        result.then(done, done);
      }
      return result;
    };
  }
  return wrapped as unknown as ViewerApi;
}
