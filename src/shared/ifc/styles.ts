/**
 * Presentation colours (sRGB 0–1, transparency 0–1). Pure presentation: they make walls, slabs,
 * doors, glazing and glazing bars distinguishable in any IFC viewer and carry no building meaning. In a module of
 * their own so the viewer can recognise them without loading the IFC writer.
 */
export const STYLES = {
  wall: { rgb: [0.91, 0.89, 0.85], transparency: 0 },
  slab: { rgb: [0.55, 0.55, 0.55], transparency: 0 },
  // External ground slabs. Distinct from `slab` so the viewer can paint ground in 3D and use the
  // ground floor fill in plan style.
  ground: { rgb: [0.4, 0.4, 0.4], transparency: 0 },
  // The derived ground (an IfcGeographicElement TERRAIN). Its own entry, not `ground`: the viewer
  // discards the tops of `slab` and `ground` in plan style, so the plan's floor fill shows, and the
  // terrain's top is the one thing it must keep. A light neutral grey, very faintly transparent (10%) so what is
  // under or behind it shows a little: visible on the viewer's white page without competing with the building, and clear of every other entry (the nearest, `wall`
  // and `frame`, are about 0.1 away in linear RGB).
  terrain: { rgb: [0.88, 0.88, 0.88], transparency: 0.1 },
  door: { rgb: [0.61, 0.42, 0.26], transparency: 0 },
  // The recessed panels of an internal door: a darker brown, so they read as set back. The viewer does
  // nothing special with doors, but this stays well clear (over 0.13 in linear RGB) of every other entry.
  doorPanel: { rgb: [0.47, 0.31, 0.18], transparency: 0 },
  glazing: { rgb: [0.5, 0.7, 0.9], transparency: 0.5 },
  frame: { rgb: [0.98, 0.98, 0.97], transparency: 0 }, // glazing bars, painted white
  // Stair flights and landings. The viewer nearest-matches materials against this table and repaints
  // what it recognises, so a stair must stay well clear of every entry — above all `wall`, whose tops
  // it would paint charcoal, and `slab`, whose tops it would discard (see styleOf in viewer/main.ts).
  stair: { rgb: [0.36, 0.54, 0.33], transparency: 0 },
  // Railing posts and rails. Dark slate, clear of every other entry so styleOf recognises it.
  railing: { rgb: [0.2901960784, 0.3176470588, 0.3529411765], transparency: 0 },
  // Furniture: warm timber. Sanitary fittings: pale porcelain blue. Two colours so a sofa and a bath
  // read differently; each clear of every other entry (so styleOf recognises it, and never as a
  // wall or a slab), and of the other, in linear RGB.
  furniture: { rgb: [0.76, 0.62, 0.42], transparency: 0 },
  sanitary: { rgb: [0.62, 0.78, 0.86], transparency: 0 },
  // Roof planes. Tile red, clear of every other entry (the nearest is `door`) so styleOf recognises
  // a roof as itself and the plan style neither paints its tops charcoal nor discards them.
  roof: { rgb: [0.62, 0.3, 0.22], transparency: 0 },
  // External window sills. White, to match the window frames, but a shade off `frame` (over 0.06 in
  // linear RGB, the nearest entry) so styleOf recognises a sill as itself. In plan style the
  // viewer paints a sill all charcoal, like the wall's tops; in IFC style it stays white.
  sill: { rgb: [0.96, 0.96, 0.95], transparency: 0 },
  // Beams and truss members. Dark oak, clear of every other entry (the nearest is `doorPanel`) so
  // the viewer recognises structure and plan style leaves it alone.
  structure: { rgb: [0.3803921569, 0.2509803922, 0.1647058824], transparency: 0 },
  // Gutters and downpipes. Verdigris, clear of every other entry (the nearest are `stair` and
  // `sanitary`) so the viewer recognises drainage and plan style leaves it alone.
  drainage: { rgb: [0.1490196078, 0.5019607843, 0.5490196078], transparency: 0 },
  // Chimney stacks. Muted brick, clear of every other entry (the nearest are `door` and `soil`,
  // about 0.09 in RGB) so styleOf recognises a chimney and plan style leaves it alone.
  chimney: { rgb: [0.57, 0.36, 0.32], transparency: 0 },
  // Paving slabs. Warm stone, clear of every other entry (the nearest, `slab`, is about 0.16 in
  // linear RGB) so styleOf recognises paving as itself and never as a wall or a concrete slab.
  paving: { rgb: [0.66, 0.63, 0.57], transparency: 0 },
  // Grass. A lawn green, clear of every other entry (the nearest is `stair`, about 0.17 in linear
  // RGB) so styleOf recognises grass as itself and never as a wall, a stair or a slab. Appended
  // last because the blueprint style numbers material classes by index.
  grass: { rgb: [0.51, 0.65, 0.35], transparency: 0 },
  // PVC door leaves. A neutral off-white, clear of every other entry (the nearest, `sill`, is about
  // 0.11 in linear RGB) so styleOf recognises a PVC door as itself and never as a frame or a sill.
  doorPvc: { rgb: [0.93, 0.93, 0.92], transparency: 0 },
  // The recessed panels of a PVC door: a shade darker, so they read as set back, and clear of every
  // other entry (the nearest, `terrain`, is about 0.08 in linear RGB; `doorPvc` is about 0.24 away).
  doorPvcPanel: { rgb: [0.86, 0.86, 0.85], transparency: 0 },
  // Soil. An earth brown, clear of every other entry (the nearest is `doorPanel`, about 0.06 in
  // linear RGB) so styleOf recognises soil as itself and never as a wall, a door or a concrete
  // slab. Appended last because the blueprint style numbers material classes by index.
  soil: { rgb: [0.48, 0.38, 0.29], transparency: 0 },
  // Trees (proof of concept). Bark: a cool brown-grey; foliage: a deep leaf green, darker than `stair`
  // and `grass`. Appended last because the blueprint style numbers material classes by index.
  bark: { rgb: [0.4, 0.37, 0.34], transparency: 0 },
  foliage: { rgb: [0.15, 0.4, 0.17], transparency: 0 },
  // Wall materials: stone a cool grey, brick a warm terracotta, timber a tan. Each clear of every
  // other entry (the nearest, brick against door, is about 0.07 in linear RGB). Appended last
  // because the blueprint style numbers material classes by index.
  stone: { rgb: [0.58, 0.6, 0.62], transparency: 0 },
  brick: { rgb: [0.66, 0.4, 0.3], transparency: 0 },
  timber: { rgb: [0.6, 0.52, 0.4], transparency: 0 },
  // Door canopies: the dark painted green of a Victorian hood, clear of every other entry (the
  // nearest, `foliage`, is about 0.08 in linear RGB) so styleOf recognises a canopy as itself and
  // plan style leaves it alone. Appended last because the blueprint style numbers material classes
  // by index.
  canopy: { rgb: [0.16, 0.25, 0.19], transparency: 0 },
  // Door surrounds: the same painted trim a step lighter than the hood, clear of every other
  // entry (the nearest, `canopy`, is about 0.04 in linear RGB) so styleOf recognises a surround as
  // itself and plan style leaves it alone. Appended last because the blueprint style numbers
  // material classes by index.
  surround: { rgb: [0.22, 0.32, 0.24], transparency: 0 },
} as const;
export type StyleName = keyof typeof STYLES;
