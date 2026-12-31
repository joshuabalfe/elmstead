/**
 * The viewer's context models and their groups (openspec change elm-105-add-context-groups): each loaded model
 * knows its group, and a group is drawn or not on its own. Driven with fake models, so no browser is needed.
 */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { createContextModels } from "../src/frontend/scene/context-models.js";
import type { SceneContext } from "../src/frontend/scene/context.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";

/** A loaded model with nothing in it: the grey-ing walks its items, and there are none. */
const fakeModel = () => ({
  object: new THREE.Group(),
  resetHighlight: async () => undefined,
  getItems: async () => new Map(),
  setVisible: async () => undefined,
  highlight: async () => undefined,
  getBoxes: async () => [],
});

function harness() {
  const models = new Map<string, ReturnType<typeof fakeModel>>();
  const scene = new THREE.Scene();
  const notes: string[] = [];
  const ctx = {
    scene,
    currentName: () => "elmstead",
    loadResident: async (_name: string, _group: string, as?: string) => {
      const model = fakeModel();
      models.set(as ?? _name, model);
      return model;
    },
    setNote: (_source: string, note: string) => notes.push(note),
    fragments: { core: { update: async () => undefined } },
  } as unknown as SceneContext;
  return { contextModels: createContextModels(ctx), models, scene, notes };
}

const at = { at: pt(mm(0), mm(0)) };
const json = (...refs: ReturnType<typeof contextModel>[]) => ({ context: refs }) as unknown as BuildingModel;
const grouped = json(
  contextModel("c-1", "No 2", "02-Sevenoaks", { ...at, group: "Picton Road" }),
  contextModel("c-2", "No 3", "03-Sutherlands", { ...at, group: "Picton Road" }),
  contextModel("c-3", "1 Culver Park", "01-culver-park", { ...at, group: "Culver Park" }),
  contextModel("c-4", "A pavement", "pavement", at),
);

describe("the viewer's context models in groups", () => {
  it("know the group of each loaded model, and list the groups once in the order they first appear", async () => {
    const { contextModels } = harness();
    await contextModels.attach(grouped);
    expect(contextModels.models().map((m) => [m.reference.model, m.group])).toEqual([
      ["02-Sevenoaks", "picton-road"],
      ["03-Sutherlands", "picton-road"],
      ["01-culver-park", "culver-park"],
      ["pavement", "other"],
    ]);
    expect(contextModels.groups()).toEqual([
      { id: "picton-road", name: "Picton Road" },
      { id: "culver-park", name: "Culver Park" },
      { id: "other", name: "Other" },
    ]);
  });

  it("draw every group until told otherwise", async () => {
    const { contextModels } = harness();
    await contextModels.attach(grouped);
    expect(contextModels.drawn()).toEqual(["02-Sevenoaks", "03-Sutherlands", "01-culver-park", "pavement"]);
  });

  it("hide one group's models and draw the rest", async () => {
    const { contextModels, models } = harness();
    await contextModels.attach(grouped);
    contextModels.setDrawn((group) => group !== "culver-park");
    expect(contextModels.drawn()).toEqual(["02-Sevenoaks", "03-Sutherlands", "pavement"]);
    const visible = (as: string) => [...models].find(([key]) => key.includes(as))![1].object.visible;
    expect(visible("01-culver-park")).toBe(false);
    expect(visible("02-Sevenoaks")).toBe(true);
    contextModels.setDrawn(() => true);
    expect(visible("01-culver-park")).toBe(true);
  });

  it("keep the choice when the models are attached again, as a revision step does", async () => {
    const { contextModels, models } = harness();
    await contextModels.attach(grouped);
    contextModels.setDrawn((group) => group === "other");
    await contextModels.attach(grouped);
    expect(contextModels.drawn()).toEqual(["pavement"]);
    expect([...models.values()].filter((m) => m.object.visible)).toHaveLength(1);
  });

  it("draw nothing when no group is drawn, and say so through available() only while a model is loaded", async () => {
    const { contextModels } = harness();
    expect(contextModels.available()).toBe(false);
    await contextModels.attach(grouped);
    contextModels.setDrawn(() => false);
    expect(contextModels.drawn()).toEqual([]);
    expect(contextModels.available()).toBe(true);
  });
});
