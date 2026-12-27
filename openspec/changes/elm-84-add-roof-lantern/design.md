# Design

## Context

See proposal.md — Why. The starting point is `elmstead@stairwell-extension@dining-extension`
(elm-83). Its flat roof (`roof-dining`, one pitch-0 plane on storey-ground) has outline
[(9025,−15),(12190,154),(12190,4925),(9025,4925)], underside 3100, thickness 400 (insulated),
top +3500 — 100 below the first-floor rear window's sill (+3600). The parent's rear downpipe
(`downpipe-rear`) discharges onto the flat roof at (9195, 4751); the roof falls to
`gutter-dining-rear` on its rear edge (x 12220, base 3445).

The neighbour's lantern (`models/elmstead-neighbour/index.ts:302-364`) is the construction
the owner chose to start from: there is no lantern element, so it is a 300 mm solid kerb
slab on the roof, two 60 mm roof planes pitched ~20° meeting at a ridge along the long
axis, and a roof window in each slope; the roof under it is not cut away. Those
simplifications are dropped here at the owner's request (real glass, true lightwell), and
the kerb went too (owner, 19 Dec 2026, after seeing it float in the ground-only view): the
slopes rise straight from the flat roof's top.

**Real glass (owner, 19 Dec 2026).** The context viewer paints every context element a flat
tone at one opacity (`src/frontend/scene/context-models.ts`), so the neighbour's lantern
reads there as a simple solid shape. In our own model the pipeline has real glazing: a
roof window is a SKYLIGHT IfcWindow whose panes carry the `glazing` style
(`src/shared/ifc/styles.ts`: light blue, transparency 0.5), with frame and glazing bars in
`frame` white, and the host plane is cut away behind it. The lantern's slopes therefore
become roof windows filling almost the whole slope — only a slim border of plane stays
opaque — rather than the neighbour's small window in an otherwise solid slope.

## Goals / Non-Goals

**Goals:**

- A lantern 1.5 m front-to-back and as wide as the dining room window (2.8 m), aligned
  directly above it (owner, 22 Dec 2026; first 1.5 × 3 m centred on the roof, 19 Dec 2026,
  chosen over a 2 × 4 m copy of the neighbour and a 2.4 × 4 m maximum), ridge along the long
  (y) axis, slopes facing the house (west) and the garden (east).
- **Real glass on both slopes** (owner, 19 Dec 2026): the slopes read as glazed lantern
  lights, semi-transparent in the viewer and IFC, not solid roof shapes.
- **A true lightwell** (owner, 19 Dec 2026): looking through the lantern shows the dining
  room below, from above and from inside — no lid, no uncut roof under the glass.
- **Nothing floats in any view** (owner, 19 Dec 2026): no kerb slab; every lantern part is
  a roof part, so the lantern draws exactly when the flat roof does.
- Additive plus one change: one new window component and the flat roof's plane ring; no
  constraint touched, no slab added or moved.
- The neighbour's proportions scaled to the smaller footprint: ~20° pitch, 60 mm planes;
  the glazing fills each slope save for a 50 mm border.

**Non-Goals:**

- A lantern gutter or downpipe (the neighbour has none; the slopes shed onto the flat roof).
- Closed rake ends: the neighbour's lantern ends are open triangles above its kerb, and
  the schema has no vertical end panel; ours are the same triangle (750 × 273), seated on
  the roof instead of a kerb top. Closing them (hip ends) would be a further design change.
- Furnishings, any change to the dining extension's walls or openings, new storeys,
  constraint changes, pipeline changes.

## Decisions

- **Into the dining revision (owner, 26 Dec 2026):** the lantern ops append to the dining
  module's own `revise` list; the nested `roof-lantern` revision is deleted. Alignment now
  derives from the dining module's consts — `glazeCentre` and `glazeW` — instead of parent
  lookups, the same values by construction; the host plane is the module's `diningRoofPlane`.
  `beforeLantern` (the ops without the lantern) is exported so the lantern test's
  nothing-else-moved pins keep their meaning.
- **Footprint** (the dining roof's outline, module-private before the merge):
  midX = divRound(9025 + 12190, 2) = 10608; half-depth 750 → x 9858–11358, margins 833/832.
  The length and centre come from the dining window (owner, 22 Dec 2026): half-length is half
  its 2800 width (1400) and centreY is its centre 2698, so
  y 1298–4098 — exactly the window's own span in plan, directly above it. Margins 1228 to the
  tapered north edge and 827 to the south edge.
- **No kerb (owner, 19 Dec 2026):** the neighbour's 300 mm kerb was first a solid lid, then
  a 100 mm ring of four ground-storey slabs. Slabs draw with their storey while roofs draw
  at the Roof notch or with a storey above, so no storey choice tracks the roofs exactly
  (review, 19 Dec 2026): on the ground storey the ring floated over the open room at
  ground-only view — the neighbour's own quirk — and on the first floor it was worse (an
  intermediate notch drew the lantern with open sides, first-only drew the ring alone).
  Shown the ground-only screenshot, the owner chose removal over keeping the quirk or a
  pipeline change to let slabs follow roof visibility. The slopes' eavesHeight is the roof
  top itself (3500), so they seat on the hole's edge with nothing between; a test deep-equals
  every storey's slabs against the parent's, so no slab can creep back.
- **The lightwell hole:** `update("roof-dining")` replaces its one plane with four pitch-0
  planes (`roof-dining-plane-{west,east,north,south}`) tiling the parent outline minus the
  lantern's whole 1.5 × 2.8 m footprint (x 9858–11358, y 1298–4098). Same eaves line,
  eavesHeight 3100 and thickness 400 on all four: the roof's top, pitch and insulation are
  unchanged. The schema's polygons are single rings, so a ring of planes is how an opening
  is expressed without pipeline work. The tapered north corners round to whole mm
  (29 / 110), a kink ≤ 0.5 mm; a test pins the four planes' summed area to the parent
  outline's minus the hole's, within 1000 mm².
- **Planes:** `roof("roof-lantern", [west, east])` on storey-ground, each thickness 60,
  eavesHeight 3500 (the roof top), pitch `pitchFrom(mm(273), mm(750))` ≈ 20° — the
  neighbour's 364/1000 slope scaled to the 750 half-depth. Ridge at midX, +3773. Eaves
  directions copy the neighbour's (west: start (x0,y1) → end (x0,y0); east: start (x1,y0) →
  end (x1,y1)), on the outer edges so the slopes rise to the ridge, not into a valley.
- **Roof windows fill the slopes:** one per slope, `roofWindow(id, plane,
{alongEaves: 50, upSlope: 50}, lantern, {width: 2700, height: 690})`. The slope is
  hypot(750,273) ≈ 798 long, so 50 + 690 = 740 leaves 58 mm short of the ridge;
  50 + 2700 + 50 = 2800 fills the length. The remaining 50 mm plane borders read as the
  rafter edges, and the two top borders together as a ~100 mm ridge beam. Component:
  `window-type-lantern`, added with `addComponents` — frame 60, glazing columns [1,1,1,1],
  rows [1], barWidth 40 (the dining glazing's column pattern, without its transom): four
  panes per slope with bars
  running up it, ~615 × 570 of glass each. Its panes carry the `glazing` style
  (transparency 0.5) in the IFC and the viewer; the frame and bars `frame` white.
- **Ridge above the sill, accepted:** +3773 stands 173 above the first-floor sill (+3600).
  Any lantern rises above the flat roof the owner pinned below the sill; the lantern's west
  edge is 833 mm east of the house face, so it does not block the window — its west slope
  is visible from the bedroom. The owner chose the size seeing the ridge number.
- **Drainage untouched:** the lantern (x ≥ 9858, y ≤ 4098) is clear of `downpipe-rear`'s
  discharge at (9195, 4751) and of the rear gutter. The lantern's slopes shed onto the flat
  roof at their eaves, which still falls to `gutter-dining-rear`; the gutter's outlet
  remains elm-83's open decision.
- **Viewer behaviour:** every lantern part — the two planes and their roof windows — is a
  storey-ground roof part, so the whole lantern draws only at the Roof notch or with a
  storey above, exactly when the flat roof draws, and hides with it everywhere else. With
  no slab left there is no desync at any Levels selection. Verified in screenshots at the
  owner's ground-only URL (clean open room), roof-on close-ups in ifc and drawing-wash,
  and top.

## Risks / Trade-offs

- [The lantern loses the neighbour's 300 mm upstand] → the owner's explicit trade: a clean
  ground-only view over the upstand's massing. The ridge drops 300 (4073 → 3773); the
  glazed slopes and their bars are unchanged, so the roof-on look keeps its glass.
- [Ring planes gap or overlap at the hole] → a test pins each plane's outline and the
  summed area against the parent outline minus the hole (tolerance 1000 mm² for the
  whole-mm taper rounding), and that the hole's centre lies in no plane.
- [Roof window overruns the slope] → the slope is only ~798 long; a test pins
  upSlope + height ≤ slope length and the along-eaves insets.
- [Glass reads solid in some viewer style] → the glazing style is semi-transparent in the
  IFC style; checked in drawing-wash too (roof-on close-ups in both styles and top show
  the panes as glass).
- [Lantern drifts off centre or off the roof] → tests pin the footprint against the
  parent plane's own outline and the margins on all four sides.
- [Something measured moves] → the only changed element is `roof-dining`'s plane ring;
  tests deep-equal every storey's slabs, the drainage and every wall opening against the
  parent and run `checkModel`, and the constraints all pass (38/38).

## Open Questions

- None blocking. The flat-roof gutter's outlet remains elm-83's open decision.
