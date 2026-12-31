/**
 * The window.__elmstead* hooks: what the viewer (src/frontend/scene) publishes for the snapshot
 * driver (src/backend/render/snapshot3d.ts) and the browser tests, declared once here so the three
 * agree. Types only, so it is safe for the browser and for Node.
 */
import type { MultiPolygon } from "polygon-clipping";
import type { DiffStatus } from "./diff/index.js";
import type { CameraView } from "./render/views.js";

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** The three distances between two measured points, in millimetres. */
export interface MeasurementValues {
  /** Straight-line distance in millimetres. */
  straightMm: number;
  /** Horizontal plan distance in millimetres. */
  horizontalMm: number;
  /** Absolute height difference in millimetres. */
  verticalMm: number;
}

/** What a test hook reports for one room or furnishing label. */
export interface LabelObjectRow {
  id: string;
  lines: string[];
  /** Height in scene metres. */
  y: number;
  /** Whether it and every group above it is visible. */
  drawn: boolean;
  /** A camera-facing sprite, not a plane lying in the ceiling. */
  sprite: boolean;
  /** Whether a wall or furniture in front can hide it. */
  depthTest: boolean;
}

declare global {
  interface Window {
    /** Tests set this to false before load to draw without antialiasing; absent means the default (on). */
    __elmsteadAntialias?: boolean;
    /** Tests set this before the viewer loads: the longest an idle renderer goes without drawing, in ms (the default is Infinity: never; `?heartbeat=<ms>` sets it too). Tests set Infinity explicitly, so a change the renderer failed to notice stays stale. */
    __elmsteadHeartbeatMs?: number;
    /** Tests set this to false before the viewer loads: no input, call or Fragments update then keeps the renderer drawing, so only the frame's fingerprint decides. */
    __elmsteadDrawWindows?: boolean;
    /** Ask for a frame to be drawn on the next tick, for tests: what the canvas shows should already be what this draws. */
    __elmsteadRedraw?: () => void;
    __elmsteadReady?: boolean;
    __elmsteadError?: string;
    /** Increments after a storey choice has been applied and drawn; tests wait on it. */
    __elmsteadStoreyChanges?: number;
    /** Increments when a floor change starts its section sweep, so tests can tell it from an instant change. */
    __elmsteadStoreySweeps?: number;
    /** The section plane's height in scene metres: everything above it is clipped. Tests read it. */
    __elmsteadSectionPlane?: () => number;
    /**
     * While revisions are stacked: the element ids each model draws now, by model name, and the models in the
     * order they are drawn (the last revision first, Existing last). Undefined otherwise.
     */
    __elmsteadLayerKeys?: () => Promise<{ order: string[]; drawn: Record<string, string[]> }>;
    /** Increments after a revision choice has been loaded and drawn; tests wait on it. */
    __elmsteadRevisionChanges?: number;
    /** Increments after a rebuilt IFC has replaced the shown scene; tests wait on it. */
    __elmsteadReloads?: number;
    /** Increments when a Diff or Transparency toggle starts its crossfade; tests read it. */
    __elmsteadViewFades?: number;
    /** Increments after a Diff, Transparency or changes-panel choice has been applied and drawn. */
    __elmsteadViewChanges?: number;
    /** Increments after a view choice has been applied and drawn; the snapshot driver waits on it. */
    __elmsteadViews?: number;
    /** Snapshot-only handle the driver uses to switch views without a page load. */
    __elmsteadChooseView?: (view: CameraView) => Promise<void>;
    /** The shown diff's ids by status while Diff mode is on, for tests; null otherwise. */
    __elmsteadDiff?: Record<DiffStatus, string[]> | null;
    /** Why part of the view could not be drawn (a base model not built), for snapshots; "" when none. */
    __elmsteadNote?: string;
    /** Outline pieces drawn per diff status, for tests. */
    __elmsteadOutlines?: Record<DiffStatus, number>;
    /** The base elements drawn as ghosts, by id, for tests. */
    __elmsteadGhosts?: string[];
    /** The ids whose gained and lost parts Diff mode drew instead of the whole element. */
    __elmsteadParts?: { gained: string[]; lost: string[] };
    __elmsteadMeasurements?: { id: number; from: Point3; to: Point3; values: MeasurementValues }[];
    __elmsteadHover?: { id: string; name: string | null; status?: DiffStatus } | null;
    /** The text lines of each room label, in storey order; tests read it. */
    __elmsteadRoomLabels?: string[][];
    /** Each furnishing label: its id, text lines, height in metres, whether it is drawn now and what it is, for tests. */
    __elmsteadFurnishingLabels?: () => LabelObjectRow[];
    /** The same for each room label. */
    __elmsteadRoomLabelObjects?: () => LabelObjectRow[];
    /** The IFC's ground as drawn now (level and extent in mm, its polygon count and the polygons), or null when it is hidden or absent; tests read it. */
    /** The output names of the context models drawn beside the shown model, for tests; empty while Context is off. */
    __elmsteadContext?: () => string[];
    /** The pieces of the ground's context infill and whether each is shown, by the context group it is for (null: the plain piece); tests read it. */
    __elmsteadInfill?: () => Promise<{ group: string | null; shown: boolean }[]>;
    __elmsteadGround?: () => Promise<{
      level: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      polygons: number;
      /** The ground's polygons in plan mm: an outline ring, then any holes. */
      outlines: MultiPolygon;
    } | null>;
    /** The viewer-only horizon ground: its inner plan bounds (mm, the slab's outer edge), how far it reaches past them and the eye, whether it is drawn now, and both camera far planes; tests read it. */
    __elmsteadHorizon?: () => {
      level: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      /** How far past the bounds the field reaches, in plan millimetres. */
      reach: number;
      visible: boolean;
      farPerspective: number;
      farOrthographic: number;
    } | null;
    /** The height in scene metres of the grid the current style draws (the IFC style's, the blueprint's), or null when it draws none; tests read it. */
    __elmsteadGridY?: () => number | null;
    /** The style and how its picture is drawn (through an effect's composer or straight), for tests. */
    __elmsteadRenderInfo?: () => {
      /** A `StyleId` (src/frontend/lib/view-style.ts). */
      style: string;
      /** Whether frames go through the effect's composer now: false for plan and ifc, and for an effect style on a GPU with no float render targets, where the frame is drawn straight. */
      postProcessing: boolean;
      /** The composer's size in device pixels; null while it has not been made or has been disposed. */
      composer: { width: number; height: number } | null;
      /** The composer's two targets: the one the scene is drawn into (MSAA, with depth) and the one that only gets full-screen passes (neither). */
      targets: { scene: { samples: number; depth: boolean }; passes: { samples: number; depth: boolean } } | null;
      composersCreated: number;
      composersDisposed: number;
      /** Frames drawn, and ticks skipped because the picture could not have changed. */
      framesDrawn: number;
      framesSkipped: number;
      /** How many frames each reason held true for (a frame can have several), and what changed the last time the fingerprint did. */
      reasons: Record<"always" | "request" | "window" | "heartbeat" | "sharp" | "changed", number>;
      lastChangedBy: string;
      /** The GPU textures three.js holds now. */
      textures: number;
      /** The pixel ratio the effect draws at now: the display's, or a lower one while the camera moves (src/frontend/scene/post.ts). */
      pixelRatio: number;
      /** Whether the camera moved in the last 150 ms, so the effect is at its lower pixel ratio. */
      moving: boolean;
      /** The camera's pose, to check that a style switch leaves the view alone. */
      camera: {
        position: number[];
        target: number[];
        zoom: number;
        orthographic: boolean;
        /** How many scene metres tall the picture is at the target: what a projection switch keeps. */
        viewHeight: number;
      };
    };
    /** Whether each storey's flat dimension lines are drawn now, for tests. */
    __elmsteadDimensionOverlays?: () => { storey: string; drawn: boolean }[];
    /** The sun's state, its fitted shadow bounds and how many mesh tiles cast and receive, for tests. */
    __elmsteadSun?: () => {
      active: boolean;
      value: number | null;
      bounds: { radius: number; near: number; far: number } | null;
      casters: number;
      /** Tiles of the context models that cast shadows over the shown model. */
      contextCasters: number;
      receivers: number;
      /** Labels, constraints or measurements wrongly flagged as casters or receivers; 0 is right. */
      overlays: number;
      /** Shell tiles of glazing, which receive sunlight but do not cast. */
      glazing: number;
      /** Glazing tiles wrongly flagged as casters; 0 is right. */
      glazingCasters: number;
      /** Shell tiles of external ground (grass and soil slabs), which receive sunlight but do not cast. */
      grass: number;
      /** Grass tiles wrongly flagged as casters; 0 is right. */
      grassCasters: number;
      /** Soil tiles, which receive sunlight but do not cast. */
      soil: number;
      /** Soil tiles wrongly flagged as casters; 0 is right. */
      soilCasters: number;
      /** Shadow-only proxies for hidden units, which keep casting while they are not drawn. */
      hiddenCasters: number;
      /** The triangles those proxies add to the shadow pass. */
      hiddenTriangles: number;
      /** Glazing items in the hidden units, left out of the proxies so sunlight still passes. */
      hiddenGlazing: number;
      /** Structural members in the hidden units, left out of the proxies to avoid displaced copies. */
      hiddenStructure: number;
      /** External ground items in the hidden units, left out of the proxies; ground never casts. */
      hiddenGround: number;
      /** Triangles left out of the proxies because they lie outside their item's own bounds. */
      hiddenOutside: number;
      /** The bounce fill's intensity while the sun is on; 0 when it is off. */
      bounce: number;
      /** Whether the caster-fade map is drawn, so a fading context model's shadow thins with it. */
      shadowFade: boolean;
      /** Whether the projected ground-shadow texture has been drawn. */
      planarShadow: boolean;
      /** How many times the projected ground-shadow texture has been drawn. */
      planarPasses: number;
      /** The projected texture's size and sample count, or null while none is drawn. */
      planarSize: { width: number; height: number; samples: number } | null;
    };
  }
}
