/**
 * The viewer's sun: the `?sun=` value now; its light, shadows and control as they land. See
 * src/frontend/lib/sun.ts and src/frontend/scene/sun.ts.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  canvasPixels,
  differingPixels,
  loadViewer,
  model,
  page,
  publish,
  redrawNow,
  samePixels,
  selectStorey,
  withViewport,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";
import { mm, remove, revise, update } from "../src/backend/model/index.js";
import type { Slab } from "../src/shared/schema/schema.js";
import { publishedSunken } from "./support/sunken.js";

useViewer();

const NAME = "test-viewer-sun";
const TIMEOUT = 120_000;
const param = (key: string) => new URL(page.url()).searchParams.get(key);
const style = () => page.$eval("#style", (el) => (el as HTMLSelectElement).value);
const nextFrame = () =>
  page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );

beforeAll(async () => {
  await publish(NAME, await model("models/examples/example-cottage"));
  await publish(`${NAME}@rear-extension`, await model("models/examples/example-cottage/revisions/rear-extension"));
  // Changes the attic floor, which is on a storey that a ground-floor selection hides.
  await publish(
    `${NAME}@thick-attic`,
    revise(await model("models/examples/example-cottage"), [
      update("slab-attic", (slab: Slab) => ({ ...slab, thickness: mm(250) })),
    ]),
  );
  await publish(
    `${NAME}@no-window`,
    revise(await model("models/examples/example-cottage"), [remove("window-kitchen")]),
  );
}, TIMEOUT);

describe("the sun's URL value", () => {
  it(
    "opens the ifc style with the sun on when both are asked for",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.75");
      expect(param("style")).toBe("ifc");
      expect(param("sun")).toBe("0.75");
      expect(await style()).toBe("ifc");
    },
    TIMEOUT,
  );

  it(
    "leaves the default style alone when only the sun is asked for",
    async () => {
      await loadViewer(NAME, "sun=0.75");
      expect(param("sun")).toBe("0.75");
      expect(param("style")).toBeNull();
      expect(await style()).toBe("plan");
    },
    TIMEOUT,
  );

  it(
    "treats 0 as the east end, not off",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0");
      expect(param("sun")).toBe("0");
    },
    TIMEOUT,
  );

  it(
    "clamps an out-of-range value in the URL",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=2");
      expect(param("sun")).toBe("1");
      await loadViewer(NAME, "style=ifc&sun=-1");
      expect(param("sun")).toBe("0");
    },
    TIMEOUT,
  );

  it(
    "drops an invalid value",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=afternoon");
      expect(param("sun")).toBeNull();
      await loadViewer(NAME, "style=ifc&sun=");
      expect(param("sun")).toBeNull();
    },
    TIMEOUT,
  );
});

describe("the sun in the ifc style", () => {
  it(
    "lights the model and marks shell tiles as casters and receivers, leaving overlays alone",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=1&constraints=1");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.active).toBe(true);
      expect(info.value).toBe(0.5);
      expect(info.casters).toBeGreaterThan(0);
      expect(info.receivers).toBeGreaterThan(0);
      expect(info.overlays).toBe(0);
      expect(info.bounds!.radius).toBeGreaterThan(5); // the model plus the ground margin is wider than 10 m
    },
    TIMEOUT,
  );

  it(
    "makes the layers of a stack cast and receive shadows too, not only the last revision",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0");
      const alone = (await page.evaluate(() => window.__elmsteadSun!())).casters;
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0&revisions=rear-extension,no-window");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.casters).toBeGreaterThan(alone);
      expect(info.overlays).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "draws a different picture with the sun on than off",
    async () => {
      const off = await viewOf(NAME, "style=ifc&labels=0");
      const on = await viewOf(NAME, "style=ifc&sun=0.5&labels=0");
      expect(differingPixels(off, on)).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  it(
    "darkens the ground where the building shadows it",
    async () => {
      const off = await viewOf(NAME, "style=ifc&view=top&labels=0");
      const on = await viewOf(NAME, "style=ifc&view=top&labels=0&sun=0.5");
      const grey = (r: typeof off, x: number, y: number) => {
        const i = (y * r.width + x) * 4;
        return (r.data[i]! + r.data[i + 1]! + r.data[i + 2]!) / 3;
      };
      // (400, 100) is ground under the building's midday shadow; (400, 30) is open ground beyond it.
      expect(grey(on, 400, 100)).toBeLessThan(grey(off, 400, 100) * 0.8);
      expect(Math.abs(grey(on, 400, 30) - grey(off, 400, 30))).toBeLessThan(3);
    },
    TIMEOUT,
  );
});

describe("the sun's shadow rules", () => {
  it(
    "lets sunlight through glazing, which receives but does not cast",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.glazing).toBeGreaterThan(0);
      expect(info.glazingCasters).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "treats a grass slab as external ground: it receives but does not cast",
    async () => {
      const grass = "test-viewer-sun-grass";
      await publish(grass, await model("models/elmstead"));
      await loadViewer(grass, "style=ifc&sun=0.5&labels=0");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.grass).toBeGreaterThan(0); // the rear garden
      expect(info.grassCasters).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "treats a soil slab as external ground: it receives but does not cast",
    async () => {
      const soil = "test-viewer-sun-soil";
      const m = await model("models/elmstead");
      const garden = m.storeys.find((s) => s.id === "storey-garden")!;
      garden.slabs.find((s) => s.material === "grass")!.material = "soil";
      await publish(soil, m);
      await loadViewer(soil, "style=ifc&sun=0.5&labels=0");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.soil).toBeGreaterThan(0); // the rear garden
      expect(info.soilCasters).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "lets sunlight through glazing in a hidden storey",
    async () => {
      const glazed = "test-viewer-sun-hidden-glazing";
      await publish(glazed, await model("models/elmstead"));
      await loadViewer(glazed, "style=ifc&sun=0.5&labels=0&storeys=storey-ground");
      await page.waitForFunction(() => (window.__elmsteadSun!().hiddenCasters ?? 0) > 0, null, {
        timeout: 60_000,
      });
      expect((await page.evaluate(() => window.__elmsteadSun!())).hiddenGlazing).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  it(
    "does not cast stray instance copies of a hidden storey",
    async () => {
      const copied = "test-viewer-sun-hidden-copies";
      await publish(copied, await model("models/elmstead"));
      await withViewport({ width: 1200, height: 900 }, async () => {
        await loadViewer(copied, "style=drawing-wash&view=top&labels=0&storeys=storey-ground&sun=0");
        await page.waitForFunction(() => (window.__elmsteadSun!().hiddenOutside ?? 0) > 0, null, {
          timeout: 60_000,
        });
        const picture = await canvasPixels();
        // Open ground above the building and its shadow: a stray instance copy used to put a bar
        // here. Stop short of the building's far corner, whose cut wall enters the strip lower down.
        let dark = 0;
        for (let y = 25; y < 72; y++)
          for (let x = 300; x < 1050; x++) {
            const i = (y * picture.width + x) * 4;
            const grey = (picture.data[i]! + picture.data[i + 1]! + picture.data[i + 2]!) / 3;
            if (grey < 200) dark++;
          }
        expect(dark).toBe(0);
      });
    },
    TIMEOUT,
  );

  it(
    "does not cast displaced structural members of a hidden storey",
    async () => {
      const strays = "test-viewer-sun-hidden-structure";
      await publish(strays, await model("models/elmstead"));
      await withViewport({ width: 1400, height: 900 }, async () => {
        // The selection and camera from the report: the hidden attic's trusses used to throw three
        // detached bars across this open ground.
        const query =
          "style=plan&labels=0&sun=0.16&camera=26,22,26,4,0,-4&storeys=storey-basement,storey-street," +
          "storey-ground,storey-main-half-landing,storey-first-floor,storey-attic-half-landing";
        await loadViewer(strays, query);
        await page.waitForFunction(() => (window.__elmsteadSun!().hiddenStructure ?? 0) > 0, null, {
          timeout: 60_000,
        });
        const lower = await canvasPixels();
        // The same selection drawn with every storey shown: open ground here is identical, since a
        // hidden storey still casts; only the displaced member copies could differ.
        await loadViewer(strays, query.replace(/&storeys=.*/, ""));
        const full = await canvasPixels();
        let differing = 0;
        // Open ground below the garden on screen: the two selections draw the garden's surface
        // differently, so the patch stays clear of it.
        for (let y = 740; y < 880; y++)
          for (let x = 850; x < 1150; x++) {
            const i = (y * lower.width + x) * 4;
            if (
              lower.data[i] !== full.data[i] ||
              lower.data[i + 1] !== full.data[i + 1] ||
              lower.data[i + 2] !== full.data[i + 2]
            )
              differing++;
          }
        expect(differing).toBe(0);
      });
    },
    TIMEOUT,
  );

  it(
    "lifts a hidden storey's shaded interior with the bounce fill",
    async () => {
      await loadViewer(NAME, "style=ifc&view=top&labels=0&storeys=storey-ground&sun=0.5");
      expect((await page.evaluate(() => window.__elmsteadSun!())).bounce).toBeGreaterThan(0);
      const picture = await canvasPixels();
      let sum = 0;
      let n = 0;
      // The central rooms of the ground floor: shaded by the hidden floor above.
      const x0 = Math.round(picture.width * 0.2);
      const x1 = Math.round(picture.width * 0.75);
      const y0 = Math.round(picture.height * 0.3);
      const y1 = Math.round(picture.height * 0.7);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * picture.width + x) * 4;
          sum += (picture.data[i]! + picture.data[i + 1]! + picture.data[i + 2]!) / 3;
          n++;
        }
      expect(sum / n).toBeGreaterThan(65); // 53 without the fill, 78 with it
    },
    TIMEOUT,
  );

  it(
    "turns the bounce fill off with the sun",
    async () => {
      await loadViewer(NAME, "style=ifc&labels=0");
      expect((await page.evaluate(() => window.__elmsteadSun!())).bounce).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "leaves the Diff ghost out of the shadow map",
    async () => {
      await loadViewer(`${NAME}@rear-extension`, "diff=1&style=ifc&sun=0.5&labels=0");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.active).toBe(true);
      expect(info.overlays).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "stays active in the other styles",
    async () => {
      await loadViewer(NAME, "style=plan&labels=0&sun=0.5");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.active).toBe(true);
      expect(param("sun")).toBe("0.5");
    },
    TIMEOUT,
  );

  it(
    "keeps the ground's colour stable when the sun is on",
    async () => {
      for (const look of ["ifc", "plan"]) {
        const off = await viewOf(NAME, `style=${look}&view=top&labels=0`);
        const on = await viewOf(NAME, `style=${look}&view=top&labels=0&sun=0.5`);
        const ground = (r: typeof off) => {
          const x = Math.floor(r.width * 0.08);
          const y = Math.floor(r.height * 0.45);
          const i = (y * r.width + x) * 4;
          return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!];
        };
        expect(ground(on), look).toEqual(ground(off));
      }
    },
    TIMEOUT,
  );

  it(
    "draws an effect style's first sunlit frame with the real shadow only",
    async () => {
      await loadViewer(NAME, "style=drawing-wash&sun=0.5&labels=0");
      await nextFrame();
      const first = await canvasPixels();
      await redrawNow(); // a redraw sees the shadow map, so a wrong first frame would differ here
      expect(samePixels(first, await canvasPixels())).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "keeps the full silhouette with Transparency on",
    async () => {
      const xrayOff = await viewOf(NAME, "style=ifc&labels=0&xray=1");
      const xrayOn = await viewOf(NAME, "style=ifc&labels=0&xray=1&sun=0.5");
      expect(differingPixels(xrayOff, xrayOn)).toBeGreaterThan(0);
      expect((await page.evaluate(() => window.__elmsteadSun!())).active).toBe(true);
    },
    TIMEOUT,
  );
});

describe("the sun's shadow map follows the model", () => {
  it(
    "refits for a revision with a larger footprint",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0");
      const base = (await page.evaluate(() => window.__elmsteadSun!())).bounds!.radius;
      await loadViewer(`${NAME}@rear-extension`, "style=ifc&sun=0.5&labels=0");
      const revised = (await page.evaluate(() => window.__elmsteadSun!())).bounds!.radius;
      expect(revised).toBeGreaterThan(base);
    },
    TIMEOUT,
  );

  it(
    "lights a model turned by its north angle",
    async () => {
      const turned = "test-viewer-sun-turned";
      await publish(turned, await model("models/elmstead"));
      await loadViewer(turned, "style=ifc&sun=0.5&labels=0");
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.active).toBe(true);
      expect(info.casters).toBeGreaterThan(0);
      const on = await canvasPixels();
      const off = await viewOf(turned, "style=ifc&labels=0");
      expect(differingPixels(off, on)).toBeGreaterThan(0);
    },
    TIMEOUT,
  );
  it(
    "keeps the silhouette of a hidden storey that a lower layer of a stack draws",
    async () => {
      const hiddenCasters = async (query: string) => {
        await loadViewer(NAME, `style=ifc&sun=0.5&labels=0&storeys=storey-ground&${query}`);
        await page.waitForFunction(() => (window.__elmsteadSun!().hiddenCasters ?? 0) > 0, null, { timeout: 60_000 });
        await page.waitForTimeout(500); // the layers' proxies are built one model after another
        return (await page.evaluate(() => window.__elmsteadSun!())).hiddenCasters ?? 0;
      };
      const alone = await hiddenCasters("revisions=no-window");
      // `thick-attic` draws the attic floor, a storey that is hidden, and is a layer beneath `no-window`.
      expect(await hiddenCasters("revisions=thick-attic,no-window")).toBeGreaterThan(alone);
    },
    TIMEOUT,
  );

  it(
    "keeps a hidden storey's silhouette in the shadow map",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0&storeys=storey-ground");
      await page.waitForFunction(() => (window.__elmsteadSun!().hiddenCasters ?? 0) > 0, null, {
        timeout: 60_000,
      });
      const info = await page.evaluate(() => window.__elmsteadSun!());
      expect(info.hiddenCasters).toBeGreaterThan(0);
      expect(info.hiddenTriangles).toBeGreaterThan(0);
      expect(info.overlays).toBe(0);
    },
    TIMEOUT,
  );

  it(
    "casts a hidden storey's silhouette onto the ground",
    async () => {
      const off = await viewOf(NAME, "style=ifc&view=top&labels=0&storeys=storey-ground");
      const on = await viewOf(NAME, "style=ifc&view=top&labels=0&storeys=storey-ground&sun=0.5");
      const grey = (r: typeof off, x: number, y: number) => {
        const i = (y * r.width + x) * 4;
        return (r.data[i]! + r.data[i + 1]! + r.data[i + 2]!) / 3;
      };
      // (400, 30) is open ground that only the hidden storeys' height can shade at this sun; the
      // ground floor's own shadow reaches (400, 100), which darkens with or without the proxies.
      expect(grey(on, 400, 30)).toBeLessThan(grey(off, 400, 30) * 0.8);
    },
    TIMEOUT,
  );

  it(
    "refreshes after a storey is hidden, so the hidden floor's silhouette enters the shadows",
    async () => {
      const camera = "camera=4,20,-3,4,1.5,-3";
      // The fresh load is the reference: read its shadow state first, then wait for the live page to
      // reach the same state. Waiting only for the first hidden caster captures the page mid-refresh,
      // before every hidden storey's proxy is attached.
      const fresh = await viewOf(NAME, `style=ifc&sun=0.5&labels=0&${camera}&storeys=storey-ground`);
      const wanted = await page.evaluate(() => window.__elmsteadSun!().hiddenCasters ?? 0);
      expect(wanted).toBeGreaterThan(0);
      await loadViewer(NAME, `style=ifc&sun=0.5&labels=0&${camera}`);
      await selectStorey("storey-ground");
      await page.waitForFunction((n: number) => (window.__elmsteadSun!().hiddenCasters ?? 0) === n, wanted, {
        timeout: 60_000,
      });
      await redrawNow();
      const inPage = await canvasPixels();
      expect(samePixels(inPage, fresh)).toBe(true);
    },
    TIMEOUT,
  );
});

describe("the Sun control", () => {
  it(
    "turns on in the current style, without changing it",
    async () => {
      await loadViewer(NAME, "labels=0"); // the default plan style
      await page.locator("#sun").click({ force: true });
      await page.waitForFunction(() => window.__elmsteadSun!().active, null, { timeout: 60_000 });
      expect(param("style")).toBeNull();
      expect(param("sun")).toBe("0.5");
      expect(await page.isChecked("#sun")).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "moves the sun from the slider and removes the value when turned off",
    async () => {
      const off = await viewOf(NAME, "style=ifc&labels=0");
      await loadViewer(NAME, "style=ifc&labels=0");
      await page.locator("#sun").click({ force: true });
      await page.focus("#sun-slider");
      await page.keyboard.press("ArrowRight");
      expect(Number(param("sun"))).toBeGreaterThan(0.5);
      expect((await page.evaluate(() => window.__elmsteadSun!())).value).toBe(Number(param("sun")));
      await page.locator("#sun").click({ force: true });
      expect(param("sun")).toBeNull();
      await nextFrame();
      const after = await canvasPixels();
      expect(samePixels(off, after)).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "hydrates the switch and the slider from a link",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.75&labels=0");
      expect(await page.isChecked("#sun")).toBe(true);
      expect(await page.getAttribute("#sun-slider", "aria-valuetext")).toBe("S");
      expect(await page.getAttribute("#sun-slider", "aria-valuenow")).toBe("0.75");
    },
    TIMEOUT,
  );

  it(
    "stays on across styles",
    async () => {
      await loadViewer(NAME, "style=ifc&sun=0.5&labels=0");
      for (const look of ["plan", "blueprint", "drawing-wash", "drawing-shade", "ifc"]) {
        await page.selectOption("#style", look);
        await page.waitForFunction((s) => window.__elmsteadRenderInfo!().style === s, look, { timeout: 60_000 });
        const info = await page.evaluate(() => window.__elmsteadSun!());
        expect(info.active, look).toBe(true);
        expect(info.bounce, look).toBeGreaterThan(0);
      }
    },
    TIMEOUT,
  );

  it(
    "lights the measured style's fills",
    async () => {
      const sunlit = await viewOf(NAME, "style=drawing-wash&sun=0.5&labels=0");
      const flat = await viewOf(NAME, "style=drawing-wash&labels=0");
      expect(samePixels(sunlit, flat), "the sun shades the pale tints").toBe(false);
      // and the lit picture is as reproducible as every other style's
      expect(samePixels(sunlit, await viewOf(NAME, "style=drawing-wash&sun=0.5&labels=0"))).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "restores the sun when switching back to ifc",
    async () => {
      const sunlit = await viewOf(NAME, "style=ifc&sun=0.75&labels=0");
      await page.selectOption("#style", "plan");
      await page.waitForFunction(() => window.__elmsteadRenderInfo!().style === "plan", null, { timeout: 60_000 });
      await page.selectOption("#style", "ifc");
      await page.waitForFunction(() => window.__elmsteadRenderInfo!().style === "ifc", null, { timeout: 60_000 });
      await nextFrame();
      expect(samePixels(sunlit, await canvasPixels())).toBe(true);
    },
    TIMEOUT,
  );
});

describe("the sun is deterministic", () => {
  it(
    "draws the same picture twice for the same value",
    async () => {
      const first = await viewOf(NAME, "style=ifc&sun=0.75&labels=0");
      const second = await viewOf(NAME, "style=ifc&sun=0.75&labels=0");
      expect(samePixels(first, second)).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "draws a reproducible snapshot and hides the toolbar",
    async () => {
      const first = await viewOf(NAME, "snapshot=1&style=ifc&sun=0.75&labels=0");
      const second = await viewOf(NAME, "snapshot=1&style=ifc&sun=0.75&labels=0");
      expect(samePixels(first, second)).toBe(true);
      const bar = await page.$eval("#bar", (el) => getComputedStyle(el).display);
      expect(bar).toBe("none");
    },
    TIMEOUT,
  );
});

describe("the ground shadow over a sunken area", () => {
  /** The middle patch of a picture, where the top-down camera looks. */
  const middle = (r: { width: number; height: number; data: Uint8Array }) => {
    const patch: number[] = [];
    for (let y = r.height / 2 - 5; y <= r.height / 2 + 5; y++)
      for (let x = r.width / 2 - 5; x <= r.width / 2 + 5; x++) {
        const i = (y * r.width + x) * 4;
        patch.push(r.data[i]!, r.data[i + 1]!, r.data[i + 2]!);
      }
    return patch;
  };
  /** A top-down picture of a plan point, with the sun on when `sun` is given. */
  const shot = (at: [number, number], style: string, sun: string | null, extra = "") => {
    const [x, y] = [at[0] / 1000, at[1] / 1000]; // metres; scene z is minus plan y
    const q = `view=top&labels=0&style=${style}&camera=${x},15,${-y + 0.01},${x},0,${-y}${extra}`;
    return viewOf("test-ground-sunken", sun === null ? q : `${q}&sun=${sun}`);
  };

  it(
    "stops at the cut edge in every style",
    async () => {
      const { centre, storeys } = await publishedSunken();
      const only = `&storeys=${storeys}`; // the cottage's own storeys: the sunken slab stays hidden
      for (const look of ["ifc", "plan", "blueprint"]) {
        // Over the sunken slab the ground is cut away, so the sun changes no pixel there.
        expect(middle(await shot(centre, look, "0.5", only)), look).toEqual(
          middle(await shot(centre, look, null, only)),
        );
      }
    },
    TIMEOUT,
  );

  it(
    "still shades the ground where there is ground",
    async () => {
      const { storeys } = await publishedSunken();
      const only = `&storeys=${storeys}`;
      // The cottage's own midday shadow, read where the plain cottage test reads it.
      const off = await viewOf("test-ground-sunken", `style=ifc&view=top&labels=0${only}`);
      const on = await viewOf("test-ground-sunken", `style=ifc&view=top&labels=0&sun=0.5${only}`);
      const grey = (r: typeof off, x: number, y: number) => {
        const i = (y * r.width + x) * 4;
        return (r.data[i]! + r.data[i + 1]! + r.data[i + 2]!) / 3;
      };
      expect(grey(on, 400, 100)).toBeLessThan(grey(off, 400, 100) * 0.8);
      // Blueprint's fills are unlit, so a picture change there is the drawn ground shadow itself.
      const bpOff = await viewOf("test-ground-sunken", `style=blueprint&view=top&labels=0${only}`);
      const bpOn = await viewOf("test-ground-sunken", `style=blueprint&view=top&labels=0&sun=0.5${only}`);
      expect(differingPixels(bpOff, bpOn)).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  it(
    "shadows the sunken floor itself in ifc",
    async () => {
      const { centre } = await publishedSunken();
      // The slab is east of the cottage; a low western sun puts the cottage's shadow over it.
      const shadowed = middle(await shot(centre, "ifc", "1", "&storeys=storey-sunken"));
      const lit = middle(await shot(centre, "ifc", "0.5", "&storeys=storey-sunken"));
      const luma = (p: number[]) => p.reduce((sum, v) => sum + v, 0) / p.length;
      expect(luma(shadowed)).toBeLessThan(luma(lit));
    },
    TIMEOUT,
  );
});
