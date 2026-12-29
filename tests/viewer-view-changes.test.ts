/**
 * View changes applied in place: each switch turned on and off in one page draws what a fresh load of
 * the same URL draws, pixel for pixel; a switch turned back on links no shader program and fetches
 * nothing; and a rebuild still refreshes the constraints a toggle left cached. Uses the Diff-mode
 * harness, with the furnished cottage and constraints of its own.
 */
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import type { ResolvedConstraint } from "../src/shared/constraints/types.js";
import { roomTags } from "../src/shared/render/plan.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import {
  COTTAGE,
  model,
  open,
  outDir,
  page,
  pixels,
  publish,
  same,
  useDiffMode,
  viewChange,
} from "./support/diff-mode-page.js";

useDiffMode();

declare global {
  interface Window {
    /** Counted by this file's init script: every WebGL program linked since the page loaded. */
    __linked?: number;
    /** The room labels' array as a test saw it: a rebuilt plan drawing replaces it with a new one. */
    __keptLabels?: string[][] | undefined;
  }
}

const FURNISHED = `${COTTAGE}-vc@furnished`;
const BASE = `${COTTAGE}-vc`;
const NEIGHBOUR = `${COTTAGE}-vc-neighbour`;
const HOST = `${COTTAGE}-vc-host`;
const SHOWN = `model=${encodeURIComponent(FURNISHED)}&view=se&constraints=1`;

/**
 * A constraint across the first room of the top storey, `width` mm long: only the topmost storey shown
 * draws its constraints, so this one is drawn, and a rebuild can change it.
 */
function constraintAcross(m: BuildingModel, width: number): ResolvedConstraint[] {
  const top = [...m.storeys].sort((a, b) => b.elevation - a.elevation)[0]!;
  const tag = roomTags(top)[0]!;
  const [x, y] = [tag.at.x, tag.at.y - 400];
  const from = { x: x - width / 2, y };
  const to = { x: x + width / 2, y };
  return [{ id: "test-width", scope: top.id, storey: top.id, from, to, span: { from, to }, distance: width }];
}

let furnished: BuildingModel;

beforeAll(async () => {
  const cottage = await model("models/examples/example-cottage");
  furnished = await model("models/examples/example-cottage/revisions/furnished");
  await publish(BASE, cottage);
  await publish(FURNISHED, furnished);
  // The cottage with a neighbour standing beside it, to its north, for the Context switch.
  await publish(NEIGHBOUR, await model("models/elmstead/context/02-Sevenoaks"));
  await publish(HOST, {
    ...cottage,
    context: [contextModel("context-neighbour", "Neighbour", NEIGHBOUR, { at: pt(mm(0), mm(9000)) })],
  });
  writeFileSync(join(outDir, `${FURNISHED}.constraints.json`), formatJson(constraintAcross(furnished, 1200)));
  // Count every program linked, so a test can tell a switch turned back on reused what it had.
  await page.addInitScript(`
    window.__linked = 0;
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const link = proto.linkProgram;
      proto.linkProgram = function () { window.__linked++; return link.apply(this, arguments); };
    }`);
}, 180_000);

/** Each switch, as the toolbar control that flips it and the query a fresh load of the flipped state carries. */
const SWITCHES = [
  { control: "label:has(#diff)", query: "diff=1" },
  { control: "label:has(#xray)", query: "xray=1" },
  { control: "label:has(#furniture)", query: "furnishings=0" },
  { control: "label:has(#ground)", query: "ground=0" },
] as const;

describe("view changes in place", () => {
  for (const style of ["plan", "ifc", "blueprint"]) {
    it(`draws each switch on and off as a fresh load draws it, in the ${style} style`, async () => {
      const query = `${SHOWN}&style=${style}`;
      await open(query);
      const off = await pixels();
      const on = [];
      // The blueprint style draws no ground, so its Ground switch is disabled.
      const switches = SWITCHES.filter((s) => style !== "blueprint" || s.query !== "ground=0");
      for (const s of switches) {
        await open(`${query}&${s.query}`);
        on.push(await pixels());
        expect(same(on.at(-1)!, off), `${s.query} changes the ${style} picture`).toBe(false);
      }
      await open(query);
      for (const [i, s] of switches.entries()) {
        await viewChange(() => page.click(s.control));
        expect(same(await pixels(), on[i]!), `${s.query} on`).toBe(true);
        await viewChange(() => page.click(s.control));
        expect(same(await pixels(), off), `${s.query} off`).toBe(true);
      }
    }, 300_000);
  }

  it("draws Transparency, Furniture and Ground over Diff as a fresh load does", async () => {
    const query = `${SHOWN}&style=plan&diff=1`;
    await open(query);
    const off = await pixels();
    const on = [];
    for (const s of SWITCHES.slice(1)) {
      await open(`${query}&${s.query}`);
      on.push(await pixels());
      expect(same(on.at(-1)!, off), `${s.query} changes the picture over Diff`).toBe(false);
    }
    await open(query);
    for (const [i, s] of SWITCHES.slice(1).entries()) {
      await viewChange(() => page.click(s.control));
      expect(same(await pixels(), on[i]!), `${s.query} on`).toBe(true);
      await viewChange(() => page.click(s.control));
      expect(same(await pixels(), off), `${s.query} off`).toBe(true);
    }
  }, 300_000);

  it("draws Diff over Transparency as a fresh load does", async () => {
    const query = `${SHOWN}&style=plan&xray=1`;
    await open(`${query}&diff=1`);
    const on = await pixels();
    await open(query);
    const off = await pixels();
    await viewChange(() => page.click("label:has(#diff)"));
    expect(same(await pixels(), on)).toBe(true);
    await viewChange(() => page.click("label:has(#diff)"));
    expect(same(await pixels(), off)).toBe(true);
  }, 180_000);

  it("draws a changes-panel category hidden and shown again as it was", async () => {
    await open(`${SHOWN}&style=plan&diff=1`);
    const shown = await pixels();
    await viewChange(() => page.uncheck('#changes input[data-status="added"]'));
    expect(same(await pixels(), shown)).toBe(false);
    await viewChange(() => page.check('#changes input[data-status="added"]'));
    expect(same(await pixels(), shown)).toBe(true);
  }, 180_000);

  it("draws Context on and off as a fresh load does", async () => {
    const query = `model=${encodeURIComponent(HOST)}&view=sw&style=ifc`;
    await open(query);
    const on = await pixels();
    await open(`${query}&context=0`);
    const off = await pixels();
    expect(same(on, off), "Context changes the picture").toBe(false);
    await open(query);
    await viewChange(() => page.click("label:has(#context)"));
    expect(same(await pixels(), off), "context off").toBe(true);
    await viewChange(() => page.click("label:has(#context)"));
    expect(same(await pixels(), on), "context on").toBe(true);
  }, 180_000);

  it("rebuilds no plan drawing, constraints or labels for a switch, Diff included", async () => {
    // A rebuilt drawing replaces the room labels' array; a change that only restyles leaves it be.
    await open(`${SHOWN}&style=plan`);
    await page.evaluate(() => {
      window.__keptLabels = window.__elmsteadRoomLabels;
    });
    const kept = () => page.evaluate(() => window.__keptLabels === window.__elmsteadRoomLabels);
    for (const s of SWITCHES) {
      await viewChange(() => page.click(s.control));
      expect(await kept(), `${s.query} on`).toBe(true);
      await viewChange(() => page.click(s.control));
      expect(await kept(), `${s.query} off`).toBe(true);
    }
  }, 300_000);

  it("links no shader program when a switch is turned on and off again", async () => {
    await open(`${SHOWN}&style=plan`);
    for (const s of SWITCHES) {
      await viewChange(() => page.click(s.control));
      await viewChange(() => page.click(s.control));
    }
    const linked = await page.evaluate(() => window.__linked ?? 0);
    for (const s of SWITCHES) {
      await viewChange(() => page.click(s.control));
      expect(await page.evaluate(() => window.__linked ?? 0), `${s.query} on`).toBe(linked);
      await viewChange(() => page.click(s.control));
      expect(await page.evaluate(() => window.__linked ?? 0), `${s.query} off`).toBe(linked);
    }
  }, 300_000);

  it("fetches nothing when a switch is turned on and off again", async () => {
    await open(`${SHOWN}&style=plan`);
    // The first Diff fetches its base's JSON; nothing after that fetches anything.
    for (const s of SWITCHES) {
      await viewChange(() => page.click(s.control));
      await viewChange(() => page.click(s.control));
    }
    const fetched: string[] = [];
    const onRequest = (r: { url(): string }) => fetched.push(new URL(r.url()).pathname);
    page.on("request", onRequest);
    try {
      for (const s of SWITCHES) {
        await viewChange(() => page.click(s.control));
        await viewChange(() => page.click(s.control));
      }
      expect(fetched).toEqual([]);
    } finally {
      page.off("request", onRequest);
    }
  }, 300_000);

  it("shows a rebuilt model's new constraints after a toggle has cached the old ones", async () => {
    const query = `${SHOWN}&style=plan`;
    const constraints = join(outDir, `${FURNISHED}.constraints.json`);
    writeFileSync(constraints, formatJson(constraintAcross(furnished, 1200)));
    try {
      await open(query);
      await viewChange(() => page.click("label:has(#diff)"));
      await viewChange(() => page.click("label:has(#diff)"));
      const old = await pixels();
      await page.evaluate(() => {
        window.__keptLabels = window.__elmsteadRoomLabels;
      });
      const reloads = await page.evaluate(() => window.__elmsteadReloads ?? 0);
      // Each file lands by rename, as a build's do. The new constraints land first here, so the reload
      // the IFC triggers reads them; a real build writes them after the IFC (see the design's risks).
      writeFileSync(`${constraints}.tmp`, formatJson(constraintAcross(furnished, 2400)));
      renameSync(`${constraints}.tmp`, constraints);
      for (const [file, body] of [
        [`${FURNISHED}.building.json`, formatJson(furnished)],
        [`${FURNISHED}.ifc`, await writeIfc(furnished, { fileName: `${FURNISHED}.ifc` })],
      ] as const) {
        writeFileSync(join(outDir, `${file}.tmp`), body);
        renameSync(join(outDir, `${file}.tmp`), join(outDir, file));
      }
      await page.waitForFunction((n: number) => (window.__elmsteadReloads ?? 0) > n, reloads, { timeout: 60_000 });
      // The rebuild redraws the plan from scratch: the control for the room-labels check above.
      expect(await page.evaluate(() => window.__keptLabels === window.__elmsteadRoomLabels)).toBe(false);
      const rebuilt = await pixels();
      expect(same(rebuilt, old)).toBe(false);
      await open(query);
      expect(same(rebuilt, await pixels())).toBe(true);
    } finally {
      writeFileSync(constraints, formatJson(constraintAcross(furnished, 1200)));
    }
  }, 180_000);
});
