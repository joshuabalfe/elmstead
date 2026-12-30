/**
 * Context groups in the viewer (openspec change elm-105-add-context-groups): a checkbox for each group of a model's
 * context models under the Context switch, `?contextOff=`, and what each group's being off does to the models, the
 * ground, its infill and hover.
 */
import { beforeAll, describe, expect, it } from "vitest";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { placedGround } from "../src/shared/geometry/placement.js";
import { pointInPolygon } from "../src/shared/geometry/polygon.js";
import { v } from "../src/shared/geometry/vec.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { loadViewer, page, publish, useViewer } from "./support/viewer-page.js";

useViewer();

const TIMEOUT = 120_000;
const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const drawn = () => page.evaluate(() => window.__elmsteadContext!());
const infill = () => page.evaluate(() => window.__elmsteadInfill!());
const param = (key: string) => new URL(page.url()).searchParams.get(key);
const checked = (selector: string) => page.locator(selector).isChecked();

/** Click a label and wait until the viewer has drawn the change. */
async function click(selector: string) {
  const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
  await page.click(`label:has(${selector})`);
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

/** Whether the ground has a hole over a plan point (mm). */
async function holeAt(x: number, y: number) {
  const ground = await page.evaluate(() => window.__elmsteadGround!());
  return ground!.outlines.some((polygon) =>
    polygon.slice(1).some((ring) =>
      pointInPolygon(
        v(x, y),
        ring.map(([px, py]) => v(px!, py!)),
      ),
    ),
  );
}

/** The neighbour's plan depth is about 7.4 m: Picton Road's stands at 9 m north of the cottage, Culver Park's at 25 m. */
const PICTON_Y = 9000;
const CULVER_Y = 25000;
const references = (a: string, b: string) => [
  contextModel("context-picton", "Picton house", "test-grp-a", { at: pt(mm(0), mm(PICTON_Y)), group: a }),
  contextModel("context-culver", "Culver house", "test-grp-b", { at: pt(mm(0), mm(CULVER_Y)), group: b }),
];

async function publishHost(name: string, a: string, b: string) {
  const host = parse(cottage);
  host.context = references(a, b);
  await publish(
    name,
    host,
    host.context.map((r) => placedGround(r, parse(neighbour))),
  );
}

/** The model has two groups, but its IFC was built when the context was in one: the infill is the one plain piece. */
async function publishStaleHost(name: string) {
  const host = parse(cottage);
  host.context = references("Picton Road", "Culver Park");
  await publish(
    name,
    host,
    host.context.map((r) => ({ ...placedGround(r, parse(neighbour)), group: "other" })),
  );
}

/** Choose another model in the picker and wait until the viewer has drawn it. */
async function chooseModel(name: string) {
  await page.selectOption("#model", name);
  await page.waitForFunction(
    (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
    name,
    {
      timeout: 60_000,
    },
  );
}

beforeAll(async () => {
  // Two models of their own: a model referred to twice is loaded, and so placed, once.
  await publish("test-grp-a", parse(neighbour));
  await publish("test-grp-b", parse(neighbour));
  await publishHost("test-grp-two", "Picton Road", "Culver Park");
  await publishHost("test-grp-one", "Picton Road", "Picton Road");
  await publishStaleHost("test-grp-stale");
}, TIMEOUT);

describe("context groups in the viewer", () => {
  it(
    "show a checkbox for each group of a model with more than one, and none for a model with one",
    async () => {
      await loadViewer("test-grp-two", "labels=0");
      expect(await page.locator(".context-groups .context-group").allTextContents()).toEqual([
        "Picton Road",
        "Culver Park",
      ]);
      expect(await checked("#context-group-picton-road")).toBe(true);
      expect(await checked("#context-group-culver-park")).toBe(true);
      expect(await checked("#context")).toBe(true);

      await loadViewer("test-grp-one", "labels=0");
      expect(await page.locator(".context-groups").count()).toBe(0);
      expect(await checked("#context")).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "hide one group's models, fill its holes in the ground and keep the rest, and write contextOff",
    async () => {
      await loadViewer("test-grp-two", "labels=0");
      expect(await drawn()).toEqual(["test-grp-a", "test-grp-b"]);
      expect(await holeAt(4000, PICTON_Y + 4000)).toBe(true);
      expect(await holeAt(4000, CULVER_Y + 4000)).toBe(true);
      expect(await infill()).toEqual([
        { group: "picton-road", shown: false },
        { group: "culver-park", shown: false },
      ]);

      await click("#context-group-culver-park");
      expect(await checked("#context-group-culver-park")).toBe(false);
      expect(await checked("#context")).toBe(true);
      expect(await drawn()).toEqual(["test-grp-a"]);
      expect(await holeAt(4000, PICTON_Y + 4000)).toBe(true);
      expect(await holeAt(4000, CULVER_Y + 4000)).toBe(false);
      expect(await infill()).toEqual([
        { group: "picton-road", shown: false },
        { group: "culver-park", shown: true },
      ]);
      expect(param("contextOff")).toBe("culver-park");
      expect(param("context")).toBeNull();

      await click("#context-group-culver-park");
      expect(await drawn()).toEqual(["test-grp-a", "test-grp-b"]);
      expect(param("contextOff")).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "turn the Context switch off with the last group, and show only a group checked while it is off",
    async () => {
      await loadViewer("test-grp-two", "labels=0");
      await click("#context-group-culver-park");
      await click("#context-group-picton-road");
      expect(await checked("#context")).toBe(false);
      expect(await drawn()).toEqual([]);
      expect(param("context")).toBe("0");
      expect(param("contextOff")).toBeNull();
      expect(await infill()).toEqual([
        { group: "picton-road", shown: true },
        { group: "culver-park", shown: true },
      ]);

      await click("#context-group-picton-road");
      expect(await checked("#context")).toBe(true);
      expect(await checked("#context-group-picton-road")).toBe(true);
      expect(await checked("#context-group-culver-park")).toBe(false);
      expect(await holeAt(4000, PICTON_Y + 4000)).toBe(true);
      expect(await holeAt(4000, CULVER_Y + 4000)).toBe(false);
      expect(param("contextOff")).toBe("culver-park");
    },
    TIMEOUT,
  );

  it(
    "hide every group with the Context switch, and show every group when it is turned on again",
    async () => {
      await loadViewer("test-grp-two", "labels=0&contextOff=culver-park");
      await click("#context");
      expect(await drawn()).toEqual([]);
      expect(await checked("#context-group-picton-road")).toBe(false);
      expect(param("context")).toBe("0");
      await click("#context");
      expect(await drawn()).toEqual(["test-grp-a", "test-grp-b"]);
      expect(await checked("#context-group-culver-park")).toBe(true);
      expect(param("context")).toBeNull();
      expect(param("contextOff")).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "start with the groups ?contextOff= names off, ignore a group the model does not have, and obey ?context=0",
    async () => {
      await loadViewer("test-grp-two", "labels=0&contextOff=culver-park");
      expect(await checked("#context-group-culver-park")).toBe(false);
      expect(await checked("#context-group-picton-road")).toBe(true);
      expect(await checked("#context")).toBe(true);
      expect(await drawn()).toEqual(["test-grp-a"]);
      expect(await holeAt(4000, CULVER_Y + 4000)).toBe(false);

      await loadViewer("test-grp-two", "labels=0&contextOff=nowhere");
      expect(await drawn()).toEqual(["test-grp-a", "test-grp-b"]);
      expect(await checked("#context-group-culver-park")).toBe(true);

      await loadViewer("test-grp-two", "labels=0&context=0&contextOff=culver-park");
      expect(await drawn()).toEqual([]);
      expect(await checked("#context")).toBe(false);

      await loadViewer("test-grp-two", "labels=0&contextOff=picton-road,culver-park");
      expect(await checked("#context")).toBe(false);
      expect(await drawn()).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "keep the groups the URL hides when another model with other groups is shown and this one comes back",
    async () => {
      await loadViewer("test-grp-two", "labels=0&contextOff=culver-park");
      expect(await checked("#context-group-culver-park")).toBe(false);
      // A model whose context is all in one group has no `culver-park` to hide.
      await chooseModel("test-grp-one");
      expect(await page.locator(".context-groups").count()).toBe(0);
      expect(await drawn()).toEqual(["test-grp-a", "test-grp-b"]);
      await chooseModel("test-grp-two");
      expect(await checked("#context-group-culver-park")).toBe(false);
      expect(await drawn()).toEqual(["test-grp-a"]);
      expect(param("contextOff")).toBe("culver-park");
    },
    TIMEOUT,
  );

  it(
    "say so in the status line when the IFC's ground infill was built for fewer groups than the model has",
    async () => {
      await loadViewer("test-grp-stale", "labels=0");
      expect(await page.evaluate(() => window.__elmsteadNote)).toContain("ground infill is out of date");
      expect(await page.locator("#status").textContent()).toContain("ground infill is out of date");
      await loadViewer("test-grp-two", "labels=0");
      expect(await page.evaluate(() => window.__elmsteadNote)).not.toContain("out of date");
    },
    TIMEOUT,
  );

  it(
    "name on hover the group still drawn behind a hidden one, not the hidden one",
    async () => {
      const hoverName = async (query: string) => {
        await loadViewer("test-grp-two", `labels=0&ids=1&view=sw&camera=4,2,-60,4,2,-20&${query}`);
        const box = (await page.locator("#container canvas").boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2 + 1);
        await page.waitForFunction(() => window.__elmsteadHover !== null, null, { timeout: 30_000 });
        return (await page.evaluate(() => window.__elmsteadHover))!.name;
      };
      // From the north the Culver Park house (25 m north) is the first thing the ray meets, and Picton Road's is behind it.
      expect(await hoverName("")).toBe("Culver house (context)");
      expect(await hoverName("contextOff=culver-park")).toBe("Picton house (context)");
    },
    TIMEOUT,
  );
});
