# Proposal

## Why

Door components can describe a frame but not glazing, while window components can describe both. The
basement's front door, back door and pair of patio doors are glazed, so today the IFC, the 3D views
and the viewer show them as plain timber leaves. A window cannot express them (it is an
`IfcWindow`, a different element), and faking the glass with separate window panes or splitting a
door into a smaller door plus a window would misdescribe the building in the IFC. An optional field
on the existing door component is the smallest type change that can say it.

## What Changes

- Add an optional `glazing` to a door component: `columns` and `rows` as pane ratios and a
  `barWidth`, exactly as a window's glazing, plus an optional `solidHeight` for the solid lower part
  of the leaf (default 100 mm, the bottom rail).
- A glazed door's leaf is divided into 100 mm stiles and a 100 mm head rail, the solid lower leaf up
  to `solidHeight`, and a glass area divided by the bars into panes. Glass panes are 20 mm deep,
  centred in the leaf, and carry the existing `glazing` display colour; framing and bars carry the
  `door` colour.
- The IFC writer emits the panes as styled pieces of the door body, and the round-trip volume check
  includes them. A door with no `glazing` keeps today's output byte for byte.
- `build` checks that the stiles, head rail, solid lower leaf and bars leave room for glass.
- Elmstead: add three door components — a glazed front door with three lights (`solidHeight`
  900 mm), a glazed back door with two lights (`solidHeight` 900 mm), and a fully glazed patio door
  with one pane per leaf — and name them from the four basement doors.
- No plan change: a door is still drawn as its leaf and swing arc, whatever fills the leaf.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: door components may carry `glazing`, with the same pane ratios and bar width as
  a window, plus a `solidHeight`.
- `model-checks`: a glazed door's framing and bars must leave room for glass.
- `ifc-export`: a glazed door's leaf includes glass panes in the `glazing` colour, and the leaf still
  tiles the opening.
- `ifc-verification`: a glazed door's expected round-trip volume counts its framing at 50 mm and its
  panes at 20 mm.

## Impact

`src/shared/schema/schema.ts`, `src/shared/geometry/door.ts`, `src/shared/geometry/window.ts`
(exports the pane-span helper both divisions use), `src/backend/ifc/writer.ts`,
`src/backend/ifc/roundtrip.ts`, `src/backend/checks/components.ts`,
`models/elmstead/components/doors.ts`, `models/elmstead/basement/openings.ts`, door and Elmstead
tests, `docs/modelling.md`, `docs/ifc.md`, and the regenerated
`schema/building.schema.json`.
