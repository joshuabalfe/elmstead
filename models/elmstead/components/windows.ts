/** Elmstead's window designs. Sizes are each window's own (../ground/openings.ts). */
import { mm, windowComponent } from "../../../src/backend/model/index.js";

/**
 * The large front window: a 100 mm frame all round, inside the window's size, then a horizontal bar
 * half way up and three panes across in the ratio 1:3:1, so six panes. Bar width is a typical
 * 60 mm; the owner gave the frame and the layout, not the bars.
 */
export const frontWindow = windowComponent("window-type-front", "Front window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 3, 1], rows: [1, 1], barWidth: mm(60) },
});
/** The glazed panel over the front door: a different construction from the front window. */
export const fanlight = windowComponent("window-type-fanlight", "Fanlight");
/**
 * The canted bay's middle window: the front window's 100 mm frame and 60 mm bars, with one
 * vertical and one horizontal bar, so four panes.
 */
export const bayWindow = windowComponent("window-type-bay", "Bay window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 1], rows: [1, 1], barWidth: mm(60) },
});
/**
 * The bay's side lights, the first-floor bedroom window and the main half landing's window: the
 * front window's 100 mm frame and 60 mm bars, with a single horizontal bar and no vertical bars, so
 * two panes.
 */
export const crossBarWindow = windowComponent("window-type-cross-bar", "Cross-bar window", {
  frame: { width: mm(100) },
  glazing: { columns: [1], rows: [1, 1], barWidth: mm(60) },
});
/** The first-floor kitchen window: the same frame and bars, with one vertical bar as well. */
export const crossWindow = windowComponent("window-type-cross", "Cross window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 1], rows: [1, 1], barWidth: mm(60) },
});
/** The basement guest-room windows. */
export const standardWindow = windowComponent("window-type-standard", "Standard window");
/**
 * The rear-hall window: a frame (owner) around a single pane, with no bars. The frame takes the
 * other windows' 100 mm width.
 */
export const framedWindow = windowComponent("window-type-framed", "Framed window", { frame: { width: mm(100) } });
/**
 * The ground-floor bedroom window: the other windows' 100 mm frame, with twelve small panes in a
 * 3 x 4 grid. Its bars are slimmer than the other windows' 60 mm, at 30 mm.
 */
export const smallPaneWindow = windowComponent("window-type-small-pane", "Small-pane window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 1, 1], rows: [1, 1, 1, 1], barWidth: mm(30) },
});
/**
 * The attic dormers' window, from the owner's photo of the rear dormer: three lights across, each
 * with a short top light, so six panes. The frame and bars take the other windows' 100 mm and
 * 60 mm; the top lights' share is traced from the photo.
 */
export const dormerWindow = windowComponent("window-type-dormer", "Dormer window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 1, 1], rows: [3, 1], barWidth: mm(60) },
});

/** The front dormer's window: four lights across in two equal rows (owner). */
export const frontDormerWindow = windowComponent("window-type-front-dormer", "Front dormer window", {
  frame: { width: mm(100) },
  glazing: { columns: [1, 1, 1, 1], rows: [1, 1], barWidth: mm(60) },
});

/**
 * The attic's Velux roof windows: a 60 mm frame (provisional, as the Williamson Street one) around a
 * single pane. Its size is each window's own (../attic/openings.ts).
 */
export const roofWindow = windowComponent("window-type-roof", "Roof window", { frame: { width: mm(60) } });
