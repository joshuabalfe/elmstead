# Design

## Context

See proposal.md for why. Roads are not modelled: the carriageway is the open ground between
pavement slabs, and street identity exists only as context-group names used by the viewer to show
and hide neighbours. Street names are annotations: they are not IFC elements, take no part in
revisions, diff, ground cuts or constraints, and do not change any IFC output.

Constraints that shape the design:

- **Plans** are 1 px = 10 mm, turned by `site.northAngle` (or 0 for project orientation). The sheet
  is sized to the building's own extent plus context pieces clipped to at most `CONTEXT_BAND`
  (2000 mm), and the overall dimensions and scale stay the building's. Context band clipping stops at
  the context pieces: Elmstead's pavement ends at the kerb. Pavement slabs sit below the plan cut
  and are not drawn on any storey plan. The plan-versus-3D comparison classifies only wall, room and
  paper colours.
- **Viewer** draws the ground at `building.groundLevel` in scene metres, Y up, plan north = −Z, and
  draws labels from the model JSON beside the IFC. Existing flat overlay text uses `labelTexture`
  at 1 px = 10 mm (`M_PER_PX`). Snapshots pass `snapshot=1`; `onUnlessSnapshot` hides room and
  furnishing labels by default. The default camera and snapshots frame `shownPlanExtent` over the
  shown storeys (`shownBox`/`setView`), tightened for snapshots (`fitFactor` 0.92, 0.78 for top).
- **Style and determinism:** one style module holds colours and type sizes; DejaVu Sans is bundled;
  numbers have one decimal. `C.dim` and `C.street` are ignored by the plan-versus-3D classifier.
- **Schema and revisions:** keep the schema small. Root arrays such as `context` live on
  `BuildingModelSchema`; ids are kebab-case. Streets are not added to `idNodes`, so revision
  composition and diff do not treat them as elements. Revision composition starts from a clone of
  the base model, so revisions inherit the base model's streets; a revision's own `streets` are not
  merged in v1.

## Goals / Non-Goals

**Goals:**

- A model declares named streets once (name, straight carriageway run, width); one shared placement
  drives plan and 3D.
- Every storey plan shows the same street names, admitted by the model-wide building extent.
- The 3D default camera and snapshots frame the street labels that are on the plan; farther streets
  are in the scene when zoomed out or framed by a custom camera.
- Elmstead names Picton Road, Culver Park and Trafalgar Road using existing measurements.
- No IFC change; no change to models without streets.

**Non-Goals:**

- No road geometry, road slab or new surface material; no street name in the IFC (external IFC
  viewers do not show them).
- No labels on curved roads: one straight run per entry; a bent or split street gets another entry.
- No deriving streets from context models or group names; no collision avoidance between labels.
- No plan sheet growth to reach a distant street; no change to the 2 m context band or plan overall
  dimensions.
- No 3D framing change for a street outside the 2 m band.

## Decisions

**Approach: explicit street entries.** (1) A root `streets` array with a straight run and width
(chosen). (2) Derive streets from context groups: rejected because groups are visibility switches,
not streets (`Picton Road` and `Picton Road (Opposite)` split one street; `Other` can hold anything;
faded or one-sided context gives no reliable corridor). (3) Model road slabs and label them:
rejected because new material, IFC, ground-cut and authoring work is disproportionate for an
annotation.

**Schema and helper.** Add optional root `streets` to `BuildingModelSchema`:

```ts
export const StreetSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    from: PointSchema,
    to: PointSchema,
    width: PositiveMmSchema,
  })
  .refine((s) => s.from.x !== s.to.x || s.from.y !== s.to.y, {
    message: "the street run has no length: from equals to",
  })
  .meta({ id: "Street" });
```

`from`/`to` are the centreline ends of the straight run **where the name is drawn**, not necessarily
the whole street; `width` is kerb-to-kerb carriageway width. Add `street(id, name, from, to, width)`
to `src/backend/model/helpers.ts`. Regenerate `schema/building.schema.json` with `npm run schema`.
Streets are annotations: not in `idNodes`, IFC output, diff or revision element comparison, and no
ground cuts or constraints read them.

**Checks.** Add `checkStreets(model)` to `MODEL_CHECKS`:

- ids are unique among streets and against every id in `idNodes(model)` (the schema's global id
  keyspace); ERROR naming both kinds on a duplicate;
- the name fits its run at the target letter height (`width × 0.55`) using the shared average glyph
  width (`0.68 × height`); otherwise ERROR `street name does not fit its run of <L> mm`.

**Shared placement.** New module `src/shared/render/street.ts`, constants in `style.ts`:

`STREET_LABEL = { heightShare: 0.55, charWidth: 0.68, fitShare: 0.9, minHeight: 60 }`
(target font size = `width × 0.55`, so the capitals are about 40 % of the carriageway width;
`charWidth` matches the plan's existing estimate; `fitShare` is the usable fraction of a run;
`minHeight` is the smallest plan text in mm, 60 mm = 6 px).

Helpers take the **model-wide building plan extent** (`buildingPlanExtent(model.storeys)`, the same
on every storey) and the **effective turn** (`site.northAngle`, or 0 for project orientation; for
3D top view `site.northAngle`). Using the model-wide extent, not the current storey's extent (which
omits the street-level steps and railings on ground and upper storeys), lets every storey plan and
the 3D frame admit the same streets.

- **Run geometry:** a run is `from`→`to`, or `from`→`bend`→`to` when it has a `bend`. Its length is
  the sum of its segments. The label's anchor is the point at the middle of that length, and its
  direction is the unit vector of the segment the midpoint lies on; choose the direction's sign so
  the text reads left to right on a sheet turned by `turn` (turned direction has positive x; near
  vertical, choose upward, bottom to top). Returns plan angle `θ` (radians counter-clockwise from
  plan +x), shared by both views.
- **Plan band and centreline:** the plan band is the model-wide building extent grown by
  `CONTEXT_BAND` (2000 mm) on all sides, independent of context pieces. A street is **adjacent**
  when any segment's carriageway rectangle (segment × width) overlaps that band. The label lies on
  the carriageway **centreline**, midway between the kerbs, so the whole glyph box (estimated width
  × height) lies within the carriageway and follows the segment at its middle (Trafalgar Road
  follows the garden taper).
- **Plan layout:** returns `null` when not adjacent or when the fitted height is below `minHeight`;
  height is `min(target width × heightShare, fitShare × run length / (name.length × charWidth))`.
- **3D layout:** always returns a placement with the same midpoint, angle and height (the check
  guarantees the target fits a valid street's run).

For Elmstead's adjacent streets, plan and 3D anchors and heights coincide.

**Plan rendering** (`renderPlan` only; `renderFloor`, `renderWallTops` and `renderPlanAnnotations`
draw none):

- Draw on every storey plan after context and before walls, independent of the cut.
- Each label is `<g class="street-name" data-id="<street.id>"><text ...>name</text></g>`, bold
  `font-weight="bold"`, fill `C.street`, `text-anchor="middle"`, `dominant-baseline="central"`, font size `height × PX_PER_MM` px.
- Rotation is the pixel angle of the label direction as drawn: map centre and `centre + θ` through
  `view.toPx`, take `atan2(dy, dx)` in degrees, use `transform="rotate(deg cx cy)"`.
- Add the text rectangle corners (estimated width padded 10 %, height, plan mm before turning) to
  `makeView`'s `sheet` bounds; overall dimensions and building extent stay the building's. With no
  pavement context pieces drawn, the sheet grows from the building's own extent to hold the
  centreline label: at 40 % of the carriageway width the labels are long, so Picton Road and
  Trafalgar Road each spread about 26–28 m along their roads on the sheet.
- A non-adjacent or too-short street draws nothing and grows nothing.

**Viewer and 3D snapshots.** New `src/frontend/scene/streets.ts` (or addition to `labels.ts`), owned
by the engine's load/clear/dispose path:

- For each street, use the 3D layout and build a flat text plane: `labelTexture` (`text.ts`) with
  the name bold at `height × PX_PER_MM` plan-SVG px, fill `C.street` (the faint warm grey), halo 0;
  `PlaneGeometry(textureWidthPx × M_PER_PX, textureHeightPx × M_PER_PX)`; `MeshBasicMaterial` with
  the map, transparent, `depthWrite: false`, depth-tested, unlit.
- Group at `(at.x / 1000, groundY + STREET_LIFT, -at.y / 1000)`, `groundY =
building.groundLevel / 1000`, `STREET_LIFT = 30 mm` in `scene/lifts.ts` (above the drawing styles' 20 mm ground-shadow depth test). Group yaw is `θ` (scene
  x = plan x, z = −plan y); child plane rotates −90° about X so local +X runs along the street and
  local +Y points plan north. Not camera-facing; no shadows; outside storey groups.
- Visibility: on by default including snapshots (not `onUnlessSnapshot`); `?streets=0` hides only
  this group. The Room Labels switch/`?labels=0`, Ground switch/`?ground=0`, Context
  switch/`?contextOff=` and storey selection do not hide it. No toolbar switch in v1.
- Camera framing: `shownPlanExtent` (`lib/framing.ts`, used by `shownBox`/`setView`) grows the frame
  to include the text rectangle (estimated width padded 10 % × height) of every street whose plan
  layout is non-null for the model-wide extent, using `site.northAngle`, while street names are
  drawn (`?streets=0` leaves the frame as for a model with no streets). Thus the default camera and
  snapshots frame Picton Road and Trafalgar Road; Culver Park (beyond the band) stays in the scene
  for zooming out or a custom `?camera=`. A model with no adjacent street frames as today.
- Works in every style; each street plane is marked `userData.noInk = true` so the drawing styles'
  G-buffers skip it: no wash fill or ink box is drawn round the text, while the colour pass still
  depth-tests it against the building, so a wall hides a street name behind it.
- Add a test hook (e.g. `window.__elmsteadStreets()`) listing id, name, centre, angle, height and
  whether drawn.

**Elmstead.** New `models/elmstead/streets.ts` exporting `streets`, passed in
`models/elmstead/index.ts`. Use existing geometry constants (export private ones rather than
copying numbers):

| id                      | name             | run                                                                                                                                        | width                                                         |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `street-picton-road`    | `Picton Road`    | centre `x = kerbX − 7000/2`; `(x, 0)` to `(x, terraceEndY)`                                                                                | `picton-opposite.roadWidth` = 7000 mm (owner)                 |
| `street-culver-park`    | `Culver Park`    | centre `x = backKerbX + 5000/2`; `(x, 0)` to `(x, terraceEndY)`                                                                            | `culver-opposite.roadWidth` = 5000 mm (owner)                 |
| `street-trafalgar-road` | `Trafalgar Road` | centre `y = −800 − (7500 − 800 − 800)/2 = −3750` from the terrace's `middle.from` to `coreW`, then bent by the garden taper to `middle.to` | `7500 − 800 − 800` = 5900 mm between the two 800 mm pavements |

The runs span the terraces so the names at 40 % of the carriageway width fit along them; Trafalgar Road's bend at `coreW` follows the garden taper, so its name sits further west along the road and is rotated with the taper.

Plan result: Picton Road and Trafalgar Road on every storey plan; Culver Park not (carriageway
beyond the 2 m band). 3D result: all three names on their roads; Picton Road and Trafalgar Road
framed by the default camera and snapshots; Culver Park visible on zooming out or with a camera
that includes it. No context entries/Groups change; Elmstead revisions inherit the streets.

**Superseded requirements.** This change modifies `building-schema` _Kebab-case ids_,
`model-checks` _Unique ids across the model_ and `ifc-viewer` _Snapshot cameras_. No other existing
requirement is superseded; the remaining plan, viewer, check and authoring behaviour is added as
new requirements.

## Risks / Trade-offs

- **Plan sheet growth:** at 40 % of the carriageway width the names spread about 26–28 m along the
  road, so the per-storey sheets grow to hold them; accepted so the name fills the middle of the
  road. Mitigation: growth bound tested and layout constants tunable after inspecting PNGs.
- **Far street not framed:** Culver Park's name is in the 3D scene but outside default snapshots
  and camera; accepted because framing the road ~54 m away would shrink the building. Mitigation:
  documented; reachable with zoom or `?camera=`.
- **Longer 3D frame:** adjacent centreline labels widen the default 3D frame (Picton Road to about
  x = −6050); the building appears a little smaller in snapshots. Mitigation: framing still bounds
  to the labelled streets; far streets stay out.
- **Post-processed styles:** blueprint/drawing passes may tint or wash out the unlit text plane.
  Mitigation: inspect every style with the rendered-output skill; fall back to drawing with overlay
  labels if needed.
- **Revisions:** streets come from the base model only in v1; a revision cannot add a street.
  Acceptable because streets are site context, not physical building edits.
- **Schema regeneration:** `schema/building.schema.json` must be regenerated with `npm run schema`;
  the schema test catches a stale export.

## Migration Plan

No migration: `streets` is optional and models without it are unchanged. After adding the schema
field, run `npm run schema` and commit the regenerated JSON Schema. No data or IFC rebuild is
needed for existing models.

## Open Questions

None.
