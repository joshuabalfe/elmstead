# Design

## Context

See `proposal.md` for why. Today `DoorComponentSchema` can describe a frame only, and
`doorDivision` in `src/shared/geometry/door.ts` returns the leaf, the frame, and either a plain leaf
or the four-panel internal leaf. The IFC writer (`src/backend/ifc/writer.ts`) and the round-trip
volume check (`src/backend/ifc/roundtrip.ts`) both call `doorDivision`, so one decision there keeps
them in step. `WindowDivision` already divides an area into panes and bars from ratios, using a
private `spans` helper in `src/shared/geometry/window.ts`. The viewer colours from the IFC's surface
styles; `glazing`, `door` and `doorPanel` already exist in `STYLES`
(`src/shared/ifc/styles.ts`).

## Goals / Non-Goals

**Goals:**

- One glazing definition on a door component that the IFC, round-trip, checks and 3D viewer all
  read, with the door's existing frame still describing the opening.
- A glazed leaf whose pieces tile it exactly, so the round-trip volume check stays exact.
- No change to any door or model that does not use the new field.

**Non-Goals:**

- Plan symbols for glazing: a door is drawn as its leaf and swing, and the glazing is a property of
  the leaf. Windows draw glass lines because they have no leaf of their own.
- A window-style frame inside the leaf: the leaf's stiles, head rail and bars are the door's
  joinery, not a second frame.
- Changing the four-panel rule for internal doors, the door frame, or the window glazing schema.
- More than one glazed area per leaf, curved bars, or leaded lights.

## Decisions

### D1: An optional `glazing` field on the door component

`DoorComponentSchema.glazing` is a strict object of `columns` and `rows` (positive ratios, at least
one each), `barWidth` (positive mm) and an optional `solidHeight` (non-negative mm). It is the same
pane-grid vocabulary as a window's `glazing`, so a modeller learns it once, but a distinct schema
type (`DoorGlazing`) because of `solidHeight` and because a door leaf, not an opening, is divided.

Schema order matters: `DoorComponentSchema` is defined before `ratios` and `GlazingSchema` in
`schema.ts`. Move those two definitions above it, and define `DoorGlazingSchema` there too, so the
module still loads; a `z.lazy` indirection is not needed.

Alternatives: a new element type (a glazed door is still an `IfcDoor`, so a new type would
misdescribe it); separate window panes beside a smaller door (two elements for one leaf); a fixed
`upper`/`full` enum (smaller, but the user chose a configurable grid so the front door can have
three lights). An optional field on the existing type is the smallest option that works, and a model
without it produces byte-identical output.

### D2: The leaf keeps 100 mm stiles and a head rail, with a solid lower leaf

The glazed leaf reuses the internal door's `RAIL_WIDTH` (100 mm): one stile down each side, a head
rail across the top, and a solid lower leaf from the leaf's bottom to `glazing.solidHeight`. The
glass area is what remains; the design's `columns`, `rows` and `barWidth` divide it, with vertical
bars full height and horizontal bars between them (the same construction as a window's glazing).
`solidHeight` defaults to `RAIL_WIDTH` — a 100 mm bottom rail — so a fully glazed door omits it, and
a half-glazed door sets where its glass starts. `solidHeight` is measured from the leaf's bottom
edge, not the storey floor, so the same component fits doors of different heights.

Alternative: divide the whole leaf as a window (no stiles) — it would read as a glazed screen, not
a door, and the leaf's edge would be glass. Alternative: keep the four-panel layout and glaze some
panels — that cannot give the three-light top the user asked for.

### D3: Glass panes are 20 mm deep and recessed

`doorDivision` returns a `glazing: Rect[]` of panes alongside the existing `members` and `panels`.
Members (stiles, head rail, solid lower leaf, bars) are 50 mm deep and `door`-coloured; panes are
`INSET_PANEL_THICKNESS` (20 mm) and centred in the leaf, so they sit 15 mm back from each face, as
the internal door's panels do. The writer gives them the `glazing` surface style, so the viewer
shows them translucent blue.

Alternative: 50 mm panes flush with the leaf, as window panes are — flush glass has no visible
rebate and reads as a solid sheet. The 20 mm pane reuses a thickness and a round-trip rule that
already exist.

### D4: A glazing design wins over the internal four-panel leaf

`doorDivision` uses the design's glazing first; only a door with no glazing keeps the four-panel
internal leaf or the plain external leaf. This keeps the room-side inference for unglazed doors
(the existing rule) and makes the component authoritative for glazed ones. No current internal door
names a glazed component; if one does later, it gets the glazed leaf.

### D5: The pane-span maths is shared, not copied

`window.ts` exports its private `spans(length, ratios, barWidth)` helper; `door.ts` imports it. The
implementation keeps one definition of how ratios and bars divide a length, so a window and a door
cannot drift apart. Alternative: move it to a new module — unnecessary for a five-line pure
function that already lives next to the only two callers.

### D6: `build` errors when the glazing cannot fit; the writer falls back

`checkComponents` computes the leaf (opening minus the design's frame) and, when the frame leaves a
leaf, resolves an omitted `solidHeight` to `RAIL_WIDTH`, then checks that
`leafWidth − 2 × RAIL_WIDTH − (columns − 1) × barWidth > 0` and
`leafHeight − solidHeight − RAIL_WIDTH − (rows − 1) × barWidth > 0`. If not, it reports an ERROR
against the door, like a window with no room for glass. A frame error already reported skips the
glazing check, so one bad door does not collect two confusing errors, and the message omits the bars
when there is only one column or row. `doorDivision` still returns a plain leaf when the glazed
division does not fit, so a model that skips the check still writes valid IFC; the error is what
stops `build`. This mirrors the existing "door too small for its panels" fallback, which the spec
keeps.

### D7: Elmstead's three designs

All take 60 mm bars, matching the house's windows. None takes a frame, like the doors they replace.

| Component           | Id                         | Glazing                                                                                |
| ------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| Basement front door | `door-type-basement-front` | `columns: [1, 1, 1]`, `rows: [1]`, `solidHeight: 900` — three lights over a solid base |
| Back door           | `door-type-back`           | `columns: [1, 1]`, `rows: [1]`, `solidHeight: 900` — two lights over a solid base      |
| Patio door          | `door-type-patio`          | `columns: [1]`, `rows: [1]` — fully glazed, one pane per leaf                          |

Their exports are `basementFrontDoor`, `glazedBackDoor` and `patioDoor`: `backDoor` would collide
with the local size constant in `basement/openings.ts`.

The doors name them: `door-hallway-basement` the front, `door-back-basement` the back, and
`door-garden-left-basement` / `door-garden-right-basement` the patio design. Pane counts and solid
heights are modelling choices, not measurements, and can be tuned after looking at the render.

## Risks / Trade-offs

- [Round-trip volume mismatch] → The writer and round-trip both take members and panes from
  `doorDivision`; the panes' 20 mm thickness is counted by the same rule as the internal panels.
- [A glazed door changes its IFC type?] → No: it stays an `IfcDoor` under the same `IfcDoorType`;
  only its body representation gains glass pieces, so handing and type links are unchanged.
- [The plan does not show the glass] → Accepted and stated: the plan draws the leaf and swing, and
  the 3D output and IFC show the glazing. The plan-versus-3D comparison is unaffected because the
  door gap and symbol do not change.
- [Schema JSON drift] → `npm run schema` regenerates `schema/building.schema.json`; the existing
  test fails if it is stale.
- [Fallback hides a modelling mistake] → The component check names the door and stops `build`; the
  fallback only keeps direct writer calls valid.

## Migration

No schema-version bump: an optional field, as earlier optional fields were. Existing models need no
edit and their output is unchanged. Regenerate the schema JSON. Elmstead's four basement doors gain
component ids, so its IFC, 3D pictures and viewer output change as intended; its plan SVG does not.
