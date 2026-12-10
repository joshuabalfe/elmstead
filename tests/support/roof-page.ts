/**
 * What the roof viewer tests share: Elmstead with and without its main roof, a fixed camera above
 * the front, and the storey selector's current notch. Call after `useViewer()` has set up the page.
 */
import { model, page, publish } from "./viewer-page.js";

// A fixed camera keeps every picture at the same scale and pose, from above the front. The ground
// is off: its margin follows each model's height, so a roof revision or a removed storey would
// otherwise change the picture at the site's edge.
export const CAMERA = "camera=-14,22,10,4.5,8,-4";
export const Q = `view=sw&labels=0&ground=0&${CAMERA}`;
export const ROOFED = "test-roof";
export const BARE = "test-roof-none";
export const ROOF_NOTCH = "@roof";

/**
 * Elmstead without its attic dormers. These tests change or remove the attic roof, and a dormer
 * or roof window cannot stay without its host plane, so they leave both out of every version alike.
 */
export async function elmsteadWithoutDormers() {
  const m = structuredClone(await model("models/elmstead"));
  for (const s of m.storeys) {
    delete s.dormers;
    // Roof windows cannot stand without their host plane either.
    s.openings = s.openings.filter((o) => o.kind !== "roofWindow");
  }
  return m;
}

/**
 * Elmstead, and Elmstead without its main (attic) roof, both without dormers. The bay's and the extension's roofs stay in
 * both: they are under the attic's notch, so they are drawn alike whenever the attic is shown.
 */
export async function elmsteadPair() {
  const m = await elmsteadWithoutDormers();
  const bare = structuredClone(m);
  delete bare.storeys.find((s) => s.id === "storey-attic")!.roofs;
  await publish(ROOFED, m);
  await publish(BARE, bare);
  return m;
}

/** The storey selector's chosen notch: a storey id, the Roof notch, or "" for a custom selection. */
export const selected = () => page.getAttribute("#storeys", "data-storey");
