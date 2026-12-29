/**
 * A revision's diff as a patch: applying it gives the revision back, patches compose in order with
 * clashes reported, and the geometry-changed set names the hosts of changed openings (the writer
 * voids a wall for each opening, so the wall's drawn geometry differs while its own JSON does not).
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import homeOffice from "../models/examples/example-cottage/revisions/furnished/revisions/home-office.js";
import rearExtension from "../models/examples/example-cottage/revisions/rear-extension.js";
import { addTo, doorway, mm, recess, remove, revise, update, wallOf } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { applyDiff, composeRevisions, geometryChanged, ownersOf } from "../src/shared/diff/patch.js";
import { idNodes } from "../src/shared/schema/ids.js";
import {
  BuildingModelSchema,
  type BuildingModel,
  type Canopy,
  type Dormer,
  type Roof,
  type RoofWindow,
  type Wall,
  type Window,
} from "../src/shared/schema/schema.js";
import { deg } from "../src/shared/schema/units.js";
import everyKind from "./fixtures/every-kind.js";

const model = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const base = () => model(cottage);

/** Every compared node's id with its JSON, so two models can be compared whatever the array order. */
const valuesById = (m: BuildingModel) =>
  new Map(idNodes(m).flatMap((n) => ("place" in n ? [[n.element.id, JSON.stringify(n.element)] as const] : [])));

describe("applyDiff", () => {
  it.each([
    ["a revision with changes and additions", () => model(rearExtension)],
    ["a revision that only adds", () => model(furnished)],
  ])("gives the revision back for %s", (_name, make) => {
    const revision = make();
    const result = applyDiff(base(), revision, diffModels(base(), revision));
    expect(valuesById(result)).toEqual(valuesById(revision));
  });

  it("gives a nested revision back from its parent", () => {
    const parent = model(furnished);
    const child = model(homeOffice);
    expect(valuesById(applyDiff(parent, child, diffModels(parent, child)))).toEqual(valuesById(child));
  });

  it("removes what the revision removed and does not change its argument", () => {
    const b = base();
    const wallId = b.storeys[0]!.walls.at(-1)!.id;
    const revision = model(revise(b, [remove(wallId)]));
    const before = JSON.stringify(b);
    const result = applyDiff(b, revision, diffModels(b, revision));
    expect(valuesById(result).has(wallId)).toBe(false);
    expect(JSON.stringify(b)).toBe(before);
  });
});

describe("composeRevisions", () => {
  it("composes two revisions that touch different elements, in either order, with no clash", () => {
    const a = model(rearExtension);
    const b = model(furnished);
    const ab = composeRevisions(base(), [
      { name: "rear-extension", model: a },
      { name: "furnished", model: b },
    ]);
    const ba = composeRevisions(base(), [
      { name: "furnished", model: b },
      { name: "rear-extension", model: a },
    ]);
    expect(ab.clashes).toEqual([]);
    expect(valuesById(ab.model)).toEqual(valuesById(ba.model));
    const added = diffModels(base(), a)
      .added.concat(diffModels(base(), b).added)
      .map((e) => e.id);
    for (const id of added) expect(valuesById(ab.model).has(id)).toBe(true);
  });

  const widen = (id: string, width: number) =>
    model(revise(base(), [update(id, (w: Window) => ({ ...w, width: mm(width) }))]));
  const windowId = () => base().storeys[0]!.openings.find((o) => o.kind === "window")!.id;

  it("lets the later revision win an element both change, and reports the clash", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: widen(id, 1500) },
      { name: "b", model: widen(id, 1800) },
    ]);
    const composed = result.model.storeys[0]!.openings.find((o) => o.id === id) as Window;
    expect(Number(composed.width)).toBe(1800);
    expect(result.clashes).toEqual([{ id, layers: ["a", "b"], fields: ["width"], winner: "b" }]);
  });

  it("does not report a clash when both revisions give the same value", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: widen(id, 1500) },
      { name: "b", model: widen(id, 1500) },
    ]);
    expect(result.clashes).toEqual([]);
  });

  it("reports a removal followed by a change as a clash, the removal winning", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: model(revise(base(), [remove(id)])) },
      { name: "b", model: widen(id, 1800) },
    ]);
    expect(result.clashes).toEqual([{ id, layers: ["a", "b"], fields: [], winner: "a" }]);
    expect(valuesById(result.model).has(id)).toBe(false);
    expect(result.owners.get(id)).toBeNull();
  });

  it("names the layer that removed an element as the winner when later layers change it", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: model(revise(base(), [remove(id)])) },
      { name: "b", model: widen(id, 1500) },
      { name: "c", model: widen(id, 1800) },
    ]);
    expect(result.clashes).toEqual([{ id, layers: ["a", "b", "c"], fields: [], winner: "a" }]);
    expect(valuesById(result.model).has(id)).toBe(false);
  });

  it("reports a change followed by a removal as a clash, the removal winning", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: widen(id, 1800) },
      { name: "b", model: model(revise(base(), [remove(id)])) },
    ]);
    expect(result.clashes).toEqual([{ id, layers: ["a", "b"], fields: [], winner: "b" }]);
    expect(valuesById(result.model).has(id)).toBe(false);
  });

  const retitle = (id: string, changes: Partial<Window>) =>
    model(revise(base(), [update(id, (w: Window) => ({ ...w, ...changes }))]));

  it("merges two changes to different fields of one element, in either order, with no clash", () => {
    const id = windowId();
    const wide = retitle(id, { width: mm(1800) });
    const tall = retitle(id, { height: mm(1500) });
    for (const layers of [
      [
        { name: "wide", model: wide },
        { name: "tall", model: tall },
      ],
      [
        { name: "tall", model: tall },
        { name: "wide", model: wide },
      ],
    ]) {
      const result = composeRevisions(base(), layers);
      const composed = result.model.storeys[0]!.openings.find((o) => o.id === id) as Window;
      expect([Number(composed.width), Number(composed.height)]).toEqual([1800, 1500]);
      expect(result.clashes).toEqual([]);
      expect(result.merged.has(id)).toBe(true);
    }
  });

  it("clashes only on the field both change, and keeps the other layer's other field", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: retitle(id, { width: mm(1500), height: mm(1400) }) },
      { name: "b", model: retitle(id, { width: mm(1800) }) },
    ]);
    const composed = result.model.storeys[0]!.openings.find((o) => o.id === id) as Window;
    expect([Number(composed.width), Number(composed.height)]).toEqual([1800, 1400]);
    expect(result.clashes).toEqual([{ id, layers: ["a", "b"], fields: ["width"], winner: "b" }]);
  });

  it("does not call an element merged when the last layer holds all of it", () => {
    const id = windowId();
    const result = composeRevisions(base(), [
      { name: "a", model: widen(id, 1500) },
      { name: "b", model: widen(id, 1800) },
    ]);
    expect(result.merged.size).toBe(0);
  });

  it("merges a wall one layer changes with a window in it that another layer changes", () => {
    const id = windowId();
    const wallId = (base().storeys[0]!.openings.find((o) => o.id === id) as Window).wallId;
    const wall = wallOf(cottage, wallId);
    const moved = model(
      revise(base(), [update(wallId, (w: typeof wall) => ({ ...w, end: { ...w.end, y: mm(Number(w.end.y) + 1) } }))]),
    );
    for (const layers of [
      [
        { name: "wall", model: moved },
        { name: "window", model: widen(id, 1800) },
      ],
      [
        { name: "window", model: widen(id, 1800) },
        { name: "wall", model: moved },
      ],
    ]) {
      const result = composeRevisions(base(), layers);
      expect(result.clashes).toEqual([]);
      expect(result.merged.has(wallId)).toBe(true);
    }
  });

  it("with no revisions gives the base", () => {
    expect(valuesById(composeRevisions(base(), []).model)).toEqual(valuesById(base()));
  });

  it("records who owns each listed id, a removal as null", () => {
    const id = windowId();
    const result = composeRevisions(base(), [{ name: "a", model: model(revise(base(), [remove(id)])) }]);
    expect(result.owners.get(id)).toBeNull();
  });
});

describe("geometryChanged", () => {
  it("adds the host wall of an added doorway, which the diff does not list", () => {
    const b = base();
    const host = wallOf(cottage, "wall-north");
    const revision = model(
      revise(b, [
        addTo("storey-ground", {
          openings: [doorway("doorway-extra", host, mm(300), { width: mm(900), height: mm(2000) })],
        }),
      ]),
    );
    const diff = diffModels(b, revision);
    expect(diff.changed.map((e) => e.id)).not.toContain("wall-north");
    expect(geometryChanged(b, revision, diff).has("wall-north")).toBe(true);
  });

  it("adds the host wall of a removed window", () => {
    const b = base();
    const windowOpening = b.storeys[0]!.openings.find((o) => o.kind === "window")!;
    const revision = model(revise(b, [remove(windowOpening.id)]));
    expect(geometryChanged(b, revision).has((windowOpening as { wallId: string }).wallId)).toBe(true);
  });

  it("holds every listed id too, and nothing else for a revision with no openings changed", () => {
    const b = base();
    const revision = model(furnished);
    const diff = diffModels(b, revision);
    const geometry = geometryChanged(b, revision, diff);
    for (const e of [...diff.added, ...diff.changed, ...diff.removed]) expect(geometry.has(e.id)).toBe(true);
    expect(geometry.size).toBe(diff.added.length + diff.changed.length + diff.removed.length);
  });

  it("merges a host both revisions only touch through openings, with no clash", () => {
    const b = base();
    const host = wallOf(cottage, "wall-north");
    const add = (id: string) =>
      model(
        revise(b, [
          addTo("storey-ground", { openings: [doorway(id, host, mm(300), { width: mm(900), height: mm(2000) })] }),
        ]),
      );
    const result = composeRevisions(b, [
      { name: "a", model: add("doorway-a") },
      { name: "b", model: add("doorway-b") },
    ]);
    expect(result.clashes).toEqual([]);
    expect(result.merged.has("wall-north")).toBe(true);
  });
});

describe("hosted elements in a patch", () => {
  const every = () => model(everyKind);

  it("puts no wall in the geometry set for a changed canopy, which is drawn on its own", () => {
    const b = every();
    const revision = model(revise(b, [update("canopy-east", (c: Canopy) => ({ ...c, depth: mm(c.depth + 50) }))]));
    expect([...geometryChanged(b, revision)]).toEqual(["canopy-east"]);
  });

  it("has the canopy on a moved wall drawn by the layer that moved the wall", () => {
    const b = every();
    const moved = model(revise(b, [update("wall-east", (w: Wall) => ({ ...w, thickness: mm(w.thickness + 50) }))]));
    const result = composeRevisions(b, [{ name: "thicker", model: moved }]);
    expect(result.owners.get("canopy-east")).toBe("thicker");
  });

  it("merges a canopy or window whose wall moved in one layer and which a later layer changed", () => {
    // The later layer's model has the wall where it was, so drawing them from it would leave them off the wall.
    const b = every();
    const moved = model(
      revise(b, [
        update("wall-east", (w: Wall) => ({ ...w, thickness: mm(w.thickness + 50) })),
        update("wall-south", (w: Wall) => ({ ...w, thickness: mm(w.thickness + 50) })),
      ]),
    );
    const edited = model(
      revise(b, [
        update("canopy-east", (c: Canopy) => ({ ...c, depth: mm(c.depth + 50) })),
        update("window-front", (w: Window) => ({ ...w, width: mm(w.width + 100) })),
      ]),
    );
    const result = composeRevisions(b, [
      { name: "moved", model: moved },
      { name: "edited", model: edited },
    ]);
    expect(result.clashes).toEqual([]);
    for (const id of ["canopy-east", "window-front", "wall-south"]) expect(result.merged.has(id), id).toBe(true);
    // The canopy is drawn on its own, so its wall's picture is the moving layer's alone.
    expect(result.merged.has("wall-east")).toBe(false);
    expect(result.owners.get("wall-east")).toBe("moved");
  });

  it("does not merge a hosted element whose wall the last layer moved itself", () => {
    const b = every();
    const edited = model(revise(b, [update("canopy-east", (c: Canopy) => ({ ...c, depth: mm(c.depth + 50) }))]));
    const moved = model(
      revise(edited, [update("wall-east", (w: Wall) => ({ ...w, thickness: mm(w.thickness + 50) }))]),
    );
    const result = composeRevisions(b, [
      { name: "edited", model: edited },
      { name: "moved", model: moved },
    ]);
    expect(result.merged.has("canopy-east")).toBe(false);
    expect(result.owners.get("canopy-east")).toBe("moved");
  });

  it("merges a wall whose recess comes from one layer and whose doorway comes from a later one", () => {
    const b = base();
    const host = wallOf(cottage, "wall-north");
    const alcove = model(
      revise(b, [
        addTo("storey-ground", {
          recesses: [
            recess("recess-alcove", host, "south", mm(2500), { width: mm(600), depth: mm(100), height: mm(2000) }),
          ],
        }),
      ]),
    );
    const doorway300 = model(
      revise(b, [
        addTo("storey-ground", {
          openings: [doorway("doorway-a", host, mm(300), { width: mm(900), height: mm(2000) })],
        }),
      ]),
    );
    for (const layers of [
      [
        { name: "alcove", model: alcove },
        { name: "doorway", model: doorway300 },
      ],
      [
        { name: "doorway", model: doorway300 },
        { name: "alcove", model: alcove },
      ],
    ]) {
      const result = composeRevisions(b, layers);
      expect(result.clashes).toEqual([]);
      expect(result.merged.has("wall-north")).toBe(true);
    }
  });

  describe("on a roof plane", () => {
    const tilt = (plane: string) =>
      update("roof-attic", (roof: Roof) => ({
        ...roof,
        planes: roof.planes.map((p) => (p.id === plane ? { ...p, pitch: deg(p.pitch + 5) } : p)),
      }));
    const cases = [
      {
        id: "dormer-front",
        plane: "roof-plane-front",
        edit: update("dormer-front", (d: Dormer) => ({ ...d, width: mm(d.width + 100) })),
      },
      {
        id: "roof-window-rear",
        plane: "roof-plane-rear",
        edit: update("roof-window-rear", (w: RoofWindow) => ({ ...w, width: mm(w.width + 100) })),
      },
    ];

    it.each(cases)("merges $id when one layer tilted its plane and a later layer changed it", ({ id, plane, edit }) => {
      // The later layer's model has the plane where it was, so drawing from it would leave the element off the slope.
      const b = every();
      const result = composeRevisions(b, [
        { name: "tilted", model: model(revise(b, [tilt(plane)])) },
        { name: "edited", model: model(revise(b, [edit])) },
      ]);
      expect(result.clashes).toEqual([]);
      expect(result.merged.has(id)).toBe(true);
    });

    it.each(cases)(
      "does not merge $id when the last layer holds both its tilted plane and its change",
      ({ id, plane, edit }) => {
        const b = every();
        const tilted = model(revise(b, [tilt(plane)]));
        const both = model(revise(tilted, [edit]));
        const result = composeRevisions(b, [
          { name: "tilted", model: tilted },
          { name: "both", model: both },
        ]);
        expect(result.merged.has(id)).toBe(false);
        expect(result.owners.get(id)).toBe("both");
      },
    );
  });
});

describe("ownersOf", () => {
  it("names a stair's flights and a roof's planes by their owner", () => {
    const every = idNodes(base());
    expect(every.length).toBeGreaterThan(0);
    const owners = ownersOf(model(cottage));
    for (const n of idNodes(model(cottage)))
      if (!("place" in n) && "storey" in n && n.kind !== "storey") expect(owners.has(n.element.id)).toBe(true);
  });
});
