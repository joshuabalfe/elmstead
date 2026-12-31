/**
 * diffModels: what a revision added, removed and changed, with openings following their wall and
 * component, roof windows and dormers their roof, furnishings, and coverage of every storey kind
 * (pinned against the every-kind fixture).
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import rearExtension from "../models/examples/example-cottage/revisions/rear-extension.js";
import everyKind from "./fixtures/every-kind.js";
import twoStorey from "./fixtures/two-storey/index.js";
import { diffModels, type ModelDiff } from "../src/shared/diff/index.js";
import {
  addComponents,
  addTo,
  door,
  furnishing,
  mm,
  pt,
  recess,
  remove,
  replace,
  revise,
  update,
  wall,
  windowComponent,
} from "../src/backend/model/index.js";
import { idNodes, type IdNode } from "../src/shared/schema/ids.js";
import { hostOf, type HostPart } from "../src/shared/schema/kinds.js";
import { dormerCottage, roofWindowCottage } from "./support/roof.js";
import {
  BuildingModelSchema,
  type BuildingModel,
  type Canopy,
  type Door,
  type Recess,
  type Surround,
  type Wall,
  type Window,
} from "../src/shared/schema/schema.js";

const model = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const base = () => model(cottage);
const ground = (m: BuildingModel) => m.storeys[0]!;
const wallOf = (m: BuildingModel, id: string) => ground(m).walls.find((w) => w.id === id)!;
const openingOf = (m: BuildingModel, id: string) => ground(m).openings.find((o) => o.id === id)!;
/** `w` with its end moved `by` mm further along its own (axis-aligned) line, or sooner when `by` is negative. */
const lengthened = (w: Wall, by: number): Wall => ({
  ...w,
  end: {
    x: mm(w.end.x + Math.sign(w.end.x - w.start.x) * by),
    y: mm(w.end.y + Math.sign(w.end.y - w.start.y) * by),
  },
});
const ids = (d: ModelDiff) => ({
  added: d.added.map((e) => e.id),
  removed: d.removed.map((e) => e.id),
  changed: d.changed.map((e) => e.id),
});

describe("diffModels", () => {
  it("lists nothing for a revision with no edits", () => {
    expect(diffModels(base(), model(revise(base(), [])))).toEqual({ added: [], removed: [], changed: [] });
  });

  it("finds the example rear extension's changes, each in its model's order", () => {
    expect(ids(diffModels(base(), model(rearExtension)))).toEqual({
      added: [
        "wall-lean-to-east",
        "wall-lean-to-north",
        "wall-lean-to-west",
        "doorway-lean-to",
        "slab-lean-to",
        "room-lean-to",
      ],
      removed: ["wall-living-kitchen", "window-kitchen", "room-kitchen"],
      changed: [
        "wall-bedroom-bathroom",
        "door-bedroom",
        "door-bathroom",
        "window-living",
        "room-living",
        "room-bedroom",
        "room-bathroom",
      ],
    });
  });

  it("gives each entry its kind and storey, a removed one the base storey it was on", () => {
    const d = diffModels(base(), model(rearExtension));
    expect(d.added[0]).toEqual({ id: "wall-lean-to-east", kind: "wall", storey: "storey-ground" });
    expect(d.removed.find((e) => e.id === "window-kitchen")).toEqual({
      id: "window-kitchen",
      kind: "window",
      storey: "storey-ground",
    });
    expect(d.changed.find((e) => e.id === "room-living")).toEqual({
      id: "room-living",
      kind: "room",
      storey: "storey-ground",
    });
  });

  it("reports a renamed element as removed and added", () => {
    const b = base();
    const kitchen = openingOf(b, "window-kitchen") as Window;
    const d = diffModels(
      b,
      model(
        revise(b, [
          remove("window-kitchen"),
          addTo("storey-ground", { openings: [{ ...kitchen, id: "window-kitchen-new" }] }),
        ]),
      ),
    );
    expect(ids(d)).toEqual({ added: ["window-kitchen-new"], removed: ["window-kitchen"], changed: [] });
  });

  it("counts an element moved to another storey as changed", () => {
    const b = model(twoStorey);
    const slab = b.storeys[1]!.slabs[0]!;
    const r = model(b);
    r.storeys[1]!.slabs.splice(0, 1);
    r.storeys[0]!.slabs.push(slab);
    expect(diffModels(b, r).changed).toEqual([{ id: slab.id, kind: "slab", storey: b.storeys[0]!.id }]);
  });

  it("compares a storey by its own fields only", () => {
    const b = base();
    const extra = wall("wall-extra", pt(mm(0), mm(7000)), pt(mm(1000), mm(7000)), {
      thickness: mm(100),
      height: mm(2400),
    });
    const withWall = diffModels(b, model(revise(b, [addTo("storey-ground", { walls: [extra] })])));
    expect(ids(withWall)).toEqual({ added: ["wall-extra"], removed: [], changed: [] });
    const raised = model(b);
    raised.storeys[0]!.elevation = mm(100);
    expect(diffModels(b, raised).changed).toEqual([{ id: "storey-ground", kind: "storey", storey: "storey-ground" }]);
  });

  it("compares a stair as a whole, its segments included", () => {
    const b = model(twoStorey);
    const r = model(b);
    const st = r.storeys[0]!.stairs![0]!;
    const flight = st.segments.find((s) => s.kind === "flight")!;
    if (flight.kind === "flight") flight.risers += 1;
    const d = diffModels(b, r);
    expect(d.changed.map((e) => e.id)).toEqual([st.id]);
    expect(d.changed[0]!.kind).toBe("stair");
  });
});

describe("diffModels: openings follow their wall and component", () => {
  it("counts an opening whose component is replaced as changed, with the component", () => {
    const b = base();
    const d = diffModels(b, model(revise(b, [replace(windowComponent("window-type-sash", "Casement window"))])));
    expect(d.changed.map((e) => e.id)).toEqual([
      "window-living",
      "window-bedroom",
      "window-kitchen",
      "window-bathroom",
      "dormer-living",
      "dormer-bedroom",
      "window-type-sash",
    ]);
    expect(d.changed.at(-1)!.kind).toBe("window component");
  });

  it("counts an opening whose component is newly added as changed", () => {
    const b = base();
    const picture = windowComponent("window-type-picture", "Picture window");
    const living = openingOf(b, "window-living") as Window;
    const d = diffModels(
      b,
      model(revise(b, [addComponents({ windows: [picture] }), replace({ ...living, componentId: picture.id })])),
    );
    expect(ids(d)).toEqual({ added: ["window-type-picture"], removed: [], changed: ["window-living"] });
  });

  it("counts the openings in a wall whose start moved as changed, though their own JSON is the same", () => {
    const b = base();
    const north = wallOf(b, "wall-north") as Wall;
    const d = diffModels(
      b,
      model(revise(b, [replace({ ...north, start: { x: mm(north.start.x + 500), y: north.start.y } })])),
    );
    expect(ids(d).changed).toEqual(["wall-north", "door-back", "window-kitchen"]);
  });

  it("leaves the openings in a wall alone when only its end moved along its own line", () => {
    const b = base();
    const north = wallOf(b, "wall-north") as Wall;
    const d = diffModels(b, model(revise(b, [replace(lengthened(north, 500))])));
    expect(ids(d).changed).toEqual(["wall-north"]);
  });

  it("leaves the openings in a wall alone when only its end moved sooner along its own line", () => {
    const b = base();
    const north = wallOf(b, "wall-north") as Wall;
    // wall-north has no opening within its last 500 mm, so it can end sooner.
    const d = diffModels(b, model(revise(b, [replace(lengthened(north, -500))])));
    expect(ids(d).changed).toEqual(["wall-north"]);
  });

  it("counts the openings in a wall whose end turned off its line as changed", () => {
    const b = base();
    const north = wallOf(b, "wall-north") as Wall;
    const turned = { ...north, end: { x: north.end.x, y: mm(north.end.y + 500) } };
    expect(ids(diffModels(b, model(revise(b, [replace(turned)])))).changed).toEqual([
      "wall-north",
      "door-back",
      "window-kitchen",
    ]);
  });

  it("counts the openings in a wall as changed when it was lengthened and thickened", () => {
    const b = base();
    const north = wallOf(b, "wall-north") as Wall;
    const both = { ...lengthened(north, 500), thickness: mm(north.thickness + 50) };
    expect(ids(diffModels(b, model(revise(b, [replace(both)])))).changed).toEqual([
      "wall-north",
      "door-back",
      "window-kitchen",
    ]);
  });

  it("counts a door re-hosted on a new wall as changed, the old wall removed and the new one added", () => {
    const b = base();
    const old = wallOf(b, "wall-north");
    const back = openingOf(b, "door-back") as Door;
    const d = diffModels(
      b,
      model(
        revise(b, [
          remove("window-kitchen", "door-back", "wall-north"),
          addTo("storey-ground", {
            walls: [{ ...old, id: "wall-north-new" }],
            openings: [
              door(back.id, { ...old, id: "wall-north-new" }, back.offsetAlongWall, {
                width: back.width,
                height: back.height,
              }),
            ],
          }),
        ]),
      ),
    );
    expect(ids(d)).toEqual({
      added: ["wall-north-new"],
      removed: ["wall-north", "window-kitchen"],
      changed: ["door-back"],
    });
  });
});

describe("diffModels: canopies and surrounds follow their wall", () => {
  // The every-kind fixture has a door, a window and a surround on wall-south, and a recess and a canopy on wall-east.
  const b = () => model(everyKind);
  const wallIn = (m: BuildingModel, id: string) => m.storeys.flatMap((s) => s.walls).find((w) => w.id === id)!;
  const shifted = (w: Wall, dy: number): Wall => ({
    ...w,
    start: { x: w.start.x, y: mm(w.start.y + dy) },
    end: { x: w.end.x, y: mm(w.end.y + dy) },
  });

  it("counts the surround on a moved wall as changed, with the openings", () => {
    const d = diffModels(b(), model(revise(b(), [replace(shifted(wallIn(b(), "wall-south"), -100))])));
    expect(ids(d).changed).toEqual(["wall-south", "door-front", "window-front", "surround-front"]);
  });

  it("counts the canopy on a thickened wall as changed, with the recess", () => {
    const east = wallIn(b(), "wall-east");
    const d = diffModels(b(), model(revise(b(), [replace({ ...east, thickness: mm(east.thickness + 50) })])));
    expect(ids(d).changed).toEqual(["wall-east", "recess-east", "canopy-east"]);
  });

  it("leaves the canopy and surround alone when their wall only slid its end along its line", () => {
    const d = diffModels(
      b(),
      model(
        revise(b(), [replace(lengthened(wallIn(b(), "wall-south"), 500), lengthened(wallIn(b(), "wall-east"), 500))]),
      ),
    );
    expect(ids(d).changed).toEqual(["wall-south", "wall-east"]);
  });

  it("lists a changed canopy or surround alone, not its wall", () => {
    const d = diffModels(
      b(),
      model(
        revise(b(), [
          update("canopy-east", (c: Canopy) => ({ ...c, depth: mm(c.depth + 50) })),
          update("surround-front", (s: Surround) => ({ ...s, proud: mm(s.proud + 10) })),
        ]),
      ),
    );
    expect(ids(d)).toEqual({ added: [], removed: [], changed: ["canopy-east", "surround-front"] });
  });

  it("does not move the canopy when only a recess on its wall changed", () => {
    const d = diffModels(
      b(),
      model(revise(b(), [update("recess-east", (r: Recess) => ({ ...r, width: mm(r.width + 100) }))])),
    );
    expect(ids(d).changed).toEqual(["wall-east", "recess-east"]);
  });
});

describe("diffModels: roof windows follow their roof", () => {
  const roofOf = (m: BuildingModel, id: string) => ground(m).roofs!.find((r) => r.id === id)!;

  it("counts a roof window whose plane's pitch changed as changed, with the roof", () => {
    const b = roofWindowCottage();
    const gable = roofOf(b, "roof-gable");
    const steeper = {
      ...gable,
      planes: gable.planes.map((p, i) => (i === 1 ? { ...p, pitch: 40 as typeof p.pitch } : p)),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(steeper)])))).changed).toEqual([
      // In model order: a storey's openings come before its roofs.
      "roof-window-gable",
      "roof-gable",
    ]);
  });

  it("leaves a roof window alone when another plane of its roof changes", () => {
    const b = roofWindowCottage();
    const gable = roofOf(b, "roof-gable");
    // The roof window is on plane 1; plane 0 is the one cut back.
    const cut = {
      ...gable,
      planes: gable.planes.map((p, i) => (i === 0 ? { ...p, pitch: 40 as typeof p.pitch } : p)),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(cut)])))).changed).toEqual(["roof-gable"]);
  });

  it("leaves a roof window alone when only its plane's outline changed", () => {
    const b = roofWindowCottage();
    const gable = roofOf(b, "roof-gable");
    // Cut a corner off the plane the roof window is on (plane 1), well clear of the window: its frame is as it was.
    const cut = {
      ...gable,
      planes: gable.planes.map((p, i) =>
        i === 1 ? { ...p, outline: p.outline.map((q, j) => (j === 2 ? { ...q, y: mm(q.y - 500) } : q)) } : p,
      ),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(cut)])))).changed).toEqual(["roof-gable"]);
  });

  it("leaves a roof window alone when another roof changes", () => {
    const b = roofWindowCottage();
    const mono = roofOf(b, "roof-mono");
    expect(ids(diffModels(b, model(revise(b, [replace({ ...mono, name: "Lean-to" })])))).changed).toEqual([
      "roof-mono",
    ]);
  });

  it("counts a roof window whose design changed as changed, with the design", () => {
    const b = roofWindowCottage();
    const r = model(b);
    r.components!.windows.find((c) => c.id === "window-type-velux")!.frame = { width: mm(80) };
    expect(ids(diffModels(b, r)).changed).toEqual(["roof-window-gable", "window-type-velux"]);
  });
});

describe("diffModels: dormers follow their roof", () => {
  const roofOf = (m: BuildingModel, id: string) => ground(m).roofs!.find((r) => r.id === id)!;

  it("counts a dormer whose plane's pitch changed as changed, with the roof", () => {
    const b = dormerCottage();
    const gable = roofOf(b, "roof-gable");
    const steeper = {
      ...gable,
      planes: gable.planes.map((p, i) => (i === 1 ? { ...p, pitch: 40 as typeof p.pitch } : p)),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(steeper)])))).changed).toEqual([
      // In model order: a storey's roofs come before its dormers.
      "roof-gable",
      "dormer-gable",
    ]);
  });

  it("leaves a dormer alone when another plane of its roof changes", () => {
    const b = dormerCottage();
    const gable = roofOf(b, "roof-gable");
    // The dormer is on plane 1; plane 0 is the one cut back.
    const cut = {
      ...gable,
      planes: gable.planes.map((p, i) => (i === 0 ? { ...p, pitch: 40 as typeof p.pitch } : p)),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(cut)])))).changed).toEqual(["roof-gable"]);
  });

  it("leaves a dormer alone when only its plane's outline changed", () => {
    const b = dormerCottage();
    const gable = roofOf(b, "roof-gable");
    const cut = {
      ...gable,
      planes: gable.planes.map((p, i) =>
        i === 1 ? { ...p, outline: p.outline.map((q, j) => (j === 2 ? { ...q, y: mm(q.y - 500) } : q)) } : p,
      ),
    };
    expect(ids(diffModels(b, model(revise(b, [replace(cut)])))).changed).toEqual(["roof-gable"]);
  });

  it("leaves a dormer alone when another roof changes", () => {
    const b = dormerCottage();
    const mono = roofOf(b, "roof-mono");
    expect(ids(diffModels(b, model(revise(b, [replace({ ...mono, name: "Lean-to" })])))).changed).toEqual([
      "roof-mono",
    ]);
  });

  it("counts a dormer whose window design changed as changed, with the design", () => {
    const b = dormerCottage();
    b.components!.windows.push({ id: "window-type-casement", name: "Casement", frame: { width: mm(60) } });
    b.storeys[0]!.dormers![0]!.window.componentId = "window-type-casement";
    const r = model(b);
    r.components!.windows.find((c) => c.id === "window-type-casement")!.frame = { width: mm(80) };
    expect(ids(diffModels(b, r)).changed).toEqual(["dormer-gable", "window-type-casement"]);
  });
});

describe("diffModels furnishings", () => {
  const sofa = furnishing("sofa-living", "sofa", pt(mm(2000), mm(2000)));
  const bed = furnishing("bed-main", "bed", pt(mm(6000), mm(2000)));
  const furnished = () => model(revise(base(), [addTo("storey-ground", { furnishings: [sofa, bed] })]));

  it("lists an added furnishing, with its kind and storey", () => {
    const d = diffModels(base(), furnished());
    expect(d.added.map((e) => [e.id, e.kind, e.storey])).toEqual([
      ["sofa-living", "furnishing", "storey-ground"],
      ["bed-main", "furnishing", "storey-ground"],
    ]);
    expect(d.removed).toEqual([]);
    expect(d.changed).toEqual([]);
  });

  it("lists a removed and a moved furnishing", () => {
    const f = furnished();
    const revised = model(revise(f, [remove("bed-main"), replace({ ...sofa, at: pt(mm(2500), mm(2000)) })]));
    expect(ids(diffModels(f, revised))).toEqual({ added: [], removed: ["bed-main"], changed: ["sofa-living"] });
  });

  it("lists a furnishing moved to another storey as changed", () => {
    const two = model(twoStorey);
    two.storeys[0]!.furnishings = [
      sofa as unknown as NonNullable<BuildingModel["storeys"][number]["furnishings"]>[number],
    ];
    const moved = structuredClone(two);
    moved.storeys[1]!.furnishings = moved.storeys[0]!.furnishings;
    delete moved.storeys[0]!.furnishings;
    expect(diffModels(two, moved).changed.map((e) => [e.id, e.storey])).toEqual([
      ["sofa-living", moved.storeys[1]!.id],
    ]);
  });
});

describe("diffModels coverage", () => {
  /** How each hosted kind enters its host's geometry: what the patch reads to decide whose picture it is in. */
  const PARTS: Record<string, HostPart> = {
    door: "cut",
    window: "cut",
    "roof window": "cut",
    dormer: "cut",
    recess: "body",
    canopy: "apart",
    surround: "apart",
  };
  /** The wall and roof plane ids an element names; `as` because the elements are a union and most name neither. */
  const placedOn = (n: IdNode) => n.element as { wallId?: string; roofPlaneId?: string };

  it("gives every element placed by a wallId or roofPlaneId that host in the kind table", () => {
    // A kind placed on a wall or plane but given no host would not follow it in the diff, as canopies once did.
    const nodes = idNodes(model(everyKind));
    const hosted = nodes.filter((n) => placedOn(n).wallId !== undefined || placedOn(n).roofPlaneId !== undefined);
    expect(new Set(hosted.map((n) => n.kind))).toEqual(new Set(Object.keys(PARTS)));
    for (const n of hosted) {
      const { wallId, roofPlaneId } = placedOn(n);
      expect(hostOf(n), n.element.id).toMatchObject({
        ...(wallId !== undefined ? { wallId } : { roofPlaneId }),
        part: PARTS[n.kind],
      });
    }
    // Everything else, a storey, a stair segment or a roof plane included, is placed on nothing.
    for (const n of nodes.filter((node) => !hosted.includes(node))) expect(hostOf(n), n.element.id).toBeNull();
  });

  it("reports a change to every kind of element idNodes walks", () => {
    // The fixture has every kind. A kind idNodes gains later fails here until the diff compares it.
    const NOT_COMPARED = [
      "project",
      "site",
      "building",
      "stair flight",
      "stair landing",
      "stair winder",
      "roof plane",
      "context model",
    ];
    const b = model(everyKind);
    const kinds = [...new Set(idNodes(b).map((n) => n.kind))].filter((k) => !NOT_COMPARED.includes(k));
    expect(kinds.sort()).toEqual([
      "beam",
      "canopy",
      "chimney",
      "door",
      "door component",
      "dormer",
      "downpipe",
      "furnishing",
      "gutter",
      "railing",
      "recess",
      "roof",
      "roof window",
      "room",
      "slab",
      "stair",
      "storey",
      "surround",
      "tree",
      "truss",
      "wall",
      "window",
      "window component",
    ]);
    for (const kind of kinds) {
      const r = model(b);
      const node = idNodes(r).find((n) => n.kind === kind)!;
      (node.element as { name?: string }).name = "changed by the coverage test";
      expect(
        diffModels(b, r).changed.map((e) => e.id),
        kind,
      ).toContain(node.element.id);
    }
  });

  it("reports a revision changing one element of every storey kind", () => {
    const b = model(everyKind);
    // One element of each kind that lives in a storey collection, the first of each in model order.
    const nodes = idNodes(b).filter((n) => "place" in n && "storey" in n.place);
    const seen = new Set<string>();
    const firsts = nodes.filter((n) => !seen.has(n.kind) && seen.add(n.kind));
    // Pinned, so a filter that stops matching fails here instead of checking nothing.
    expect(firsts.map((n) => n.kind).sort()).toEqual([
      "beam",
      "canopy",
      "chimney",
      "door",
      "dormer",
      "downpipe",
      "furnishing",
      "gutter",
      "railing",
      "recess",
      "roof",
      "roof window",
      "room",
      "slab",
      "stair",
      "surround",
      "tree",
      "truss",
      "wall",
      "window",
    ]);
    const elements = firsts.map((node) => ({ ...node.element, name: `changed ${node.kind}` }));
    const d = diffModels(b, model(revise(b, [replace(...elements)])));
    const changed = new Set(d.changed.map((e) => e.id));
    for (const element of elements) expect(changed.has(element.id), element.id).toBe(true);
  });

  describe("recesses", () => {
    const south = (m: BuildingModel) => wallOf(m, "wall-south");
    const alcove = (m: BuildingModel, width = 700) =>
      recess("recess-alcove", south(m), "north", mm(2800), { width: mm(width), depth: mm(100), height: mm(2000) });
    const withAlcove = () => revise(base(), [addTo("storey-ground", { recesses: [alcove(base())] })]);

    it("lists an added recess and its wall as changed, and nothing on the wall besides", () => {
      const d = diffModels(base(), withAlcove());
      expect(ids(d)).toEqual({ added: ["recess-alcove"], removed: [], changed: ["wall-south"] });
      expect(d.added[0]).toEqual({ id: "recess-alcove", kind: "recess", storey: "storey-ground" });
    });

    it("lists a widened recess and its wall as changed, not the windows beside it", () => {
      const was = withAlcove();
      const wider = revise(was, [replace(alcove(was, 900))]);
      expect(ids(diffModels(was, wider))).toEqual({
        added: [],
        removed: [],
        changed: ["wall-south", "recess-alcove"],
      });
    });

    it("lists a removed recess as removed and its wall as changed", () => {
      const was = withAlcove();
      expect(ids(diffModels(was, revise(was, [remove("recess-alcove")])))).toEqual({
        added: [],
        removed: ["recess-alcove"],
        changed: ["wall-south"],
      });
    });

    it("lists the recess as changed when its wall is, even if its own JSON is identical", () => {
      const was = withAlcove();
      const moved: Wall = { ...south(was), thickness: mm(250) };
      const d = diffModels(was, revise(was, [replace(moved)]));
      // The wall, the door and windows in it, and the recess: all placed along the wall.
      expect(d.changed.map((e) => e.id)).toEqual([
        "wall-south",
        "door-front",
        "window-living",
        "window-bedroom",
        "recess-alcove",
      ]);
    });

    it("leaves a recess alone when its wall's end only moved along the wall's line", () => {
      const was = withAlcove();
      const d = diffModels(was, revise(was, [replace(lengthened(south(was), 500))]));
      expect(d.changed.map((e) => e.id)).toEqual(["wall-south"]);
    });

    it("does not list a sibling recess when only another one changed", () => {
      const was = revise(base(), [
        addTo("storey-ground", {
          recesses: [
            alcove(base()),
            recess("recess-niche", south(base()), "north", mm(5000), {
              width: mm(300),
              depth: mm(50),
              height: mm(500),
            }),
          ],
        }),
      ]);
      const d = diffModels(was, revise(was, [replace(alcove(was, 900))]));
      expect(ids(d).changed).toEqual(["wall-south", "recess-alcove"]);
    });

    it("lists the old wall too when a recess moves to another wall", () => {
      const was = withAlcove();
      const north = wallOf(was, "wall-north");
      const moved = recess("recess-alcove", north, "south", mm(2800), {
        width: mm(700),
        depth: mm(100),
        height: mm(2000),
      });
      const d = diffModels(was, revise(was, [replace(moved)]));
      // Both walls change, the old one for losing the recess and the new one for gaining it; no opening moves.
      expect(ids(d).changed).toEqual(["wall-south", "wall-north", "recess-alcove"]);
    });
  });
});

describe("diffModels: Elmstead stairwell extension", () => {
  it("leaves out what the extension only sits beside: openings on a wall that only ends sooner, and on the roof's untouched plane", async () => {
    const [{ default: elmstead }, { default: extension }] = await Promise.all([
      import("../models/elmstead/index.js"),
      import("../models/elmstead/revisions/stairwell-extension/index.js"),
    ]);
    const changed = diffModels(model(elmstead), model(extension)).changed.map((e) => e.id);
    // Their walls only had an end slide along their line, or their plane was not touched: nothing moved them.
    for (const id of ["dormer-front-attic", "dormer-rear-attic", "roof-window-shower-attic"])
      expect(changed, id).not.toContain(id);
    // The openings on the rear walls change with their hosts, whose covering turns green.
    expect(changed).toEqual(
      expect.arrayContaining([
        "window-bedroom",
        "window-bedroom-first",
        "door-garden-left-basement",
        "door-garden-right-basement",
      ]),
    );
    // The rear plane's outline was cut back, but its frame is as it was, so its dormer did not move.
    expect(changed).not.toContain("dormer-rear-attic");
    expect(changed).toEqual(expect.arrayContaining(["roof-attic", "wall-rear"]));
  });
});
