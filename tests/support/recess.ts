import cottage from "../../models/examples/example-cottage/index.js";
import { mm, recess } from "../../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../../src/shared/schema/schema.js";

/**
 * The example cottage with a blind alcove in its 200 mm south wall, in the inside face between the
 * window and the door: 700 mm wide, 100 mm deep by default, from the floor to 2 m.
 */
export function recessedCottage(over: { width?: number; depth?: number; id?: string } = {}): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const south = m.storeys[0]!.walls.find((w) => w.id === "wall-south")!;
  m.storeys[0]!.recesses = [
    recess(over.id ?? "recess-alcove", south, "north", mm(2800), {
      width: mm(over.width ?? 700),
      depth: mm(over.depth ?? 100),
      height: mm(2000),
    }),
  ];
  return m;
}
