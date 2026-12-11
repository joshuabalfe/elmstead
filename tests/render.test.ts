/**
 * Plan determinism, SVG snapshot, wall splitting, door and window symbols, labels, PNG size, door
 * geometry, drawing primitives and their SVG.
 */
import { describe, expect, it } from "vitest";
import { roofedCottage, roofWindowCottage, dormerCottage } from "./support/roof.js";
import cottage from "../models/examples/example-cottage/index.js";
import elmstead from "../models/elmstead/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import {
  deg,
  door,
  furnishing,
  m,
  mm,
  pt,
  railing,
  recess,
  roof,
  roofPlane,
  wall,
} from "../src/backend/model/index.js";
import {
  doorGeometry,
  furnishingTags,
  renderFloor,
  renderPlan,
  renderPlanAnnotations,
  renderWallTops,
} from "../src/shared/render/plan.js";
import { svgToPng } from "../src/backend/render/png.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { C, MARGIN, PX_PER_MM } from "../src/shared/render/style.js";
import { el, group, line, polygon, polyline, serialise, text, type Node } from "../src/shared/render/svg.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";
import { isWallOpening } from "../src/shared/schema/openings.js";
import { recessedCottage } from "./support/recess.js";
import { splayedCottage } from "./support/reveal.js";

const model = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
const storey = model.storeys[0]!;
const svg = renderPlan(model, storey, { ids: false });

const ids = (cls: string) => [...svg.matchAll(new RegExp(`class="${cls}" data-id="([^"]+)"`, "g"))].map((x) => x[1]);

describe("plan renderer", () => {
  it("is deterministic", () => {
    expect(renderPlan(model, storey, { ids: false })).toBe(svg);
    expect(renderPlan(model, storey, { ids: true })).toBe(renderPlan(model, storey, { ids: true }));
  });

  it("draws a dormer's opening, front wall and window as a plan indication", () => {
    const plain = roofedCottage();
    const dormered = dormerCottage();
    const [p, d] = [plain.storeys[0]!, dormered.storeys[0]!];
    const drawn = renderPlan(dormered, d, { ids: false });
    expect(drawn).not.toBe(renderPlan(plain, p, { ids: false }));
    expect(drawn).toContain('class="dormer" data-id="dormer-gable"');
    expect(drawn).toContain('class="window" data-id="dormer-gable#window"');
    expect(renderPlan(dormered, d, { ids: true })).toContain(">dormer-gable<");
    // The floor, wall tops and annotations are unchanged; the indication is its own plan layer.
    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations]) {
      expect(render(d).svg).toBe(render(p).svg);
    }
  });

  it("fills a ground slab with the ground colour in the plan and the floor overlay", () => {
    const ground = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    ground.storeys[0]!.slabs[0]!.material = "ground";
    const groundStorey = ground.storeys[0]!;
    expect(renderPlan(ground, groundStorey, { ids: false })).toContain(`fill="${C.ground}"`);
    expect(renderFloor(groundStorey).svg).toContain(`fill="${C.ground}"`);
    expect(svg).not.toContain(`fill="${C.ground}"`);
    expect(renderFloor(storey).svg).not.toContain(`fill="${C.ground}"`);
  });

  it("fills a paving slab with the paving colour in the plan and the floor overlay", () => {
    const paving = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    paving.storeys[0]!.slabs[0]!.material = "paving";
    const pavingStorey = paving.storeys[0]!;
    expect(renderPlan(paving, pavingStorey, { ids: false })).toContain(`fill="${C.paving}"`);
    expect(renderFloor(pavingStorey).svg).toContain(`fill="${C.paving}"`);
    expect(svg).not.toContain(`fill="${C.paving}"`);
    expect(renderFloor(storey).svg).not.toContain(`fill="${C.paving}"`);
  });

  it("fills a grass slab with the grass colour in the plan and the floor overlay", () => {
    const grass = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    grass.storeys[0]!.slabs[0]!.material = "grass";
    const grassStorey = grass.storeys[0]!;
    expect(renderPlan(grass, grassStorey, { ids: false })).toContain(`fill="${C.grass}"`);
    expect(renderFloor(grassStorey).svg).toContain(`fill="${C.grass}"`);
    expect(svg).not.toContain(`fill="${C.grass}"`);
    expect(renderFloor(storey).svg).not.toContain(`fill="${C.grass}"`);
  });

  it("fills a soil slab with the soil colour in the plan and the floor overlay", () => {
    const soil = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    soil.storeys[0]!.slabs[0]!.material = "soil";
    const soilStorey = soil.storeys[0]!;
    expect(renderPlan(soil, soilStorey, { ids: false })).toContain(`fill="${C.soil}"`);
    expect(renderFloor(soilStorey).svg).toContain(`fill="${C.soil}"`);
    expect(svg).not.toContain(`fill="${C.soil}"`);
    expect(renderFloor(storey).svg).not.toContain(`fill="${C.soil}"`);
  });

  it("matches the committed reference drawing (update with: npx vitest run -u)", async () => {
    await expect(svg).toMatchFileSnapshot("__snapshots__/example-cottage.storey-ground.plan.svg");
  });

  it("splits each wall around its openings", () => {
    const pieces = ids("wall");
    const per = (id: string) => pieces.filter((p) => p === id).length;
    expect(per("wall-south")).toBe(4); // two windows and the front door
    expect(per("wall-north")).toBe(3); // back door and kitchen window
    expect(per("wall-east")).toBe(2);
    expect(per("wall-west")).toBe(1);
    expect(per("wall-hall-west")).toBe(3);
    expect(pieces).toHaveLength(18);
  });

  it("dimensions every room wall to wall, east–west then north–south", () => {
    for (const r of storey.rooms) {
      const g = svg.match(new RegExp(`<g class="room-dimensions" data-id="${r.id}">([\\s\\S]*?)</g>`))?.[1] ?? "";
      const figures = [...g.matchAll(/>(\d+)<\/text>/g)].map((x) => Number(x[1]));
      const pts = r.dimensionOutline ?? r.outline;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      expect(figures, r.id).toEqual([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]);
    }
  });

  it("measures a room's dimension outline when it has one", () => {
    const outlined = structuredClone(model);
    const living = outlined.storeys[0]!.rooms.find((r) => r.id === "room-living")!;
    living.dimensionOutline = [
      pt(mm(900), mm(900)),
      pt(mm(3000), mm(900)),
      pt(mm(3000), mm(2500)),
      pt(mm(900), mm(2500)),
    ];
    const out = renderPlan(outlined, outlined.storeys[0]!, { ids: false });
    const g = out.match(/<g class="room-dimensions" data-id="room-living">([\s\S]*?)<\/g>/)?.[1] ?? "";
    const figures = [...g.matchAll(/>(\d+)<\/text>/g)].map((x) => Number(x[1]));
    expect(figures).toEqual([2100, 1600]);
  });

  describe("true north up", () => {
    const turned = (northAngle: number) => ({ ...model, site: { ...model.site, northAngle } }) as typeof model;
    const arrowAt = (out: string) => ({ x: Number(out.match(/width="(\d+)"/)![1]) - 35, y: 40 });
    const nAt = (out: string) =>
      out
        .match(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>N<\/text>/)!
        .slice(1)
        .map(Number);
    /** Every corner of every wall piece, in sheet px. */
    const wallPoints = (out: string, id?: string) =>
      [...out.matchAll(/<polygon points="([^"]+)" class="wall" data-id="([^"]+)"/g)]
        .filter((x) => !id || x[2] === id)
        .flatMap((x) => x[1]!.split(" ").map((p) => p.split(",").map(Number) as [number, number]));
    const centre = (pts: [number, number][]) =>
      pts.reduce(([x, y], [px, py]) => [x + px / pts.length, y + py / pts.length], [0, 0]);

    it("points the north arrow straight up on a turned sheet", () => {
      const out = renderPlan(turned(135), storey, { ids: false });
      expect(out).toContain("rotate(0)");
      const [x, y] = nAt(out);
      expect(x).toBe(arrowAt(out).x);
      expect(y).toBeLessThan(arrowAt(out).y);
    });

    it("keeps plan +y up in project orientation, with the arrow turned to site.northAngle", () => {
      const out = renderPlan(turned(135), storey, { ids: false, orientation: "project" });
      // Apart from the north arrow, it is the plan of a model with no north angle.
      const arrowless = (svg: string) => svg.replace(/rotate\(-?[\d.]+\)/, "").replace(/<text[^>]*>N<\/text>/, "");
      expect(arrowless(out)).toBe(arrowless(renderPlan(model, storey, { ids: false })));
      // 135° counter-clockwise from up is down-left on screen, so the N sits left of and below the centre.
      const [x, y] = nAt(out);
      expect(x).toBeLessThan(arrowAt(out).x);
      expect(y).toBeGreaterThan(arrowAt(out).y);
    });

    it("turns the drawing so plan +y points along site.northAngle's opposite", () => {
      // At 135° plan +y is true south-east: down and to the right on a north-up sheet.
      const out = renderPlan(turned(135), storey, { ids: false });
      const [nx, ny] = centre(wallPoints(out, "wall-north"));
      const [sx, sy] = centre(wallPoints(out, "wall-south"));
      expect(nx).toBeGreaterThan(sx);
      expect(ny).toBeGreaterThan(sy);
    });

    it("sizes the sheet to the turned drawing and keeps every wall inside its margins", () => {
      const plain = renderPlan(model, storey, { ids: false });
      const size = (out: string): [number, number] => [
        Number(out.match(/width="(\d+)"/)![1]),
        Number(out.match(/height="(\d+)"/)![1]),
      ];
      const [w, h] = size(plain);
      const [w90, h90] = size(renderPlan(turned(90), storey, { ids: false }));
      expect(w90 - 170).toBeCloseTo(h - 190, -1); // a quarter turn swaps the drawing's width and depth
      expect(h90 - 190).toBeCloseTo(w - 170, -1);
      const out = renderPlan(turned(135), storey, { ids: false });
      const [W, H] = size(out);
      for (const [x, y] of wallPoints(out)) {
        expect(x).toBeGreaterThanOrEqual(59);
        expect(x).toBeLessThanOrEqual(W - 109);
        expect(y).toBeGreaterThanOrEqual(69);
        expect(y).toBeLessThanOrEqual(H - 119);
      }
    });

    it("keeps room names and areas horizontal on a turned sheet", () => {
      const out = renderPlan(turned(135), storey, { ids: false });
      for (const r of storey.rooms) {
        const label = out.match(new RegExp(`<text[^>]*>${r.name}</text>`))![0];
        expect(label, r.id).not.toContain("transform");
      }
    });
  });

  it("draws one symbol per door and window, and every room", () => {
    expect(ids("door").sort()).toEqual(
      storey.openings
        .filter((o) => o.kind === "door")
        .map((o) => o.id)
        .sort(),
    );
    expect(ids("window").sort()).toEqual(
      storey.openings
        .filter((o) => o.kind === "window")
        .map((o) => o.id)
        .sort(),
    );
    expect(ids("room").sort()).toEqual(storey.rooms.map((r) => r.id).sort());
  });

  it("labels rooms with name and area", () => {
    expect(svg).toContain(">Living room<");
    expect(svg).toContain(">11.2 m²<");
    expect(svg).toContain(">6.2 m²<"); // hall 1.10 × 5.60
  });

  it("only draws element ids when asked", () => {
    expect(svg).not.toContain(">wall-south<");
    expect(renderPlan(model, storey, { ids: true })).toContain(">wall-south<");
  });

  it("leaves a wall uncut by an opening above the cut plane, and draws it dashed", () => {
    const withFanlight = structuredClone(model);
    const s = withFanlight.storeys[0]!;
    const front = s.openings.filter(isWallOpening).find((o) => o.id === "door-front")!;
    s.openings.push({
      kind: "window",
      id: "window-fanlight",
      wallId: front.wallId,
      offsetAlongWall: front.offsetAlongWall,
      width: front.width,
      height: mm(300),
      sillHeight: mm(2200),
    });
    const out = renderPlan(withFanlight, s, { ids: false });
    const pieces = [...out.matchAll(/class="wall" data-id="wall-south"/g)].length;
    expect(pieces).toBe(4); // unchanged: the fanlight does not split the wall again
    expect(out).toContain('class="window" data-id="window-fanlight" data-cut="false"');
  });

  describe("a recess", () => {
    /** Each polygon's points for one wall, as [x, y] pairs in px. */
    const wallPieces = (out: string, id: string) =>
      [...out.matchAll(new RegExp(`<polygon points="([^"]+)" class="wall" data-id="${id}"`, "g"))].map((x) =>
        x[1]!.split(" ").map((p) => p.split(",").map(Number) as [number, number]),
      );
    const shoelace = (pts: [number, number][]) =>
      Math.abs(
        pts.reduce((a, [x, y], i) => a + x * pts[(i + 1) % pts.length]![1] - pts[(i + 1) % pts.length]![0] * y, 0),
      ) / 2;
    const wallArea = (out: string) => wallPieces(out, "wall-south").reduce((a, p) => a + shoelace(p), 0);
    const planOf = (m: ReturnType<typeof recessedCottage>) => renderPlan(m, m.storeys[0]!, { ids: false });
    const plain = planOf(BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage))));

    /** The south wall's pieces, and a converter from (mm along the wall, mm across it from the outside face) to sheet px. */
    const southPieces = (out: string) => {
      const pieces = wallPieces(out, "wall-south");
      const [ox, oy] = pieces[0]![0]!; // the wall's start, on its outside (right) face
      return { pieces, px: (along: number, across: number): [number, number] => [ox + along / 10, oy - across / 10] };
    };
    /** The one piece with this many corners. */
    const pieceWith = (out: string, corners: number) => southPieces(out).pieces.filter((p) => p.length === corners);
    const withRecesses = (...made: ReturnType<typeof recess>[]) => {
      const m = recessedCottage();
      m.storeys[0]!.recesses = made;
      return m;
    };
    const southWall = () => recessedCottage().storeys[0]!.walls.find((w) => w.id === "wall-south")!;
    const alcove = (id: string, face: "north" | "south", offset: number, width: number) =>
      recess(id, southWall(), face, mm(offset), { width: mm(width), depth: mm(100), height: mm(2000) });

    it("steps the wall's fill back at the recess, as one piece with no seam", () => {
      const out = planOf(recessedCottage());
      // 1 px = 10 mm, so the 700 × 100 mm pocket is 70 × 10 px.
      expect(wallArea(plain) - wallArea(out)).toBeCloseTo(700, 6);
      const { pieces, px } = southPieces(out);
      expect(pieces.length).toBe(southPieces(plain).pieces.length);
      // The stretch between the window and the door: its four corners and the notch's four, the left (inside) face last.
      expect(pieceWith(out, 8)).toEqual([
        [
          px(2575, 0),
          px(3950, 0),
          px(3950, 200),
          px(3500, 200),
          px(3500, 100),
          px(2800, 100),
          px(2800, 200),
          px(2575, 200),
        ],
      ]);
    });

    it("steps the other edge for a recess in the wall's right face", () => {
      const out = planOf(withRecesses(alcove("recess-alcove", "south", 2800, 700)));
      expect(wallArea(plain) - wallArea(out)).toBeCloseTo(700, 6);
      const { px } = southPieces(out);
      // The south wall runs east with its body to the north, so the right (outside) face is the lower edge.
      expect(pieceWith(out, 8)).toEqual([
        [
          px(2575, 0),
          px(2800, 0),
          px(2800, 100),
          px(3500, 100),
          px(3500, 0),
          px(3950, 0),
          px(3950, 200),
          px(2575, 200),
        ],
      ]);
    });

    it("keeps one corner where a recess is flush with the start or end of a stretch", () => {
      for (const [offset, expectedFrom] of [
        [0, 0],
        [7300, 7300],
      ] as const) {
        const out = planOf(withRecesses(alcove("recess-alcove", "north", offset, 700)));
        expect(wallArea(plain) - wallArea(out), `offset ${offset}`).toBeCloseTo(700, 6);
        const flush = pieceWith(out, 7);
        expect(flush, `offset ${offset}`).toHaveLength(1);
        const { px } = southPieces(out);
        expect(flush[0]!.some(([x, y]) => x === px(expectedFrom, 100)[0] && y === px(expectedFrom, 100)[1])).toBe(true);
        for (const piece of southPieces(out).pieces)
          piece.forEach(([x, y], i) => {
            const next = piece[(i + 1) % piece.length]!;
            expect([x, y], `offset ${offset}`).not.toEqual(next);
          });
      }
    });

    it("steps a stretch once for each of two recesses in it, in order along the face", () => {
      const out = planOf(withRecesses(alcove("recess-a", "north", 3100, 300), alcove("recess-b", "north", 2700, 300)));
      expect(wallArea(plain) - wallArea(out)).toBeCloseTo(600, 6);
      const { px } = southPieces(out);
      // Listed out of order on purpose: the steps still run along the wall.
      expect(pieceWith(out, 12)).toEqual([
        [
          px(2575, 0),
          px(3950, 0),
          px(3950, 200),
          px(3400, 200),
          px(3400, 100),
          px(3100, 100),
          px(3100, 200),
          px(3000, 200),
          px(3000, 100),
          px(2700, 100),
          px(2700, 200),
          px(2575, 200),
        ],
      ]);
    });

    describe("beside a splayed window", () => {
      // window-living is splayed 45° towards the inside (left) face: it reaches 1275 to 2675 there and 1375 to 2575 on the outside.
      const splayed = (...made: ReturnType<typeof recess>[]) => {
        const m = splayedCottage();
        m.storeys[0]!.recesses = made;
        return m;
      };
      const splayedPlain = planOf(splayedCottage());

      it("starts a recess in the left face where that face's stretch starts, not the right face's", () => {
        const out = planOf(splayed(alcove("recess-alcove", "north", 2675, 700)));
        expect(wallArea(splayedPlain) - wallArea(out)).toBeCloseTo(700, 6);
        const { px } = southPieces(out);
        // The stretch starts square on the outside face (2575), bends in the middle of the wall, and reaches the
        // splay's wide end (2675) on the inside face. The notch starts exactly there, so that corner is not repeated.
        expect(pieceWith(out, 8)).toEqual([
          [
            px(2575, 0),
            px(3950, 0),
            px(3950, 200),
            px(3375, 200),
            px(3375, 100),
            px(2675, 100),
            px(2675, 200),
            px(2575, 100),
          ],
        ]);
      });

      it("clips a recess in the left face to that face's own stretch", () => {
        // 2600 starts inside the window's splay on the left face (a model the checks reject), so the part past 2675 is all that is cut.
        const out = planOf(splayed(alcove("recess-alcove", "north", 2600, 700)));
        expect(wallArea(splayedPlain) - wallArea(out)).toBeCloseTo(625, 6);
      });

      it("starts a recess in the right face where the right face's stretch starts", () => {
        const out = planOf(splayed(alcove("recess-alcove", "south", 2575, 700)));
        expect(wallArea(splayedPlain) - wallArea(out)).toBeCloseTo(700, 6);
      });
    });

    it("steps the wall tops overlay the same way", () => {
      const m = recessedCottage();
      const area = (o: { svg: string }) => wallArea(o.svg);
      expect(
        area(renderWallTops(BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage))).storeys[0]!)) -
          area(renderWallTops(m.storeys[0]!)),
      ).toBeCloseTo(700, 6);
    });

    it("has an element group carrying its id, with no door or window symbol", () => {
      const out = planOf(recessedCottage());
      expect(out).toContain('<g class="recess" data-id="recess-alcove" data-cut="true">');
      const group = out.match(/<g class="recess" data-id="recess-alcove"[^>]*>([\s\S]*?)<\/g>/)![1]!;
      expect(group).not.toMatch(/dasharray|<line|<polyline/);
    });

    it("is drawn dashed over a whole wall when the cut plane misses it", () => {
      const m = recessedCottage();
      Object.assign(m.storeys[0]!.recesses![0]!, { sillHeight: mm(1300), height: mm(900) });
      const out = planOf(m);
      expect(wallArea(out)).toBeCloseTo(wallArea(plain), 6);
      const group = out.match(/<g class="recess" data-id="recess-alcove" data-cut="false">([\s\S]*?)<\/g>/)![1]!;
      expect(group).toContain('stroke-dasharray="4 2"');
    });

    it("does not change the plan's extent, and a storey with none is drawn as before", () => {
      const size = (o: string) => o.match(/<svg[^>]*width="(\d+)"[^>]*height="(\d+)"/)!.slice(1);
      expect(size(planOf(recessedCottage()))).toEqual(size(plain));
      const empty = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
      empty.storeys[0]!.recesses = [];
      expect(planOf(empty)).toBe(plain);
    });
  });

  describe("a splayed reveal", () => {
    /** Each polygon's points for one element, as [x, y] pairs in px. */
    const polygons = (out: string, cls: string, id: string) =>
      [...out.matchAll(new RegExp(`<polygon points="([^"]+)"[^>]*class="${cls}" data-id="${id}"`, "g"))].map((x) =>
        x[1]!.split(" ").map((p) => p.split(",").map(Number)),
      );
    const windowOutline = (out: string, id: string) => {
      const group = out.match(new RegExp(`<g class="window" data-id="${id}"[^>]*>([\\s\\S]*?)</g>`))![1]!;
      return group
        .match(/<polygon points="([^"]+)"/)![1]!
        .split(" ")
        .map((p) => p.split(",").map(Number));
    };

    it("ends the wall either side at an angle from the middle to the splayed face", () => {
      const m = splayedCottage();
      const out = renderPlan(m, m.storeys[0]!, { ids: false });
      // South wall, west to east: corner to living window, living window to front door, then square on.
      const south = polygons(out, "wall", "wall-south");
      expect(south.map((p) => p.length)).toEqual([5, 5, 4, 4]);
      // At 1 px = 10 mm the 100 mm splay is 10 px at the inside (left, upper) face and none at the outside.
      const [, , bend, inside] = south[0]!;
      expect(south[0]!.slice(0, 2)).toEqual([
        [60, 670],
        [197.5, 670],
      ]);
      expect([bend, inside]).toEqual([
        [197.5, 660],
        [187.5, 650],
      ]);
      expect(windowOutline(out, "window-living")).toHaveLength(6);
    });

    it("bends both ends of a stretch between two splayed openings", () => {
      const m = splayedCottage();
      const s = m.storeys[0]!;
      const bedroom = s.openings.filter(isWallOpening).find((o) => o.id === "window-bedroom")!;
      if (bedroom.kind === "window") bedroom.reveal = { face: "left", angle: deg(45) };
      s.openings = s.openings.filter((o) => o.id !== "door-front"); // so the two windows are neighbours
      const out = renderPlan(m, s, { ids: false });
      expect(polygons(out, "wall", "wall-south").map((p) => p.length)).toEqual([5, 6, 5]);
    });

    it("leaves out a stretch a splay runs into, rather than drawing it twisted", () => {
      // The living window's inside splay reaches 2675; the bedroom window, moved to 2625, starts
      // 50 mm after it on the outside face. The checks report the overlap; the plan stays sane.
      const m = splayedCottage();
      m.storeys[0]!.openings.filter(isWallOpening).find((o) => o.id === "window-bedroom")!.offsetAlongWall = mm(2625);
      const out = renderPlan(m, m.storeys[0]!, { ids: false });
      expect(polygons(out, "wall", "wall-south").map((p) => p.length)).toEqual([5, 4, 4]);
    });

    it("dashes the splayed outline of a window the cut misses", () => {
      const m = splayedCottage();
      const living = m.storeys[0]!.openings.filter(isWallOpening).find((o) => o.id === "window-living")!;
      living.sillHeight = mm(1500);
      const out = renderPlan(m, m.storeys[0]!, { ids: false });
      const group = out.match(/<g class="window" data-id="window-living" data-cut="false">([\s\S]*?)<\/g>/)![1]!;
      expect(group.match(/<polygon points="([^"]+)"/)![1]!.split(" ")).toHaveLength(6);
    });
  });

  it("writes a PNG at 2× the SVG size", () => {
    const png = svgToPng(svg);
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    const [sw, sh] = [Number(svg.match(/width="(\d+)"/)![1]), Number(svg.match(/height="(\d+)"/)![1])];
    expect([w, h]).toEqual([sw * 2, sh * 2]);
  });
});

describe("railings on the plan", () => {
  const withRailing = (r: ReturnType<typeof railing>) => {
    const m = structuredClone(model);
    m.storeys[0]!.railings = [r];
    return m;
  };
  const width = (svg: string) => Number(svg.match(/width="(\d+)"/)![1]);

  it("draws a group with its id, rail line, post ticks and optional id label", () => {
    const m = withRailing(railing("railing-a", pt(mm(500), mm(500)), pt(mm(3500), mm(500)), { height: mm(900) }));
    const s = m.storeys[0]!;
    const plan = renderPlan(m, s, { ids: false });
    expect(plan).toContain('class="railing" data-id="railing-a"');
    const body = plan.match(/<g class="railing" data-id="railing-a">([\s\S]*?)<\/g>/)![1]!;
    expect(body).toContain(`stroke="${C.railing}"`);
    expect([...body.matchAll(/<line /g)]).toHaveLength(21); // the rail plus one tick at each of 20 posts
    expect(plan).not.toContain(">railing-a<");
    expect(renderPlan(m, s, { ids: true })).toContain(">railing-a<");
  });

  it("draws only the rail line for a wall-mounted railing, with no post ticks", () => {
    const m = withRailing(
      railing("railing-wall", pt(mm(500), mm(500)), pt(mm(3500), mm(500)), {
        height: mm(900),
        mounting: "wall",
      }),
    );
    const s = m.storeys[0]!;
    const plan = renderPlan(m, s, { ids: false });
    expect(plan).toContain('class="railing" data-id="railing-wall"');
    const body = plan.match(/<g class="railing" data-id="railing-wall">([\s\S]*?)<\/g>/)![1]!;
    expect(body).toContain(`stroke="${C.railing}"`);
    expect([...body.matchAll(/<line /g)]).toHaveLength(1); // the rail alone, no posts
  });

  it("includes an outlying railing in the plan extent but not in the shared overlay bounds", () => {
    const outlying = railing("railing-out", pt(m(20), m(20)), pt(m(22), m(20)), { height: mm(900) });
    const withRail = withRailing(outlying);
    const plain = structuredClone(withRail);
    plain.storeys[0]!.railings = [];
    expect(width(renderPlan(withRail, withRail.storeys[0]!, { ids: false }))).toBeGreaterThan(
      width(renderPlan(plain, plain.storeys[0]!, { ids: false })),
    );

    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations]) {
      expect(render(withRail.storeys[0]!).bounds).toEqual(render(plain.storeys[0]!).bounds);
      expect(render(withRail.storeys[0]!).svg).not.toContain("railing");
    }
  });

  it("draws railings before the stair layer", () => {
    const street = elmstead.storeys.find((s) => s.id === "storey-street")!;
    const plan = renderPlan(elmstead, street, { ids: false });
    const railingAt = plan.indexOf('class="railing"');
    expect(railingAt).toBeGreaterThan(-1);
    expect(plan.indexOf('class="stair"')).toBeGreaterThan(railingAt);
  });
});

describe("furnishings on the plan", () => {
  const withFurnishings = (...list: ReturnType<typeof furnishing>[]) => {
    const m = structuredClone(model);
    delete m.storeys[0]!.downpipes; // the demo downpipes widen the sheet; these tests measure from its corner
    m.storeys[0]!.furnishings = list;
    return m;
  };
  const project = { ids: false, orientation: "project" as const };
  /** The polygons of one furnishing's group, as plan millimetres: the cottage's extent is x 0 and y 6000 at its top left. */
  const outlines = (plan: string, id: string) => {
    const body = plan.match(new RegExp(`<g class="furnishing" data-id="${id}">([\\s\\S]*?)</g>`))![1]!;
    return [...body.matchAll(/<polygon points="([^"]+)"[^>]*stroke="([^"]+)"/g)].map((poly) => ({
      stroke: poly[2],
      points: poly[1]!.split(" ").map((p) => {
        const [x, y] = p.split(",").map(Number) as [number, number];
        return { x: (x - MARGIN.left) / PX_PER_MM, y: 6000 - (y - MARGIN.top) / PX_PER_MM };
      }),
    }));
  };
  const extent = (polys: { points: { x: number; y: number }[] }[]) => {
    const pts = polys.flatMap((p) => p.points);
    return {
      minX: Math.min(...pts.map((p) => p.x)),
      maxX: Math.max(...pts.map((p) => p.x)),
      minY: Math.min(...pts.map((p) => p.y)),
      maxY: Math.max(...pts.map((p) => p.y)),
    };
  };
  const near = (a: ReturnType<typeof extent>, b: ReturnType<typeof extent>) => {
    for (const k of ["minX", "maxX", "minY", "maxY"] as const) expect(a[k], k).toBeCloseTo(b[k], -1);
  };
  const furnished = (f: ReturnType<typeof furnishing>) => {
    const m = withFurnishings(f);
    return renderPlan(m, m.storeys[0]!, project);
  };

  it("draws a table as its top alone, the full size, in the furniture colour", () => {
    const polys = outlines(furnished(furnishing("table-a", "table", pt(mm(2000), mm(1500)))), "table-a");
    expect(polys).toHaveLength(1);
    expect(polys[0]!.stroke).toBe(C.furniture);
    near(extent(polys), { minX: 1250, maxX: 2750, minY: 1100, maxY: 1900 });
  });

  it("draws a chair as a seat and a back, with no legs", () => {
    const polys = outlines(furnished(furnishing("chair-a", "chair", pt(mm(2000), mm(1500)))), "chair-a");
    expect(polys).toHaveLength(2);
    near(extent(polys), { minX: 1775, maxX: 2225, minY: 1275, maxY: 1725 });
  });

  it("draws a bath's base outline with its four rim strips, in the sanitary colour", () => {
    const polys = outlines(furnished(furnishing("bath-a", "bath", pt(mm(2000), mm(1500)))), "bath-a");
    expect(polys).toHaveLength(5);
    expect(new Set(polys.map((p) => p.stroke))).toEqual(new Set([C.sanitary]));
    near(extent(polys), { minX: 1150, maxX: 2850, minY: 1150, maxY: 1850 });
  });

  it("turns a sofa a quarter turn counter-clockwise about its centre", () => {
    const plain = outlines(furnished(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)))), "sofa-a");
    const turned = outlines(
      furnished(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)), { rotation: deg(90) })),
      "sofa-a",
    );
    near(extent(plain), { minX: 1000, maxX: 3000, minY: 1550, maxY: 2450 });
    near(extent(turned), { minX: 1550, maxX: 2450, minY: 1000, maxY: 3000 });
    expect(turned).toHaveLength(plain.length);
  });

  it("turns with the sheet, so a furnishing keeps its place against the walls", () => {
    const m = withFurnishings(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))));
    m.site.northAngle = deg(90);
    const centreOf = (points: string) => {
      const pts = points.split(" ").map((p) => p.split(",").map(Number) as [number, number]);
      return { x: pts.reduce((n, p) => n + p[0], 0) / pts.length, y: pts.reduce((n, p) => n + p[1], 0) / pts.length };
    };
    const room = (plan: string) =>
      centreOf(plan.match(/<polygon points="([^"]+)" class="room" data-id="room-living"/)![1]!);
    const sofa = (plan: string) => {
      const body = plan.match(/<g class="furnishing" data-id="sofa-a">([\s\S]*?)<\/g>/)![1]!;
      return centreOf([...body.matchAll(/points="([^"]+)"/g)].map((poly) => poly[1]).join(" "));
    };
    const gap = (orientation: "project" | "north") => {
      const plan = renderPlan(m, m.storeys[0]!, { ids: false, orientation });
      const [r, f] = [room(plan), sofa(plan)];
      return { x: f.x - r.x, y: f.y - r.y };
    };
    const [flat, turned] = [gap("project"), gap("north")];
    expect(Math.hypot(turned.x, turned.y)).toBeCloseTo(Math.hypot(flat.x, flat.y), 0);
    expect(Math.hypot(turned.x - flat.x, turned.y - flat.y)).toBeGreaterThan(10);
  });

  it("has no furnishing group on an unfurnished storey", () => {
    expect(svg).not.toContain("furnishing");
  });

  it("draws furnishings after the walls and before the railings and stairs", () => {
    const street = structuredClone(elmstead);
    const storey = street.storeys.find((s) => s.id === "storey-street")!;
    storey.furnishings = [furnishing("table-a", "table", pt(m(1), m(1)))];
    const plan = renderPlan(street, storey, { ids: false });
    const at = plan.indexOf('class="furnishing"');
    expect(at).toBeGreaterThan(-1);
    expect(plan.indexOf('class="railing"')).toBeGreaterThan(at);
    expect(plan.indexOf('class="stair"')).toBeGreaterThan(at);
    const ground = structuredClone(elmstead);
    const gs = ground.storeys.find((s) => s.id === "storey-ground")!;
    gs.furnishings = [furnishing("table-a", "table", pt(m(1), m(1)))];
    const gp = renderPlan(ground, gs, { ids: false });
    expect(gp.lastIndexOf('class="wall"')).toBeLessThan(gp.indexOf('class="furnishing"'));
  });

  it("includes an outlying furnishing in the plan extent but not in the shared overlay bounds", () => {
    const outlying = withFurnishings(furnishing("sofa-out", "sofa", pt(m(20), m(20))));
    const plain = structuredClone(outlying);
    plain.storeys[0]!.furnishings = [];
    const width = (svg: string) => Number(svg.match(/width="(\d+)"/)![1]);
    expect(width(renderPlan(outlying, outlying.storeys[0]!, { ids: false }))).toBeGreaterThan(
      width(renderPlan(plain, plain.storeys[0]!, { ids: false })),
    );
    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations]) {
      expect(render(outlying.storeys[0]!).bounds).toEqual(render(plain.storeys[0]!).bounds);
      expect(render(outlying.storeys[0]!).svg).not.toContain("furnishing");
    }
  });

  /** The `<text>` nodes of one furnishing's group: attributes and content. */
  const labelTexts = (plan: string, id: string) => {
    const body = plan.match(new RegExp(`<g class="furnishing" data-id="${id}">([\\s\\S]*?)</g>`))![1]!;
    return [...body.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map((t) => ({
      attrs: t[1]!,
      content: t[2]!,
      x: Number(/ ?x="([^"]+)"/.exec(t[1]!)![1]),
      y: Number(/ y="([^"]+)"/.exec(t[1]!)![1]),
    }));
  };

  it("labels a furnishing with what it is and its size, centred on it", () => {
    const labels = labelTexts(furnished(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)))), "sofa-a");
    expect(labels.map((l) => l.content)).toEqual(["Sofa", "2000 × 900 × 850"]);
    for (const l of labels) expect(l.x).toBeCloseTo(MARGIN.left + 2000 * PX_PER_MM, 5);
  });

  it("labels a named furnishing with its name", () => {
    const f = furnishing("table-a", "table", pt(mm(2000), mm(1500)), { name: "Dining table", width: mm(1800) });
    expect(labelTexts(furnished(f), "table-a").map((l) => l.content)).toEqual(["Dining table", "1800 × 800 × 750"]);
  });

  it("keeps a label upright and in place when the furnishing turns", () => {
    const at = pt(mm(2000), mm(2000));
    const flat = labelTexts(furnished(furnishing("sofa-a", "sofa", at)), "sofa-a");
    const turned = labelTexts(furnished(furnishing("sofa-a", "sofa", at, { rotation: deg(90) })), "sofa-a");
    expect(turned.map((l) => [l.x, l.y, l.content])).toEqual(flat.map((l) => [l.x, l.y, l.content]));
    expect(turned.map((l) => l.attrs).join(" ")).not.toContain("transform");
  });

  it("draws a label in a colour the plan-versus-3D comparison ignores, with no halo or backing", () => {
    const labels = labelTexts(furnished(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)))), "sofa-a");
    expect(labels).toHaveLength(2);
    for (const l of labels) {
      expect(l.attrs).toContain(`fill="${C.ink}"`);
      expect(l.attrs).not.toMatch(/stroke|paint-order/);
    }
    expect(isIgnoredColour(C.ink)).toBe(true);
  });

  it("draws a label whether or not ids are on, and puts the id below it", () => {
    const m = withFurnishings(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))));
    const plain = labelTexts(renderPlan(m, m.storeys[0]!, { ids: false, orientation: "project" }), "sofa-a");
    const withIds = labelTexts(renderPlan(m, m.storeys[0]!, { ids: true, orientation: "project" }), "sofa-a");
    expect(plain.map((l) => l.content)).toEqual(["Sofa", "2000 × 900 × 850"]);
    expect(withIds.map((l) => l.content)).toEqual(["Sofa", "2000 × 900 × 850", "sofa-a"]);
    const [, size, id] = withIds;
    expect(id!.y).toBeGreaterThan(size!.y);
  });

  it("gives the viewer each label's text, centre and top, which counts the storey's elevation and the raise", () => {
    const m = withFurnishings(
      furnishing("sofa-a", "sofa", pt(mm(2000), mm(1500))),
      furnishing("shelf-a", "shelf", pt(mm(500), mm(600)), { elevationOffset: mm(900) }),
    );
    const storey = { ...m.storeys[0]!, elevation: mm(3000) };
    expect(furnishingTags(storey)).toEqual([
      { id: "sofa-a", title: "Sofa", size: "2000 × 900 × 850", at: { x: 2000, y: 1500 }, top: 3850 },
      { id: "shelf-a", title: "Shelf", size: "800 × 300 × 1800", at: { x: 500, y: 600 }, top: 5700 },
    ]);
  });

  it("draws no label on the shared renderers", () => {
    const m = withFurnishings(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))));
    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations]) {
      const { svg } = render(m.storeys[0]!);
      expect(svg).not.toContain("Sofa");
      expect(svg).not.toContain("2000 × 900 × 850");
    }
  });

  it("does not widen the sheet to fit a label wider than its furnishing", () => {
    const sheet = (name: string) => {
      const m = withFurnishings(furnishing("chair-a", "chair", pt(mm(5600), mm(3000)), { name }));
      const svg = renderPlan(m, m.storeys[0]!, project);
      return [svg.match(/width="(\d+)"/)![1], svg.match(/height="(\d+)"/)![1]];
    };
    expect(sheet("A very long name for a small chair that would run past the sheet")).toEqual(sheet("C"));
  });

  it("draws the id only with the flag", () => {
    const m = withFurnishings(furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))));
    expect(renderPlan(m, m.storeys[0]!, { ids: false })).not.toContain(">sofa-a<");
    const labelled = renderPlan(m, m.storeys[0]!, { ids: true });
    expect(labelled).toContain(">sofa-a<");
    expect(labelled).toMatch(new RegExp(`<text[^>]*fill="${C.id}"[^>]*>sofa-a<`));
  });

  it("is deterministic", () => {
    const m = withFurnishings(furnishing("bed-a", "bed", pt(mm(2000), mm(2000)), { rotation: deg(37) }));
    expect(renderPlan(m, m.storeys[0]!, { ids: true })).toBe(renderPlan(m, m.storeys[0]!, { ids: true }));
  });
});

describe("roofs stay off the plan", () => {
  // A roof whose outline overhangs every wall, room and slab, so it would widen the sheet if drawn.
  const roofed = () => {
    const out = structuredClone(model);
    out.storeys[0]!.roofs = [
      roof("roof-over", [
        roofPlane("roof-over-plane", [pt(m(-5), m(-5)), pt(m(30), m(-5)), pt(m(30), m(30)), pt(m(-5), m(30))], {
          eaves: { start: pt(m(-5), m(30)), end: pt(m(-5), m(-5)) },
          eavesHeight: m(2.4),
          pitch: deg(30),
          thickness: mm(200),
        }),
      ]),
    ];
    return out;
  };

  it("renders a roofed storey byte-identically to the same storey without its roof, with and without ids", () => {
    const r = roofed();
    for (const ids of [false, true]) {
      const plan = renderPlan(r, r.storeys[0]!, { ids });
      expect(plan).toBe(renderPlan(model, model.storeys[0]!, { ids }));
      expect(plan).not.toContain("roof");
    }
  });

  it("leaves roof windows off the plan, with and without ids", () => {
    const withWindows = roofWindowCottage();
    const without = roofedCottage();
    for (const ids of [false, true]) {
      const plan = renderPlan(withWindows, withWindows.storeys[0]!, { ids });
      expect(plan).toBe(renderPlan(without, without.storeys[0]!, { ids }));
      expect(plan).not.toContain("roof-window");
    }
    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations])
      expect(render(withWindows.storeys[0]!).svg).toBe(render(without.storeys[0]!).svg);
  });

  it("leaves roofs out of the shared overlay renderers", () => {
    const r = roofed();
    for (const render of [renderFloor, renderWallTops, renderPlanAnnotations]) {
      expect(render(r.storeys[0]!).bounds).toEqual(render(model.storeys[0]!).bounds);
      expect(render(r.storeys[0]!).svg).toBe(render(model.storeys[0]!).svg);
    }
  });
});

describe("door swing geometry", () => {
  const size = { width: mm(900), height: m(2.1) };
  const eastward = wall("wall-e", pt(mm(0), mm(0)), pt(m(4), mm(0)), {
    thickness: mm(200),
    height: m(2.4),
    justification: "left",
  });
  const northward = wall("wall-n", pt(mm(0), mm(0)), pt(mm(0), m(4)), { thickness: mm(100), height: m(2.4) });

  it("left/right are relative to the wall direction, hinge on the face it opens towards", () => {
    const l = doorGeometry(eastward, door("d", eastward, m(1), size, { hinge: "start", side: "left" }));
    expect(l.hinge).toEqual({ x: 1000, y: 200 }); // left face of a left-justified eastward wall
    expect(l.open).toEqual({ x: 1000, y: 1100 }); // opens north
    expect(l.closed).toEqual({ x: 1900, y: 200 });

    const r = doorGeometry(eastward, door("d", eastward, m(1), size, { hinge: "end", side: "right" }));
    expect(r.hinge).toEqual({ x: 1900, y: 0 });
    expect(r.open).toEqual({ x: 1900, y: -900 }); // opens south

    const n = doorGeometry(northward, door("d", northward, m(1), size, { hinge: "start", side: "right" }));
    expect(n.hinge).toEqual({ x: 50, y: 1000 }); // right of a northward wall is east
    expect(n.open).toEqual({ x: 950, y: 1000 });
  });

  it("defaults to hinge at start, opening to the left", () => {
    const d = doorGeometry(eastward, door("d", eastward, m(1), size));
    expect(d.hinge).toEqual({ x: 1000, y: 200 });
    expect(d.open.y).toBe(1100);
  });
});

describe("drawing primitives", () => {
  const p = (x: number, y: number) => ({ x, y });

  it("serialise writes each primitive as the SVG the plan has always used", () => {
    expect(
      serialise(polygon([p(1.04, 2.05), p(-0.04, 3)], { class: "wall", "data-id": "w", fill: C.wall, stroke: "none" })),
    ).toBe(`<polygon points="1,2.1 0,3" class="wall" data-id="w" fill="${C.wall}" stroke="none"/>`);
    // A polyline is unfilled unless it says otherwise, and the fill keeps its place.
    expect(
      serialise(polyline([p(0, 0), p(1, 1)], { stroke: "#000", "stroke-width": 0.7, "stroke-dasharray": "3 2" })),
    ).toBe('<polyline points="0,0 1,1" fill="none" stroke="#000" stroke-width="0.7" stroke-dasharray="3 2"/>');
    expect(serialise(polyline([p(0, 0)], { stroke: "#000", fill: "#fff" }))).toBe(
      '<polyline points="0,0" fill="#fff" stroke="#000"/>',
    );
    expect(serialise(line(p(0.25, 0), p(10, 20.96), { stroke: "#000", "stroke-width": 1 }))).toBe(
      '<line x1="0.3" y1="0" x2="10" y2="21" stroke="#000" stroke-width="1"/>',
    );
    expect(serialise(text(p(5, 6), 'A & <B> "c"', { "font-size": 11, transform: "rotate(90 5 6)" }))).toBe(
      '<text x="5" y="6" font-size="11" transform="rotate(90 5 6)">A &amp; &lt;B&gt; &quot;c&quot;</text>',
    );
    expect(
      serialise(
        group({ class: "door", "data-id": "d" }, [line(p(0, 0), p(1, 0), {}), el("circle", { r: 2, fill: undefined })]),
      ),
    ).toBe('<g class="door" data-id="d">\n<line x1="0" y1="0" x2="1" y2="0"/>\n<circle r="2"/>\n</g>');
    expect(serialise(el("style", {}, "line { stroke: red; }"))).toBe("<style>line { stroke: red; }</style>");
  });

  it("serialises each overlay's SVG from its own primitives, for every storey of the example models", () => {
    const two = BuildingModelSchema.parse(JSON.parse(JSON.stringify(twoStorey)));
    for (const mod of [model, two, BuildingModelSchema.parse(JSON.parse(JSON.stringify(elmstead)))]) {
      for (const s of mod.storeys) {
        for (const o of [
          renderFloor(s, mod.components),
          renderWallTops(s, mod.components),
          renderPlanAnnotations(s, { names: false }),
        ]) {
          const lines = o.svg.split("\n");
          // Between the <svg> line and the closing "</svg>" and trailing newline: the primitives, in order.
          expect(lines.slice(1, -2).join("\n")).toBe(o.nodes.map(serialise).join("\n"));
        }
      }
    }
  });

  it("styles the annotation overlay on its primitives: ink lines 1 px wide and haloed text, with no stylesheet", () => {
    const flat = (nodes: Node[]): Node[] => nodes.flatMap((n) => (n.tag === "g" ? flat(n.children) : [n]));
    const o = renderPlanAnnotations(storey);
    expect(o.svg).not.toContain("<style");
    const nodes = flat(o.nodes);
    const lines = nodes.filter((n) => n.tag === "line");
    const texts = nodes.filter((n) => n.tag === "text");
    expect(lines.length).toBeGreaterThan(0);
    expect(texts.length).toBeGreaterThan(0);
    for (const l of lines) expect(l.attrs).toMatchObject({ stroke: C.ink, "stroke-width": 1 });
    for (const t of texts)
      expect(t.attrs).toMatchObject({
        stroke: C.paper,
        "stroke-width": 3,
        "stroke-linejoin": "round",
        "paint-order": "stroke",
      });
    // The plan keeps its own lighter dimension lines and unhaloed figures.
    expect(svg).toContain(`stroke="${C.dim}" stroke-width="0.8"`);
    expect(svg).not.toContain('paint-order="stroke">2');
  });

  it("keeps full precision on the nodes, rounding only the SVG", () => {
    const node = line(p(0.123456, 0), p(1, 1), {});
    expect(node.tag === "line" && node.from.x).toBe(0.123456);
    expect(serialise(node)).toContain('x1="0.1"');
  });
});
