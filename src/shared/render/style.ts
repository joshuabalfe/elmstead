/** Drawing style in one place. Sizes are SVG px at the base scale (see PX_PER_MM). */
export const PX_PER_MM = 0.1; // 1 px = 10 mm, i.e. 1:100 at roughly 254 dpi when exported at 2×
export const PNG_ZOOM = 2;
export const FONT = "DejaVu Sans";
/** Height above the storey floor (mm) at which the plan is cut. Openings wholly above or below it are not cut. */
export const CUT_HEIGHT = 1200;

export const C = {
  paper: "#ffffff",
  ink: "#1a1a1a",
  wall: "#2b2b2b",
  room: "#f3efe6",
  slab: "#9a9a9a",
  ground: "#666666", // external pavement; clear of wall, room and paper so the comparison skips it
  paving: "#d8d2c6", // paved surface; a light warm grey, clear of wall, room and paper so the comparison skips it
  grass: "#a8c68c", // grassed surface; a light lawn green, clear of wall, room and paper so the comparison skips it
  soil: "#b59d85", // bare earth; a light earth brown, clear of wall, room and paper so the comparison skips it
  opening: "#1a1a1a",
  glass: "#3a7bd5",
  dim: "#5a5a5a",
  // Street names: a faint warm grey, clearer than the wash style's first faint pass, and clear of wall, room and paper.
  street: "#c4c0b5",
  id: "#c0392b",
  // Stairs. Must stay clear of wall, room and paper: the plan-versus-3D test classifies a pixel by
  // those three and compares only the pixels it recognises, so stair pixels must not be mistaken
  // for one of them (see tests/support/plan-vs-3d.ts).
  stair: "#5c8a55",
  // Railing lines and post ticks. Clear of wall, room and paper so the comparison skips them.
  railing: "#4a515a",
  // Beams and truss members. Clear of wall, room and paper so the comparison skips them.
  structure: "#61402a",
  // Gutters and downpipes, the same colour as STYLES.drainage. Clear of wall, room and paper so the
  // comparison skips them.
  drainage: "#26808c",
  // Chimney stacks, the same colour as STYLES.chimney. Clear of wall, room, paper, structure,
  // drainage and railing so the comparison skips them.
  chimney: "#915c52",
  // Door canopies, a mid green clear of wall, room, paper, structure, drainage, railing and chimney
  // so the comparison skips them: a dashed outline of overhead trim is not cut geometry.
  canopy: "#3d6b4a",
  // Door surrounds, a mid green a step lighter than the canopy's, clear of wall, room, paper,
  // structure, drainage, railing, chimney and canopy so the comparison skips them: face trim, not
  // cut wall geometry.
  surround: "#4a7a58",
  // Furnishing outlines, the same colours as STYLES.furniture and STYLES.sanitary. Clear of wall, room
  // and paper so the comparison skips them.
  furniture: "#c29e6b",
  sanitary: "#9ec7db",
  // Context models' walls and slabs where the cut passes through them, and their outline. Clear of wall, room and
  // paper so the comparison would skip them, though it draws plans without context.
  context: "#c4c6ca",
  contextLine: "#e0e1e4",
  constraint: "#c0392b",
  measure: "#00897b",
};

/** Room label font sizes (px) and baselines relative to the room's centroid. */
export const ROOM_LABEL = { name: { size: 13, dy: -4 }, area: { size: 11, dy: 12 } };

/**
 * A furnishing's label on the plan, centred on the furnishing: its name or kind, then its size.
 * `dy` is each baseline's offset from the furnishing's centre (px) and `idDy` where a `--ids` id
 * goes, below both. The text is `C.ink` with no halo, so the plan-versus-3D comparison skips it.
 */
export const FURNISHING_LABEL = { title: { size: 7, dy: -1 }, size: { size: 6, dy: 6 }, idDy: 12 };

/**
 * Street-name label sizing. `heightShare` is letter height as a share of the carriageway width,
 * `charWidth` the average glyph width in em, `fitShare` the most of an available run a name may
 * use, and `minHeight` the smallest plan text in mm (60 mm = 6 px).
 */
export const STREET_LABEL = { heightShare: 0.55, charWidth: 0.62, fitShare: 0.9, minHeight: 60 };

export const MARGIN = { top: 70, right: 110, bottom: 120, left: 60 };
