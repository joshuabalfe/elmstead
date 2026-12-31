/** How the viewer presents railings, furnishings, stairs, the ground slab and overlay textures. See plan-vs-3d.test.ts. */
import { describe, expect, it } from "vitest";
import {
  browser,
  canvasPixels,
  differingPixels,
  model,
  near,
  page,
  publish,
  samePixels,
  selectStorey,
  server,
  useViewer,
  viewOf,
  VIEWPORT,
} from "./support/viewer-page.js";
import { furnishing, m, mm, pt, rectWalls } from "../src/backend/model/index.js";
import canopyFixture from "./fixtures/canopy.js";
import surroundFixture from "./fixtures/surround.js";
import chimneyFixture from "./fixtures/chimney.js";
import everyKind from "./fixtures/every-kind.js";
import { newViewerPage } from "./support/cheap-rendering.js";

useViewer();

describe("railing presentation", () => {
  const railing: [number, number, number] = [74, 81, 90]; // STYLES.railing, the IFC colour

  it("shows the railings in 3D and hides them with their storeys", async () => {
    const m = structuredClone(await model("models/elmstead"));
    await publish("test-railing-view", m);
    const noRailings = structuredClone(m);
    for (const s of noRailings.storeys) s.railings = [];
    await publish("test-railing-none", noRailings);
    // A fixed camera keeps both pictures at the same scale; the front is to the west.
    const q = "view=sw&labels=0&camera=-12,8,8,0,1,-4";
    for (const style of ["plan", "ifc"]) {
      const withRail = await viewOf("test-railing-view", `${q}&snapshot=1&style=${style}`);
      const without = await viewOf("test-railing-none", `${q}&snapshot=1&style=${style}`);
      expect(near(withRail, railing, 70), style).toBeGreaterThan(near(without, railing, 70) + 500);
    }
    // Railings sit on the street, ground, half-landing and first-floor storeys; show only the
    // storeys without any, so hiding those leaves the same building in both pictures.
    const withoutRailings = `${q}&snapshot=1&style=ifc&storeys=storey-basement,storey-garden,storey-rear-hall,storey-attic`;
    expect(
      samePixels(
        await viewOf("test-railing-view", withoutRailings),
        await viewOf("test-railing-none", withoutRailings),
      ),
    ).toBe(true);
  }, 120_000);
});

describe("furnishing presentation", () => {
  const furniture: [number, number, number] = [194, 158, 107]; // STYLES.furniture, the IFC colour
  const sanitary: [number, number, number] = [158, 199, 219]; // STYLES.sanitary
  const strip = (src: Awaited<ReturnType<typeof model>>) => {
    const bare = structuredClone(src);
    for (const s of bare.storeys) s.furnishings = [];
    return bare;
  };

  it("shows furniture and sanitary fittings in their own colours, in plan style and IFC style", async () => {
    const furnished = await model("models/examples/example-cottage/revisions/furnished");
    // These pictures compare the ground floor's furniture: leave out the attic, whose floor and roof
    // would cover it from above.
    furnished.storeys = [furnished.storeys[0]!];
    await publish("test-furnished-view", furnished);
    await publish("test-furnished-none", strip(furnished));
    const q = "view=top&labels=0&snapshot=1";
    for (const style of ["plan", "ifc"]) {
      const withItems = await viewOf("test-furnished-view", `${q}&style=${style}`);
      const without = await viewOf("test-furnished-none", `${q}&style=${style}`);
      expect(near(withItems, furniture, 40), `${style} furniture`).toBeGreaterThan(near(without, furniture, 40) + 500);
      expect(near(withItems, sanitary, 40), `${style} sanitary`).toBeGreaterThan(near(without, sanitary, 40) + 500);
    }
  }, 120_000);

  it("hides furnishings with their storey and shows them with it", async () => {
    const two = await model("tests/fixtures/two-storey");
    const furnishedTwo = structuredClone(two);
    furnishedTwo.storeys.find((s) => s.id === "storey-ground")!.furnishings = [
      furnishing("table-ground", "table", pt(mm(2000), mm(2000))),
    ];
    await publish("test-furnished-two", furnishedTwo);
    await publish("test-furnished-two-none", strip(furnishedTwo));
    const q = "view=top&labels=0&snapshot=1&style=ifc";
    const hidden = `${q}&storeys=storey-first`;
    expect(
      samePixels(await viewOf("test-furnished-two", hidden), await viewOf("test-furnished-two-none", hidden)),
    ).toBe(true);
    const shown = `${q}&storeys=storey-ground`;
    const withTable = await viewOf("test-furnished-two", shown);
    const without = await viewOf("test-furnished-two-none", shown);
    expect(near(withTable, furniture, 40)).toBeGreaterThan(near(without, furniture, 40) + 500);
  }, 120_000);

  it("hides every furnishing with ?furnishings=0, in plan style and IFC style", async () => {
    const furnished = await model("models/examples/example-cottage/revisions/furnished");
    await publish("test-furniture-toggle", furnished);
    await publish("test-furniture-toggle-none", strip(furnished));
    for (const style of ["plan", "ifc"]) {
      const q = `view=top&labels=0&snapshot=1&storeys=storey-ground&style=${style}`;
      const shown = await viewOf("test-furniture-toggle", q);
      const hidden = await viewOf("test-furniture-toggle", `${q}&furnishings=0`);
      const bare = await viewOf("test-furniture-toggle-none", q);
      // Hiding furniture draws the same picture as a model that has none.
      expect(samePixels(hidden, bare), style).toBe(true);
      expect(near(shown, furniture, 40), `${style} furniture`).toBeGreaterThan(near(hidden, furniture, 40) + 500);
      expect(near(shown, sanitary, 40), `${style} sanitary`).toBeGreaterThan(near(hidden, sanitary, 40) + 500);
    }
  }, 120_000);

  it("hides furniture with the switch, and a storey change keeps it hidden", async () => {
    const two = await model("tests/fixtures/two-storey");
    const furnishedTwo = structuredClone(two);
    furnishedTwo.storeys.find((s) => s.id === "storey-ground")!.furnishings = [
      furnishing("table-ground", "table", pt(mm(2000), mm(2000))),
    ];
    furnishedTwo.storeys.find((s) => s.id === "storey-first")!.furnishings = [
      furnishing("chair-first", "chair", pt(mm(2000), mm(2000))),
    ];
    await publish("test-furniture-switch", furnishedTwo);
    await viewOf("test-furniture-switch", "view=top&labels=0&style=ifc&storeys=storey-ground&ground=0");
    expect(await page.isChecked("#furniture")).toBe(true);
    expect(near(await canvasPixels(), furniture, 40)).toBeGreaterThan(500);
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click("label:has(#furniture)");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(near(await canvasPixels(), furniture, 40)).toBeLessThan(50);
    // A floor change must not bring hidden furniture back.
    await selectStorey("storey-first");
    expect(near(await canvasPixels(), furniture, 40)).toBeLessThan(50);
    await selectStorey("storey-ground");
    expect(near(await canvasPixels(), furniture, 40)).toBeLessThan(50);
    // Showing furniture again restores it.
    const after = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click("label:has(#furniture)");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, after, { timeout: 60_000 });
    expect(near(await canvasPixels(), furniture, 40)).toBeGreaterThan(500);
  }, 180_000);

  it("frames a furnishing outside the walls instead of cropping it", async () => {
    const outlying = structuredClone(await model("models/examples/example-cottage"));
    outlying.storeys[0]!.furnishings = [furnishing("sofa-out", "sofa", pt(m(20), m(20)))];
    await publish("test-furnished-out", outlying);
    await publish("test-furnished-out-none", strip(outlying));
    const q = "view=top&labels=0&snapshot=1&style=ifc&ground=0";
    const withSofa = await viewOf("test-furnished-out", q);
    const without = await viewOf("test-furnished-out-none", q);
    expect(near(without, furniture, 40)).toBeLessThan(50);
    expect(near(withSofa, furniture, 40)).toBeGreaterThan(500);
  }, 120_000);
});

describe("stair readability presentation", () => {
  const green: [number, number, number] = [92, 138, 84]; // the IFC stair colour
  const darkCream: [number, number, number] = [209, 206, 198]; // the lit darker tread band

  it("shows the cream tread bands in plan, IFC style and snapshots alike", async () => {
    const m = await model("models/elmstead");
    await publish("test-stair-presentation", m);
    // A stair-less copy isolates the stair's own band pixels from shaded walls of the same tone.
    const noStair = structuredClone(m);
    for (const s of noStair.storeys) s.stairs = [];
    await publish("test-stair-noband", noStair);
    const q = "view=top&labels=0&storeys=storey-ground&streets=0";
    for (const style of ["plan", "plan&snapshot=1", "ifc"]) {
      const withStair = await viewOf("test-stair-presentation", `${q}&style=${style}`);
      const without = await viewOf("test-stair-noband", `${q}&style=${style}`);
      // The recolour replaces the base IFC green, and the stair adds darker tread bands.
      expect(near(withStair, green, 12)).toBeLessThan(50);
      expect(near(withStair, darkCream, 8) - near(without, darkCream, 8)).toBeGreaterThan(1000);
    }
  }, 120_000);
});

describe("ground presentation", () => {
  const ground: [number, number, number] = [102, 102, 102]; // STYLES.ground, sRGB

  it("shows a ground slab in the ground colour and not as concrete", async () => {
    const m = await model("models/examples/example-cottage");
    m.storeys = [m.storeys[0]!]; // the attic would cover the slab from above
    m.storeys[0]!.slabs[0]!.material = "ground";
    m.storeys[0]!.rooms = []; // expose the slab's fill in the plan-style floor
    await publish("test-ground-presentation", m);
    const plain = await model("models/examples/example-cottage");
    plain.storeys = [plain.storeys[0]!];
    plain.storeys[0]!.rooms = [];
    await publish("test-ground-concrete", plain);

    // The plan-style floor fill is unlit, so the ground colour is exact.
    const plan = await viewOf("test-ground-presentation", "view=top&labels=0&style=plan&ground=0");
    expect(near(plan, [102, 102, 102], 6)).toBeGreaterThan(1000);

    // In IFC style the slab top is lit, so compare the ground model against a concrete copy.
    const withGround = await viewOf("test-ground-presentation", "view=top&labels=0&style=ifc&ground=0");
    const concrete = await viewOf("test-ground-concrete", "view=top&labels=0&style=ifc&ground=0");
    expect(near(withGround, ground, 30)).toBeGreaterThan(near(concrete, ground, 30) + 1000);
  }, 120_000);
});

describe("paving presentation", () => {
  const planFill: [number, number, number] = [216, 210, 198]; // C.paving, sRGB
  const paving: [number, number, number] = [168, 161, 145]; // STYLES.paving, sRGB

  it("shows a paving slab in the paving colour and not as concrete", async () => {
    const m = await model("models/examples/example-cottage");
    m.storeys = [m.storeys[0]!]; // the attic would cover the slab from above
    m.storeys[0]!.slabs[0]!.material = "paving";
    m.storeys[0]!.rooms = []; // expose the slab's fill in the plan-style floor
    await publish("test-paving-presentation", m);
    const plain = await model("models/examples/example-cottage");
    plain.storeys = [plain.storeys[0]!];
    plain.storeys[0]!.rooms = [];
    await publish("test-paving-concrete", plain);

    // The plan-style floor fill is unlit, so the plan's paving colour is exact.
    const plan = await viewOf("test-paving-presentation", "view=top&labels=0&style=plan&ground=0");
    expect(near(plan, planFill, 6)).toBeGreaterThan(1000);

    // In IFC style the slab top is lit, so compare the paving model against a concrete copy.
    const withPaving = await viewOf("test-paving-presentation", "view=top&labels=0&style=ifc&ground=0");
    const concrete = await viewOf("test-paving-concrete", "view=top&labels=0&style=ifc&ground=0");
    expect(near(withPaving, paving, 30)).toBeGreaterThan(near(concrete, paving, 30) + 1000);
  }, 120_000);
});

describe("grass presentation", () => {
  const planFill: [number, number, number] = [168, 198, 140]; // C.grass, sRGB
  const grass: [number, number, number] = [130, 166, 89]; // STYLES.grass, sRGB

  it("shows a grass slab in the grass colour and not as concrete", async () => {
    const m = await model("models/examples/example-cottage");
    m.storeys = [m.storeys[0]!]; // the attic would cover the slab from above
    m.storeys[0]!.slabs[0]!.material = "grass";
    m.storeys[0]!.rooms = []; // expose the slab's fill in the plan-style floor
    await publish("test-grass-presentation", m);
    const plain = await model("models/examples/example-cottage");
    plain.storeys = [plain.storeys[0]!];
    plain.storeys[0]!.rooms = [];
    await publish("test-grass-concrete", plain);

    // The plan-style floor fill is unlit, so the plan's grass colour is exact.
    const plan = await viewOf("test-grass-presentation", "view=top&labels=0&style=plan&ground=0");
    expect(near(plan, planFill, 6)).toBeGreaterThan(1000);

    // In IFC style the slab top is lit, so compare the grass model against a concrete copy.
    const withGrass = await viewOf("test-grass-presentation", "view=top&labels=0&style=ifc&ground=0");
    const concrete = await viewOf("test-grass-concrete", "view=top&labels=0&style=ifc&ground=0");
    expect(near(withGrass, grass, 30)).toBeGreaterThan(near(concrete, grass, 30) + 1000);
  }, 120_000);
});

describe("soil presentation", () => {
  const planFill: [number, number, number] = [181, 157, 133]; // C.soil, sRGB
  const soil: [number, number, number] = [122, 97, 74]; // STYLES.soil, sRGB

  it("shows a soil slab in the soil colour and not as concrete", async () => {
    const m = await model("models/examples/example-cottage");
    m.storeys = [m.storeys[0]!]; // the attic would cover the slab from above
    m.storeys[0]!.slabs[0]!.material = "soil";
    m.storeys[0]!.rooms = []; // expose the slab's fill in the plan-style floor
    await publish("test-soil-presentation", m);
    const plain = await model("models/examples/example-cottage");
    plain.storeys = [plain.storeys[0]!];
    plain.storeys[0]!.rooms = [];
    await publish("test-soil-concrete", plain);

    // The plan-style floor fill is unlit, so the plan's soil colour is exact.
    const plan = await viewOf("test-soil-presentation", "view=top&labels=0&style=plan&ground=0");
    expect(near(plan, planFill, 6)).toBeGreaterThan(1000);

    // In IFC style the slab top is lit, so compare the soil model against a concrete copy.
    const withSoil = await viewOf("test-soil-presentation", "view=top&labels=0&style=ifc&ground=0");
    const concrete = await viewOf("test-soil-concrete", "view=top&labels=0&style=ifc&ground=0");
    expect(near(withSoil, soil, 30)).toBeGreaterThan(near(concrete, soil, 30) + 1000);
  }, 120_000);
});

describe("window sill presentation", () => {
  async function pair() {
    const withSills = await model("models/examples/example-cottage");
    withSills.storeys = [withSills.storeys[0]!]; // no attic over the walls, and no dormers
    withSills.storeys[0]!.dormers = [];
    await publish("test-sill-view", withSills);
    const without = structuredClone(withSills);
    for (const o of without.storeys[0]!.openings) if (o.kind === "window") o.externalSill = false;
    await publish("test-sill-none", without);
  }

  it("shows each board in 3D, in IFC style and in plan style", async () => {
    await pair();
    // A fixed south-west view: the boards stand out from the walls' faces and show their tops.
    for (const style of ["ifc", "plan"]) {
      const q = `view=sw&labels=0&snapshot=1&style=${style}`;
      const withSills = await viewOf("test-sill-view", q);
      const without = await viewOf("test-sill-none", q);
      expect(differingPixels(withSills, without), style).toBeGreaterThan(100);
      // In plan style every face of the board is the plan's charcoal (#2b2b2b), so there is more of it.
      if (style === "plan")
        expect(near(withSills, [43, 43, 43], 6)).toBeGreaterThan(near(without, [43, 43, 43], 6) + 50);
    }
  }, 120_000);

  it("hides a storey's boards with it", async () => {
    const m = await model("models/elmstead");
    await publish("test-sill-storeys", m);
    // The same building with the first floor's boards switched off.
    const bare = structuredClone(m);
    for (const o of bare.storeys.find((s) => s.id === "storey-first-floor")!.openings)
      if (o.kind === "window") o.externalSill = false;
    await publish("test-sill-storeys-bare", bare);
    const q = "view=sw&labels=0&snapshot=1&style=ifc&streets=0";
    const both = async (query: string) => {
      const first = await viewOf("test-sill-storeys", query); // one page: load them in turn
      return [first, await viewOf("test-sill-storeys-bare", query)] as const;
    };
    // Seen, the first floor's boards change the picture; with the first floor hidden they cannot.
    const [shown, shownBare] = await both(q);
    expect(differingPixels(shown, shownBare)).toBeGreaterThan(50);
    const [hidden, hiddenBare] = await both(`${q}&storeys=storey-ground`);
    expect(samePixels(hidden, hiddenBare)).toBe(true);
  }, 120_000);
});

describe("overlay textures", () => {
  /** Records each texture allocation's level-0 size before the viewer's scripts run. */
  const RECORD_TEXTURES = `
    window.__textures = [];
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const storage = proto.texStorage2D;
      if (storage) proto.texStorage2D = function (target, levels, format, w, h) { window.__textures.push([w, h]); return storage.apply(this, arguments); };
      const image = proto.texImage2D;
      proto.texImage2D = function () {
        const a = arguments;
        if (a[1] === 0) { const src = a.length >= 9 ? { width: a[3], height: a[4] } : a[5]; window.__textures.push([src?.videoWidth ?? src?.width ?? 0, src?.videoHeight ?? src?.height ?? 0]); }
        return image.apply(this, a);
      };
    }`;

  it("uploads no texture over 1024 × 1024 texels, whatever the storey's footprint", async () => {
    await publish("test-overlay-textures", await model("models/elmstead"));
    const p = await newViewerPage(browser!, VIEWPORT);
    try {
      await p.addInitScript(RECORD_TEXTURES);
      // Plan style with labels on, as the viewer opens: every overlay and label is drawn.
      await p.goto(`${server!.resolvedUrls!.local[0]!}?model=test-overlay-textures&view=top`);
      await p.waitForFunction("window.__elmsteadReady || window.__elmsteadError", null, { timeout: 60_000 });
      expect(await p.evaluate("window.__elmsteadError")).toBeUndefined();
      const sizes = (await p.evaluate("window.__textures")) as [number, number][];
      expect(sizes.length).toBeGreaterThan(0);
      const largest = sizes.reduce((a, s) => (s[0] * s[1] > a[0] * a[1] ? s : a));
      expect(largest[0] * largest[1], `largest texture ${largest[0]}×${largest[1]}`).toBeLessThanOrEqual(1024 * 1024);
    } finally {
      await p.close();
    }
  }, 120_000);
});

describe("chimney presentation", () => {
  // STYLES.chimney, the IFC colour, as sRGB bytes.
  const chimney: [number, number, number] = [145, 92, 82];
  const strip = (src: typeof chimneyFixture) => {
    const bare = structuredClone(src);
    for (const s of bare.storeys) s.chimneys = [];
    return bare;
  };

  it("shows chimneys in 3D and plan style, and hides them with their storey", async () => {
    const m = structuredClone(chimneyFixture);
    await publish("test-chimney-view", m);
    await publish("test-chimney-none", strip(m));
    // A fixed camera keeps both pictures at the same scale.
    const q = "view=sw&labels=0&camera=-8,8,8,3,4,-2";
    for (const style of ["plan", "ifc"]) {
      const withChimney = await viewOf("test-chimney-view", `${q}&snapshot=1&style=${style}`);
      const without = await viewOf("test-chimney-none", `${q}&snapshot=1&style=${style}`);
      expect(near(withChimney, chimney, 70), style).toBeGreaterThan(near(without, chimney, 70) + 500);
    }
    // Hiding the upper storey hides the stack with it: the same model shows far fewer chimney pixels.
    const groundOnly = `${q}&snapshot=1&style=ifc&storeys=storey-ground`;
    const shown = near(await viewOf("test-chimney-view", `${q}&snapshot=1&style=ifc`), chimney, 70);
    const hidden = near(await viewOf("test-chimney-view", groundOnly), chimney, 70);
    expect(hidden).toBeLessThan(shown - 500);
  }, 120_000);
});

describe("canopy presentation", () => {
  // STYLES.canopy, the IFC colour, as sRGB bytes.
  const canopy: [number, number, number] = [41, 64, 48];
  const strip = (src: typeof canopyFixture) => {
    const bare = structuredClone(src);
    for (const s of bare.storeys) s.canopies = [];
    return bare;
  };

  it("shows canopies in 3D and plan style, and hides them with their storey", async () => {
    const m = structuredClone(canopyFixture);
    await publish("test-canopy-view", m);
    await publish("test-canopy-none", strip(m));
    // Plan style lights unpatched kinds and paints wall tops charcoal, so a distance window around
    // the dark green cannot tell hood from wall top. The hood is the only green-dominant surface in
    // this fixture (charcoal is neutral, everything else warm), in either style and under any light.
    const hoodPixels = (r: Awaited<ReturnType<typeof viewOf>>) => {
      let n = 0;
      for (let i = 0; i < r.data.length; i += 4)
        if (r.data[i + 1]! > r.data[i]! + 8 && r.data[i + 1]! > r.data[i + 2]! + 4 && r.data[i + 1]! > 20) n++;
      return n;
    };
    // A fixed camera keeps both pictures at the same scale; the hoods face south and west.
    const q = "view=sw&labels=0&camera=-6,5,-6,3,1.5,2.5";
    for (const style of ["plan", "ifc"]) {
      const withCanopy = await viewOf("test-canopy-view", `${q}&snapshot=1&style=${style}`);
      const without = await viewOf("test-canopy-none", `${q}&snapshot=1&style=${style}`);
      expect(hoodPixels(withCanopy), style).toBeGreaterThan(hoodPixels(without) + 300);
    }
    // A second storey above, so an explicit selection can hide the hoods' storey alone.
    const two = structuredClone(canopyFixture);
    const upper = rectWalls("wall-upper", pt(mm(0), mm(0)), mm(6000), mm(5000), {
      thickness: mm(200),
      height: mm(2400),
    });
    two.storeys.push({
      id: "storey-upper",
      name: "Upper floor",
      elevation: mm(2700),
      walls: [upper.south, upper.east, upper.north, upper.west],
      openings: [],
      slabs: [],
      rooms: [],
    });
    await publish("test-canopy-two", two);
    const shown = hoodPixels(await viewOf("test-canopy-two", `${q}&snapshot=1&style=ifc&storeys=storey-ground`));
    const hidden = hoodPixels(await viewOf("test-canopy-two", `${q}&snapshot=1&style=ifc&storeys=storey-upper`));
    expect(hidden).toBeLessThan(shown - 300);
  }, 120_000);

  it("leaves canopies drawn whichever roofs the selection draws", async () => {
    await publish("test-canopy-roof", structuredClone(everyKind));
    // The every-kind hood faces east, so look from the south-east; its roof is the attic's.
    const q = "view=se&labels=0&snapshot=1&style=ifc";
    for (const roof of [0, 1]) {
      const pixels = near(await viewOf("test-canopy-roof", `${q}&roof=${roof}`), canopy, 70);
      expect(pixels, `roof=${roof}`).toBeGreaterThan(300);
    }
  }, 120_000);
});

describe("surround presentation", () => {
  // The band is the only green-dominant surface in this fixture (charcoal is neutral, everything
  // else warm), in either style and under any light; plan style lights unpatched kinds, so a
  // distance window around the IFC colour would not separate it from the wall tops.
  const bandPixels = (r: Awaited<ReturnType<typeof viewOf>>) => {
    let n = 0;
    for (let i = 0; i < r.data.length; i += 4)
      if (r.data[i + 1]! > r.data[i]! + 8 && r.data[i + 1]! > r.data[i + 2]! + 4 && r.data[i + 1]! > 20) n++;
    return n;
  };

  it("shows surrounds in 3D and plan style, and hides them with their storey", async () => {
    const m = structuredClone(surroundFixture);
    await publish("test-surround-view", m);
    const bare = structuredClone(m);
    for (const s of bare.storeys) s.surrounds = [];
    await publish("test-surround-none", bare);
    // A fixed camera keeps both pictures at the same scale; the bands face south and west.
    const q = "view=sw&labels=0&camera=-6,5,-6,3,1.5,2.5";
    for (const style of ["plan", "ifc"]) {
      const withBand = await viewOf("test-surround-view", `${q}&snapshot=1&style=${style}`);
      const without = await viewOf("test-surround-none", `${q}&snapshot=1&style=${style}`);
      expect(bandPixels(withBand), style).toBeGreaterThan(bandPixels(without) + 300);
    }
    // A second storey above, so an explicit selection can hide the bands' storey alone.
    const two = structuredClone(surroundFixture);
    const upper = rectWalls("wall-upper", pt(mm(0), mm(0)), mm(6000), mm(5000), {
      thickness: mm(200),
      height: mm(2400),
    });
    two.storeys.push({
      id: "storey-upper",
      name: "Upper floor",
      elevation: mm(2700),
      walls: [upper.south, upper.east, upper.north, upper.west],
      openings: [],
      slabs: [],
      rooms: [],
    });
    await publish("test-surround-two", two);
    const shown = bandPixels(await viewOf("test-surround-two", `${q}&snapshot=1&style=ifc&storeys=storey-ground`));
    const hidden = bandPixels(await viewOf("test-surround-two", `${q}&snapshot=1&style=ifc&storeys=storey-upper`));
    expect(hidden).toBeLessThan(shown - 300);
  }, 120_000);
});
