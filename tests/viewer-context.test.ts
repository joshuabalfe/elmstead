/**
 * Context models in the viewer (openspec change elm-79-add-context-models): the model a model refers to
 * is loaded beside it, placed, drawn as grey massing, and switched with Context and `?context=`.
 */
import type { Request } from "playwright";
import { beforeAll, describe, expect, it } from "vitest";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { differingPixels, loadViewer, page, publish, useViewer, viewOf } from "./support/viewer-page.js";

useViewer();

const TIMEOUT = 120_000;
const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const drawn = () => page.evaluate(() => window.__elmsteadContext!());
const param = (key: string) => new URL(page.url()).searchParams.get(key);

/**
 * The average grey of the middle 11 × 11 pixels of a top-down picture with the camera over a plan point
 * (millimetres): the ground there, as a ground shadow or a context model changes it.
 */
async function groundGrey(name: string, query: string, x: number, y: number): Promise<number> {
  const [mx, my] = [x / 1000, y / 1000]; // metres; scene z is minus plan y
  const r = await viewOf(name, `view=top&labels=0&snapshot=1&${query}&camera=${mx},15,${-my + 0.01},${mx},0,${-my}`);
  let sum = 0;
  let n = 0;
  for (let yy = r.height / 2 - 5; yy <= r.height / 2 + 5; yy++)
    for (let xx = r.width / 2 - 5; xx <= r.width / 2 + 5; xx++) {
      const i = (yy * r.width + xx) * 4;
      sum += (r.data[i]! + r.data[i + 1]! + r.data[i + 2]!) / 3;
      n++;
    }
  return sum / n;
}

/** Press a key and wait until the viewer has drawn the revision it chose. */
async function step(key: string) {
  const before = await page.evaluate(() => window.__elmsteadRevisionChanges ?? 0);
  await page.keyboard.press(key);
  await page.waitForFunction((n: number) => (window.__elmsteadRevisionChanges ?? 0) > n, before, {
    timeout: 60_000,
  });
}

/** Press a key and wait until the viewer has drawn the view change it made. */
async function viewKey(key: string) {
  const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
  await page.keyboard.press(key);
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

async function clickContext() {
  const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
  await page.click("label:has(#context)");
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

beforeAll(async () => {
  await publish("test-neighbour", parse(neighbour));
  // The cottage with the neighbour standing beside it, to its north.
  const host = parse(cottage);
  host.context = [contextModel("context-neighbour", "Neighbour", "test-neighbour", { at: pt(mm(0), mm(9000)) })];
  await publish("test-context-host", host);
  // The cottage with the same neighbour, faded out along its depth.
  const fading = parse(cottage);
  fading.context = [
    contextModel("context-fading", "Fading neighbour", "test-neighbour", {
      at: pt(mm(0), mm(9000)),
      fade: { from: pt(mm(0), mm(9000)), to: pt(mm(0), mm(15000)) },
    }),
  ];
  await publish("test-context-fading", fading);
  // A revision of it, which refers to the same neighbour, to step between.
  await publish("test-context-host@moved", host);
  await publish("test-context-none", parse(cottage));
  // The cottage with a solid neighbour and a second, fading neighbour beside it whose shadow overlaps the
  // solid neighbour's: the solid caster's full strength must win over the fading one at the ground.
  const overlap = parse(cottage);
  overlap.context = [
    contextModel("context-solid", "Solid neighbour", "test-neighbour", { at: pt(mm(0), mm(9000)) }),
    contextModel("context-fading-west", "Fading neighbour", "test-neighbour", {
      at: pt(mm(10000), mm(15000)),
      fade: { from: pt(mm(10000), mm(15000)), to: pt(mm(10000), mm(21000)) },
    }),
  ];
  await publish("test-context-overlap", overlap);
  // A model, and a revision of it, whose context model has never been built.
  const unbuilt = parse(cottage);
  unbuilt.context = [contextModel("context-unbuilt", "Unbuilt", "test-context-unbuilt", { at: pt(mm(0), mm(9000)) })];
  await publish("test-context-missing", unbuilt);
  await publish("test-context-missing@moved", unbuilt);
}, TIMEOUT);

describe("context models in the viewer", () => {
  it(
    "loads and draws the model a model refers to, and leaves it out with ?context=0",
    async () => {
      const q = "view=sw&labels=0&snapshot=1&style=ifc";
      const on = await viewOf("test-context-host", q);
      expect(await drawn()).toEqual(["test-neighbour"]);
      const off = await viewOf("test-context-host", `${q}&context=0`);
      expect(await drawn()).toEqual([]);
      expect(differingPixels(on, off)).toBeGreaterThan(500);
    },
    TIMEOUT,
  );

  it(
    "hooks the context models' tiles as shadow casters when the sun is on",
    async () => {
      const q = "view=top&labels=0&snapshot=1&style=ifc&sun=0.5";
      await loadViewer("test-context-host", q);
      const lit = await page.evaluate(() => window.__elmsteadSun!());
      expect(lit.active).toBe(true);
      expect(lit.contextCasters).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  it(
    "still lets a fading context model cast its shadow, thinned by its fade",
    async () => {
      const q = "view=top&labels=0&snapshot=1&style=ifc&sun=0.5";
      await loadViewer("test-context-fading", q);
      const lit = await page.evaluate(() => window.__elmsteadSun!());
      expect(lit.active).toBe(true);
      expect(lit.contextCasters).toBeGreaterThan(0);
      expect(lit.shadowFade, "the caster-fade map is drawn for the fading shadow").toBe(true);
    },
    TIMEOUT,
  );

  it(
    "draws a fading context model's ground shadow, thinning it and going out before the model's last trace",
    async () => {
      // A low eastern sun throws the neighbour's shadow west across open ground, clear of the cottage.
      const near = { x: -3000, y: 9200 }; // 97% of the neighbour remains
      const mid = { x: -3000, y: 12000 }; // half along its fade line
      const far = { x: -3000, y: 13500 }; // a quarter or less remains
      {
        const style = "ifc";
        const on = `style=${style}&sun=0`;
        const base = await groundGrey("test-context-host", `style=${style}`, mid.x, mid.y);
        const solid: number[] = [];
        const fade: number[] = [];
        for (const p of [near, mid, far]) {
          solid.push(await groundGrey("test-context-host", on, p.x, p.y));
          fade.push(await groundGrey("test-context-fading", on, p.x, p.y));
        }
        const solidDarken = solid.map((g) => base - g);
        expect(solidDarken[0], `${style}: a solid neighbour shadows near ground`).toBeGreaterThan(5);
        expect(solidDarken[2], `${style}: a solid neighbour still shadows the far ground`).toBeGreaterThan(5);
        // Near the solid end the fading shadow is as dark as the solid one; at mid fade it is about half.
        expect((base - fade[0]!) / solidDarken[0]!, `${style}: near the solid end`).toBeGreaterThan(0.8);
        expect((base - fade[0]!) / solidDarken[0]!, `${style}: near the solid end`).toBeLessThan(1.1);
        expect((base - fade[1]!) / solidDarken[1]!, `${style}: mid fade`).toBeGreaterThan(0.35);
        expect((base - fade[1]!) / solidDarken[1]!, `${style}: mid fade`).toBeLessThan(0.65);
        expect(Math.abs(fade[2]! - base), `${style}: gone on fully faded ground`).toBeLessThan(2);
      }
      // The other consumer styles sample the same projected strength: as dark as solid near the solid
      // end and gone where the ground has faded (plan's decal, the Drawing overlay, blueprint's overlay).
      for (const style of ["plan", "drawing-wash", "blueprint"]) {
        const on = `style=${style}&sun=0`;
        const solid: number[] = [];
        const fade: number[] = [];
        for (const p of [near, far]) {
          solid.push(await groundGrey("test-context-host", on, p.x, p.y));
          fade.push(await groundGrey("test-context-fading", on, p.x, p.y));
        }
        expect(Math.abs(fade[0]! - solid[0]!), `${style}: near the solid end`).toBeLessThan(4);
        expect(fade[1]!, `${style}: gone on fully faded ground`).toBeGreaterThan(solid[1]! + 2);
      }
    },
    TIMEOUT,
  );

  it(
    "keeps a solid caster's ground shadow whole where a fading caster's overlaps it",
    async () => {
      const q = "style=ifc&sun=0";
      const overlapPoint = { x: -3000, y: 16000 }; // both neighbours' shadows reach here
      const fadePoint = { x: -3000, y: 17000 }; // only the fading neighbour's shadow reaches here
      const lit = await groundGrey("test-context-host", "style=ifc", overlapPoint.x, overlapPoint.y);
      const solid = await groundGrey("test-context-host", q, overlapPoint.x, overlapPoint.y);
      expect(solid, "the solid neighbour shadows the overlap point").toBeLessThan(lit - 5);
      const overlapped = await groundGrey("test-context-overlap", q, overlapPoint.x, overlapPoint.y);
      expect(Math.abs(overlapped - solid), "the solid caster's darkness wins the overlap").toBeLessThanOrEqual(2);
      const hostAtFadeOnly = await groundGrey("test-context-host", q, fadePoint.x, fadePoint.y);
      const fadingAtFadeOnly = await groundGrey("test-context-overlap", q, fadePoint.x, fadePoint.y);
      expect(fadingAtFadeOnly, "the fading neighbour still casts its own shadow").toBeLessThan(hostAtFadeOnly - 2);
    },
    TIMEOUT,
  );

  it(
    "keeps a context model's full ground shadow when the section sweep cuts its drawing",
    async () => {
      const q = "style=ifc&sun=0";
      const point = { x: -15000, y: 12000 }; // west of the neighbour: only its upper parts reach here
      const lit = await groundGrey("test-context-host", "style=ifc", point.x, point.y);
      const all = await groundGrey("test-context-host", q, point.x, point.y);
      expect(all, "the neighbour's full silhouette shades the point").toBeLessThan(lit - 2);
      // Showing the ground floor alone cuts the neighbour's drawing at the resting section plane, but
      // the ground shadow is still the full silhouette.
      const groundOnly = await groundGrey("test-context-host", `${q}&storeys=storey-ground`, point.x, point.y);
      expect(Math.abs(groundOnly - all), "context is not clipped in the ground shadow").toBeLessThanOrEqual(2);
    },
    TIMEOUT,
  );

  it(
    "has the Context switch on by default, off with ?context=0, and disabled without context",
    async () => {
      await loadViewer("test-context-host", "labels=0");
      expect(await page.isChecked("#context")).toBe(true);
      await loadViewer("test-context-host", "labels=0&context=0");
      expect(await page.isChecked("#context")).toBe(false);
      await loadViewer("test-context-none", "labels=0");
      expect(await page.isDisabled("#context")).toBe(true);
      expect(await drawn()).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "re-projects the ground shadow over the smaller ground bounds when Context is switched off",
    async () => {
      await loadViewer("test-context-host", "style=ifc&sun=0.5&labels=0");
      const before = await page.evaluate(() => window.__elmsteadSun!());
      expect(before.planarShadow).toBe(true);
      expect(before.planarSize).not.toBeNull();
      await clickContext();
      await page.waitForFunction((n: number) => window.__elmsteadSun!().planarPasses > n, before.planarPasses, {
        timeout: 60_000,
      });
      const after = await page.evaluate(() => window.__elmsteadSun!());
      expect(after.planarShadow).toBe(true);
      expect(after.planarSize!.width).toBeLessThan(before.planarSize!.width);
      expect(after.planarSize!.height).toBeLessThan(before.planarSize!.height);
    },
    TIMEOUT,
  );

  it(
    "follows the switch and keeps ?context=0 in the URL while it is off",
    async () => {
      await loadViewer("test-context-host", "labels=0");
      await clickContext();
      expect(await drawn()).toEqual([]);
      expect(param("context")).toBe("0");
      await clickContext();
      expect(await drawn()).toEqual(["test-neighbour"]);
      expect(param("context")).toBeNull();
    },
    TIMEOUT,
  );

  it(
    "keeps the note that a context model needs building while Diff is toggled on and off",
    async () => {
      const note = "context models need building: test-context-unbuilt";
      const says = async () => {
        expect(await page.evaluate(() => window.__elmsteadNote)).toContain(note);
        expect(await page.locator("#status").textContent()).toContain(note);
      };
      await loadViewer("test-context-missing@moved", "labels=0");
      await says();
      await viewKey("d");
      expect(await page.evaluate(() => window.__elmsteadDiff)).not.toBeNull();
      await says();
      await viewKey("d");
      expect(await page.evaluate(() => window.__elmsteadDiff)).toBeNull();
      await says();
      // With none of its context models loaded the Context switch is disabled; `?context=0` still says so.
      await loadViewer("test-context-missing@moved", "labels=0&context=0");
      await says();
      // A model without context leaves no note behind.
      await loadViewer("test-context-none", "labels=0");
      expect(await page.evaluate(() => window.__elmsteadNote)).not.toContain("need building");
    },
    TIMEOUT,
  );

  it(
    "keeps the context models loaded across a revision step, and reloads one that is rebuilt",
    async () => {
      const fetched: string[] = [];
      const onRequest = (request: Request) => {
        const path = decodeURIComponent(new URL(request.url()).pathname);
        if (path.endsWith(".ifc")) fetched.push(path.slice(path.lastIndexOf("/") + 1));
      };
      for (const query of ["labels=0&revisions=moved", "labels=0&revisions=moved&context=0"]) {
        await loadViewer("test-context-host", query);
        page.on("request", onRequest);
        try {
          fetched.length = 0;
          await step("ArrowLeft");
          await step("ArrowRight");
          await step("ArrowLeft");
          // Existing was fetched once for its first view; the neighbour, loaded with the revision, was kept.
          expect(fetched).toEqual(["test-context-host.ifc"]);
          expect(await drawn()).toEqual(query.includes("context=0") ? [] : ["test-neighbour"]);
        } finally {
          page.off("request", onRequest);
        }
      }

      // A rebuilt neighbour is released and fetched again, and drawn in place.
      await loadViewer("test-context-host", "labels=0");
      page.on("request", onRequest);
      try {
        fetched.length = 0;
        const before = await page.evaluate(() => window.__elmsteadReloads ?? 0);
        await publish("test-neighbour", parse(neighbour));
        await page.waitForFunction((n: number) => (window.__elmsteadReloads ?? 0) > n, before, { timeout: 60_000 });
        expect(fetched).toContain("test-neighbour.ifc");
        expect(await drawn()).toEqual(["test-neighbour"]);
      } finally {
        page.off("request", onRequest);
      }
    },
    TIMEOUT,
  );

  it(
    "draws a model without context as it was",
    async () => {
      const q = "view=sw&labels=0&snapshot=1&style=ifc";
      expect(
        differingPixels(await viewOf("test-context-none", q), await viewOf("test-context-none", `${q}&context=0`)),
      ).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "names the context model on hover, and the shown model when it is nearer",
    async () => {
      const hoverAt = async (camera: string) => {
        await loadViewer("test-context-host", `labels=0&ids=1&view=sw&camera=${camera}`);
        const box = (await page.locator("#container canvas").boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2 + 1);
        await page.waitForFunction(() => window.__elmsteadHover !== null, null, { timeout: 30_000 });
        return page.evaluate(() => window.__elmsteadHover);
      };
      // From the north the neighbour (9 m to 17 m north) is the first thing the ray meets.
      expect(await hoverAt("4,2,-40,4,2,-13")).toMatchObject({ id: "context-neighbour", name: "Neighbour (context)" });
      // From the south the cottage is in front of it.
      const nearer = await hoverAt("4,2,15,4,2,-4");
      expect(nearer!.name ?? "").not.toContain("(context)");
    },
    TIMEOUT,
  );
  it(
    "measures between points on a context model, and on the nearer of context and the shown model",
    async () => {
      const measureAt = async (camera: string) => {
        await loadViewer("test-context-host", `labels=0&measure=1&view=sw&camera=${camera}`);
        const box = (await page.locator("#container canvas").boundingBox())!;
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        await page.mouse.click(cx, cy);
        await page.mouse.click(cx + 40, cy);
        await page.waitForFunction(() => window.__elmsteadMeasurements?.length === 1, null, { timeout: 30_000 });
        return (await page.evaluate(() => window.__elmsteadMeasurements!))[0]!;
      };
      // From the north the neighbour (9 m to 17 m north, so scene z -9 to -17) is the first thing met.
      const onNeighbour = await measureAt("4,2,-40,4,2,-13");
      expect(onNeighbour.from.z).toBeLessThan(-8.9);
      expect(onNeighbour.to.z).toBeLessThan(-8.9);
      // From the south the cottage is in front of it, so the points stay on the cottage.
      const onCottage = await measureAt("4,2,15,4,2,-4");
      expect(onCottage.from.z).toBeGreaterThan(-8.9);
    },
    TIMEOUT,
  );
});
