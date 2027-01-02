# Rendering

`npm run render <model>` produces two kinds of image:

| Output                                  | Drawn from       | Code                                                     |
| --------------------------------------- | ---------------- | -------------------------------------------------------- |
| `out/<name>.<storey>.plan.svg` / `.png` | the model (JSON) | `src/shared/render/plan.ts`, `src/backend/render/png.ts` |
| `out/<name>.3d-{sw,se,ne,nw,top}.png`   | the IFC file     | `src/backend/render/snapshot3d.ts`, `src/frontend/`      |

Look at the PNGs after every change. They are the quickest way to catch something the checks
don't, such as a door swinging the wrong way.

## Plans

One SVG per storey, at 1 px = 10 mm in the SVG and rasterised at 2× to PNG. Like a site location
plan, the sheet is turned by `site.northAngle` so true north points up, and it is sized to the
turned drawing. Text stays horizontal and dimension figures read along their lines. A model with no
north angle draws with plan +y up. The plan is drawn in this order:

1. slab fill, cream (the ground colour for `material: "ground"`, the paving colour for
   `material: "paving"`, the grass colour for `material: "grass"`, the soil colour for
   `material: "soil"`) with a dashed outline
2. room fills (the same cream, on top of the slab)
   Between these and the walls the CLI draws the models this one refers to as
   [context](modelling.md#context-models), when it supplies them: each one's walls and slabs the 1200 mm cut
   passes through (a wall whose base is under the cut and whose top is over it, a slab whose body holds it),
   placed by the reference, as a pale grey fill with one lighter outline round the union of them, in a group
   whose `data-id` is the reference's id, and the model's name once in the middle. Nothing the cut misses is
   drawn. A footprint beyond the drawing extent grows the sheet on that side by what it needs, at most 2000 mm
   (the context band), and is clipped there with a dash-dot break line; the extent, the overall dimensions
   and the scale stay the building's. The viewer's overlay and the plan-versus-3D comparison draw none.
3. walls at their true thickness, split around the openings. Beside a window with a splayed
   reveal the wall ends square from one face to the middle, then at the reveal's angle to the
   splayed face (`src/shared/geometry/opening.ts`). A recess the 1200 mm cut passes through steps
   the wall's outline back at its face, as one polygon; one the cut misses is a dashed outline over
   the whole wall
4. door leaves with swing arcs (inset by the door's frame), hinged on the face the door opens
   towards (on its own leaf's face there when it sets `leafAt`), and window symbols (outline, two
   glazing lines, and a small block for each frame piece (the 50 mm default frame when the design has none) or glazing bar the cut passes through:
   jambs and vertical bars). A splayed window's outline, and the dashed outline of one the cut
   misses, follow its reveal. A doorway has no leaf or swing: its wall pieces leave the opening.
   A sliding door (`sliding: true`) has no arc either: one leaf line per column of its design's
   glazing (two without a design), each parallel to the wall in its own track across the wall's
   thickness (with `leafAt`, across its leaf's body, where the IFC writes the leaves), overlapping its neighbours, with a short tick at each end; the wall-top gap overlay
   carries the same lines so the top view is not a bare hole.
   A rolling door (`rolling: true`) has no arc: one curtain line across the opening where its leaf
   stands (the middle of the wall's thickness, or by its `leafAt`), with a filled 60 mm guide block at each end clamped inside the wall
   (`data-rolling="true"` on its group); the wall-top gap overlay carries it too.
   An [arched window](ifc.md#arched-window-heads)
   draws the same rectangular section: v1 requires its springing at or above the 1200 mm cut, so the cut
   always falls in the rectangular body and the symbol is unchanged. The curve shows in the IFC-rendered
   3D (the void, filling and covering follow the arc), not in the plan.
5. surrounds: each band's strips — two jambs, the head, and a bottom band when the inner rectangle
   starts above the floor — in the surround colour, solid when any part is at or below the 1200 mm
   cut and dashed when wholly above it: a door band's jambs are solid at the cut, its head dashed
6. beams and trusses: each member's plan footprint, filled in the structural colour when any part
   is at or below the 1200 mm cut and a dashed outline when it is wholly overhead. A truss draws
   its two top chords and collar as three members inside one group
7. gutters and downpipes: a gutter's footprint (a band as wide as the channel) and a downpipe's circle
   (its outside diameter), in the drainage colour, solid when any part is at or below the cut and dashed
   when wholly above it. A downpipe draws on its own storey's plan only
8. chimneys: each stack's plan footprint, in the chimney colour, solid when any part is at or below
   the cut and dashed when wholly above it
9. canopies: each hood's board footprint (its run by its projection plus the 20 mm embed, standing
   out from its face), in
   the canopy colour, solid when any part is at or below the cut and dashed when wholly above it —
   a door hood is always above, so in practice a dashed outline, the symbol for overhead trim
10. furnishings: the outline of the footprint of each of the furnishing's parts, in the furniture
    or sanitary colour, leaving out any part wholly under a higher one, so what shows is what is seen
    from above: a table is its top alone, a chair its seat and back, a bath its base outline and
    the four strips of its rim. The parts are the ones that make the IFC body
    (`src/shared/geometry/furnishing.ts`), turned by the furnishing's rotation like the rest of the
    sheet. Each also carries a two-line label at its centre: its `name` (or its kind, `File cabinet`),
    then its overall width × depth × height in mm. The label stays upright whatever the rotation and
    has no halo, so the plan-versus-3D comparison skips it; a label wider than a small or narrow
    furnishing runs past its outline, and past a wall the furnishing stands against
11. railings: a line from start to end, with a tick at each derived post for a free-standing railing
    and no ticks for a wall-mounted one, in the railing colour
12. stairs, drawn in full rather than cut: each flight's footprint, a tread line per tread and a
    walking-direction arrow, each landing's outline, and each winder's outline with a line on every
    interior fan line and a walking arrow that curves round the pivot to where the next flight starts,
    or to the middle of the winder's exit edge when it ends the stair.
    The cut height only decides which openings are cut, so a half landing above it is drawn like any
    other geometry
13. room labels (name and area in m²) and room dimensions: the longest clear wall-to-wall span
    along plan x and along plan y of the room's `dimensionOutline` when it has one (otherwise its
    `outline`), in mm, drawn as dimension lines inside the room and kept clear of the label where
    the room is wide enough
14. element ids in red, only with `--ids`
15. overall dimensions, along plan x and plan y
16. title, north arrow and a 5 m scale bar. Under the title are two grey lines: the storey's
    elevation and the scale, and the building's ground level with whether the storey is above it,
    `Ground level -600 mm · Partly above ground`. The status is one of `Above ground`,
    `Partly above ground` and `Below ground`, by the rule that sets the IFC's `AboveGround`
    ([Ground level](ifc.md#ground-level)); a model with no `groundLevel` says `Ground level 0 mm`.
    It is text only, so it never changes the drawing.

Every element is an SVG group with `class` (`wall`, `door`, `window`, `room`, `room-dimensions`,
`slab`, `dormer`, `dormer-opening`, `dormer-wall`, `furnishing`, `railing`, `beam`, `truss`, `gutter`, `downpipe`, `chimney`, `canopy`, `surround`, `stair`, `stair-flight`, `stair-landing`, `stair-winder`) and `data-id` set to its
model id, so the SVG can be inspected or queried. A stair's flights, landings and winders are groups
nested inside the stair's, and a truss's three member footprints are drawn inside the truss's group.

Roofs and roof windows are not drawn: they lie above the cut, so a storey's plan is the same with
or without its roof. A dormer is the exception: the plan draws its opening in the host roof, its
front wall and its window as an indication, so an attic plan shows where its dormers are. Furnishings,
railings, stairs, beams, trusses, chimneys, canopies and surrounds are drawn by `renderPlan` alone. `renderFloor` and
`renderWallTops`, which the viewer composites into its plan-style overlay, draw none of them, and
their drawing extent stays clear of outlying furnishings, railings, structural members, chimneys, canopies and surrounds, while
the plan sheet's grows to hold them, including each member's width. The plan
sheet draws the dormer indication; in the viewer the dormer's walls and window show with the storey.
For readability the viewer recolours the
stair solids in every viewer mode including snapshots — cream / darker-cream tread bands and an
edge outline. The base IFC stair colour stays classifier-safe; the recolour is presentation only.
Railings keep their IFC slate colour, and furniture and sanitary fittings their own two colours
(`C.furniture` and `C.sanitary` match `STYLES.furniture` and `STYLES.sanitary`). All of these stay clear of the wall, room and paper colours
the plan-versus-3D comparison classifies (`src/shared/render/style.ts`).

Drawing style is all in one place: `src/shared/render/style.ts` holds the scale, colours, font and
margins.

### Determinism

- Numbers are written with one decimal place.
- Fonts are the bundled DejaVu TTFs (`dejavu-fonts-ttf`), and resvg is told not to load system
  fonts.

So the PNG is identical on every machine. `tests/render.test.ts` snapshot-tests the cottage's
SVG in `tests/__snapshots__/`.

## Colours

The plan's colours are `C` in `src/shared/render/style.ts`. The viewer draws the same colours in plan
style, so they have three jobs, and a new one must be chosen for all three:

- **The plan-versus-3D comparison.** `tests/support/plan-vs-3d.ts` classifies each pixel as wall,
  room or paper, within 5 per channel of `C.wall`, `C.room` or `C.paper`, and compares only those
  pixels. A colour that matches none of the three is ignored, as stair, ground, paving, grass, soil, railing, structural, chimney, canopy and surround pixels
  are, and furniture and sanitary fittings (`isIgnoredColour`). So a new element's plan colour is either one of those three, because it
  should be compared, or clear of all three. Never near one by accident: a pixel that is nearly
  wall colour is wrongly compared. Storeys with pitched walls, or walls under 2 m across, are
  skipped altogether (`comparable` in `tests/support/plan-compare.ts`).
- **The viewer's own recolouring.** A stair, a railing, a chimney, a canopy, a surround and a furnishing keep their IFC colours for the viewer to
  recognise ([IFC output](ifc.md#colours)), and only the stair is recoloured on top of it.
- **The plan's own additions.** `C.structure`, `C.drainage`, `C.chimney`, `C.canopy` and `C.surround` are clear of wall,
  room and paper, so the comparison skips structural members, drainage, chimneys, canopies and
  surrounds.
- **Diff mode.** Added, changed and removed elements take the diff's greens, yellows and reds (see
  the table under [The viewer](#the-viewer)), so a colour near those reads as a change that is not
  one.

## 3D snapshots

`render` starts the viewer (below) on a free port and opens it in headless Chromium through
Playwright once per snapshot set — plain, and Diff for a revision. The first camera loads with the
page; each later camera switches the view in the same page and is captured once it has drawn, so
the IFC is converted once per set rather than once per camera. It saves a 1200 × 900 PNG for each
of five cameras:

- `sw`, `se`, `ne`, `nw`: perspective views from each plan corner, looking down. The names are plan
  corners whatever `site.northAngle` is, so a file keeps showing the same corner.
- `top`: an orthographic plan view, true north up like the plan sheets

The snapshots show the IFC file, not the model, so they confirm what other IFC viewers will show:
openings cut, doors and glazing in place, colours applied.

- If there is no IFC yet, `render` warns and skips the snapshots. Run `build` first.
- Chromium comes with `npm install` (`@playwright/browser-chromium`). If it is missing anyway (install
  scripts skipped), `render` warns with the fix (`npm rebuild @playwright/browser-chromium`) and
  still draws the plans. Any other viewer failure is an ERROR and exits 1.
- The viewer server and browser close on every success and failure path, and screenshots are
  written atomically alongside the other outputs.
- Pass `--no-3d` to skip the snapshots. They add a few seconds.

## The viewer

To see a viewer state from a script, headless, use the
[inspect-the-rendered-output](../.agents/skills/inspect-the-rendered-output/SKILL.md) skill: it has a
recipe and a table of the URL parameters below.

`src/frontend/` is a React 19 app built by Vite. React renders the vertical navigation on the
left, built from Palantir Blueprint controls, plus the hints, measurement list, changes panel and
compass from `src/frontend/state/store.ts`; the imperative
engine in `src/frontend/scene/engine.ts` owns the three.js/ThatOpen scene and publishes discrete
state to the store. `npm run view` serves the dev build, `npm run viewer:build` writes `dist/`, and
`npm run viewer:preview` serves that build with the same `/models.json`, `/out/*` and `/wasm/*`
routes.

- `src/frontend/vite/vite.config.ts` serves `/models.json` (the IFCs in `out/`, less the context models that another built model lists, which the selector does not offer), `/out/*` and the web-ifc WASM
  from `node_modules`, so nothing comes from a CDN. `ELMSTEAD_OUT_DIR` serves another folder in
  place of `out/` (the tests use it). Requests are confined to those directories; traversal,
  sibling-directory prefixes and malformed percent-encoding return 404. In development it tells the
  viewer which model an IFC `change` or `add` belongs to, so an atomic rename is noticed too and the
  page does not reload; the preview build is unchanged.
- `scene/engine.ts` loads the IFC through ThatOpen's IFC loader and sets up the camera views.
  - In the scene Y is up and plan north is −Z.
  - The N, W, E and S camera snaps show true isometric views from true north, west, east and south:
    an orthographic camera 35.26° above the ground, so parallel edges stay parallel and the building
    reads like a video-game diorama. They turn with `site.northAngle`, so the N snap always looks
    from true north, and their labels stay N, W, E and S. The Top view is orthographic straight down,
    turned so true north is up the screen, like the plan sheets.
  - Above the compass is a cross of flat orthographic elevations aligned to the model's front,
    with Top in its centre.
    `site.frontAngle` gives the front's outward direction, counter-clockwise from plan +y (default
    180°, plan south); Back is opposite, and Left and Right are the sides seen when facing the
    front. They do not turn with `site.northAngle`.
  - The older plan-corner views (`sw`, `se`, `ne`, `nw`) remain for `?view=` links and snapshots;
    the 3D snapshot PNGs keep their perspective corner cameras (see [3D snapshots](#3d-snapshots)).
  - The loader keeps IFC coordinates as they are (`COORDINATE_TO_ORIGIN: false`), so anything
    drawn from the model lines up with the IFC.
  - Every model is drawn as full geometry (`setLodMode(LodMode.ALL_VISIBLE)`). By default
    Fragments draws items it judges small on screen as lines, and thin parts such as glazing bars
    and window frames qualify even close up.
  - `?view=` accepts `sw`, `se`, `ne`, `nw`, `n`, `e`, `s`, `w`, `front`, `back`, `left`, `right`
    and `top`; any other value falls back to `top`. The corner values are plan corners, the cardinal
    values are true directions, and the elevations follow the model's front.
  - `?orient=project` ignores `site.northAngle` when orienting the views: the Top view keeps plan +y
    up, the cardinal snaps align with the plan axes, and the corner views keep their plan corners.
    The compass still points to true north. The plan-versus-3D test uses it, because its comparison
    aligns walls with pixel rows and columns.
    Model and revision names in the model picker and revision tree are rendered as text, so a file
    name containing markup is shown literally.
  - `?camera=px,py,pz,tx,ty,tz[,zoom]` places a camera at p looking at t, in the scene's metres
    (Y up, IFC +Y along −Z), for close-ups such as one window. It is perspective unless the URL also
    has `?proj=ortho`, when the optional seventh number is the orthographic zoom (1 if left out; a
    perspective camera has no zoom, so the number is ignored). `?proj=` alone does nothing and is
    removed.
  - **The URL follows the camera.** Once the camera has been still for a quarter of a second, the
    viewer writes `camera` and `proj=ortho` while orthographic, and drops `view`, which the camera
    now supersedes. Metres go to the micrometre, since a turned Top view's heading is a few
    millimetres of eye offset, and the zoom to six figures, measured so that it does not depend on
    how the window was resized. So the address bar always reproduces the picture: paste it to someone, or to an LLM with the
    [inspect-the-rendered-output](../.agents/skills/inspect-the-rendered-output/SKILL.md) skill, and
    they get the same view of the same model, style, storeys and switches. A reopened URL fixes the
    picture's height at the target, so a window of another shape shows more or less to the side.
    Nothing is written in snapshot mode, whose URL is a recipe, or in first-person mode. The URL
    opens the model it names with that camera; choosing another model frames that model as usual.
  - The **Orthographic** switch in the Camera section converts the current view to perspective and
    back, keeping its direction, its target and the height of the view at the target. It is a
    conversion, not a preference: the camera snaps still choose their own projection (corners,
    elevations and Top are orthographic), and the switch follows whatever the camera is in. It is
    disabled, and Off, in first-person mode.
  - With `?snapshot=1` in the URL it hides the navigation and sets `window.__elmsteadReady` once the
    first camera's frame is drawn. A rebuild announced while the first model is loading is carried
    out first (the engine holds the notice in `reloadModel` until `start()` has shown the model), so
    ready never comes while the model is loading a second time. `?walk=1` and `?measure=1` apply
    after that reload, since a reload ends walk mode. The driver then switches the remaining snapshot cameras through
    `window.__elmsteadChooseView` and waits on `window.__elmsteadViews`, so one page load serves
    every camera of a snapshot set.
- Roofs: a model with a roof has a **Roof** notch above its topmost storey on the Levels slider,
  written as `?roof=1` (Arrow Up from the topmost storey reaches it). A roof is drawn when its storey
  is shown and either the Roof notch is chosen or a storey above it is shown, so the main roof
  appears only on the notch and an outrigger's roof once the floor above it is chosen. Each storey's
  roofs fade and sweep as a unit of their own (`storey-motion.ts`), and the framing counts a roof
  only while it is drawn, so a hidden roof's overhang never widens the frame. The viewer opens on the
  topmost storey interactively and on the Roof notch in a snapshot without `?storeys=`; `?roof=0|1`
  overrides either. In Diff mode an added or removed roof's status colours all its planes, a changed roof's only its
  added or changed planes, and a removed roof's planes are drawn as ghosts. Roof windows belong to their roof's unit (`roofPartIds`) and dormers split: their
  walls and window show with their storey, their roof slab with the roof. They keep their window,
  wall and roof colours and carry their own Diff status. A dormer's walls and roof get the plan
  style's usual wall and roof treatment; the walls count towards the storey's framing and the roof
  towards the roof's.
- Gutters and downpipes show and hide with their storey (a downpipe that reaches other storeys goes
  with the one it is authored on), not with its roof. They keep the IFC `drainage` colour in 3D and in
  plan style, and the plan overlay does not draw them. Their tops and lowest points count towards the
  storey's framing, and their footprints widen the shown bounds.
- Chimneys show and hide with their storey (a stack that reaches other storeys goes with the one it
  is authored on). They keep the IFC `chimney` colour in 3D and in plan style, and the plan overlay
  does not draw them. Their tops (pots included) and lowest points count towards the storey's
  framing, and their widest footprint (the cap's, when it projects) widens the shown bounds. The
  viewer's section plane leaves them out of a lower storey's top, as it leaves out downpipes, so a
  stack does not lift the plane clear of the floors above; on the topmost storey there is nothing
  above to hide, so the plane clears the stack and its cap and pots show.
- Surrounds show and hide with their storey. They keep the IFC `surround` colour in 3D and in plan
  style, and the plan overlay does not draw them. Their head tops and lowest points count towards
  the storey's framing, and their outer footprints widen the shown bounds and the building's plan
  extent. They are not roof parts, so roof selection neither draws nor hides them, and each carries
  its own Diff status.
- Canopies show and hide with their storey. They keep the IFC `canopy` colour in 3D and in plan
  style, and the plan overlay does not draw them. Their tops and lowest points (a corbel's
  underside) count towards the storey's framing, and their board footprints widen the shown bounds
  and the building's plan extent (the derived ground's sheet, as gutters do); the ground's hole
  reads walls, rooms and slabs only and is unchanged. They are not roof parts, so roof selection
  neither draws nor hides them, and each carries its own Diff status.
- Window sills are part of their `IfcWindow`, so they show and hide with its storey and take its Diff
  status (pale and see-through, like its glazing). Their IFC `sill` colour is white, like the
  window frames, and in plan style every face of a sill is the plan's charcoal, unlit, like the wall's tops, so the
  board and the wall's own sill face are one block; the plan overlay does not draw them.
- Beams and trusses show and hide with their storey, not with its roof. They keep the IFC
  `structure` colour in 3D and in plan style, and the plan overlay does not draw them. A truss's
  assembly has no body; its two chords and collar carry the truss's `Tag`, so the viewer and Diff
  treat it as one element. Their tops and the lowest underside count towards the storey's framing,
  and their widths widen the shown bounds.
- Hover identification: the **Show IDs on Hover** switch or `?ids=1` (off by default, ignored in snapshots)
  shows a constraint-style haloed label at the hovered point with the model id and name of the
  element under it, drawn above everything like the measurement readout. `src/frontend/scene/identify.ts` maps each fragments item's `Tag`/`Name`/`LongName` to
  that label — the same ids the model code and checks use — and `scene/engine.ts` raycasts on
  pointermove, one pick in flight. It is passive: clicks still measure and drags still navigate.
  The label hides while dragging, while the camera moves and throughout walk mode, and follows
  the storey selector, since the raycast skips hidden items.
- Room labels: `scene/engine.ts` also reads `out/<name>.building.json` and draws each storey's room
  labels at its ceiling, 10 mm above the top of its tallest wall (the schema has no ceiling
  height). Being above the walls, they read from every camera that can see that storey. Only the
  topmost shown storey's plan annotations — room labels, dimensions and constraints — are drawn
  (`labelledStoreys` and `annotationVisibility` in `src/frontend/lib/storeys.ts`): a lower storey's plan lies under the floor
  above, and a wall raised past the ceiling to carry a roof (the kitchen's lean-to) would otherwise
  lift that plan clear of it.
  - The plan's own room and overall dimension lines (`renderPlanAnnotations` in
    `src/shared/render/plan.ts`) lie flat at the ceiling, as if on a glass ceiling. They are drawn
    lines, not text, so they stay flat and a roof or an upper floor hides them by depth.
  - Room names and areas are camera-facing billboards (`billboard` in
    `src/frontend/scene/billboard.ts`, the sprite the constraint labels use) at the same ceiling, one
    per room, so the text faces the camera directly in every view and is never foreshortened. They
    are not depth-tested: a wall does not hide or slice one, so in an oblique view a far room's name can
    show past a near wall. Instead they hide while their storey's roof is drawn (the Roof notch) and in
    first-person mode, in `updateAnnotationVisibility` in `src/frontend/scene/labels.ts`. A room label
    is its name and area; its id is not drawn here, since rooms have no pickable geometry to hover.
    Read a room's id from the plan rendered with `--ids`.
  - Each furnishing's label (`furnishingLabel` in `src/shared/geometry/furnishing.ts`, the text the
    plan draws) is the same kind of billboard 10 mm above the furnishing's top (its storey's elevation plus
    `elevationOffset` plus height), so a raised shelf's label rides above the shelf. It has its own
    **Furniture Labels** switch and `?furniture=0|1`, independent of **Room Labels**, so room
    text and furniture text can be hidden separately; the switch is drawn as a child of
    **Furniture** and disabled while furniture is hidden. Like the room labels it is on by default, off in
    snapshots (`?snapshot=1&furniture=1` asks for it) and drawn for the topmost shown storey only. It
    hides on the Roof notch and in first-person mode, like the room labels. A revision's Diff ghosts
    get none.
  - All of it has a white halo so it reads over the model.
  - A compass in the bottom-right corner points to true north (`site.northAngle`) as it appears on
    screen. It projects a north-pointing line on the ground, so it is right in perspective views
    too, and it turns as the camera moves.
  - They come from the model JSON, not the IFC, because the IFC has no room dimensions.
  - The **Room Labels** switch toggles the room labels, dimensions and compass. `?labels=0` or `?labels=1` in the URL sets it.
  - They are on by default, but off in snapshots (`?snapshot=1`), so the 3D PNGs show only the IFC.
- Constraint labels: when `build` has written `out/<name>.constraints.json`, each measured
  constraint is a red billboard at the midpoint of the span its measurement covers on its storey,
  reading `<id> <distance>` in millimetres, with a thick red dotted line along that span. They
  start hidden; the **Show Constraints** switch or `?constraints=1` turns them on, independently of the
  room labels, and snapshots leave them off. They sit at their storey's ceiling and follow the room
  labels' rule: only the topmost shown storey's constraints draw, and hiding their storey hides
  them.
- Measurement tool: the **Measure** button or `?measure=1` starts it. A click or tap picks the
  nearest corner or edge within snapping range, otherwise the exact point on the face; a second
  pick is projected onto the nearest axis through the first and adds a numbered measurement, so
  measurements are axis-aligned rather than diagonal. Each one is a teal line, endpoint markers and
  a camera-facing label with the straight-line, horizontal and vertical distances, plus a row in
  the bottom-left measurement list. The line, markers and label draw above the model and the other
  overlays, so a wall, floor or storey above never hides a measurement.
  - Measurements are viewer-only: they are cleared on a model change or when walk mode starts,
    survive camera and view changes, and are ignored in snapshots. Escape cancels a pending point;
    **Clear** removes all measurements.
  - The measure layer is independent of **Room Labels** and **Show Constraints**; completed measurements
    stay visible when measure mode is off.
- The plan overlays (floors, wall tops and dimensions) are drawn as scene geometry, not as images
  of the plan (`src/frontend/scene/overlay.ts`). `renderFloor`, `renderWallTops` and `renderPlanAnnotations`
  return the drawing's primitives (polygons, polylines, lines and text, the same nodes their SVG
  is written from), and the viewer draws them in the SVG's order:
  - fills as flat, unlit meshes in the plan's colours;
  - strokes and dashes as lines whose width and dash lengths are in world units at the plan's
    scale (1 px = 10 mm), so a 0.8 px window outline is an 8 mm line;
  - dimension figures as small flat haloed text planes, at the plan's size and rotation.

  Consecutive primitives that draw alike share one mesh or line object. The overlays stay sharp
  at any zoom, and the only textures are small text labels, so texture memory follows the amount
  of text, not a storey's footprint. A browser test holds every uploaded texture to 1024 × 1024
  texels at most.

  The overlays' materials and text planes come from pools (`createOverlayPool`), one per storey for its
  plan layers and one for its dimensions, which Transparency does not fade. They are kept from model to
  model and freed with the viewer, so a rebuilt overlay reuses them and three.js never deletes and
  relinks their shader programs; only the text planes a new drawing no longer shows are freed, when it
  is built. Each storey's plan layers keep what the Diff colours
  (the wall tops and the Diff's own layers) in a group of their own, rebuilt alone when Diff or a
  changes-panel category changes.

- View changes redo only what they affect (`applyViewChange` in `src/frontend/scene/engine.ts`):
  Diff and its categories work the diff out again (the diff and changed parts themselves are kept
  while the revision and base JSON are the same), rebuild the Diff's plan layers and redress the
  model; Transparency refades what the dressing left uncoloured; Furniture and Ground restage the
  storeys, redressing only while Diff draws. `constraints.json` is fetched once per model, and a
  rebuild drops it with the rest. `scripts/bench-toggles.ts` measures each toggle.

- **Styles** (`?style=`, and the **Style** selector in the toolbar): the viewer draws the model in one
  of five styles, and the selector changes it at any time without reloading the model. Choosing a
  style keeps the camera, the shown storeys, the revision, Diff, Transparency and every switch, and
  `?style=<id>` follows the choice (it is dropped from the URL when the mode's default is chosen).
  The ids, labels and one-line descriptions are in `src/frontend/lib/view-style.ts`, which the
  toolbar and the engine both read.

  | `?style=`       | Look                                                                           | How it is drawn           |
  | --------------- | ------------------------------------------------------------------------------ | ------------------------- |
  | `plan`          | the plan's colours, wall tops, room fills and labels (the interactive default) | material patches          |
  | `ifc`           | the IFC's own colours, as other viewers show them (the snapshot default)       | the materials as loaded   |
  | `blueprint`     | blue paper, white line-work                                                    | material patches + effect |
  | `drawing-wash`  | ruled line-work and pale coloured washes on cream paper (the old `measured`)   | material patches + effect |
  | `drawing-shade` | the same drawing in one warm grey, told apart by tone and texture              | material patches + effect |

  The labels are Drawing - Wash and Drawing - Shade. `?style=measured` still opens Drawing - Wash.

  The ground (the IFC's terrain) follows the style: `plan`, `ifc` and the two Drawing styles draw it
  (in the Drawing styles as a pale stone tint), and `blueprint` does not
  draw it, because the drafting grid stands in for it, so the **Ground** switch is disabled there, shown off
  and followed by a note that says why.

  An unknown value is the mode's default, as if `style` were omitted. `?style=` works in a snapshot
  as well, so `?snapshot=1&style=drawing-wash` is a Drawing - Wash picture; `npm run render` takes its 3D PNGs
  with no `?style=`, in `ifc`, and they are what they were before the other styles existed except
  for where the grid plane lies (below): every `ifc` 3D PNG draws its grid lines in other places, and
  now also on the ground, where they used to be hidden under it, even for a model whose ground level
  is the height the grid used to lie at. The plan drawings and every pixel the grid does not touch
  (the building, the ground, the labels) are unchanged; the plan style draws the same grid as `ifc`
  (below). The selector is not drawn in snapshots, where the UI is hidden.
  - The grids: `ifc` and `plan` draw the viewer's grey grid and `blueprint` draws its own drafting
    grid (below); the Drawing styles draw none. Both lie at the model's **ground level**, `building.groundLevel`
    (mm on the storey-elevation datum, 0 when omitted; [Ground level](ifc.md#ground-level)), which is
    the level of the IFC's ground slab, whichever storeys are shown. It used to lie at the lowest
    point of the model (`ifc`, from the model's bounding box) or of the meshes shown (`blueprint`,
    found afresh every frame), which for a model with a basement is far below the street and moved
    when a storey was hidden. `groundPlaneY` (`lib/ground-plane.ts`) is the one place the height is
    worked out, in scene metres (the scene is the IFC's own coordinates, Y up, so it is the level over
    1000): `Style.setModel` (`scene/style.ts`) moves the viewer's grid there on every model or revision
    load, and `StyledRenderer.groundY` hands it to an effect as `EffectContext.groundY`. A viewer
    with no model JSON beside the IFC uses the datum, 0. Tests read the height of the style's grid
    with `window.__elmsteadGridY()` (null when the style has none).
  - Where the viewer's grid (in `ifc` and `plan`) sits among the surfaces at the same level
    (`scene/grid-depth.ts`). The ground slab's top face is at the ground level, and the ground floor's
    slab top usually is too, so
    the grid is exactly on the level, not lifted by a few millimetres (a lifted grid would be drawn
    over the floors inside the building), and the depth buffer ranks the coplanar surfaces with
    polygon offsets: the elements `FRAGMENTS_BIAS` (1, the nearest, so a floor covers the grid), the
    grid `GRID_BIAS` (2) and the ground `TERRAIN_BIAS` (3, the furthest, so the grid is drawn over
    it). The grid is drawn after the ground (`renderOrder`), does not write depth, and is one-sided:
    seen from above only, as the blueprint's is, so from below the ground (or inside a basement
    looking up) it is not drawn through the floors and walls above it. The blueprint's grid is drawn
    on the paper, only where no building was drawn, so it needs none of this.
  - `plan` and `ifc` draw straight to the canvas, exactly as before: a style's shader patches are
    applied to every material Fragments has made and to each it makes later (Transparency's faded
    copies, the stair materials), and switching back restores the old shaders exactly
    (`createStyle` in `scene/style.ts`).
  - `blueprint` and the two Drawing styles are a `StyleEffect` each, in `scene/effects/<id>.ts` (the two Drawing styles share `measured.ts`, which builds one effect from a palette)
    (the contract is `scene/effects/types.ts`, the registry `scene/effects/index.ts`): optionally a
    background colour and grid, a per-material shader patch, and screen-space passes. The renderer
    (`StyledRenderer` in `scene/post.ts`, a `SimpleRenderer` subclass) draws such a frame in two stages. The building, with
    every overlay hidden, goes through an `EffectComposer` (a render pass, the effect's passes, then
    an output pass for the screen's colour space); then the overlays are drawn straight onto the
    canvas over the result, with the depth buffer cleared, so room, furnishing and constraint
    labels, dimension lines, measurements and the hover label are never blurred, tinted or hatched,
    and are in front of the building. An overlay is a direct child of the scene marked with
    `markOverlay` (`scene/overlay-mark.ts`). The composer is made on the first frame an effect
    draws, follows the window's size and the display's pixel ratio, and is disposed with its passes
    when the style is left. The effect can draw at a lower pixel ratio while the camera moves,
    `min(display ratio, MOVING_PIXEL_RATIO)` (`scene/post.ts`), and return to the display's
    after `SETTLE_MS` (150 ms) without a change in the camera's position, rotation, zoom or projection.
    The limit is 2 by default, which is the most the display's ratio can be, so by default **nothing
    drops**; `?moving=<ratio>` sets a lower one (`?moving=1.5` draws 56% of the pixels on a display at a
    ratio of 2). An effect's cost follows its pixels, and a pan or an orbit redraws every frame, so this
    is where the saving would be, at the price of a softer picture while moving; with a limit below the
    display's ratio the picture sharpens by itself at rest: the renderer owes a sharp frame after a
    moving one and draws it once the camera has been still for the settle time. The canvas, and
    so the overlays drawn on it, stay at the display's ratio; the effects read `EffectContext.pixelRatio`,
    `width` and `height`, which are the effect's, so line widths stay the same in CSS pixels. Snapshots
    never lower it. `__elmsteadRenderInfo()` reports `pixelRatio` and `moving`.
    Only the target the render pass draws the scene into is multisampled (when the canvas is) and has
    depth; the other half-float target only receives full-screen passes. The Style selector shows a
    choice at once, and choices made while an earlier one is being applied are not drawn in turn, only
    the last is.
  - Effects are deterministic: a pure function of the picture, the camera, the size and the screen or
    world position, never of the clock or a random number, so a snapshot of a style is reproducible.
  - Where an effect cannot run, the viewer draws the building straight, in the style's material look,
    instead of a blank frame: a GPU with neither `EXT_color_buffer_float` nor
    `EXT_color_buffer_half_float` (the effects render to half-float targets) logs one console warning
    and draws straight (the effect's per-frame update still runs, so the blueprint's line widths and
    grid height stay right, and `__elmsteadRenderInfo().postProcessing` reads false), a container
    with no size (hidden) is drawn straight too, and a composer built before a lost WebGL context is
    rebuilt on the new renderer. Known limit: after a lost context is restored the viewer is blank in
    every style, with `byteLength` errors in the console (reproduced with `?style=ifc`, so it is not
    the styles'): Fragments releases the model's CPU-side geometry once it is uploaded, so there is
    nothing to upload again, and the viewer cannot recover the model from this side. That needs a
    change in Fragments or OBC, so rebuilding the composer helps only a context that comes back to a
    model still on screen.
  - `blueprint` (`scene/effects/blueprint.ts`, `blueprint-pass.ts`, `blueprint-palette.ts`) is a
    cyanotype print: flat unlit fills, white line-work, a drafting grid on blue paper. It has no
    lighting or shadow.
    - Fills: `patchMaterial` makes each IFC material class one flat colour (`FILLS` in
      `blueprint-palette.ts`). Walls are mid blue with a lighter top, slabs (concrete, paving, grass, soil and
      the ground slab) dark with a diagonal hatch, roofs have tile courses and a lighter top, glazing
      is nearly opaque with an
      8 CSS px screen-space hatch, stairs alternate bands, railings are dark, and doors, frames, sills,
      furniture, sanitary ware, structure and drainage each have their own lightness. Diff's green,
      yellow and red are told by hue and become `DIFF` (a richer, lighter version of each). The terrain
      is hidden (its material is not visible, and shown again when the style is left), so the grid
      stands in for the ground.
    - Paper and grid: `BlueprintPass` draws the paper wherever no building was drawn, `PAPER` from
      0x1d5eb0 at the centre to 0x0a3370 at the edge, with soft mottling, and the grid in `GRID`, in
      metres at 0.2, 1, 5 and 25 m. The grid is the ground plane's, at the model's ground level
      (`EffectContext.groundY`, the height the `ifc` grid has; see The grids above): it does not
      depend on which storeys are shown, so hiding a basement leaves it where it was, and it is drawn
      only where the ground is seen from above, so a camera below the ground level draws none. Each
      family of lines fades by its own screen spacing — the cells between them across the screen — so
      the lines across the view, which crowd together fastest as the ground recedes, dissolve near
      the horizon while the ones running away from the viewer stay distinct longer, and a level is
      not drawn once its cells are within about 4 CSS pixels. There is no fade by where the camera looks, so a low or zoomed-in view keeps its grid. A
      flat elevation shows plain paper: the grid has no upright-plane variant, and nothing of the
      scene is traversed each frame.
    - Line-work: the pass draws the scene a second time, with an override material, into a half-float
      G-buffer of face normal (from screen derivatives, so faceted whatever the mesh's normals say),
      view depth and element class. The buffer has two texels per CSS pixel, and never fewer than one per
      device pixel, is held to 12 million texels (`MAX_TEXELS`, so a 4K canvas at a pixel ratio of 1
      is sampled at about 1.2 texels per pixel), is clamped to the GPU's texture and renderbuffer limits, and is cut by
      the storey sweep's clipping plane like the colour pass. Each output pixel tests four sub-pixel
      positions, so lines are anti-aliased (one position where the buffer already has a texel per device
      pixel, from a pixel ratio of 2). A silhouette is a relative second difference of depth
      above `SIL_RATIO` (0.03), drawn `SILHOUETTE_WIDTH` (2.5 CSS px) wide in `LINE.silhouette`
      (0xf4faff). A crease is normals more than about 44 degrees apart (`CREASE_COS` 0.72) or a change
      of element class, such as a door in a wall, drawn `CREASE_WIDTH` (1.5 CSS px) wide in
      `LINE.crease` (0xc2e4ff). Railings and downpipes always use the thin line, so posts do not merge
      into a white sheet. `SIL_RATIO` and `CREASE_COS` are in the composite shader in
      `blueprint-pass.ts`; the widths are its constants.
    - Transparency: the effect reads the viewer's Transparency switch (`ctx.xray`), not material
      opacities, because Fragments keeps faded copies of materials after Transparency is off. While it
      is on, a second G-buffer holds only the classes in `BEHIND` (doors and door panels, glazing, frames,
      stairs, furniture, sanitary ware, structure), drawn without the walls in front of them, and their
      edges are drawn as dashes (a 7 CSS px period, at 60% strength, measured along the edge whatever
      its direction on the screen) under the visible lines. It exists only while Transparency is on and
      is given back when it goes off. A material with
      opacity below `GONE_OPACITY` (0.1 in `types.ts`, shared by the effect styles) is a hidden storey and is left
      out of both buffers.
    - Overlays are not recoloured: room labels and dimension lines keep the plan's dark ink and white
      halo, so on the blue paper they read as pale chips and dark lines. They are crisp, as in every
      style. Recolouring them would need a change to the overlay contract, which every style shares.
    - Limits and cost: hidden lines are drawn for the nearest hidden object only, so objects behind
      other hidden objects, and walls and slabs inside a wall, have none. A thin crease and a silhouette
      can sit side by side as a slightly heavy double line at an eave. The G-buffer is drawn double-sided with
      one override material, so a back face the colour pass culls can add a line, and a line is a fixed
      width in CSS px, so very thin, dense detail (a railing far away) can merge into a white mass.
      The **Ground** switch is disabled and shown off, with a note.
      Cost: the scene is drawn twice per frame (three times under Transparency, where the edge detector
      also runs twice), and the line pass makes about 17 texel fetches per sample, so 68 per pixel at a
      pixel ratio of 1 and 17 at 2. That is cheap on a GPU and slow in software GL, where a large canvas
      can take many seconds to draw.
  - The Drawing styles, `drawing-wash` and `drawing-shade` (`scene/effects/measured.ts`, `measured-pass.ts`, `measured-palette.ts`) is a ruled
    architectural drawing on cream paper: flat pale tints per element class, ruled line-work in three
    weights (heavy silhouettes, medium class changes, fine creases), roof tile courses and paving
    joints, and no grid. The scene background is the paper
    (`PAPER` 0xfbf8ee in `measured-palette.ts`), so faded and anti-aliased edges blend into it; the
    paper's grain is laid over every pixel with no building, the ground included.
    - Palettes: the two styles differ only in `DrawingPalette` (`WASH_PALETTE`, `SHADE_PALETTE`): the fills, how far a covering is pushed toward its colour, and how much richer the pigment is where it pools (zero in Shade). Shade is one hue in steps of lightness, and separates classes by texture drawn in the fill, not tint: hatching on grass (`diagonal`) and bare earth (`dense`), a slanting glint across glass (`glass`), level courses on a covering (`clad`) and, finer, on walls and chimneys (`courses`), timber grain on doors, beams and furniture (`grain`), stipple on slabs and the ground (`speck`), plus the roof courses and paving joints. Shade draws its lines bolder (`textureDarken`) and keeps them from fading until they are finer on the screen (`textureFade`); a covering takes the grey of its own lightness (`monochrome`). The palette's id is part of each shader program's key, so the two never share a compiled program. Paper, ink, weights, overshoots and the ground line are the same.
    - Wash's textures: fine courses on walls and chimneys, grain on doors and beams, and a glass glint (all in the fills, as in Shade, but not Shade's hatching and stipple on the ground, which would fight the washes). A covering stays clean.
    - What the palettes set besides colours. Shade is an architect's sheet, and Wash takes a gentler version of the same (the values below are Shade's, with Wash's in brackets):
      - `poche`: what a section cuts is solid ink (near black in Shade, a warm brown in Wash). A solid the storey sweep's plane opens shows its inside, a back face (the materials of the `kinds` are drawn two-sided, and a material gets back the side it came with when the style changes, in `style.ts`), and the up-facing faces of walls (`tops`), which end at the top shown storey, are the cut of its walls. Under the sun they stay flat ink.
      - `cutWeight`: the G-buffer carries a back-face bit (`class * 4 + back * 2 + flip`), and where one side of a silhouette probe is a back face and the other is not, the pen is that much heavier (1.5; Wash 1.3).
      - Shade under the sun is soft tone, as in Wash, taken only 65% of the way from the flat tint (`sunShade`; Wash 0.8) so the sheet stays light. An earlier version ruled the shade as hatching, and it read as busy. The highlights below are laid over that tone.
      - `wash: 0`: no pigment pooling, so flat tone with a clean ruled edge (the composite skips the wash's loop).
      - `pen`: steadier than Wash's but a hand's. Pressure swells 0.82 to 1.18 (Wash 0.72 to 1.28), the ink's density falls to 0.86 (Wash 0.78), and a line is found up to 0.9 CSS px off true (`wobble`; Wash 0.6), by an amount that drifts along the model's own surfaces (found from the pixel's depth, as the pigment's wobble is), so a line stays with its surface as the camera moves. The overshoots are as in Wash.
      - `highlight` (Wash lift 0.1 and stroke 0.55, and grass and soil kept clear as well as the ground): contrast comes from highlights laid over the fills, not from changing them. Faces turned to the light (the sun's, when it is on; otherwise a notional light from above and the left) are lifted toward the paper's white, and the upright ones are crossed by loose white strokes, ruled a little off and broken here and there (laid on the screen, so they do not follow the surface when the camera moves; none on a floor or a roof, where they read as rain); glass is glinted white, not darker; the poché has a few paper-coloured flecks. The ground is left out of the lift too.
      - The marks of a hand: the poché's ink pools and thins in patches, with the faint strokes that filled it.
      - `sheet`: the north arrow, which is the viewer's compass, shown whatever the labels do and restyled in ink with `body[data-style]`. There is no title block (an earlier version drew one).
    - Fills: `patchMaterial` makes each IFC material class one flat, pale tint (the palette's `fills`), unlit, with a
      flat step lighter on up-facing faces and darker on down-facing ones. Roof planes carry tile
      courses in world Y at any pitch, and paving carries joints in world X and Z, each drawn in the
      fill darkened by `TEXTURE_DARKEN` (0.78) and fading once its spacing nears a pixel; walls carry no
      texture. Stairs alternate two tints by the tread bands the viewer's stair patch already sets;
      wood doors are a pale plan-style brown, PVC doors off-white, their panels a shade deeper.
      Glazing keeps the model's own transparency, so the drawing looks through the windows as the
      `ifc` style does. Diff's green, yellow and red are told by hue, as in the blueprint, and
      become `DIFF`.
    - Paper and line-work: `MeasuredPass` draws the scene a second time into a half-float G-buffer of
      face normal, view depth and element class, as the blueprint does, with the same two-texel budget
      and four sub-pixel line tests. Silhouettes are 3.8 CSS px in `LINE.silhouette` (0x2b2722); class
      changes 1.7 CSS px and creases 0.9 CSS px in `LINE.crease` (0x3d372f); railings and downpipes
      use the thin line on a silhouette. No line wobbles. The pen's pressure and the ink's density
      vary across the sheet, never with time. A line is heavier the nearer it is (`DEPTH_WEIGHT`), eased
      so the weight never steps, and an outside corner is drawn at `LINE_WIDTH.corner`, easing in as the
      faces turn from `CREASE_COS` to `CORNER_COS`.
    - Pigment (`WASH`): the flat tints are deeper and richer in a band just inside the edge of each
      face, as watercolour pools where the brush stops. The edges are drawn once into a small mask (one
      texel per `MASK_CSS` CSS px, half the picture's resolution), and the band is made from the mask's mip
      levels summed, so it falls off smoothly; glazing takes none. Its edge wanders by `WASH.wobblePx`,
      from noise laid in the model's own space so it stays on its surface as the camera moves. The
      mip blocks lie on the screen's grid, so the band can shift slightly as the camera pans; a Gaussian
      blur held it still but changed the look too much and was dropped.
    - Speed: the pen's edge probes (several dependent G-buffer reads a pixel) run only where the mask,
      blurred to 16 CSS px, says a break in a surface is near, which is a small part of the picture and
      leaves the lines unchanged. The G-buffer is a second drawing of the scene.
    - Ground line (`scene/ground-line.ts`, `GROUND_LINE`): a heavy ink line round the building where it
      meets the ground, along the edges of the hole the ground has for it. It is a flat ribbon lying on
      the ground, kept `GROUND_LINE.px` CSS px wide across the ground whatever the zoom (it reads about
      half of that from a high angle), part of the scene so the walls hide what is behind them, and left
      out of the pen's edge detection (`userData.noInk`). Each edge runs on past an outside corner by
      the pen's overshoot, tapering and fading to its tip; at a corner that turns in it only meets its
      neighbour. It stays drawn when the ground is switched off, and does not fade under Transparency.
      The context models get the same line, as wide as the building's; a fading model leaves the
      ground whole and has no hole, but the line is ruled round its building as if it had one. The context
      models' outlines are merged into one line, so none is ruled where a solid model meets a fading one, and
      it fades along each fading model's own fade line (`GroundLine.setFades`, at most four lines, taking the
      product, from `GroundContext.outline` and `fade`): solid among the solid models, and blending into
      each fade-out instead of stopping where the solid models do. The pen's lines on a fading model thin out with the square of its fade.
    - Overshoots (`measured-stubs.ts`): where a line ends at a corner, the pen runs on past it along
      the line's own direction by a fraction of the line's length in the model (`OVERSHOOT`: 8%, at
      most 0.3 m, so a stub keeps its proportion as the camera zooms, and never more than 120 CSS px
      on screen), as a pen does along a straightedge. The stubs come from the model's own edges, not
      from the picture. Only when the drawn geometry changes, every mesh the style patched is turned
      into its edges (`THREE.EdgesGeometry` at the composite's 44° crease angle) in world space; the
      positions of Fragments tiles, which keep no CPU copy, are read back from their GPU buffers in
      one float atlas. Collinear pieces are merged into maximal lines, and each end of a line gets a
      stub unless another line carries on from it at a turn under 40° (a faceted curve is one
      bending line) or it stops on the middle of another line (a T-joint, such as a mullion meeting
      its frame's head). Every frame, before the composite, a fragment pass with one texel per stub
      runs the composite's own line test on the G-buffer just inside each line's end, so a stub
      draws only where its line is drawn, at each weight that line has; then each stub is an
      instanced screen-space quad over the composite, faded along its length, hidden where the
      G-buffer holds something nearer, and blended with a minimum so the darker ink wins where it
      crosses a line. A stub is at least 4 CSS px long for a silhouette (a little less for the finer
      weights) and at most 120. A line whose far end is behind the camera is cut at the near plane
      first, so a long wall seen from close by still runs on past its corner. Transparency's hidden
      lines and the cut a storey section makes have no stubs.
      There is no grid. The terrain is left out of the G-buffer, so its soft
      edge is not a silhouette: where the G-buffer has no building, the composite takes the colour
      pass's own pixel — paper or tinted ground — and lays the paper's grain over it, so the ground
      fades into the paper with no ruled boundary.
    - Sun: the fills are lit by the sun while it is on and stay flat when it is off (the pass keeps
      the flat tint when the sun is not active). The renderer composites the sun's ground shadow
      after the effect, as for the other effect styles.
    - Transparency: a second G-buffer holds the classes in `BEHIND`, and their edges are dashed (7 CSS
      px period, 55% strength) under the visible line-work, as in the blueprint. Materials below
      `GONE_OPACITY` are hidden storeys and are left out of both buffers.
    - Limits and cost: the blueprint's — hidden lines for the nearest hidden object only, a fixed line
      width in CSS px, double-sided G-buffer lines. Two scene draws per frame, three under Transparency,
      plus the stubs' classify pass (a fragment per stub) and their quads. Rebuilding the stubs, when
      the drawn geometry changes, takes about 40 ms for elmstead (6,600 stubs), and the first build
      waits once on the GPU for the tiles' positions (about 1.5 s in software GL). The overshoots'
      known gaps: no stub on a view-dependent silhouette, the outline of a curved surface such as a
      downpipe's side, which is no edge of the mesh; a stub can run on below the ground, which is not
      in the G-buffer to hide it; Transparency's hidden lines and the cut a storey section makes have
      none; and the T-joint rule can drop a stub at an inside corner where one line's end lies on
      another's middle. The **Ground** switch is enabled, and the style draws the model's own ground.
  - The viewer draws only when the picture can have changed, in every style. `StyledRenderer.update()` runs
    every animation frame and skips the tick unless: the frame's fingerprint (`scene/frame-signature.ts`:
    camera, scene graph, canvas size, clipping and GPU resource counts, and a few numbers from the caller)
    differs from the one taken after the last draw; `invalidate()` opened a 500 ms window (the engine does
    for a button press or release, the wheel and keys, and for every call into the viewer's API, and again
    when it finishes; not for the pointer merely moving); a draw was requested (`requestDraw()`: a Fragments model reported a view update, or the
    viewer announced a change applied); the sharp frame after camera motion is owed; or the optional heartbeat is
    due (`?heartbeat=<ms>`, off by default: a net that bounds how long a change nothing noticed can stay
    stale). A viewer at rest draws nothing. A frame counts as drawn only if three.js rendered one: the viewer pauses
    the renderer while a view change dissolves, and a paused tick must not record the scene it did not draw.
    The fingerprint cannot see a shader uniform or a texture's pixels changing in place, or how Fragments
    applies an item's visibility, so a module that does that and finishes later than a call or an input
    must call `renderer.requestDraw()` when it is done. Tests turn the heartbeat and the windows off
    (`__elmsteadHeartbeatMs`, `__elmsteadDrawWindows`), so only the fingerprint and the requests decide
    and a miss fails a test; they count frames in `__elmsteadRenderInfo().framesDrawn` and
    `framesSkipped`, and check for staleness by drawing a frame afresh (`__elmsteadRedraw`) and comparing
    (`staleness` in `tests/support/viewer-page.ts`; `ELMSTEAD_STALE_CHECK=1` applies it to every pixel
    read in the suite).
    `?perf=1`, or the **Show FPS** switch in the Tools section, shows a panel in the corner
    (`scene/perf-overlay.ts`). Its first line is the recent drawing rate, in frames a second: the rate
    over the last second, kept for two seconds after the last frame drawn and then read as `idle`, since
    a viewer at rest draws nothing. After that it shows the last second's frames drawn and ticks skipped,
    which reasons held for the drawn ones (`changed`, `window`, `request`, `sharp`, `heartbeat`) and what
    changed the last time the fingerprint did (`lastChangedBy`, also in `__elmsteadRenderInfo()`). A
    viewer at rest reads no frames drawn; anything else says where to look. The switch starts on with
    `?perf=1`, and turning it on or off writes or drops the flag in the URL.
  - To add a style: add its id and description to `lib/view-style.ts` (and to `POST_PROCESSED` there
    if it draws through passes), write `scene/effects/<id>.ts` exporting a factory that returns a
    `StyleEffect`, and add one line to the registry in `scene/effects/index.ts`. The selector, the
    URL, the render loop and the overlays need no change. `tests/style-effects.test.ts` checks the
    registry against `view-style.ts`; give the style a test that draws it.

- **Sun and shadows** (`?sun=0..1`, and the **Sun** switch and slider in the toolbar): an opt-in
  sun in every style. The slider runs from east (0) through south (0.5) to west
  (1); the viewer places a directional light on a fixed arc and draws one 8192² PCF shadow map
  where the device allows it (its `maxTextureSize` otherwise), fitted to the current sun, updated
  after each change rather than every frame. There is no clock, date or site location: the user
  reads morning, midday and afternoon from the slider. The arc turns with `site.northAngle`, so east
  to west is true east to west on a turned model. The light warms and dims toward the ends, and the
  ambient drops while the sun is on. Glazing receives but does not cast, so sunlight passes through;
  the external ground — the terrain and any ground, grass or soil slab — receives but does not cast;
  the section plane cuts shadows as well as the picture; a hidden storey stays invisible but keeps
  casting its full silhouette, so a cutaway floor is shaded as if the floor above were there (its
  structural members are left out of the proxy: the fragments hand them back as a displaced copy,
  and the roof and walls already carry the silhouette; its external ground items are left out too,
  since ground never casts); the Diff ghost, labels, constraints and measurements do not cast. A
  fading context model casts too, and its shadow thins with the model along its fade line, so no
  shadow stands where the model has faded out (see the fade note above). A shadowless bounce fill —
  a hemisphere light with a neutral sky and a warm ground — lifts every lit surface a little, most
  visibly where the sun's shadow covers it, so a shaded interior stays readable; it is on only while
  the sun is on.

  The **ground-plane shadow** is not taken from the shadow map. Flat at `groundY`, it is instead
  projected once per change by a pass in the sun rig (`scene/planar-shadow.ts`, `scene/sun.ts`):
  every caster's triangles are flattened along the sun's direction onto the ground plane and
  rasterised into a single-channel texture covering the IFC `GroundSurface` bounds, so the
  silhouette follows the geometry's own straight and curved edges, anti-aliased, with no shadow-map
  texel steps at any zoom or sun angle. The target aims at 20 mm world texels over the bounds
  (clamped to 64…8192 and the device's limits), samples up to 4× when the canvas is anti-aliased and
  none when it is not, and uses linear sampling with no mip chain; Elmstead with Context on is
  8192 × 7571 (about 310 MB at 4× MSAA; about 90 MB with Context off, and about 62 MB without MSAA
  in headless tests). It is drawn with MAX blending, so overlapping casters take the darkest, and
  casters write strength 1 when solid. A fading caster writes the lesser of the model's remaining
  opacity at the casting point and at the projected ground point along its fade line, reduced by
  the same early cut-off as the other fade effects (`f * smoothstep(0.3, 0.5, f)`), so its ground
  shadow thins on faded ground and is gone before the model's last trace in direct styles as well as
  the Drawing styles. The ground pass uses the same casters as the shadow map (hidden-storey proxies
  included, glazing, external ground, overlays and the Diff ghost excluded, Transparency ignored),
  clips below-ground geometry (basements and ground-plane plates cast nothing) and the shown
  storeys' section planes, and leaves context models and hidden-storey proxies unclipped so their
  full silhouette remains when the sweep cuts their drawing. It is redrawn on a sun, model, revision,
  stacked-layer, storey/section, Context/group, ground, Ground-switch, Furniture or covering-visibility
  change, and not on a camera-only change, Transparency, or a style switch between styles that draw the
  same coverings (`ifc` and the Drawing styles show coverings, `plan` and `blueprint` hide them; coverings
  cast while shown); with Ground off there is no ground surface to shade, so no ground shadow is drawn
  and the horizon field beyond the ground is never a shadow receiver.

  `plan` and `ifc` lay the projected shadow on the ground with an in-scene decal shaped by the
  ground surface, holes included; `blueprint` and the Drawing styles draw it as a screen-space
  overlay after their effect, sampling a coverage mask of the same surface, so their colour washes
  are untouched. Either way the drawn shadow stops at a cut over a sunken area and where the longest
  shadow ends — the ground's margin is wide enough to carry it at the ends of the arc — and the
  surfaces of the excavation, walls, roofs, slabs, external ground slabs, context surfaces and plan
  floors take the shadow map's shadow directly wherever the style lights them (`ifc`, `plan`, the
  Drawing styles); `blueprint` stays flat and unlit. The Drawing styles light its pale tints while
  the sun is on and keeps them flat when it is off. `plan` floors keep their flat no-sun fills and
  darken only where the building shadows them; the terrain's fade keeps the colour it has without
  the sun. `?sun=` does not change the style:
  a link that shows the sun carries whatever `?style=` it wants, and without one it opens in the
  normal default style with the sun on. `0` is east, not off; with no `?sun=` the light and picture
  are as they were before the sun existed. A lost WebGL context is a known pre-existing limit
  (above); the sun re-applies its own settings if the renderer ever recovers. See `scene/sun.ts`
  and `lib/sun.ts`.

- Plan colouring, the `plan` style (`createStyle` in `scene/style.ts`), the same in every view:
  - Floors are the plan's own floor fills and door swings (`renderFloor` in `src/shared/render/plan.ts`),
    slab fills (cream, the ground colour for a ground slab, the paving colour for a paving slab, the grass colour for a grass slab, or the soil colour for a soil slab) and room fills, one layer per shown
    storey at that storey's level. The slab
    fill covers floor outside the room outlines too, such as bay windows and alcoves. Each floor
    writes depth, so the topmost shown floor hides the storeys below it: from above you see the top
    floor's rooms, not the grey slab and not the floor beneath. In plan style a slab's top is not drawn (paving, grass and soil included); its
    underside is the ceiling below, and its exposed edges show the floor structure's thickness. The
    lower storey's walls stop at the slab's underside, so the slab sits on them and its 200 mm edge
    is the structure band between storeys; in `?style=ifc` the slab renders whole.
  - Walls keep their IFC colour and lighting, except faces that look upwards (wall tops, window
    sills), which are the plan's charcoal, unlit. A small shader patch picks those out by their
    world-space normal, so the material itself is unchanged.
  - The plan's walls, door gaps and windows (`renderWallTops`: wall pieces, door gaps in white,
    window symbols, dashed uncut openings) lie 5 mm above the wall tops, so looking down
    shows what is in the walls below, as the plan does. From above, the Top view reads like the
    plan without cutting the model.
  - White background, no grid.
- The **model picker** chooses a model in `out/`. A revision's outputs are named
  `<model>@<revision>` (see [Revisions](modelling.md#revisions)) and are not listed as models of
  their own. Beneath it, the **revision tree** shows the shown model's states: an **Existing** row
  with its built revisions as child rows, each with a checkbox. The checked revisions form a
  **stack**, in the order they were checked, and the viewer draws Existing with each of them
  applied on top, as layers. A model with no revisions shows Existing alone. Choosing Existing
  clears the stack.
  - Each element is drawn once, from the last applied revision that adds, changes or removes it,
    and from Existing otherwise. A wall is drawn from the last revision that changes any door, window
    or recess in it, and a roof from the last that changes any roof window or dormer on it. Two
    revisions that change different fields of one element, such as the two ends of a wall, are merged,
    and so is a door, window, recess, canopy, surround, roof window or dormer that one revision changes
    on a wall or roof that another moved, so it is drawn where its host now is. The viewer draws the
    merged element from an IFC that the dev and preview server composes for the stack
    (`/composed.ifc`); where it cannot, the later revision draws the element whole and
    the status line says so. When two applied revisions change the same field, or one removes an element the
    other changes (it goes), the later one wins the field and the tree marks both rows, with the ids and
    fields in the status line. Checking a nested revision checks its
    parents first, and unchecking a parent unchecks its nested revisions.
  - The stack is written to the URL: `?revisions=a,b,c`, in checked order, and `?step=<n>` for how
    many of them are applied (omitted when all are). `?model=` names the model alone.
    `?model=elmstead@rear-extension` still opens that one revision, and is rewritten to
    `?model=elmstead&revisions=rear-extension`.
  - **Arrow Right** and **Arrow Left** step through the stack in checked order, applying or lifting
    one revision at a time, stopping at either end. Step 0 is Existing. They work while a row of
    the revision tree has focus, and are ignored where the storey shortcut is, with no revision
    checked, and while a form control such as the model picker has focus.
  - Checking and unchecking keep the view: the camera, projection, shown storeys and Ids toggle
    stay as they are, so you can compare stacks from one viewpoint. `?view=` and `?camera=` apply
    only when a model is first opened. The previous picture stays on screen while the next one
    loads, so no frame shows a half-applied stack. Each revision stays loaded once shown, so
    flicking back to one is close to instant; choosing another model releases them. Measurements
    are cleared and walk mode ends, as for a model change.
  - The plan drawing, room labels and the changes panel follow the composed stack. Hover
    identification, measurement, storey changes and the sun's shadows, including those of hidden
    storeys, use every layer. The constraint labels come only from the last applied revision.
  - A stack needs Existing built. With only revisions built, Existing is disabled, the rows act as
    radio buttons that show one revision whole, nothing is stepped, and the status line says to
    build the base.
- **Revision Diff** (always shown, disabled until a revision is shown; `D`, or `?diff=1`) colours what the shown revisions change against
  Existing, in GitHub's diff colours, a pale fill with a dark outline of the same hue:

  |         | Fill      | Outline   | Floor     |
  | ------- | --------- | --------- | --------- |
  | added   | `#aceebb` | `#1a7f37` | `#e6ffec` |
  | changed | `#fae17d` | `#9a6700` | `#fff8c5` |
  | removed | `#ffcecb` | `#cf222e` | —         |
  - **In 3D:** added and changed elements take the fill, with outlines along their edges. Glazing
    stays see-through. Removed elements are drawn from the base model as see-through ghosts where
    they stood. Unchanged elements keep their normal colours.
  - **Parts:** a changed wall, slab, room or roof plane whose only change is its footprint or outline
    (see `parts` in the diff file) is drawn plain. Only the part it gained is in the changed colour, and
    the part it lost is a ghost, both clipped copies of the element's own IFC mesh (the revision's and the
    base's), so openings and sloped tops stay as the IFC has them. They hide with their storey and stay
    solid under Transparency. A stack of revisions keeps whole-element colouring.
  - **In the plan drawing**, so the diff shows from the top too:
    - added and changed wall pieces are in the dark colour, and window symbols and door gaps in the
      fill;
    - floor the revision built is tinted pale green, and floor it took away pale red, the subtler
      tint, as a diff line's background is subtler than its changed words. This compares each
      storey's whole floor (its slabs and rooms together), so floor that only changes room, as in a
      knock-through or a moved partition, has no tint. Door swings are still drawn over the tints;
    - added slabs and rooms are outlined in dark green, and changed ones in bright yellow, which
      shows against the walls the outline runs along;
    - removed walls and openings are drawn from the base in pale red with a dashed red outline.
  - **The changes panel** gives each category's count, with a checkbox to hide it, and lists the shown
    storeys' changes. Clicking one frames it.
  - **Hovering** with **Show IDs on Hover** enabled adds the status to the label, for example `wall-lean-to-north · added`.
  - **Missing base:** if the base model's IFC hasn't been built, there are no ghosts, and the status
    line says so. Without its JSON there is no diff at all.

  On a stack, Diff colours the changes of every applied revision against Existing, each on the
  layer that draws it, and the changes panel lists them all. A nested revision is compared with
  Existing too, not with its parent, so what its parents change is coloured with its own. Removed
  elements are ghosts drawn from a second copy of Existing's IFC.

  Diff stays on across revisions of a model, is inactive on Existing and at step 0, and never moves the camera.
  What counts as a change is in [the diff](modelling.md#what-a-revision-changes-the-diff).

- **Transparency** (`?xray=1`) draws elements see-through, on any model, Existing included: an X-ray
  of the building. With Diff on, it fades only the unchanged elements, so the changes stay solid. In
  plan style it fades the plan drawing too, so it also works from the top. It stays on across model
  and revision switches.
- Diff and Transparency crossfade from the previous finished picture to the new one over 60 ms, so
  the colours, outlines, fading and plan drawing arrive together rather than half-applied. The
  crossfade is skipped when the user prefers reduced motion. A changes-panel checkbox lands in one
  picture.
- The **Levels:** vertical slider lists the model's storeys lowest first, with one notch per storey
  and the highest at the top; choosing a notch or dragging the handle shows that storey and every
  storey below it, hiding those above, and the topmost notch shows everything. A choice updates the
  loaded model in place without moving the camera, so floors compare from one viewpoint; the compass
  follows the shown footprint, and the view buttons re-frame on request. The choice is written to
  `?storeys=` so the URL shares it. A choice eases to the new floor with a short section sweep, with
  Transparency on too: the entering and leaving storeys fade to and from the see-through opacity,
  and choosing again while it runs retargets the sweep from where it is. Diff and reduced motion
  apply the choice at once. A `?storeys=` set that is not one floor's prefix shows **Custom** until a
  floor is chosen. It is shown but disabled for a single-storey model.
- **Arrow Up** and **Arrow Down** step that selector one floor: up shows the next storey above the
  highest one shown, down hides the highest one shown. They stop at the first and last floor rather
  than wrapping, and from a custom set they step from its highest storey. Holding either key keeps
  stepping at the auto-repeat rate. They are ignored in first-person mode (where the arrows move the camera), in
  snapshots, with a modifier held, and while a text field, a select or a textarea has focus.
- **Furniture** (`?furnishings=0|1`, on by default, snapshots included) hides every furnishing
  — furniture and sanitary fittings alike — on every shown storey, without changing which storeys
  are shown. Their labels hide with them, whatever **Furniture Labels** says; that switch keeps
  its own state and takes effect again when furniture is shown. **Furniture Labels** is drawn
  as its child, indented beneath it and disabled while furniture is hidden. Under Diff, a hidden furnishing gets
  no outline or ghost either. The separate `?furniture=0|1` controls furnishing labels only.
- **Context** (`?context=0|1`, on by default) draws the models this model refers to
  ([Context models](modelling.md#context-models)) beside it, from their own IFCs, placed by the reference. They are
  pale grey, drawn at 60% opacity, and lit: each kind of element has its own grey (`scene/context-tones.ts`), walls the
  palest and glazing, doors and railings darker, so surfaces read apart; a floor slab has the wall's grey, so
  its edge on the facade is not drawn as a line. They cast and receive the sun's shadows, darkened on a
  shadowed context face to the weight of the ground's drawn shadow (`scene/style.ts`; on a fading model's surface
  the shadowed-colour factor is scaled by the remaining fade, so a shadow falling on a faded model keeps about its
  solid weight while the model is visible and goes out with it), are picked on hover
  ("<name> (context)"), and are cut by the section sweep, but take no part in framing, the storey selector,
  Diff or Transparency (they stay as they are under it). Like the revisions, they stay loaded while this model is
  shown, whether Context is on or off, so a revision step only places them again; choosing another model releases
  them, and one rebuilt by `watch` is fetched again and the picture redrawn in place. The context's own
  ground is left out: this model's has the hole. With Context off the hole is filled with the ground infill (`ground-context-infill`), and the ground
  line, the horizon and the sun's ground drop the neighbour's holes. A model whose context models are in more than one
  [group](modelling.md#context-models) shows a checkbox for each group under the switch (`#context-group-<identifier>`),
  and the switch is the master: it is on while any group is drawn, turning it off hides every group, and turning it on
  with every group hidden shows every group. An unchecked group's models are not drawn, picked on hover or casting shadows,
  and only its holes are filled, from the infill piece the IFC has for that group (`ground-context-infill:<identifier>`).
  `?contextOff=<identifier>,…` starts the named groups off (an identifier the model has no group for is ignored for that model, and kept for the next: it is judged against each model's groups as the model is shown), the URL
  names the hidden groups as they are checked and writes `?context=0` instead when none is drawn, and `?context=0` hides
  every group whatever `contextOff` says. When a model has more than one group but its IFC has the one plain infill piece, built before the groups, the status line says the ground infill is out of date: build the model again. The plans and the snapshots draw every group. In the Drawing styles a context item is
  filled in the sheet's paper tone with its grain, a face turned from the viewer a little darker, and its own
  class for the pen, so an edge is ruled where a wall meets glazing, a roof or a door; it takes no pigment pooling
  and no highlights, and in Wash and Shade it has faint courses on walls and tile lines on roofs.

  A reference with a `fade` ([Context models](modelling.md#context-models)) dissolves along its line, as solid as any
  context at `from` and gone at `to`, eased at both ends, in every style. Its materials are its own (Fragments shares a
  material by custom id, and the id carries the line, `contextMaterialId` in `scene/context-tones.js`), and a patch
  multiplies each fragment's alpha by how much is left at its world position and drops what has none, so the fill thins
  out with the model. That alone leaves a drawing's ink at full strength, because Wash, Shade and Blueprint rule their
  lines in a post pass from a G-buffer that a fill's alpha does not reach. So a fading model's materials also have classes
  of their own, `FADED_CLASS_OFFSET` (100) above the rest, and the composite scales the weight of a line by the fade at
  the nearest surface within its reach, found from the G-buffer's depth (`scene/effects/fade.ts`). The overshoots past a
  fading model's corners are left out. A fading model still casts a sun shadow, which thins as the model fades: the
  sun rig draws a caster-fade map beside the shadow map, from the same shadow camera and over the same casters, holding
  how much of the nearest caster is left at each texel (1 for a solid caster, 0 for one faded away) and whether it is a
  fading caster; every surface receiver's shadow lookup is mixed back towards lit by that fade (`scene/shadow-fade.ts`), so a
  shadow fades out where its caster fades and a solid caster's shadow is left whole. Its ground-plane shadow thins in the
  projected ground pass itself (see Sun and shadows): the strength is the lesser of the caster's and the ground point's
  remaining fade with the early cut-off, so `ifc` and `plan` too show a fading model's ground shadow thin and vanish on
  faded ground, and overlapping solid and fading casters take the solid strength. A fading model's own translucent
  volume shows no shadow inside it: its walls and roofs ignore shadows whose caster fades (`elmsteadShadowFadeWithoutGhosts`),
  while its flat up-facing garden and pavement plates take their own house's shadow at the fade's weight, as solid
  context gardens do. A shadow falling on a fading model's own surface has its shadowed-colour factor scaled by the
  remaining fade (`scene/style.ts`), so the shadow keeps about the weight it has on a solid context model while the
  fading model is visible, then goes out with it; and in the Drawing styles no ground shadow is painted where a fading
  model stands in front of the
  ground (the sun rig's `ghostMask` holds the fading models' nearest depth, since they write no scene depth for the
  overlay to hide behind as solid context models do), so neither a fading house's shadow nor a solid house's shadow
  beneath it is drawn through its translucent volume. Each different fade line has classes of its own: the first
  line's sit `FADED_CLASS_OFFSET` (100) above the rest, the second's 200 above, and so on, so the composite reads which line
  a pixel follows from its class and scales its ink along that line. Up to four different lines are followed at once
  (`MAX_FADE_LINES`); a fifth shares the fourth's, and models with an equal line share one. The ink's reach is a few texels, found from the
  nearest surface, so the fade is the model's, not the line's. The tint that warms a context fill to the sheet's tone (and
  darkens a face turned from the viewer) lies in the fill shader and not the composite, so the ground seen through a
  translucent model keeps its own colour. In the Drawing styles the fill also follows the nearest surface's fade: the pass
  writes that fade at each pixel before the scene is drawn, and a fading model's fill reads it, so a face seen through a
  faded one fades with it and the model dissolves as one mass to the sheet and the ground, as its ink does, rather than as
  a faded skin over its solid inside.

- **Exterior** (`?exterior=0|1`, on by default) shows or hides the walls' coverings
  ([Wall coverings](modelling.md#wall-coverings)). They are drawn in the `ifc` style, in its own colour, and in
  the Drawing styles, as the wall's tint pushed toward it (`coveringToward` in the palette: 0.7 in Wash; in Shade it is the wall's grey pushed 0.4 toward the grey of its own lightness, with courses); the `plan` and
  `blueprint` styles leave them out. The viewer knows a covering by the colours the model names, which are
  free, not in the table of presentation colours.
- **Ground** (`?ground=0|1`, on by default, snapshots and every style but `blueprint` included) shows or hides the
  IFC's ground ([Ground level](ifc.md#ground-level)): a slab at the building's ground level
  (`building.groundLevel`, 0 when omitted), in the `terrain` colour, reaching the ground's derived
  margin past the plan extent of the whole building (at least 5 m, and enough to carry the building's
  longest shadow at the sun's lowest elevation — the rule in [Ground level](ifc.md#ground-level)),
  with holes where the building stands (every storey's walls, rooms and
  non-ground slabs) and over any slab below the ground level, so a storey below the ground, such as
  elmstead's basement under its street, or a sunken area is not covered. It is a real element: hovering it names it "Ground" and measuring can snap to
  it. Beyond it the viewer draws a horizon field of its own, at the same level and in the same colour
  and transparency, held around the camera as well as the building: it reaches at least 5 km past
  the building's plan extent and past the camera, and further as the camera rises, so the ground
  runs to the horizon in every direction — towards and behind the eye too — with no edge in view at
  any zoom. The orthographic orbit views zoom by widening the frustum without moving the camera, so
  the ground on the viewer's side of the camera comes into the view; the orthographic near plane
  therefore sits behind the camera (−20 km, symmetric with its far plane), or that ground would be
  clipped away as a band of page across the foot of the picture. In the perspective views the near
  plane is 0.1 m (first-person mode uses 0.05 m), so an eye a fraction of a metre above the ground
  still sees the foreground ground rather than a band of backdrop. In the 3D views that is ground
  where the page or paper used to show: the plan
  style's page and the Drawing styles' paper below the horizon are ground. The field is derived from the
  model JSON, like the ground's derived margin and the sun's decal; a viewer with no JSON beside the
  IFC draws the IFC's slab alone, with a hard edge. The field is drawn from below as well, as its
  underside, so the ground plane runs to the horizon from every angle. The field is
  viewer-only: it is
  not in the IFC, another viewer does not draw it, and
  it is not a real element (hovering it names nothing). The ground is solid from the building to
  the horizon; it fades out only at the field's far rim, which follows the eye and lies beyond the
  visible horizon (the IFC keeps a hard edge). They belong to no
  storey, so a storey choice does not move or hide them, and they do not change the framing. The
  `ifc` and `blueprint` grids lie at the same level
  ([The grids](#the-viewer)), so the grid reads as lines on the ground. The viewer's picture-comparing tests (the plan-versus-3D comparison and the pixel counts on the 3D
  views) take `?ground=0`. The URL says `ground=0` while the switch is off and nothing while it is on. In `blueprint` the ground is never drawn (the drafting grid stands in for it) and the switch is disabled and shown off, with a visible note and a tooltip that say so (`drawsGround` in `lib/view-style.ts`); choosing another style enables it again, as it was.
- `?storeys=a,b` shows only those storeys: everything the IFC contains or aggregates in the others is
  hidden, with their labels and floor planes. An id that names no storey is noted in the status line
  and ignored; omitting the parameter shows every storey. With one storey shown, the Top view is
  that storey's plan view, whichever storey it is.
- Navigation (`setNavigationInput` in `scene/engine.ts`), map-style in every view:
  - Left drag or one finger pans.
  - The wheel or a pinch zooms. A pinch tracks the fingers: spreading them 4× zooms about 4×. In
    the orthographic views it is a true zoom, since moving an orthographic camera closer changes
    nothing on screen.
  - The middle or right button, or three fingers, orbits.
  - Drags follow the pointer without easing, so a fast pinch is not lost to the camera's lag.
- The That Open Company logo overlay is hidden (`showLogo = false`).
- First-person mode: the **First Person** switch, which starts off, or `?walk=1`, enters a
  free-fly first-person camera. The camera snaps are disabled while it is on.
  - Turning the switch on keeps the camera where it is. `?walk=1` starts at the footprint centre of
    the shown storeys on the lowest shown storey, 1.6 m above its floor, facing plan north. With no
    building JSON it starts 1.6 m above the IFC's lowest point.
  - The mouse looks around through pointer lock. W/S and the up/down arrow keys move at 3 m/s along
    the full look direction, including pitch; A/D and the left/right arrow keys strafe; Q/E move
    down and up in world space. `?walk=1` shows a click-to-look prompt — browsers only grant
    pointer lock after a user gesture — and the first click on the canvas locks.
  - There is no collision, gravity or fixed height: the camera passes through walls and floors, so
    you can rise through storeys and leave the building.
  - Escape, releasing pointer lock, turning **First Person** off or changing the model ends
    first-person mode, leaves the camera where it is and hands it back to orbit navigation in the
    perspective view you flew to. If the browser refuses pointer lock, the mode stays: the prompt
    remains and the keys still move.
  - Snapshots ignore walk mode: with `?snapshot=1&walk=1` the requested snapshot camera renders
    as usual, with no prompt and no walk input, so the 3D PNGs stay deterministic.
- Snapshots (`?snapshot=1`) show the IFC's own colours apart from the stair readability presentation,
  so the 3D PNGs still check what other viewers will show for everything but the stair recolour.
  `?style=` with any of the five ids (`plan`, `ifc`, `blueprint`, `drawing-wash`, `drawing-shade`) forces a
  style in either mode.
- `npm run view` runs the same app for interactive use. It updates the changed model in place,
  keeping the camera and the page; a rebuild of a model that is not on screen only refreshes the
  model picker and revision tree, while a shown revision's rebuilt base redraws its Diff and ghosts.
