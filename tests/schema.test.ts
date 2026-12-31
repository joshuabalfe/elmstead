/**
 * Valid and invalid models, and a check that `schema/building.schema.json` is up to date.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BuildingModelSchema, FURNISHING_KINDS, RailingSchema, type Railing } from "../src/shared/schema/schema.js";
import { jsonSchemaText } from "../src/shared/schema/json-schema.js";

/** Plain JSON, as the CLI would see it after JSON.parse. */
function minimal() {
  return {
    schemaVersion: 1,
    project: { id: "proj", name: "Test" },
    site: { id: "site", name: "Site" },
    building: { id: "bldg", name: "Building" },
    storeys: [
      {
        id: "storey-ground",
        name: "Ground",
        elevation: 0,
        walls: [
          {
            id: "wall-a",
            start: { x: 0, y: 0 },
            end: { x: 4000, y: 0 },
            thickness: 200,
            height: 2400,
            justification: "left",
          },
        ],
        openings: [
          {
            kind: "door",
            id: "door-a",
            wallId: "wall-a",
            offsetAlongWall: 500,
            width: 900,
            height: 2100,
            sillHeight: 0,
            swing: { hinge: "end", side: "right" },
          },
          {
            kind: "window",
            id: "window-a",
            wallId: "wall-a",
            offsetAlongWall: 2000,
            width: 1200,
            height: 1200,
            sillHeight: 900,
          },
        ],
        slabs: [
          {
            id: "slab-a",
            outline: [
              { x: 0, y: 0 },
              { x: 4000, y: 0 },
              { x: 4000, y: 3000 },
            ],
            thickness: 150,
            elevationOffset: 0,
          },
        ],
        rooms: [
          {
            id: "room-a",
            name: "Room",
            outline: [
              { x: 0, y: 0 },
              { x: 4000, y: 0 },
              { x: 4000, y: 3000 },
            ],
          },
        ],
      },
    ],
  };
}

const issues = (data: unknown) => {
  const r = BuildingModelSchema.safeParse(data);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
};

describe("building schema", () => {
  it("accepts a valid model", () => {
    expect(issues(minimal())).toEqual([]);
  });

  it("rejects fractional millimetres", () => {
    const d = minimal();
    d.storeys[0]!.walls[0]!.thickness = 200.5;
    expect(issues(d).join()).toMatch(/storeys\.0\.walls\.0\.thickness/);
  });

  it("rejects non-positive thickness", () => {
    const d = minimal();
    d.storeys[0]!.walls[0]!.thickness = 0;
    expect(issues(d)).toHaveLength(1);
  });

  it("rejects unknown keys (catches typos)", () => {
    const d = minimal() as any;
    d.storeys[0].walls[0].thicknes = 200;
    expect(issues(d).join()).toMatch(/thicknes/);
  });

  it("rejects ids that are not kebab-case", () => {
    const d = minimal();
    d.storeys[0]!.walls[0]!.id = "Wall_A";
    expect(issues(d).join()).toMatch(/kebab-case/);
  });

  it("allows swing only on doors", () => {
    const d = minimal() as any;
    d.storeys[0].openings[1].swing = { hinge: "start", side: "left" };
    expect(issues(d).join()).toMatch(/swing/);
  });

  it("allows a reveal on windows, with an angle between 0 and 90 degrees", () => {
    const withReveal = (reveal: unknown) => {
      const d = minimal() as any;
      d.storeys[0].openings[1].reveal = reveal;
      return issues(d);
    };
    expect(withReveal({ face: "left", angle: 45 })).toEqual([]);
    for (const angle of [0, 90, -10])
      expect(withReveal({ face: "left", angle }).join()).toMatch(/openings\.1\.reveal\.angle/);
    expect(withReveal({ face: "left", angel: 45 }).join()).toMatch(/angel/);
    expect(withReveal({ face: "inside", angle: 45 }).join()).toMatch(/reveal\.face/);
  });

  it("allows a reveal only on windows", () => {
    const d = minimal() as any;
    d.storeys[0].openings[0].reveal = { face: "left", angle: 45 };
    expect(issues(d).join()).toMatch(/reveal/);
  });

  it("allows an arch on windows, with a rise up to half the width", () => {
    const withArch = (arch: unknown) => {
      const d = minimal() as any;
      d.storeys[0].openings[1].arch = arch;
      return issues(d);
    };
    expect(withArch({ rise: 600 })).toEqual([]); // a semicircle on the 1200 mm window
    expect(withArch({ rise: 300 })).toEqual([]); // segmental
    for (const rise of [0, -10, 700]) expect(withArch({ rise }).join()).toMatch(/openings\.1\.arch/);
    expect(withArch({ rise: 600, extra: 1 }).join()).toMatch(/extra/);
  });

  it("allows an arch only on windows, and not together with a reveal", () => {
    const door = minimal() as any;
    door.storeys[0].openings[0].arch = { rise: 300 };
    expect(issues(door).join()).toMatch(/arch/);
    const both = minimal() as any;
    both.storeys[0].openings[1].arch = { rise: 300 };
    both.storeys[0].openings[1].reveal = { face: "left", angle: 45 };
    expect(issues(both).join()).toMatch(/arch/);
  });

  it("allows a boolean externalSill on windows and dormer windows, and not on roof windows", () => {
    const d = minimal() as any;
    d.storeys[0].openings[1].externalSill = false;
    expect(issues(d)).toEqual([]);
    d.storeys[0].openings[1].externalSill = "no";
    expect(issues(d).join()).toMatch(/openings\.1\.externalSill/);
    d.storeys[0].openings[1].externalSill = undefined;
    d.storeys[0].openings.push({
      kind: "roofWindow",
      id: "roof-window-a",
      roofPlaneId: "plane-a",
      offsetAlongEaves: 0,
      offsetUpSlope: 0,
      width: 600,
      height: 800,
      externalSill: true,
    });
    expect(issues(d).join()).toMatch(/externalSill/);
  });

  it("accepts a door component with a frame and glazing, and rejects bad pane ratios", () => {
    const withGlazing = (glazing: unknown) => {
      const d = minimal() as any;
      d.components = {
        doors: [{ id: "door-type-a", name: "Glazed door", frame: { width: 50 }, glazing }],
        windows: [],
      };
      return issues(d);
    };
    expect(withGlazing({ columns: [1, 1, 1], rows: [1], barWidth: 60, solidHeight: 900 })).toEqual([]);
    expect(withGlazing({ columns: [1], rows: [1, 1], barWidth: 60 })).toEqual([]);
    expect(withGlazing({ columns: [], rows: [1], barWidth: 60 }).join()).toMatch(
      /components\.doors\.0\.glazing\.columns/,
    );
    expect(withGlazing({ columns: [1], rows: [], barWidth: 60 }).join()).toMatch(/components\.doors\.0\.glazing\.rows/);
    expect(withGlazing({ columns: [1], rows: [1], barWidth: 0 }).join()).toMatch(
      /components\.doors\.0\.glazing\.barWidth/,
    );
    expect(withGlazing({ columns: [1], rows: [1], barWidth: 60, solidHeight: -1 }).join()).toMatch(
      /components\.doors\.0\.glazing\.solidHeight/,
    );
  });

  it("accepts a door component material of wood or pvc, and treats an omitted material as wood", () => {
    const withMaterial = (material: unknown) => {
      const d = minimal() as any;
      d.components = {
        doors: [{ id: "door-type-a", name: "A door", material }],
        windows: [],
      };
      return issues(d);
    };
    expect(withMaterial("wood")).toEqual([]);
    expect(withMaterial("pvc")).toEqual([]);
    const omitted = minimal() as any;
    omitted.components = { doors: [{ id: "door-type-a", name: "A door" }], windows: [] };
    expect(issues(omitted)).toEqual([]);
    expect(withMaterial("metal").join()).toMatch(/components\.doors\.0\.material/);
  });

  it("exports the reveal angle's range to the JSON Schema", () => {
    const reveal = JSON.parse(jsonSchemaText()).$defs.Reveal;
    expect(reveal.properties.angle).toMatchObject({ exclusiveMinimum: 0, exclusiveMaximum: 90 });
  });

  it("allows a ground, paving, grass or soil material, and an omitted material", () => {
    const d = minimal() as any;
    expect(issues(d)).toEqual([]);
    d.storeys[0].slabs[0].material = "ground";
    expect(issues(d)).toEqual([]);
    d.storeys[0].slabs[0].material = "paving";
    expect(issues(d)).toEqual([]);
    d.storeys[0].slabs[0].material = "grass";
    expect(issues(d)).toEqual([]);
    d.storeys[0].slabs[0].material = "soil";
    expect(issues(d)).toEqual([]);
  });

  it("rejects an unknown slab material", () => {
    const d = minimal() as any;
    d.storeys[0].slabs[0].material = "timber";
    expect(issues(d).join()).toMatch(/slabs\.0\.material/);
  });

  it("accepts railings with omitted, partial and full bases", () => {
    const d = minimal() as any;
    d.storeys[0].railings = [{ id: "railing-a", start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, height: 900 }];
    expect(issues(d)).toEqual([]);
    d.storeys[0].railings[0].endBase = 600;
    expect(issues(d)).toEqual([]);
    d.storeys[0].railings[0].startBase = 150;
    expect(issues(d)).toEqual([]);
  });

  it("rejects a negative railing base and a zero height", () => {
    const negative = minimal() as any;
    negative.storeys[0].railings = [
      { id: "railing-a", start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, height: 900, startBase: -100 },
    ];
    expect(issues(negative).join()).toMatch(/railings\.0\.startBase/);
    const flat = minimal() as any;
    flat.storeys[0].railings = [{ id: "railing-a", start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, height: 0 }];
    expect(issues(flat).join()).toMatch(/railings\.0\.height/);
  });

  it("accepts a wall-mounted railing and rejects an unknown mounting", () => {
    const wallRailing = RailingSchema.parse({
      id: "railing-a",
      start: { x: 0, y: 0 },
      end: { x: 1000, y: 0 },
      height: 900,
      mounting: "wall",
    });
    const d = BuildingModelSchema.parse(minimal());
    d.storeys[0]!.railings = [wallRailing];
    expect(issues(d)).toEqual([]);
    d.storeys[0]!.railings![0]!.mounting = "bolted" as unknown as Railing["mounting"];
    expect(issues(d).join()).toMatch(/railings\.0\.mounting/);
  });

  it("accepts a minimal furnishing and every kind", () => {
    const d = minimal() as any;
    d.storeys[0].furnishings = [{ id: "sofa-a", kind: "sofa", at: { x: 1000, y: 1000 } }];
    expect(issues(d)).toEqual([]);
    d.storeys[0].furnishings = FURNISHING_KINDS.map((kind) => ({ id: `${kind}-a`, kind, at: { x: 1000, y: 1000 } }));
    expect(issues(d)).toEqual([]);
  });

  it("accepts a furnishing with every optional field", () => {
    const d = minimal() as any;
    d.storeys[0].furnishings = [
      {
        id: "shelf-a",
        name: "Wall shelf",
        kind: "shelf",
        at: { x: 1000, y: 1000 },
        rotation: 37.5,
        elevationOffset: 900,
        width: 600,
        depth: 200,
        height: 300,
      },
    ];
    expect(issues(d)).toEqual([]);
  });

  it("rejects an unknown furnishing kind, a zero size and a negative elevation offset", () => {
    const at = { x: 1000, y: 1000 };
    const bad = (extra: object, kind = "table") => {
      const d = minimal() as any;
      d.storeys[0].furnishings = [{ id: "table-a", kind, at, ...extra }];
      return issues(d).join();
    };
    expect(bad({}, "wardrobe")).toMatch(/furnishings\.0\.kind/);
    expect(bad({ width: 0 })).toMatch(/furnishings\.0\.width/);
    expect(bad({ depth: -1 })).toMatch(/furnishings\.0\.depth/);
    expect(bad({ height: 0 })).toMatch(/furnishings\.0\.height/);
    expect(bad({ elevationOffset: -100 })).toMatch(/furnishings\.0\.elevationOffset/);
    expect(bad({ colour: "red" })).toMatch(/furnishings\.0/);
  });

  describe("roofs", () => {
    const plane = (over: Record<string, unknown> = {}) => ({
      id: "roof-plane-front",
      outline: [
        { x: 0, y: 0 },
        { x: 4512, y: 0 },
        { x: 4512, y: 6000 },
        { x: 0, y: 6000 },
      ],
      eaves: { start: { x: 0, y: 6000 }, end: { x: 0, y: 0 } },
      eavesHeight: 0,
      pitch: 35,
      thickness: 200,
      ...over,
    });
    const withRoof = (roof: unknown) => {
      const d = minimal() as any;
      d.storeys[0].roofs = [roof];
      return d;
    };

    it("accepts a gable roof and a storey without roofs", () => {
      expect(issues(minimal())).toEqual([]);
      const rear = plane({ id: "roof-plane-rear", eaves: { start: { x: 9025, y: 0 }, end: { x: 9025, y: 6000 } } });
      expect(issues(withRoof({ id: "roof-a", name: "Roof", planes: [plane(), rear] }))).toEqual([]);
    });

    it("rejects a roof with no planes", () => {
      expect(issues(withRoof({ id: "roof-a", planes: [] })).join()).toMatch(/roofs\.0\.planes/);
    });

    it("accepts pitch 0 and rejects pitch 90 and a negative pitch", () => {
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ pitch: 0 })] }))).toEqual([]);
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ pitch: 90 })] })).join()).toMatch(/planes\.0\.pitch/);
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ pitch: -5 })] })).join()).toMatch(/planes\.0\.pitch/);
    });

    it("accepts a negative eaves height and rejects a zero thickness", () => {
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ eavesHeight: -300 })] }))).toEqual([]);
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ thickness: 0 })] })).join()).toMatch(
        /planes\.0\.thickness/,
      );
    });

    it("rejects a stored ridge height", () => {
      expect(issues(withRoof({ id: "roof-a", planes: [plane({ ridgeHeight: 3200 })] })).join()).toMatch(/ridgeHeight/);
    });

    describe("roof windows", () => {
      const roofWindow = (over: Record<string, unknown> = {}) => ({
        kind: "roofWindow",
        id: "roof-window-a",
        roofPlaneId: "roof-plane-front",
        offsetAlongEaves: 1200,
        offsetUpSlope: 600,
        width: 780,
        height: 980,
        ...over,
      });
      const withRoofWindow = (o: unknown) => {
        const d = withRoof({ id: "roof-a", planes: [plane()] });
        d.storeys[0].openings.push(o);
        return d;
      };

      it("accepts a roof window sized on the slope", () => {
        expect(issues(withRoofWindow(roofWindow()))).toEqual([]);
        expect(issues(withRoofWindow(roofWindow({ name: "Bathroom", componentId: "velux" })))).toEqual([]);
      });

      it("rejects wall fields on a roof window", () => {
        expect(issues(withRoofWindow(roofWindow({ wallId: "wall-a" }))).join()).toMatch(/wallId/);
        expect(issues(withRoofWindow(roofWindow({ sillHeight: 0 }))).join()).toMatch(/sillHeight/);
      });

      it("rejects a negative offset and a zero size", () => {
        expect(issues(withRoofWindow(roofWindow({ offsetUpSlope: -1 }))).join()).toMatch(/openings\.2\.offsetUpSlope/);
        expect(issues(withRoofWindow(roofWindow({ width: 0 }))).join()).toMatch(/openings\.2\.width/);
      });

      it("still rejects an unknown opening kind", () => {
        expect(issues(withRoofWindow(roofWindow({ kind: "skylight" }))).join()).toMatch(/openings\.2\.kind/);
      });
    });
  });

  describe("recesses", () => {
    const recess = (over: Record<string, unknown> = {}) => ({
      id: "recess-a",
      wallId: "wall-a",
      face: "left",
      offsetAlongWall: 700,
      width: 700,
      depth: 100,
      sillHeight: 0,
      height: 2400,
      ...over,
    });
    const withRecess = (o: unknown) => {
      const d = minimal();
      return { ...d, storeys: [{ ...d.storeys[0]!, recesses: [o] }] };
    };

    it("accepts a recess, with or without a name, and a storey with none", () => {
      expect(issues(withRecess(recess()))).toEqual([]);
      expect(issues(withRecess(recess({ name: "Alcove", face: "right" })))).toEqual([]);
      expect(issues(minimal())).toEqual([]);
    });

    it("takes the wall's left or right, not a compass face", () => {
      expect(issues(withRecess(recess({ face: "north" }))).join()).toMatch(/recesses\.0\.face/);
    });

    it("needs a positive width, depth and height, and a non-negative offset and sill", () => {
      expect(issues(withRecess(recess({ width: 0 }))).join()).toMatch(/recesses\.0\.width/);
      expect(issues(withRecess(recess({ depth: 0 }))).join()).toMatch(/recesses\.0\.depth/);
      expect(issues(withRecess(recess({ height: 0 }))).join()).toMatch(/recesses\.0\.height/);
      expect(issues(withRecess(recess({ offsetAlongWall: -1 }))).join()).toMatch(/recesses\.0\.offsetAlongWall/);
      expect(issues(withRecess(recess({ sillHeight: -1 }))).join()).toMatch(/recesses\.0\.sillHeight/);
    });

    it("rejects unknown fields and fractional lengths", () => {
      expect(issues(withRecess(recess({ filling: "door" }))).join()).toMatch(/recesses\.0: Unrecognized key.*filling/);
      expect(issues(withRecess(recess({ depth: 100.5 }))).join()).toMatch(/recesses\.0\.depth/);
    });

    it("is not a kind of opening", () => {
      const d = minimal();
      const storey = d.storeys[0]!;
      const listed = {
        ...d,
        storeys: [{ ...storey, openings: [...storey.openings, { kind: "recess", ...recess() }] }],
      };
      expect(issues(listed).join()).toMatch(/openings\.2\.kind/);
    });
  });

  describe("chimneys", () => {
    const chimney = (over: Record<string, unknown> = {}) => ({
      id: "chimney-a",
      start: { x: 0, y: 0 },
      end: { x: 1200, y: 0 },
      thickness: 600,
      bottom: -200,
      top: 5200,
      justification: "left",
      ...over,
    });
    const withChimney = (o: unknown) => {
      const d = minimal() as any;
      d.storeys[0].chimneys = [o];
      return d;
    };

    it("accepts a chimney, with or without a name, and a storey with none", () => {
      expect(issues(withChimney(chimney()))).toEqual([]);
      expect(issues(withChimney(chimney({ name: "End stack", bottom: -2400, justification: "right" })))).toEqual([]);
      expect(issues(minimal())).toEqual([]);
    });

    it("needs a side, a positive thickness and integer heights", () => {
      expect(issues(withChimney(chimney({ justification: undefined }))).join()).toMatch(/chimneys\.0\.justification/);
      expect(issues(withChimney(chimney({ thickness: 0 }))).join()).toMatch(/chimneys\.0\.thickness/);
      expect(issues(withChimney(chimney({ top: 5200.5 }))).join()).toMatch(/chimneys\.0\.top/);
    });

    it("accepts a cap and pots, and checks their numbers", () => {
      expect(
        issues(
          withChimney(
            chimney({
              cap: { projection: 75, thickness: 150 },
              pots: { count: 2, diameter: 200, height: 400 },
            }),
          ),
        ),
      ).toEqual([]);
      // A cap may sit flush, and pots need no cap.
      expect(issues(withChimney(chimney({ cap: { projection: 0, thickness: 150 } })))).toEqual([]);
      expect(issues(withChimney(chimney({ pots: { count: 1, diameter: 200, height: 400 } })))).toEqual([]);
      expect(issues(withChimney(chimney({ cap: { projection: -1, thickness: 150 } }))).join()).toMatch(
        /chimneys\.0\.cap\.projection/,
      );
      expect(issues(withChimney(chimney({ cap: { projection: 75, thickness: 0 } }))).join()).toMatch(
        /chimneys\.0\.cap\.thickness/,
      );
      expect(issues(withChimney(chimney({ pots: { count: 1.5, diameter: 200, height: 400 } }))).join()).toMatch(
        /chimneys\.0\.pots\.count/,
      );
      expect(issues(withChimney(chimney({ pots: { count: 2, diameter: 0, height: 400 } }))).join()).toMatch(
        /chimneys\.0\.pots\.diameter/,
      );
      expect(issues(withChimney(chimney({ cap: { projection: 75, thickness: 150, colour: "red" } }))).join()).toMatch(
        /chimneys\.0\.cap: Unrecognized key/,
      );
    });

    it("rejects an unknown field", () => {
      expect(issues(withChimney(chimney({ potsCount: 1 }))).join()).toMatch(/chimneys\.0: Unrecognized key.*potsCount/);
    });
  });

  describe("canopies", () => {
    const canopy = (over: Record<string, unknown> = {}) => ({
      id: "canopy-a",
      wallId: "wall-a",
      face: "right",
      offsetAlongWall: 0,
      width: 1500,
      bottom: 2650,
      projection: 250,
      depth: 200,
      ...over,
    });
    const withCanopy = (o: unknown) => {
      const d = minimal() as any;
      d.storeys[0].canopies = [o];
      return d;
    };

    it("accepts a canopy, with or without a name or corbels, and a storey with none", () => {
      expect(issues(withCanopy(canopy()))).toEqual([]);
      expect(issues(withCanopy(canopy({ name: "Front hood" })))).toEqual([]);
      expect(issues(withCanopy(canopy({ corbels: { width: 120, drop: 450, projection: 200, inset: 40 } })))).toEqual(
        [],
      );
      expect(issues(minimal())).toEqual([]);
    });

    it("accepts a board overrunning its wall's start onto an adjoining face", () => {
      expect(issues(withCanopy(canopy({ offsetAlongWall: -100 })))).toEqual([]);
    });

    it("needs a face, a positive projection and integer widths", () => {
      expect(issues(withCanopy(canopy({ face: undefined }))).join()).toMatch(/canopies\.0\.face/);
      expect(issues(withCanopy(canopy({ projection: 0 }))).join()).toMatch(/canopies\.0\.projection/);
      expect(issues(withCanopy(canopy({ width: 1500.5 }))).join()).toMatch(/canopies\.0\.width/);
      expect(issues(withCanopy(canopy({ depth: 0 }))).join()).toMatch(/canopies\.0\.depth/);
    });

    it("checks the corbels' numbers", () => {
      const corbels = { width: 120, drop: 450, projection: 200, inset: 40 };
      expect(issues(withCanopy(canopy({ corbels: { ...corbels, inset: 0 } })))).toEqual([]);
      expect(issues(withCanopy(canopy({ corbels: { ...corbels, inset: -1 } }))).join()).toMatch(
        /canopies\.0\.corbels\.inset/,
      );
      expect(issues(withCanopy(canopy({ corbels: { ...corbels, drop: 0 } }))).join()).toMatch(
        /canopies\.0\.corbels\.drop/,
      );
      expect(issues(withCanopy(canopy({ corbels: { ...corbels, width: 120.5 } }))).join()).toMatch(
        /canopies\.0\.corbels\.width/,
      );
      expect(issues(withCanopy(canopy({ corbels: { ...corbels, colour: "green" } }))).join()).toMatch(
        /canopies\.0\.corbels: Unrecognized key/,
      );
    });

    it("rejects an unknown field", () => {
      expect(issues(withCanopy(canopy({ pitch: 10 }))).join()).toMatch(/canopies\.0: Unrecognized key.*pitch/);
    });
  });

  describe("surrounds", () => {
    const surround = (over: Record<string, unknown> = {}) => ({
      id: "surround-a",
      wallId: "wall-a",
      face: "right",
      offsetAlongWall: 150,
      width: 1000,
      sillHeight: 0,
      height: 2600,
      proud: 20,
      bandWidth: 200,
      ...over,
    });
    const withSurround = (o: unknown) => {
      const d = minimal() as any;
      d.storeys[0].surrounds = [o];
      return d;
    };

    it("accepts a surround, with or without a name, and a storey with none", () => {
      expect(issues(withSurround(surround()))).toEqual([]);
      expect(issues(withSurround(surround({ name: "Door architrave" })))).toEqual([]);
      expect(issues(withSurround(surround({ sillHeight: 900 })))).toEqual([]);
      expect(issues(minimal())).toEqual([]);
    });

    it("needs a face, positive proud and band width, and integer lengths", () => {
      expect(issues(withSurround(surround({ face: undefined }))).join()).toMatch(/surrounds\.0\.face/);
      expect(issues(withSurround(surround({ proud: 0 }))).join()).toMatch(/surrounds\.0\.proud/);
      expect(issues(withSurround(surround({ bandWidth: 0 }))).join()).toMatch(/surrounds\.0\.bandWidth/);
      expect(issues(withSurround(surround({ bandWidth: 200.5 }))).join()).toMatch(/surrounds\.0\.bandWidth/);
      expect(issues(withSurround(surround({ height: 0 }))).join()).toMatch(/surrounds\.0\.height/);
    });

    it("rejects an unknown field", () => {
      expect(issues(withSurround(surround({ mitre: true }))).join()).toMatch(/surrounds\.0: Unrecognized key.*mitre/);
    });
  });

  describe("dormers", () => {
    const dormer = (over: Record<string, unknown> = {}) => ({
      id: "dormer-a",
      roofPlaneId: "roof-plane-front",
      offsetAlongEaves: 1000,
      offsetUpSlope: 500,
      width: 1500,
      depth: 1600,
      frontHeight: 1200,
      wallThickness: 100,
      roofThickness: 150,
      roof: { kind: "shed", pitch: 15 },
      window: { width: 900, height: 1000, sillHeight: 300 },
      ...over,
    });
    const withDormer = (o: unknown) => {
      const d = minimal() as any;
      d.storeys[0].dormers = [o];
      return d;
    };

    it("accepts a shed dormer and a gabled dormer", () => {
      expect(issues(withDormer(dormer()))).toEqual([]);
      expect(issues(withDormer(dormer({ name: "Rear dormer", roof: { kind: "gabled", pitch: 40 } })))).toEqual([]);
    });

    it("accepts a dormer window with a component and rejects a negative sill", () => {
      expect(
        issues(withDormer(dormer({ window: { width: 900, height: 1000, sillHeight: 300, componentId: "w" } }))),
      ).toEqual([]);
      expect(issues(withDormer(dormer({ window: { width: 900, height: 1000, sillHeight: -1 } }))).join()).toMatch(
        /dormers\.0\.window\.sillHeight/,
      );
    });

    it("rejects an unknown roof kind and a vertical roof", () => {
      expect(issues(withDormer(dormer({ roof: { kind: "curved", pitch: 15 } }))).join()).toMatch(/dormers\.0\.roof/);
      expect(issues(withDormer(dormer({ roof: { kind: "gabled", pitch: 90 } }))).join()).toMatch(
        /dormers\.0\.roof\.pitch/,
      );
    });

    it("rejects a stored outline or walls", () => {
      expect(issues(withDormer(dormer({ outline: [] }))).join()).toMatch(/outline/);
      expect(issues(withDormer(dormer({ walls: [] }))).join()).toMatch(/walls/);
    });

    it("rejects a dormer window with a wall", () => {
      expect(
        issues(withDormer(dormer({ window: { width: 900, height: 1000, sillHeight: 300, wallId: "wall-a" } }))).join(),
      ).toMatch(/wallId/);
    });

    it("rejects negative offsets and zero sizes", () => {
      expect(issues(withDormer(dormer({ offsetAlongEaves: -1 }))).join()).toMatch(/dormers\.0\.offsetAlongEaves/);
      expect(issues(withDormer(dormer({ depth: 0 }))).join()).toMatch(/dormers\.0\.depth/);
      expect(issues(withDormer(dormer({ wallThickness: 0 }))).join()).toMatch(/dormers\.0\.wallThickness/);
    });
  });

  it("rejects polygons with fewer than 3 points", () => {
    const d = minimal();
    d.storeys[0]!.rooms[0]!.outline.pop();
    expect(issues(d).join()).toMatch(/rooms\.0\.outline/);
  });

  it("accepts a pitched wall top edge instead of a height", () => {
    const d = minimal() as any;
    delete d.storeys[0].walls[0].height;
    d.storeys[0].walls[0].profile = [
      { along: 0, up: 1200 },
      { along: 2000, up: 2600 },
      { along: 4000, up: 1200 },
    ];
    expect(issues(d)).toEqual([]);
  });

  it("requires exactly one of height or profile", () => {
    const both = minimal() as any;
    both.storeys[0].walls[0].profile = [
      { along: 0, up: 1200 },
      { along: 4000, up: 1200 },
    ];
    expect(issues(both).join()).toMatch(/exactly one of height or profile/);
    const neither = minimal() as any;
    delete neither.storeys[0].walls[0].height;
    expect(issues(neither).join()).toMatch(/exactly one of height or profile/);
  });

  it("rejects a profile with one point, non-increasing along, or fractional up", () => {
    const set = (profile: unknown) => {
      const d = minimal() as any;
      delete d.storeys[0].walls[0].height;
      d.storeys[0].walls[0].profile = profile;
      return issues(d).join();
    };
    expect(set([{ along: 0, up: 1200 }])).toMatch(/profile:.*2/); // the min(2) rule, not just any profile error
    expect(
      set([
        { along: 0, up: 1200 },
        { along: 0, up: 2600 },
      ]),
    ).toMatch(/strictly increase/);
    expect(
      set([
        { along: 0, up: 1200.5 },
        { along: 4000, up: 1200 },
      ]),
    ).toMatch(/profile\.0\.up/);
  });

  it("allows a profile that runs to the floor but rejects one that never rises", () => {
    const toFloor = minimal() as any;
    delete toFloor.storeys[0].walls[0].height;
    toFloor.storeys[0].walls[0].profile = [
      { along: 0, up: 0 },
      { along: 2000, up: 3200 },
      { along: 4000, up: 0 },
    ];
    expect(issues(toFloor)).toEqual([]);
    const flatZero = minimal() as any;
    delete flatZero.storeys[0].walls[0].height;
    flatZero.storeys[0].walls[0].profile = [
      { along: 0, up: 0 },
      { along: 4000, up: 0 },
    ];
    expect(issues(flatZero).join()).toMatch(/rise above the floor/);
  });

  it("allows a ground level, which may be negative, and an omitted one", () => {
    const withLevel = (groundLevel: unknown) => {
      const d = minimal() as any;
      d.building.groundLevel = groundLevel;
      return issues(d);
    };
    expect(issues(minimal())).toEqual([]);
    expect(withLevel(-450)).toEqual([]);
    expect(withLevel(0)).toEqual([]);
    expect(withLevel(300)).toEqual([]);
  });

  it("rejects a fractional ground level", () => {
    const d = minimal() as any;
    d.building.groundLevel = -450.5;
    expect(issues(d).join()).toMatch(/building\.groundLevel/);
  });

  it("rejects a building field the schema does not define", () => {
    const d = minimal() as any;
    d.building.terrain = "sloping";
    expect(issues(d).join()).toMatch(/terrain/);
  });

  it("keeps the project's own shape: no ground level there", () => {
    const d = minimal() as any;
    d.project.groundLevel = 0;
    expect(issues(d).join()).toMatch(/groundLevel/);
  });

  it("committed JSON Schema is up to date (run npm run schema)", () => {
    expect(readFileSync("schema/building.schema.json", "utf8")).toBe(jsonSchemaText());
  });

  describe("streets", () => {
    const withStreet = (street: unknown) => {
      const d = minimal() as any;
      d.streets = [street];
      return issues(d);
    };
    const valid = {
      id: "street-picton-road",
      name: "Picton Road",
      from: { x: -5700, y: 0 },
      to: { x: -5700, y: 8000 },
      width: 7000,
    };

    it("accepts a valid street", () => {
      expect(withStreet(valid)).toEqual([]);
    });

    it("accepts a street with one bend", () => {
      expect(withStreet({ ...valid, bend: { x: -4000, y: 4000 } })).toEqual([]);
    });

    it("rejects a zero-length run", () => {
      expect(withStreet({ ...valid, to: { ...valid.from } }).join()).toMatch(/from equals to/);
    });

    it("rejects a zero-length run even with a bend", () => {
      expect(withStreet({ ...valid, to: { ...valid.from }, bend: { x: 0, y: 4000 } }).join()).toMatch(/from equals to/);
    });

    it("rejects a zero width", () => {
      expect(withStreet({ ...valid, width: 0 }).join()).toMatch(/width/);
    });

    it("rejects an unknown field", () => {
      expect(withStreet({ ...valid, colour: "red" }).join()).toMatch(/colour/);
    });

    it("rejects a missing name", () => {
      const { name: _name, ...noName } = valid;
      expect(withStreet(noName).join()).toMatch(/name/);
    });

    it("rejects a non-kebab id", () => {
      expect(withStreet({ ...valid, id: "Street-Picton" }).join()).toMatch(/kebab-case/);
    });
  });
});
