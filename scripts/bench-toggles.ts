/**
 * Viewer toggle benchmark: opens a revision in the viewer under headless Chromium, flips the Diff,
 * Transparency and Furniture switches and the Style selector, and prints JSON with how long each
 * change took to be applied and drawn, and the WebGL program, shader and buffer calls it made. Not a
 * test: timings vary between machines and runs, so compare two runs on the same machine.
 *
 *   npx tsx scripts/bench-toggles.ts [model] [--gpu] [--runs N] [--root <checkout>] [--query "&a=b"]
 *
 * The model defaults to elmstead@stairwell-extension, built into out/ (`npm run build models/elmstead`).
 * Reduced motion is emulated so the 60 ms crossfade does not count. SwiftShader by default; --gpu uses
 * the machine's GPU. --root benchmarks another checkout's viewer while serving this checkout's out/.
 */
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { createServer } from "vite";
import { PROJECT_ROOT } from "../src/backend/root.js";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const model =
  args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--")) ?? "elmstead@stairwell-extension";
const runs = Number(option("--runs") ?? 3);
const root = resolve(option("--root") ?? PROJECT_ROOT);
const query = option("--query") ?? "&view=se";
const gpu = flag("--gpu");

// Page code is passed as strings: tsx would otherwise wrap named functions in a helper the page lacks.
/** Counts the WebGL calls that build programs and buffers, and times the synchronous program queries. */
const GL_HOOK = `
window.__benchGl = { linkProgram: 0, deleteProgram: 0, compileShader: 0, createBuffer: 0, programQueryMs: 0 };
for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
  for (const name of ["linkProgram", "deleteProgram", "compileShader", "createBuffer"]) {
    const original = proto[name];
    proto[name] = function () {
      window.__benchGl[name]++;
      return original.apply(this, arguments);
    };
  }
  // Reading a program's status or log waits for the driver to finish compiling and linking it.
  for (const name of ["getProgramInfoLog", "getProgramParameter", "getShaderInfoLog", "getShaderParameter"]) {
    const original = proto[name];
    proto[name] = function () {
      const t = performance.now();
      try { return original.apply(this, arguments); } finally { window.__benchGl.programQueryMs += performance.now() - t; }
    };
  }
}`;

type Gl = {
  linkProgram: number;
  deleteProgram: number;
  compileShader: number;
  createBuffer: number;
  programQueryMs: number;
};

/** Run `act`, wait until the viewer has applied and drawn it, and return its time and WebGL calls. */
async function measure(page: Page, act: () => Promise<void>) {
  const before = (await page.evaluate("({ n: window.__elmsteadViewChanges ?? 0, gl: { ...window.__benchGl } })")) as {
    n: number;
    gl: Gl;
  };
  const start = Date.now();
  await act();
  await page.waitForFunction((n) => (window.__elmsteadViewChanges ?? 0) > n, before.n, { timeout: 180_000 });
  const ms = Date.now() - start;
  const gl = (await page.evaluate("window.__benchGl")) as Gl;
  return {
    ms,
    linkProgram: gl.linkProgram - before.gl.linkProgram,
    deleteProgram: gl.deleteProgram - before.gl.deleteProgram,
    compileShader: gl.compileShader - before.gl.compileShader,
    createBuffer: gl.createBuffer - before.gl.createBuffer,
    programQueryMs: Math.round(gl.programQueryMs - before.gl.programQueryMs),
  };
}

const click = (page: Page, id: string) => () => page.click(`label:has(#${id})`);
const style = (page: Page, id: string) => () => page.selectOption("#style", id).then(() => {});

/** Each step in order: a switch flipped on and back off, a style chosen and then the next. */
const steps = (page: Page): [string, () => Promise<void>][] => [
  ["diff on", click(page, "diff")],
  ["diff off", click(page, "diff")],
  ["xray on", click(page, "xray")],
  ["xray off", click(page, "xray")],
  ["furniture off", click(page, "furniture")],
  ["furniture on", click(page, "furniture")],
  ["style ifc", style(page, "ifc")],
  ["style blueprint", style(page, "blueprint")],
  ["style plan", style(page, "plan")],
  ["style ifc again", style(page, "ifc")],
  ["style plan again", style(page, "plan")],
];

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

process.env.ELMSTEAD_OUT_DIR ??= join(PROJECT_ROOT, "out");
const server = await createServer({
  configFile: join(root, "src/frontend/vite/vite.config.ts"),
  server: { port: 0 },
  logLevel: "error",
});
await server.listen();
const url = server.resolvedUrls?.local[0];
const browser = await chromium.launch({
  args: gpu
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  if (!url) throw new Error("viewer dev server did not start");
  const results: Record<string, ReturnType<typeof measure> extends Promise<infer R> ? R : never>[] = [];
  // One warm-up run so Vite's dependency optimisation and the browser's caches don't count.
  for (let run = -1; run < runs; run++) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(GL_HOOK);
    await page.goto(`${url}?model=${encodeURIComponent(model)}${query}`);
    await page.waitForFunction("window.__elmsteadReady || window.__elmsteadError", null, { timeout: 180_000 });
    const error = await page.evaluate("window.__elmsteadError");
    if (error) throw new Error(`viewer failed: ${error}`);
    const result: (typeof results)[number] = {};
    for (const [name, act] of steps(page)) result[name] = await measure(page, act);
    await page.close();
    if (run >= 0) results.push(result);
  }
  const names = Object.keys(results[0]!);
  const summary = Object.fromEntries(
    names.map((name) => [
      name,
      Object.fromEntries(
        Object.keys(results[0]![name]!).map((k) => [
          k,
          median(results.map((r) => (r[name] as unknown as Record<string, number>)[k]!)),
        ]),
      ),
    ]),
  );
  console.log(
    JSON.stringify({ model, root, renderer: gpu ? "gpu" : "swiftshader", query, runs, median: summary }, null, 2),
  );
} finally {
  await browser.close();
  await server.close();
}
