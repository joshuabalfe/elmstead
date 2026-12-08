import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import {
  addTo,
  doorOf,
  furnishingOf,
  mm,
  openingOf,
  pt,
  remove,
  replace,
  revise,
  RevisionError,
  roomOf,
  slabOf,
  storeyOf,
  update,
  wallOf,
  windowOf,
  type Door,
  type DoorComponent,
  type Room,
  type Wall,
} from "../src/backend/model/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";

const base = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));

/** The error a call throws, so its id can be checked. */
function thrown(f: () => unknown): RevisionError {
  try {
    f();
  } catch (e) {
    if (e instanceof RevisionError) return e;
    throw e;
  }
  throw new Error("expected a RevisionError");
}

describe("revision lookups", () => {
  it("find a storey and each kind of element by id, typed", () => {
    const b = base();
    expect(storeyOf(b, "storey-ground").name).toBe(b.storeys[0]!.name);
    expect(wallOf(b, "wall-north").id).toBe("wall-north");
    expect(roomOf(b, "room-bedroom").name).toBe("Bedroom");
    expect(slabOf(b, "slab-ground").thickness).toBe(150);
    const d: Door = doorOf(b, "door-bedroom");
    expect(d.kind).toBe("door");
    expect(windowOf(b, "window-living").kind).toBe("window");
    expect(openingOf(b, "window-living").id).toBe("window-living");
    expect(furnishingOf(furnished, "bed-bedroom").kind).toBe("bed");
  });

  it("report an id the model has no element of that kind for, naming it", () => {
    const b = base();
    expect(thrown(() => wallOf(b, "wall-gone")).id).toBe("wall-gone");
    expect(() => wallOf(b, "wall-gone")).toThrow(/wall-gone is not a wall/);
    expect(thrown(() => doorOf(b, "window-living")).id).toBe("window-living");
    expect(() => doorOf(b, "window-living")).toThrow(/window-living is a window, not a door/);
    expect(() => windowOf(b, "door-bedroom")).toThrow(/door-bedroom is a door, not a window/);
    expect(() => roomOf(b, "wall-north")).toThrow(/wall-north is not a room/);
    expect(() => storeyOf(b, "storey-none")).toThrow(/storey-none is not a storey/);
  });
});

describe("update", () => {
  it("changes an element from its current value, in its place", () => {
    const b = base();
    const before = JSON.stringify(b);
    const index = b.storeys[0]!.rooms.findIndex((r) => r.id === "room-bedroom");
    const r = revise(b, [update("room-bedroom", (room: Room) => ({ ...room, name: "Study" }))]);
    expect(r.storeys[0]!.rooms[index]).toEqual({ ...roomOf(b, "room-bedroom"), name: "Study" });
    expect(JSON.stringify(b)).toBe(before);
  });

  it("sees the edits before it in the same revision", () => {
    const b = base();
    const r = revise(b, [
      replace({ ...wallOf(b, "wall-north"), name: "Back wall" }),
      update("wall-north", (w: Wall) => ({ ...w, thickness: mm(400) })),
    ]);
    expect(wallOf(r, "wall-north")).toMatchObject({ name: "Back wall", thickness: 400 });
  });

  it("gives the function a copy, so changing it in place does not change the model", () => {
    // The slab shares the room's outline array, and revise's copy of the model keeps that sharing,
    // so a change in place to the room the function is given would show in the slab.
    const b = base();
    const ground = b.storeys.find((s) => s.id === "storey-ground")!; // this test's own copy, changed on purpose
    const outline = roomOf(b, "room-bedroom").outline;
    ground.slabs = ground.slabs.map((s) => (s.id === "slab-ground" ? { ...s, outline } : s));
    const fresh = [pt(mm(0), mm(0)), pt(mm(1000), mm(0)), pt(mm(1000), mm(1000))];
    const r = revise(b, [
      update("room-bedroom", (room: Room) => {
        room.outline.push(pt(mm(0), mm(0)));
        return { ...room, outline: fresh };
      }),
    ]);
    expect(roomOf(r, "room-bedroom").outline).toEqual(fresh);
    expect(slabOf(r, "slab-ground").outline).toEqual(outline);
  });

  it("in a nested revision, sees the parent's version of the element", () => {
    const parent = revise(base(), [update("room-bathroom", (r: Room) => ({ ...r, name: "Study" }))]);
    const outline = [pt(mm(0), mm(0)), pt(mm(1000), mm(0)), pt(mm(1000), mm(1000))];
    const nested = revise(parent, [update("room-bathroom", (r: Room) => ({ ...r, outline }))]);
    expect(roomOf(nested, "room-bathroom")).toMatchObject({ name: "Study", outline });
  });

  it("changes a component from its current value, in its place", () => {
    const b = base();
    const index = b.components!.doors.findIndex((c) => c.id === "door-type-internal");
    const r = revise(b, [update("door-type-internal", (c: DoorComponent) => ({ ...c, name: "Panel door" }))]);
    expect(r.components!.doors[index]).toEqual({ ...b.components!.doors[index]!, name: "Panel door" });
    expect(b.components!.doors[index]!.name).toBe("Internal door");
  });

  it("names an unknown id", () => {
    const e = thrown(() => revise(base(), [update("wall-rear-kitchen", (w) => w)]));
    expect(e.id).toBe("wall-rear-kitchen");
    expect(e.message).toMatch(/cannot update wall-rear-kitchen: it is not in the model/);
  });

  it("rejects a result with another id", () => {
    const e = thrown(() => revise(base(), [update("wall-north", (w: Wall) => ({ ...w, id: "wall-other" }))]));
    expect(e.id).toBe("wall-north");
    expect(e.message).toMatch(/cannot update wall-north: .*wall-other/);
  });

  it("rejects a result its collection does not accept", () => {
    const e = thrown(() => revise(base(), [update("wall-north", (w: Wall) => ({ ...w, thickness: mm(-1) }))]));
    expect(e.id).toBe("wall-north");
    expect(e.message).toMatch(/cannot update wall-north: not a valid walls entry \(thickness/);
  });

  it("ties an error thrown by the function to the id", () => {
    const e = thrown(() =>
      revise(base(), [
        update("wall-north", () => {
          throw new TypeError("no such field");
        }),
      ]),
    );
    expect(e.id).toBe("wall-north");
    expect(e.message).toMatch(/cannot update wall-north: its function threw: no such field/);
    expect(e.cause).toBeInstanceOf(TypeError);
  });

  it("keeps a RevisionError thrown by the function, such as a failed lookup's", () => {
    const b = base();
    const e = thrown(() => revise(b, [update("wall-north", (w: Wall) => ({ ...w, ...wallOf(b, "wall-gone") }))]));
    expect(e.id).toBe("wall-gone");
  });

  it("says an async function returns a promise, not the element", () => {
    const e = thrown(() =>
      revise(base(), [update("wall-north", (async (w: Wall) => w) as unknown as (w: Wall) => Wall)]),
    );
    expect(e.id).toBe("wall-north");
    expect(e.message).toMatch(/cannot update wall-north: the function returned a promise/);
  });

  it("leaves nothing unhandled when an async function rejects", async () => {
    const unhandled: unknown[] = [];
    const note = (e: unknown) => unhandled.push(e);
    process.on("unhandledRejection", note);
    try {
      const b = base();
      const rejects = (async (w: Wall) => ({ ...w, ...wallOf(b, "wall-gone") })) as unknown as (w: Wall) => Wall;
      expect(() => revise(b, [update("wall-north", rejects)])).toThrow(/returned a promise/);
      await new Promise((r) => setTimeout(r, 10));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", note);
    }
  });

  it("rejects a result with no id", () => {
    const e = thrown(() => revise(base(), [update("wall-north", (() => undefined) as unknown as (w: Wall) => Wall)]));
    expect(e.message).toMatch(/cannot update wall-north: the update returned no id/);
  });

  it("follows the edits before it: an element removed earlier is gone, one added earlier can be updated", () => {
    const b = base();
    const removed = thrown(() => revise(b, [remove("wall-north"), update("wall-north", (w) => w)]));
    expect(removed.id).toBe("wall-north");
    expect(removed.message).toMatch(/cannot update wall-north: it is not in the model/);

    const added = { ...wallOf(b, "wall-north"), id: "wall-added" };
    const r = revise(b, [
      addTo("storey-ground", { walls: [added] }),
      update("wall-added", (w: Wall) => ({ ...w, thickness: mm(400) })),
    ]);
    expect(wallOf(r, "wall-added").thickness).toBe(400);
  });

  it("cannot update a storey", () => {
    const e = thrown(() => revise(base(), [update("storey-ground", (s) => s)]));
    expect(e.message).toMatch(/cannot update storey-ground: revisions cannot change storeys/);
  });
});

describe("revision lookups are read-only", () => {
  it("are typed so a change in place does not compile", () => {
    const b = base();
    // @ts-expect-error a lookup returns the model's own value: spread it into a new one
    expect(() => (wallOf(b, "wall-north").thickness = mm(999))).not.toThrow();
    // @ts-expect-error likewise for a storey
    expect(() => (storeyOf(b, "storey-ground").name = "Renamed")).not.toThrow();
  });
});
