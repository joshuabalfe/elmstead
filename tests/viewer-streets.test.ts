/**
 * Street names in the 3D viewer: flat on the road at ground level, on by default in every style and
 * snapshot, hidden only by ?streets=0, unaffected by labels/ground/context/storeys, and framed with
 * adjacent streets.
 */
import { beforeAll, describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { mm, pt, street } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel, type Street } from "../src/shared/schema/schema.js";
import type { StreetLabelRow } from "../src/shared/viewer-hooks.js";
import { STREET_LABEL } from "../src/shared/render/style.js";
import { differingPixels, loadViewer, page, publish, samePixels, useViewer, viewOf } from "./support/viewer-page.js";

useViewer();

const TIMEOUT = 120_000;
const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));

const nearStreet = () =>
  street("street-picton-road", "Picton Road", pt(mm(-4000), mm(0)), pt(mm(-4000), mm(6000)), mm(7000));
const farStreet = () =>
  street("street-culver-park", "Culver Park", pt(mm(33000), mm(0)), pt(mm(33000), mm(6000)), mm(5000));

function withStreets(extra: Street[] = [], twoStoreys = false): BuildingModel {
  const model = parse(cottage);
  if (extra.length) model.streets = extra;
  if (twoStoreys) {
    const ground = model.storeys[0]!;
    model.storeys.push({ ...structuredClone(ground), id: "storey-upper", name: "Upper", elevation: mm(3000) });
  }
  return model;
}

const rows = () => page.evaluate(() => window.__elmsteadStreets!());

beforeAll(async () => {
  await publish("test-street-plain", withStreets());
  await publish("test-street-near", withStreets([nearStreet()]));
  await publish("test-street-far", withStreets([farStreet()]));
  await publish("test-street-two", withStreets([nearStreet()], true));
}, TIMEOUT);

describe("street names in the viewer", () => {
  it(
    "draws a flat plane at ground level on the road, along the street, as a depth-tested plane",
    async () => {
      await loadViewer("test-street-near", "view=top&style=ifc&snapshot=1");
      const [row] = (await rows()) as StreetLabelRow[];
      expect(row).toMatchObject({
        id: "street-picton-road",
        name: "Picton Road",
        drawn: true,
        depthTest: true,
      });
      // The 6 m run shrinks the 3850 mm target font to fit 90 % of the run.
      expect(row!.height).toBeCloseTo((STREET_LABEL.fitShare * 6000) / (11 * STREET_LABEL.charWidth), 3);
      // Ground level 0 + STREET_LIFT 30 mm; on the centreline at plan x -4000, y 3000 (scene z = -3).
      expect(row!.position.x).toBeCloseTo(-4, 6);
      expect(row!.position.y).toBeCloseTo(0.03, 6);
      expect(row!.position.z).toBeCloseTo(-3, 6);
      expect(row!.angle).toBeCloseTo(Math.PI / 2, 6);
    },
    TIMEOUT,
  );

  it(
    "is on by default, including snapshots, and ?streets=0 hides it",
    async () => {
      await loadViewer("test-street-near", "view=top&style=ifc&snapshot=1");
      expect((await rows()).every((r) => r.drawn)).toBe(true);
      await loadViewer("test-street-near", "view=top&style=ifc&snapshot=1&streets=0");
      const off = await rows();
      expect(off).toHaveLength(1);
      expect(off[0]!.drawn).toBe(false);
    },
    TIMEOUT,
  );

  it(
    "stays drawn with labels, ground and context off, and with a storey selection",
    async () => {
      for (const q of ["labels=0", "ground=0", "context=0"]) {
        await loadViewer("test-street-near", `view=top&style=ifc&${q}`);
        expect(
          (await rows()).every((r) => r.drawn),
          q,
        ).toBe(true);
      }
      await loadViewer("test-street-two", "view=top&style=ifc&storeys=storey-upper");
      expect((await rows()).every((r) => r.drawn)).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "frames an adjacent street in the 3D snapshot and leaves a far street out of the frame",
    async () => {
      const plain = await viewOf("test-street-plain", "view=top&style=ifc&snapshot=1&labels=0");
      const near = await viewOf("test-street-near", "view=top&style=ifc&snapshot=1&labels=0");
      const nearOff = await viewOf("test-street-near", "view=top&style=ifc&snapshot=1&labels=0&streets=0");
      const far = await viewOf("test-street-far", "view=top&style=ifc&snapshot=1&labels=0");
      expect(differingPixels(plain, near)).toBeGreaterThan(500);
      expect(samePixels(plain, nearOff)).toBe(true);
      expect(samePixels(plain, far)).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "draws a model with no streets exactly as before",
    async () => {
      await loadViewer("test-street-plain", "view=top&style=ifc&snapshot=1");
      expect(await rows()).toEqual([]);
    },
    TIMEOUT,
  );
});
