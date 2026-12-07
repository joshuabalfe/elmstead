/**
 * What the viewer tests share: Chromium (software WebGL), the viewer served from a temporary
 * out/ folder, one page, and helpers to publish a model and read the WebGL canvas back as pixels.
 * Call useViewer() once at the top of a test file.
 *
 * Chromium comes with npm install (@playwright/browser-chromium, pinned to playwright's version).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll } from "vitest";
import { formatJson } from "../../src/backend/cli/json-format.js";
import { loadModel } from "../../src/backend/cli/load.js";
import { writeIfc } from "../../src/backend/ifc/writer.js";
import type { BuildingModel } from "../../src/shared/schema/schema.js";
import type { Raster } from "./plan-vs-3d.js";
import { newViewerPage, VIEWPORT, type Viewport } from "./cheap-rendering.js";

declare global {
  interface Window {
    __elmsteadStoreyChanges?: number;
    __elmsteadStoreySweeps?: number;
    __elmsteadViews?: number;
    __elmsteadViewChanges?: number;
    __elmsteadChooseView?: (view: string) => Promise<void>;
    /** How the picture is drawn: the style, the effect's composer and the camera (src/frontend/scene/engine.ts). */
    __elmsteadRenderInfo?: () => {
      style: string;
      postProcessing: boolean;
      composer: { width: number; height: number } | null;
      targets: { scene: { samples: number; depth: boolean }; passes: { samples: number; depth: boolean } } | null;
      composersCreated: number;
      composersDisposed: number;
      textures: number;
      camera: { position: number[]; target: number[]; zoom: number; orthographic: boolean };
    };
  }
}

export { VIEWPORT };

export let outDir: string;
export let server: ViteDevServer | undefined;
export let browser: Browser | undefined;
export let page: Page;

export async function model(path: string): Promise<BuildingModel> {
  const r = await loadModel(path);
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join("\n"));
  return r.value.model;
}

/**
 * Write the model where the viewer reads it, as `build` would, and wait until the viewer's server
 * has seen the IFC. The server tells open pages about a rebuilt IFC, and a page that opens the model
 * before that arrives is told to reload it mid-load: it reports ready while the second load is still
 * running, and a test reads half a scene. The event usually comes within milliseconds but lags on a
 * busy machine, so wait for it instead of guessing a delay.
 */
export async function publish(name: string, m: BuildingModel) {
  const ifc = `${name}.ifc`;
  const seen = new Promise<void>((resolve) => {
    const onFile = (file: string) => {
      if (basename(file) !== ifc) return;
      server!.watcher.off("add", onFile).off("change", onFile);
      clearTimeout(giveUp);
      resolve();
    };
    // A write the watcher never reports (an unchanged file, say) must not hang the test.
    const giveUp = setTimeout(() => {
      server!.watcher.off("add", onFile).off("change", onFile);
      resolve();
    }, 10_000);
    server!.watcher.on("add", onFile).on("change", onFile);
  });
  for (const key of pictures.keys()) if (key.startsWith(`${name}?`)) pictures.delete(key); // drawn from the old model
  writeFileSync(join(outDir, `${name}.building.json`), formatJson(m));
  writeFileSync(join(outDir, ifc), await writeIfc(m, { fileName: ifc }));
  await seen;
}

/** The viewer's canvas as raw pixels, on `target` (the shared page unless another is given). */
export async function canvasPixels(target: Page = page): Promise<Raster> {
  const { width, height, b64 } = await target.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
    const c = document.createElement("canvas");
    [c.width, c.height] = [gl.width, gl.height];
    const ctx = c.getContext("2d")!;
    ctx.drawImage(gl, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    // A FileReader's data URL is base64 made natively: about twice as fast as building the string
    // by hand from 7.7 MB of pixels.
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([d]));
    });
    return { width: c.width, height: c.height, b64: url.slice(url.indexOf(",") + 1) };
  });
  return { width, height, data: new Uint8Array(Buffer.from(b64, "base64")) };
}

/** Load the viewer on `target` (the shared page unless another is given) and wait until it has drawn. */
export async function loadViewer(name: string, query: string, target: Page = page): Promise<void> {
  const url = server!.resolvedUrls!.local[0]!;
  await target.goto(`${url}?model=${encodeURIComponent(name)}&${query}`);
  await target.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
  const failed = await target.evaluate(() => window.__elmsteadError);
  if (failed) throw new Error(`viewer failed: ${failed}`);
}

/** The viewer's canvas as raw pixels, for any query string. */
export async function viewOf(name: string, query: string): Promise<Raster> {
  await loadViewer(name, query);
  return canvasPixels();
}

/**
 * Put the shared page on a blank document. An effect style redraws every frame, and a page left on
 * one keeps software WebGL busy on the CPU: it slowed a second page's load from 1.3 s to 19 s. Park
 * the page before opening another or before analysing pixels in Node, and the next load costs what
 * it would alone.
 */
export const park = (): Promise<unknown> => page.goto("about:blank");

/** Run `fn` with the shared page at `viewport`, and put it back after. For a test that only compares pictures. */
export async function withViewport<T>(viewport: Viewport, fn: () => Promise<T>): Promise<T> {
  const was = page.viewportSize()!;
  await page.setViewportSize(viewport);
  try {
    return await fn();
  } finally {
    await page.setViewportSize(was);
  }
}

const pictures = new Map<string, Promise<Raster>>();

/**
 * What the viewer draws for `query`, loaded once per test file and then remembered, and the page
 * parked afterwards. Only for a picture that is a function of its query, which the files that use it
 * test for; a test that goes on to use the live page loads it with `viewOf` instead. `publish` forgets
 * the pictures of the model it writes, since they were drawn from the old one.
 */
export function pictureOf(name: string, query: string): Promise<Raster> {
  const { width, height } = page.viewportSize()!;
  const key = `${name}?${query}@${width}x${height}`;
  let hit = pictures.get(key);
  if (!hit) {
    hit = viewOf(name, query).then(async (raster) => (await park(), raster));
    hit.catch(() => pictures.delete(key));
    pictures.set(key, hit);
  }
  return hit;
}

/** What the viewer draws for `query` in a page of its own, at a viewport and pixel ratio of its own. */
export async function viewOnNewPage(
  name: string,
  query: string,
  { viewport, deviceScaleFactor = 1 }: { viewport: Viewport; deviceScaleFactor?: number },
): Promise<Raster> {
  await park();
  const other = await newViewerPage(browser!, viewport, deviceScaleFactor);
  try {
    await loadViewer(name, query, other);
    return await canvasPixels(other);
  } finally {
    await other.close();
  }
}

/** How many pixels differ in any channel; Infinity when the sizes differ. */
export const differingPixels = (a: Raster, b: Raster): number => {
  if (a.width !== b.width || a.height !== b.height) return Infinity;
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++;
  return n;
};

export const samePixels = (a: Raster, b: Raster) =>
  a.width === b.width && a.height === b.height && Buffer.from(a.data).equals(Buffer.from(b.data));

/** Choose a floor by its notch label and wait until the viewer has applied and drawn it. */
export async function selectStorey(id: string) {
  const before = await page.evaluate(() => window.__elmsteadStoreyChanges ?? 0);
  await page.click(`#bar .storey-option[data-storey="${id}"]`);
  await page.waitForFunction((n: number) => (window.__elmsteadStoreyChanges ?? 0) > n, before, { timeout: 60_000 });
}

/**
 * The viewer's Top view in plan style, labels off, as raw pixels from its WebGL canvas. Plan +y up
 * (`orient=project`), as the plan is drawn here, so walls lie along pixel rows and columns.
 */
export async function topView(name: string, storeyId?: string): Promise<Raster> {
  const storeys = storeyId ? `&storeys=${encodeURIComponent(storeyId)}` : "";
  // Without the ground mesh: the comparison classifies pixels as wall, room fill or paper.
  return viewOf(name, `view=top&snapshot=1&labels=0&style=plan&orient=project&ground=0${storeys}`);
}

/** How many pixels are within `tol` of `rgb` on every channel. */
export const near = (r: Raster, rgb: [number, number, number], tol: number): number => {
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) {
    if (
      Math.abs(r.data[i]! - rgb[0]) <= tol &&
      Math.abs(r.data[i + 1]! - rgb[1]) <= tol &&
      Math.abs(r.data[i + 2]! - rgb[2]) <= tol
    )
      n++;
  }
  return n;
};

/** Starts Chromium, the viewer's server and one page for this test file; closes them after. */
export function useViewer(viewport: Viewport = VIEWPORT) {
  beforeAll(async () => {
    try {
      browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
    } catch (e) {
      if (/Executable doesn't exist|playwright install/i.test(String(e)))
        throw new Error(
          "Chromium missing — it comes with npm install (@playwright/browser-chromium); if install scripts were skipped, run: npm rebuild @playwright/browser-chromium",
        );
      throw e;
    }
    outDir = mkdtempSync(join(tmpdir(), "elmstead-plan-vs-3d-"));
    process.env.ELMSTEAD_OUT_DIR = outDir;
    server = await createServer({
      configFile: "src/frontend/vite/vite.config.ts",
      server: { port: 0 },
      logLevel: "error",
    });
    await server.listen();
    page = await newViewerPage(browser, viewport);
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
    delete process.env.ELMSTEAD_OUT_DIR;
    if (outDir) rmSync(outDir, { recursive: true, force: true });
    // Closing Chromium after three swiftshader WebGL pages can exceed the default 10 s on CI.
  }, 60_000);
}
