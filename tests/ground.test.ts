import { describe, expect, it } from "vitest";
import { groundLevel, groundStatus, groundStatuses, storeyTopMm } from "../src/shared/geometry/ground.js";
import { defineBuilding, mm, pt, wall } from "../src/backend/model/index.js";
import type { Storey } from "../src/shared/schema/schema.js";

const storey = (id: string, elevation: number, over: Partial<Storey> = {}): Storey =>
  ({ id, name: id, elevation, walls: [], openings: [], slabs: [], rooms: [], ...over }) as Storey;

/** A wall as tall as `height`, so a storey reaches `elevation + height`. */
const walled = (id: string, elevation: number, height: number): Storey =>
  storey(id, elevation, {
    walls: [wall(`wall-${id}`, pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { thickness: mm(200), height: mm(height) })],
  });

const none = new Map<string, Storey>();

describe("groundLevel", () => {
  it("is the building's level, or 0 when it omits one", () => {
    expect(groundLevel({ building: { id: "b", name: "B" } })).toBe(0);
    expect(groundLevel({ building: { id: "b", name: "B", groundLevel: mm(-600) } })).toBe(-600);
    expect(groundLevel({ building: { id: "b", name: "B", groundLevel: mm(0) } })).toBe(0);
  });
});

describe("storeyTopMm", () => {
  it("is the tallest wall top above the elevation, in mm", () => {
    expect(storeyTopMm(walled("a", -2550, 2400), none)).toBe(-150);
  });

  it("tops a storey with no walls by what it holds: a slab, a railing", () => {
    const street = storey("street", -600, {
      slabs: [{ elevationOffset: 0, thickness: 50, outline: [] } as never],
      railings: [{ height: 900, startBase: 150, endBase: 600 } as never],
    });
    expect(storeyTopMm(street, none)).toBe(900);
  });

  it("is topped by the storey a stair climbs to", () => {
    const above = storey("ground", 0);
    const street = storey("street", -600, { stairs: [{ toStoreyId: "ground" } as never] });
    expect(storeyTopMm(street, new Map([["ground", above]]))).toBe(0);
  });
});

describe("groundStatus", () => {
  it("is above ground when the floor is at the ground level, however little rises above it", () => {
    expect(groundStatus(storey("street", -450), -450, none)).toBe("above");
  });

  it("is above ground when the floor is above the ground level", () => {
    expect(groundStatus(walled("first", 3000, 2400), 0, none)).toBe("above");
  });

  it("is below ground when nothing on the storey reaches higher than the ground", () => {
    expect(groundStatus(walled("basement", -2800, 2500), 0, none)).toBe("below");
  });

  it("is below ground when the storey just reaches the ground level", () => {
    expect(groundStatus(walled("basement", -2700, 2700), 0, none)).toBe("below");
  });

  it("is partly above ground when its walls reach above the ground level", () => {
    expect(groundStatus(walled("basement", -2800, 2600), -450, none)).toBe("partly");
  });
});

describe("groundStatuses", () => {
  const model = (groundLevel?: number) =>
    defineBuilding({
      project: { id: "p", name: "P" },
      site: { id: "s", name: "S" },
      building: { id: "b", name: "B", ...(groundLevel === undefined ? {} : { groundLevel: mm(groundLevel) }) },
      storeys: [walled("basement", -2550, 2400), walled("ground", 0, 2900), walled("first", 3050, 2400)],
    });

  it("reads the ground level from the building", () => {
    const at = groundStatuses(model(-600));
    expect(at.get("basement")).toBe("partly");
    expect(at.get("ground")).toBe("above");
    expect(at.get("first")).toBe("above");
  });

  it("treats a model with no ground level as having it at 0", () => {
    const at = groundStatuses(model());
    expect(at.get("basement")).toBe("below");
    expect(at.get("ground")).toBe("above");
    expect(at.get("first")).toBe("above");
  });

  it("makes every storey of a model above ground when none is below the ground floor", () => {
    const flat = defineBuilding({
      project: { id: "p", name: "P" },
      site: { id: "s", name: "S" },
      building: { id: "b", name: "B" },
      storeys: [walled("ground", 0, 2400), walled("first", 3000, 2400)],
    });
    expect([...groundStatuses(flat).values()]).toEqual(["above", "above"]);
  });
});
