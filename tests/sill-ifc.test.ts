import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { deg } from "../src/backend/model/index.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { dormerCottage, roofWindowCottage } from "./support/roof.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const text = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "sill.ifc" }));
const windowsOf = (m: BuildingModel) => m.storeys.flatMap((s) => s.openings.filter((o) => o.kind === "window"));
/** Wall windows plus dormer windows: every window that can carry a board. */
const sillable = (m: BuildingModel) =>
  windowsOf(m).length + m.storeys.reduce((n, s) => n + (s.dormers?.length ?? 0), 0);
const flags = (ifc: string) => [
  ...ifc.matchAll(/IFCPROPERTYSINGLEVALUE\('HasSillExternal',\$,IFCBOOLEAN\(\.(T|F)\.\),\$\)/g),
];
const sets = (ifc: string) => ifc.match(/IFCPROPERTYSET\([^\n]*'Pset_WindowCommon'/g) ?? [];
const sillItems = (ifc: string) => {
  const style = /#(\d+)=IFCSURFACESTYLE\('sill'/.exec(ifc)?.[1];
  return style ? (ifc.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? []).length : 0;
};

describe("external window sills in the IFC", () => {
  it("writes one sill board per wall window by default, and round-trips", async () => {
    const m = parse(cottage);
    const ifc = await text(m);
    expect(sillItems(ifc)).toBe(sillable(m));
    expect(await roundTripChecks(m, new TextEncoder().encode(ifc))).toEqual([]);
  });

  it("puts every board in the Body of an IfcWindow, so the viewer treats it as part of the window", async () => {
    const ifc = await text(parse(cottage));
    const line = (id: string) => new RegExp(`^#${id}=([^\\n]*);$`, "m").exec(ifc)![1]!;
    const sillStyle = /#(\d+)=IFCSURFACESTYLE\('sill'/.exec(ifc)![1]!;
    const boards = [...ifc.matchAll(new RegExp(`IFCSTYLEDITEM\\(#(\\d+),\\(#${sillStyle}\\)`, "g"))].map((x) => x[1]!);
    const windowBodies = [...ifc.matchAll(/^#\d+=IFCWINDOW\([^\n]*?,#(\d+),'[^']*',[^\n]*;$/gm)].map((x) => {
      const shape = line(x[1]!);
      const rep = /\(#(\d+)\)/.exec(shape)![1]!;
      return line(rep);
    });
    expect(boards.length).toBeGreaterThan(0);
    for (const board of boards)
      expect(
        windowBodies.filter((b) => new RegExp(`[(,]#${board}[,)]`).test(b)),
        board,
      ).toHaveLength(1);
  });

  it("writes none for a window with externalSill false, and expects none", async () => {
    const m = parse(cottage);
    const [first] = windowsOf(m);
    if (first?.kind === "window") first.externalSill = false;
    const ifc = await text(m);
    expect(sillItems(ifc)).toBe(sillable(m) - 1);
    expect(await roundTripChecks(m, new TextEncoder().encode(ifc))).toEqual([]);
  });

  it("reports a missing board against the window", async () => {
    const m = parse(cottage);
    const bare = parse(cottage);
    for (const w of windowsOf(bare)) if (w.kind === "window") w.externalSill = false;
    for (const d of bare.storeys.flatMap((st) => st.dormers ?? [])) d.window.externalSill = false;
    const issues = await roundTripChecks(m, new TextEncoder().encode(await text(bare)));
    const ids = [...windowsOf(m).map((w) => w.id), ...m.storeys.flatMap((st) => (st.dormers ?? []).map((d) => d.id))];
    expect(issues.map((i) => i.id).sort()).toEqual(ids.sort());
    expect(issues[0]!.message).toMatch(/volume/);
  });

  it("leaves a window with a room on both sides without a board", async () => {
    const m = parse(cottage);
    const storey = m.storeys[0]!;
    const win = windowsOf(m).find((w) => w.kind === "window")!;
    const wall = storey.walls.find((w) => w.id === (win as { wallId: string }).wallId)!;
    // A room outside the wall as well as the one inside: both probes hit a room.
    const d = { x: wall.end.x - wall.start.x, y: wall.end.y - wall.start.y };
    const len = Math.hypot(d.x, d.y);
    const { offsetAlongWall: from0, width } = win as unknown as { offsetAlongWall: number; width: number };
    const from = from0 - 200;
    const to = from0 + width + 200;
    const nx = -d.y / len;
    const ny = d.x / len;
    const at = (a: number, c: number) => ({
      x: wall.start.x + (d.x / len) * a + nx * c,
      y: wall.start.y + (d.y / len) * a + ny * c,
    });
    const room = (c0: number, c1: number) =>
      [at(from, c0), at(to, c0), at(to, c1), at(from, c1)] as BuildingModel["storeys"][0]["rooms"][0]["outline"];
    storey.rooms.push({ id: "room-both", name: "Both", outline: room(0, 3000) } as never);
    storey.rooms.push({ id: "room-other", name: "Other", outline: room(-3000, 0) } as never);
    const ifc = await text(m);
    expect(sillItems(ifc)).toBe(sillable(m) - 1);
    expect(await roundTripChecks(m, new TextEncoder().encode(ifc))).toEqual([]);
  });

  it("widens the board with a reveal that splays to the outside, and expects the same width", async () => {
    const m = parse(cottage);
    const living = m.storeys[0]!.openings.find((o) => o.id === "window-living")!;
    if (living.kind !== "window") throw new Error("window-living is not a window");
    living.reveal = { face: "right", angle: deg(45) };
    expect(await roundTripChecks(m, new TextEncoder().encode(await text(m)))).toEqual([]);
    // Against an IFC written without the reveal, the window's board (1300 mm, not 1500) is the wrong size too.
    const issues = await roundTripChecks(m, new TextEncoder().encode(await text(parse(cottage))));
    expect(issues.map((i) => i.id)).toContain("window-living");
  });

  it("has a distinct sill colour", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const sill = STYLES.sill.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "sill") continue;
      expect(Math.hypot(...rgb.map((c, i) => toLinear(c) - sill[i]!)), name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("Pset_WindowCommon.HasSillExternal", () => {
  it("is one shared TRUE set when every window has a board", async () => {
    const ifc = await text(parse(cottage));
    expect(sets(ifc)).toHaveLength(1);
    expect(flags(ifc).map((f) => f[1])).toEqual(["T"]);
  });

  it("adds a FALSE set only when a window has externalSill false", async () => {
    const m = parse(cottage);
    const [first] = windowsOf(m);
    if (first?.kind === "window") first.externalSill = false;
    const ifc = await text(m);
    expect(sets(ifc)).toHaveLength(2);
    expect(
      flags(ifc)
        .map((f) => f[1])
        .sort(),
    ).toEqual(["F", "T"]);
  });

  it("is deterministic", async () => {
    expect(await text(parse(cottage))).toBe(await text(parse(cottage)));
  });

  it("is not written for a roof window alone", async () => {
    const ifc = await text(parse(roofWindowCottage()));
    expect(sets(ifc)).toHaveLength(1);
    const wallWindows = windowsOf(parse(roofWindowCottage())).length;
    expect(sillItems(ifc)).toBe(wallWindows);
  });
});

describe("dormer window sills", () => {
  it("writes the board, expects it and round-trips", async () => {
    const m = parse(dormerCottage());
    const ifc = await text(m);
    expect(sillItems(ifc)).toBeGreaterThan(0);
    expect(await roundTripChecks(m, new TextEncoder().encode(ifc))).toEqual([]);
  });

  it("drops the board and its expected volume with externalSill false", async () => {
    const m = parse(dormerCottage());
    const full = sillItems(await text(m));
    for (const d of m.storeys.flatMap((s) => s.dormers ?? [])) d.window.externalSill = false;
    const ifc = await text(m);
    expect(sillItems(ifc)).toBeLessThan(full);
    expect(await roundTripChecks(m, new TextEncoder().encode(ifc))).toEqual([]);
  });
});
