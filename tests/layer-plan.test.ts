import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import rearExtension from "../models/examples/example-cottage/revisions/rear-extension.js";
import { addTo, doorway, mm, remove, revise, update, wallOf } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { GROUND_ELEMENT_ID } from "../src/shared/geometry/ground.js";
import { idNodes } from "../src/shared/schema/ids.js";
import { BuildingModelSchema, type BuildingModel, type Window } from "../src/shared/schema/schema.js";
import { planLayers } from "../src/frontend/lib/layer-plan.js";

const model = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const base = () => model(cottage);

describe("planLayers", () => {
  it("draws an element from the layer that adds it and everything else from Existing", () => {
    const plan = planLayers(base(), "m", [
      { name: "m@rear", json: model(rearExtension) },
      { name: "m@furnished", json: model(furnished) },
    ]);
    const rear = diffModels(base(), model(rearExtension));
    const furn = diffModels(base(), model(furnished));
    for (const e of rear.added) expect(plan.ownerOf(e.id)).toBe("m@rear");
    for (const e of furn.added) expect(plan.ownerOf(e.id)).toBe("m@furnished");
    expect(plan.ownerOf("an-id-nobody-lists")).toBe("m");
    expect(plan.clashes).toEqual([]);
  });

  it("draws a removed element nowhere", () => {
    const b = base();
    const id = b.storeys[0]!.walls.at(-1)!.id;
    const plan = planLayers(b, "m", [{ name: "m@a", json: model(revise(b, [remove(id)])) }]);
    expect(plan.ownerOf(id)).toBeNull();
  });

  it("gives a later layer an element both change, naming the clash by revision", () => {
    const b = base();
    const id = b.storeys[0]!.openings.find((o) => o.kind === "window")!.id;
    const widen = (w: number) => model(revise(b, [update(id, (x: Window) => ({ ...x, width: mm(w) }))]));
    const plan = planLayers(b, "m", [
      { name: "m@a", json: widen(1400) },
      { name: "m@b", json: widen(1700) },
    ]);
    expect(plan.ownerOf(id)).toBe("m@b");
    expect(plan.clashes).toEqual([{ id, layers: ["a", "b"], fields: ["width"], winner: "b" }]);
  });

  it("draws the wall of an added doorway from the revision that cuts it", () => {
    const b = base();
    const host = wallOf(cottage, "wall-north");
    const a = model(
      revise(b, [
        addTo("storey-ground", {
          openings: [doorway("doorway-x", host, mm(300), { width: mm(900), height: mm(2000) })],
        }),
      ]),
    );
    const plan = planLayers(b, "m", [{ name: "m@a", json: a }]);
    expect(plan.ownerOf("wall-north")).toBe("m@a");
  });

  it("draws the ground from the last layer, and a stair's flights with their stair", () => {
    const b = base();
    const plan = planLayers(b, "m", [
      { name: "m@a", json: model(rearExtension) },
      { name: "m@b", json: model(furnished) },
    ]);
    expect(plan.ownerOf(GROUND_ELEMENT_ID)).toBe("m@b");
    const flight = idNodes(model(rearExtension)).find((n) => !("place" in n) && n.kind.startsWith("stair "));
    if (flight) expect(plan.ownerOf(flight.element.id)).toBe("m");
  });

  it("composes the layers' changes into one building for the plan and storeys", () => {
    const plan = planLayers(base(), "m", [
      { name: "m@rear", json: model(rearExtension) },
      { name: "m@furnished", json: model(furnished) },
    ]);
    const ids = new Set(idNodes(plan.model).map((n) => n.element.id));
    for (const e of [...diffModels(base(), model(rearExtension)).added, ...diffModels(base(), model(furnished)).added])
      expect(ids.has(e.id)).toBe(true);
  });
});

describe("planLayers with merged elements", () => {
  const b = () => base();
  const id = () => b().storeys[0]!.openings.find((o) => o.kind === "window")!.id;
  const edit = (change: Partial<Window>) => model(revise(b(), [update(id(), (x: Window) => ({ ...x, ...change }))]));
  const stack = () =>
    planLayers(b(), "m", [
      { name: "m@a", json: edit({ width: mm(1700) }) },
      { name: "m@b", json: edit({ height: mm(1500) }) },
    ]);

  it("draws a merged element from the last layer until a composed model is named", () => {
    const plan = stack();
    expect(plan.merged.has(id())).toBe(true);
    expect(plan.clashes).toEqual([]);
    expect(plan.ownerOf(id())).toBe("m@b");
  });

  it("draws a merged element, and what it owns, from the composed model once it is named, and releases it", () => {
    const plan = stack();
    plan.drawMergedFrom("m@~merged");
    expect(plan.ownerOf(id())).toBe("m@~merged");
    plan.drawMergedFrom(null);
    expect(plan.ownerOf(id())).toBe("m@b");
  });

  it("leaves elements that are not merged with their layers", () => {
    const plan = planLayers(b(), "m", [
      { name: "m@rear", json: model(rearExtension) },
      { name: "m@furnished", json: model(furnished) },
    ]);
    plan.drawMergedFrom("m@~merged");
    for (const e of diffModels(b(), model(rearExtension)).added) expect(plan.ownerOf(e.id)).toBe("m@rear");
  });
});
