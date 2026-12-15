import { describe, expect, it } from "vitest";
import {
  annotationVisibility,
  drawnRoofs,
  lowestShownElevation,
  notchToReveal,
  parseStoreysParam,
  roofChangeOf,
  storeySelector,
  furnishingIds,
  isStoreyPrefix,
  labelledStoreys,
  neighbourNotch,
  ROOF_NOTCH,
  roofsShown,
  storeysLowestFirst,
  storeySectionTop,
  storeyTop,
  roofPartIds,
  ROOF_PARTS,
  roofTop,
  unitIndex,
  unitShown,
} from "../src/frontend/lib/storeys.js";
import { mm, pt, wall, deg, dormer as makeDormer, roofPlane } from "../src/backend/model/index.js";
import { dormerTop, dormerWallTop } from "../src/shared/geometry/dormer.js";
import everyKind from "./fixtures/every-kind.js";
import { STOREY_COLLECTIONS, type StoreyCollection } from "../src/shared/schema/kinds.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

describe("storeysLowestFirst", () => {
  it("orders by elevation without mutating the model's order", () => {
    const storeys = [
      { id: "first", elevation: 3000 },
      { id: "ground", elevation: 0 },
      { id: "attic", elevation: 6000 },
    ];
    const model = { storeys };
    expect(storeysLowestFirst(model).map((s) => s.id)).toEqual(["ground", "first", "attic"]);
    expect(model.storeys.map((s) => s.id)).toEqual(["first", "ground", "attic"]);
  });
});

describe("isStoreyPrefix", () => {
  const ordered = [{ id: "ground" }, { id: "first" }, { id: "attic" }];

  it("accepts every storey up to one floor", () => {
    expect(isStoreyPrefix(["ground"], ordered)).toBe(true);
    expect(isStoreyPrefix(["ground", "first"], ordered)).toBe(true);
    expect(isStoreyPrefix(["ground", "first", "attic"], ordered)).toBe(true);
  });

  it("is false for a gap", () => {
    expect(isStoreyPrefix(["ground", "attic"], ordered)).toBe(false);
    expect(isStoreyPrefix(["first"], ordered)).toBe(false);
  });

  it("ignores the order of the ids", () => {
    expect(isStoreyPrefix(["first", "ground"], ordered)).toBe(true);
  });
});

describe("storeyTop", () => {
  const storey = (over: Partial<Storey>): Storey =>
    ({ elevation: 0, walls: [], openings: [], slabs: [], ...over }) as Storey;

  it("is the tallest wall top above the elevation", () => {
    const s = storey({
      walls: [wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { thickness: mm(200), height: mm(2400) })],
    });
    expect(storeyTop(s, new Map())).toBe(2.4);
  });

  it("is topped by openings, slabs, railings and the storey a stair climbs to", () => {
    const above = storey({ elevation: mm(3000) });
    const byId = new Map([["first", above]]);
    expect(storeyTop(storey({ openings: [{ sillHeight: 900, height: 1200 } as never] }), byId)).toBe(2.1);
    expect(storeyTop(storey({ slabs: [{ elevationOffset: 2500 } as never] }), byId)).toBe(2.5);
    expect(storeyTop(storey({ railings: [{ height: 1000, startBase: 200 } as never] }), byId)).toBe(1.2);
    expect(storeyTop(storey({ stairs: [{ toStoreyId: "first" } as never] }), byId)).toBe(3);
  });

  it("takes the maximum across every kind and the elevation", () => {
    const above = storey({ elevation: mm(4000) });
    const byId = new Map([["attic", above]]);
    const s = storey({
      elevation: mm(1000),
      walls: [wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { thickness: mm(200), height: mm(2400) })],
      openings: [{ sillHeight: 900, height: 1200 } as never],
      slabs: [{ elevationOffset: 2500 } as never],
      stairs: [{ toStoreyId: "attic" } as never],
    });
    expect(storeyTop(s, byId)).toBe(4);
  });
});

describe("storeySectionTop", () => {
  const storey = (over: Partial<Storey>): Storey =>
    ({ elevation: 0, walls: [], openings: [], slabs: [], ...over }) as Storey;

  it("leaves a downpipe out, so a pipe that runs past the storey cannot lift the section plane", () => {
    const s = storey({
      walls: [wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { thickness: mm(200), height: mm(2400) })],
      downpipes: [{ top: 6000, bottom: -1000 } as never],
    });
    const above = storey({ elevation: mm(3000) });
    const byId = new Map([["first", above]]);
    expect(storeyTop(s, byId)).toBe(6); // the pipe still counts in the storey's top
    expect(storeySectionTop(s, byId)).toBe(2.4); // but not in the section plane's
  });

  it("counts a stack on the topmost storey, so its top is not cut off at the roof", () => {
    const s = storey({
      walls: [wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { thickness: mm(200), height: mm(2400) })],
      chimneys: [
        {
          start: { x: 0, y: 0 },
          end: { x: 1000, y: 0 },
          thickness: 600,
          bottom: mm(0),
          top: mm(5000),
          justification: "left",
        } as never,
      ],
    });
    expect(storeySectionTop(s, new Map())).toBe(5); // nothing above to hide, so the plane clears it
    const above = storey({ elevation: mm(3000) });
    expect(storeySectionTop(s, new Map([["attic", above]]))).toBe(2.4); // a lower floor's plane does not
  });
});

describe("drawnRoofs", () => {
  // Three storeys, with a roof on the ground (an outrigger's) and on the top floor.
  const roofed = { roofs: [{ id: "r", planes: [] }] } as unknown as Partial<Storey>;
  const model = {
    storeys: [
      { id: "ground", elevation: 0, ...roofed },
      { id: "first", elevation: 3000 },
      { id: "top", elevation: 6000, ...roofed },
    ] as unknown as Storey[],
  };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);

  it("draws the top roof only on the Roof notch", () => {
    expect([...drawnRoofs(model, upTo(["ground", "first", "top"]), false)]).toEqual(["ground"]);
    expect([...drawnRoofs(model, upTo(["ground", "first", "top"]), true)]).toEqual(["ground", "top"]);
  });

  it("draws a lower storey's roof once a storey above it is shown", () => {
    expect([...drawnRoofs(model, upTo(["ground"]), false)]).toEqual([]);
    expect([...drawnRoofs(model, upTo(["ground", "first"]), false)]).toEqual(["ground"]);
  });

  it("draws the roof of every shown storey on the Roof notch, whatever lies above it", () => {
    expect([...drawnRoofs(model, upTo(["ground"]), true)]).toEqual(["ground"]);
  });

  it("never draws the roof of a hidden storey", () => {
    expect([...drawnRoofs(model, upTo(["first"]), true)]).toEqual([]);
  });
});

describe("roof units", () => {
  const model = {
    storeys: [
      {
        id: "ground",
        elevation: 0,
        walls: [],
        openings: [],
        slabs: [],
        rooms: [],
        roofs: [{ id: "roof-out", planes: [{ id: "roof-out-plane" }] }],
      },
      { id: "first", elevation: 3000, walls: [], openings: [], slabs: [], rooms: [] },
    ] as unknown as Storey[],
  };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);

  it("keys a roof plane by its storey's roofs and every other element by its storey", () => {
    const units = unitIndex(
      model,
      new Map([
        ["roof-out-plane", "ground"],
        ["wall-a", "ground"],
      ]),
    );
    expect([units.get("roof-out-plane"), units.get("wall-a")]).toEqual(["roof:ground", "ground"]);
  });

  it("puts a roof window in its storey's roof unit, with the planes", () => {
    const withWindow = {
      storeys: model.storeys.map((s) =>
        s.id === "ground"
          ? {
              ...s,
              openings: [
                ...s.openings,
                {
                  kind: "roofWindow",
                  id: "roof-window-a",
                  roofPlaneId: "roof-out-plane",
                } as Storey["openings"][number],
              ],
            }
          : s,
      ),
    };
    expect([...roofPartIds(withWindow)].sort()).toEqual([...roofPartIds(model), "roof-window-a"].sort());
    const units = unitIndex(withWindow, new Map([["roof-window-a", "ground"]]));
    expect(units.get("roof-window-a")).toBe("roof:ground");
  });

  it("keeps a dormer id in the roof unit for Diff and fly-to, and its walls in the storey's height", () => {
    const plane = roofPlane(
      "roof-out-plane",
      [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(6000)), pt(mm(0), mm(6000))],
      {
        eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
        eavesHeight: mm(2500),
        pitch: deg(35),
        thickness: mm(200),
      },
    );
    const d = makeDormer(
      "dormer-a",
      plane,
      { alongEaves: mm(1200), upSlope: mm(1000) },
      {
        width: mm(1500),
        depth: mm(1500),
        frontHeight: mm(2500),
        wallThickness: mm(100),
        roofThickness: mm(150),
      },
      { kind: "shed", pitch: deg(15) },
      { width: mm(900), height: mm(1000), sillHeight: mm(300) },
    );
    const withDormer = {
      storeys: model.storeys.map((s) =>
        s.id === "ground" ? { ...s, roofs: [{ id: "roof-out", planes: [plane] }], dormers: [d] } : s,
      ),
    } as unknown as { storeys: Storey[] };
    expect(roofPartIds(withDormer).has("dormer-a")).toBe(true);
    const units = unitIndex(withDormer, new Map([["dormer-a", "ground"]]));
    expect(units.get("dormer-a")).toBe("roof:ground");
    expect(roofTop(withDormer.storeys[0]!)).toBeCloseTo((dormerTop(d, plane) + 0) / 1000, 6);
    // The walls and window are storey elements, so the storey's height reaches the dormer's wall
    // top, not the roof slab's.
    expect(storeyTop(withDormer.storeys[0]!, new Map())).toBeCloseTo((dormerWallTop(d, plane) + 0) / 1000, 6);
  });

  it("shows a storey's roofs by the roof rule, and a storey by the selection", () => {
    expect(unitShown(model, "roof:ground", upTo(["ground"]), false)).toBe(false);
    expect(unitShown(model, "roof:ground", upTo(["ground", "first"]), false)).toBe(true);
    expect(unitShown(model, "ground", upTo(["ground"]), false)).toBe(true);
    // A storey whose roofs were all removed still follows the rule, so their ghosts do too.
    expect(roofsShown(model, "first", upTo(["ground", "first"]), true)).toBe(true);
  });
});

describe("furnishingIds", () => {
  it("collects every storey's furnishings, and nothing else", () => {
    const model = {
      storeys: [
        { id: "ground", furnishings: [{ id: "sofa-a" }, { id: "bath-a" }] },
        { id: "first" },
        { id: "attic", furnishings: [{ id: "chair-a" }] },
      ],
    };
    expect([...furnishingIds(model)].sort()).toEqual(["bath-a", "chair-a", "sofa-a"]);
  });
});

describe("labelledStoreys", () => {
  const model = {
    storeys: [
      { id: "ground", elevation: 0 },
      { id: "first", elevation: 3000 },
      { id: "attic", elevation: 6000 },
    ],
  };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);

  it("labels only the topmost storey when every storey is shown", () => {
    expect([...labelledStoreys(model, upTo(["ground", "first", "attic"]))]).toEqual(["attic"]);
  });

  it("labels the floor a cumulative selection stops at", () => {
    expect([...labelledStoreys(model, upTo(["ground", "first"]))]).toEqual(["first"]);
    expect([...labelledStoreys(model, upTo(["ground"]))]).toEqual(["ground"]);
  });

  it("labels storeys that share the highest elevation", () => {
    const tiered = {
      storeys: [
        { id: "ground", elevation: 0 },
        { id: "east", elevation: 3000 },
        { id: "west", elevation: 3000 },
      ],
    };
    expect([...labelledStoreys(tiered, upTo(["ground", "east", "west"]))]).toEqual(["east", "west"]);
  });

  it("labels nothing when nothing is shown", () => {
    expect(labelledStoreys(model, () => false).size).toBe(0);
  });
});

describe("neighbourNotch", () => {
  const roofed = { roofs: [{ id: "r", planes: [] }] } as unknown as Partial<Storey>;
  const storeys = [
    { id: "ground", elevation: 0 },
    { id: "first", elevation: 3000 },
    { id: "top", elevation: 6000, ...roofed },
  ] as unknown as Storey[];
  const roofedModel = { storeys };
  const bare = { storeys: storeys.map((s) => ({ ...s, roofs: undefined })) as Storey[] };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);
  const all = upTo(["ground", "first", "top"]);

  it("steps through the storeys from the highest shown one, lowest first", () => {
    expect(neighbourNotch(roofedModel, -1, false, all)).toBe("first");
    expect(neighbourNotch(roofedModel, 1, false, upTo(["ground"]))).toBe("first");
    expect(neighbourNotch(roofedModel, -1, false, upTo(["ground", "first"]))).toBe("ground");
  });

  it("puts the Roof notch above the topmost storey of a roofed model", () => {
    expect(neighbourNotch(roofedModel, 1, false, all)).toBe(ROOF_NOTCH);
  });

  it("steps from the Roof notch to the topmost storey, and no higher", () => {
    expect(neighbourNotch(roofedModel, -1, true, all)).toBe("top");
    expect(neighbourNotch(roofedModel, 1, true, all)).toBeUndefined();
  });

  it("has no Roof notch in a model with no roofs, and ignores a roof choice there", () => {
    expect(neighbourNotch(bare, 1, false, all)).toBeUndefined();
    expect(neighbourNotch(bare, 1, true, all)).toBeUndefined();
    expect(neighbourNotch(bare, -1, true, all)).toBe("first");
  });

  it("stops at both ends rather than wrapping", () => {
    expect(neighbourNotch(roofedModel, -1, false, upTo(["ground"]))).toBeUndefined();
  });

  it("steps a custom selection from its highest storey", () => {
    expect(neighbourNotch(roofedModel, 1, false, upTo(["ground", "top"]))).toBe(ROOF_NOTCH);
    expect(neighbourNotch(roofedModel, -1, false, upTo(["ground", "top"]))).toBe("first");
    expect(neighbourNotch(roofedModel, 1, false, upTo(["ground", "first"]))).toBe("top");
  });

  it("has nowhere to step when no storey is shown", () => {
    expect(neighbourNotch(roofedModel, 1, false, upTo([]))).toBeUndefined();
    expect(neighbourNotch({ storeys: [] }, 1, false, all)).toBeUndefined();
  });
});

describe("annotationVisibility", () => {
  // A roofed ground floor (an outrigger's roof), a bare first floor and a roofed top floor.
  const roofed = { roofs: [{ id: "r", planes: [] }] } as unknown as Partial<Storey>;
  const model = {
    storeys: [
      { id: "ground", elevation: 0, ...roofed },
      { id: "first", elevation: 3000 },
      { id: "top", elevation: 6000, ...roofed },
    ] as unknown as Storey[],
  };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);
  const all = upTo(["ground", "first", "top"]);
  const of = (isShown: (id: string) => boolean, roofNotch = false, walking = false) =>
    Object.fromEntries(annotationVisibility(model, isShown, roofNotch, walking));

  it("draws only the topmost shown storey's annotations", () => {
    expect(of(all)).toEqual({
      ground: { drawings: false, text: false },
      first: { drawings: false, text: false },
      top: { drawings: true, text: true },
    });
    expect(of(upTo(["ground", "first"])).first).toEqual({ drawings: true, text: true });
  });

  it("hides the text but keeps the dimensions under the roof on the Roof notch", () => {
    expect(of(all, true).top).toEqual({ drawings: true, text: false });
  });

  it("hides a roofed storey's text once a storey above it is shown, and not before", () => {
    // The outrigger's roof is drawn under the first floor, so the ground floor's text hides; ground alone shows it.
    expect(of(upTo(["ground", "first"])).ground).toEqual({ drawings: false, text: false });
    expect(of(upTo(["ground"])).ground).toEqual({ drawings: true, text: true });
  });

  it("leaves a storey with no roof alone, whatever the notch", () => {
    expect(of(upTo(["ground", "first"]), true).first).toEqual({ drawings: true, text: true });
  });

  it("hides every storey's text, and only the text, while walking", () => {
    const walking = of(all, false, true);
    expect(walking.top).toEqual({ drawings: true, text: false });
    expect(Object.values(walking).every((v) => !v.text)).toBe(true);
  });

  it("draws nothing for a hidden storey", () => {
    expect(of(upTo(["first"])).top).toEqual({ drawings: false, text: false });
  });
});

describe("parseStoreysParam", () => {
  const model = { storeys: [{ id: "ground" }, { id: "first" }, { id: "top" }] };

  it("shows every storey when there is no parameter or no model", () => {
    expect(parseStoreysParam(null, model)).toEqual({ shown: null, note: "" });
    expect(parseStoreysParam("", model)).toEqual({ shown: null, note: "" });
    expect(parseStoreysParam("ground", null)).toEqual({ shown: null, note: "" });
  });

  it("keeps the ids the model has, in the URL's order, trimmed", () => {
    expect(parseStoreysParam("ground, first", model)).toEqual({ shown: ["ground", "first"], note: "" });
    expect(parseStoreysParam("first,ground,,", model).shown).toEqual(["first", "ground"]);
  });

  it("notes each unknown id, and still shows the known ones", () => {
    expect(parseStoreysParam("ground,nope", model)).toEqual({
      shown: ["ground"],
      note: ' · no storey "nope", showing all',
    });
  });

  it("falls back to every storey when none is known, and says so", () => {
    expect(parseStoreysParam("a,b", model)).toEqual({ shown: null, note: ' · no storey "a", "b", showing all' });
  });
});

describe("storeySelector", () => {
  const roofed = { roofs: [{ id: "r", planes: [] }] } as unknown as Partial<Storey>;
  const storeys = [
    { id: "top", name: "Top", elevation: 6000, ...roofed },
    { id: "ground", name: "Ground", elevation: 0 },
    { id: "first", name: "First", elevation: 3000 },
  ] as unknown as Storey[];
  const roofedModel = { storeys };
  const bare = { storeys: storeys.map((s) => ({ ...s, roofs: undefined })) as Storey[] };

  it("has a notch per storey, lowest first, and the Roof notch above them for a roofed model", () => {
    expect(storeySelector(roofedModel, null, false).options).toEqual([
      { value: "ground", text: "Ground" },
      { value: "first", text: "First" },
      { value: "top", text: "Top" },
      { value: ROOF_NOTCH, text: "Roof" },
    ]);
    expect(storeySelector(bare, null, false).options.map((o) => o.value)).toEqual(["ground", "first", "top"]);
  });

  it("points at the topmost storey when all are shown, and at the Roof notch when it is chosen", () => {
    expect(storeySelector(roofedModel, null, false)).toMatchObject({ index: 2, custom: false, disabled: false });
    expect(storeySelector(roofedModel, null, true)).toMatchObject({ index: 3, custom: false });
    // A model with no roofs has no Roof notch to point at.
    expect(storeySelector(bare, null, true).index).toBe(2);
  });

  it("points at the highest shown storey of a floor's prefix", () => {
    expect(storeySelector(roofedModel, ["ground", "first"], false)).toMatchObject({ index: 1, custom: false });
  });

  it("reads a set no floor describes as custom, pointing at its highest storey", () => {
    expect(storeySelector(roofedModel, ["first"], false)).toMatchObject({ index: 1, custom: true });
    expect(storeySelector(roofedModel, ["ground", "top"], false)).toMatchObject({ index: 2, custom: true });
  });

  it("reads any list with the Roof notch's roofs as custom", () => {
    expect(storeySelector(roofedModel, ["ground", "first", "top"], true)).toMatchObject({ index: 2, custom: true });
    expect(storeySelector(bare, ["ground", "first", "top"], true).custom).toBe(false);
  });

  it("is disabled for a single notch and without a model", () => {
    const one = { storeys: [storeys[1]!] };
    expect(storeySelector(one, null, false)).toMatchObject({ disabled: true, custom: false, index: 0 });
    expect(storeySelector(null, null, false)).toEqual({ options: [], disabled: true, index: 0, custom: false });
    // A single roofed storey has two notches, so it can choose.
    expect(storeySelector({ storeys: [storeys[0]!] }, null, false).disabled).toBe(false);
  });
});

describe("lowestShownElevation", () => {
  const model = {
    storeys: [
      { id: "basement", elevation: -2500 },
      { id: "ground", elevation: 0 },
      { id: "first", elevation: 3000 },
    ],
  };

  it("is the lowest shown storey's elevation", () => {
    expect(lowestShownElevation(model, (id) => id !== "basement")).toBe(0);
    expect(lowestShownElevation(model, (id) => id === "first")).toBe(3000);
  });

  it("falls back to the lowest storey when none is shown", () => {
    expect(lowestShownElevation(model, () => false)).toBe(-2500);
  });
});

describe("roofChangeOf and notchToReveal", () => {
  const withRoofWindow = {
    storeys: [
      {
        id: "ground",
        elevation: 0,
        openings: [{ id: "rw", kind: "roofWindow" }],
        roofs: [{ id: "roof-a", planes: [{ id: "roof-a-front" }, { id: "roof-a-rear" }] }],
      },
      { id: "first", elevation: 3000, openings: [] },
    ],
  } as unknown as { storeys: Storey[] };
  const upTo = (ids: string[]) => (id: string) => ids.includes(id);

  it("tags a roof by its planes, and anything else by itself", () => {
    expect(roofChangeOf(withRoofWindow, "roof-a")).toEqual({ roofChange: true, tags: ["roof-a-front", "roof-a-rear"] });
    expect(roofChangeOf(withRoofWindow, "wall-x")).toEqual({ roofChange: false, tags: ["wall-x"] });
    expect(roofChangeOf(undefined, "roof-a")).toEqual({ roofChange: false, tags: ["roof-a"] });
  });

  it("counts a roof's plane and a roof window as roof changes", () => {
    expect(roofChangeOf(withRoofWindow, "roof-a-rear").roofChange).toBe(true);
    expect(roofChangeOf(withRoofWindow, "rw").roofChange).toBe(true);
  });

  it("chooses the Roof notch for a hidden roof, and nothing for one already drawn", () => {
    const all = upTo(["ground", "first"]);
    expect(notchToReveal(withRoofWindow, "ground", true, all, false)).toBe(undefined); // a storey above is shown
    expect(notchToReveal(withRoofWindow, "ground", true, upTo(["ground"]), false)).toBe(ROOF_NOTCH);
    expect(notchToReveal(withRoofWindow, "ground", true, upTo(["ground"]), true)).toBe(undefined);
  });

  it("chooses a hidden storey for any change, and nothing for a visible one", () => {
    expect(notchToReveal(withRoofWindow, "first", false, upTo(["ground"]), false)).toBe("first");
    expect(notchToReveal(withRoofWindow, "ground", false, upTo(["ground"]), false)).toBe(undefined);
    expect(notchToReveal(null, "first", true, upTo(["ground"]), false)).toBe("first");
  });

  it("chooses the storey, not a Roof notch, for a removed roof in a model that has no roofs", () => {
    const bare = {
      storeys: [
        { id: "ground", elevation: 0 },
        { id: "first", elevation: 3000 },
      ],
    } as unknown as {
      storeys: Storey[];
    };
    expect(notchToReveal(bare, "first", true, upTo(["ground"]), false)).toBe("first");
    expect(notchToReveal(bare, "ground", true, upTo(["ground"]), false)).toBe(undefined);
  });
});

describe("ROOF_PARTS", () => {
  const fixture = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(everyKind)));

  it("are every roof plane, roof window and dormer of the one-of-every-kind fixture", () => {
    const m = fixture();
    const expected = m.storeys.flatMap((s) => [
      ...(s.roofs ?? []).flatMap((r) => r.planes.map((p) => p.id)),
      ...s.openings.filter((o) => o.kind === "roofWindow").map((o) => o.id),
      ...(s.dormers ?? []).map((d) => d.id),
    ]);
    expect(expected.length).toBeGreaterThanOrEqual(3);
    expect([...roofPartIds(m)].sort()).toEqual(expected.sort());
  });

  it.each(STOREY_COLLECTIONS)("%s alone gives its row's roof parts", (collection) => {
    const m = fixture();
    for (const s of m.storeys)
      for (const other of STOREY_COLLECTIONS) if (other !== collection) (s as Record<string, unknown>)[other] = [];
    const row: (typeof ROOF_PARTS)[StoreyCollection] = ROOF_PARTS[collection];
    const ids = typeof row === "function" ? m.storeys.flatMap(row) : [];
    expect([...roofPartIds(m)].sort()).toEqual([...ids].sort());
    if (typeof row === "function") expect(ids.length, `${collection} has roof parts`).toBeGreaterThan(0);
  });
});
