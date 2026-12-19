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
axis, and a roof window in each slope; the roof under it is not cut away. Both of those
simplifications are dropped here at the owner's request (real glass, true lightwell).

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

- A 1.5 × 3 m lantern centred on the dining flat roof (owner, 19 Dec 2026, chosen over a
  2 × 4 m copy of the neighbour and a 2.4 × 4 m maximum), ridge along the long (y) axis,
  slopes facing the house (west) and the garden (east).
- **Real glass on both slopes** (owner, 19 Dec 2026): the slopes read as glazed lantern
  lights, semi-transparent in the viewer and IFC, not solid roof shapes.
- **A true lightwell** (owner, 19 Dec 2026): looking through the lantern shows the dining
  room below, from above and from inside — no solid lid, no uncut roof under the glass.
- Additive plus one change: one new window component and the flat roof's plane ring; no
  constraint touched.
- The neighbour's proportions scaled to the smaller footprint: 300 kerb, ~20° pitch,
  60 mm planes; the glazing fills each slope save for a 50 mm border.

**Non-Goals:**

- A lantern gutter or downpipe (the neighbour has none; the slopes shed onto the flat roof).
- Furnishings, any change to the dining extension's walls or openings, new storeys,
  constraint changes, pipeline changes.

## Decisions

- **Footprint, read off the parent's roof plane** (its outline constants are module-private):
  midX = divRound(9025 + 12190, 2) = 10608; half-depth 750 → x 9858–11358, margins 833/832.
  The north edge tapers, so centre y between the north edge's y at midX (≈70, interpolated
  on the plane's own north edge, rounded) and the south edge 4925: centreY 2498,
  y 998–3998, margins 928/927. Half-length 1500.
- **Kerb ring, not a lid (owner, 19 Dec 2026):** four slabs 100 mm wide around the lantern
  rectangle's perimeter (`slab-lantern-kerb-{west,east,north,south}`), thickness 300, open
  in the middle so the glass looks into the room. On **storey-ground**, elevationOffset
  3800 (top; bottom 3500 = the roof's top, read as eavesHeight + thickness), with the roofs
  it carries. Storey choice is a trade-off (review, 19 Dec 2026): slabs draw with their
  storey, roofs at the Roof notch or with a storey above, so no storey tracks the roofs
  exactly. Ground's single desync is the neighbour's quirk — the ring over the open room at
  ground-only view. The first floor was worse: an intermediate notch (e.g. Main half
  landing) drew the lantern with open sides, and first-only drew the ring alone.
- **The lightwell hole:** `update("roof-dining")` replaces its one plane with four pitch-0
  planes (`roof-dining-plane-{west,east,north,south}`) tiling the parent outline minus the
  1.3 × 2.8 m hole at the kerb's inner face (x 9958–11258, y 1098–3898). Same eaves line,
  eavesHeight 3100 and thickness 400 on all four: the roof's top, pitch and insulation are
  unchanged. The schema's polygons are single rings, so a ring of planes is how an opening
  is expressed without pipeline work. The tapered north corners round to whole mm
  (35 / 104), a kink ≤ 0.25 mm; a test pins the four planes' summed area to the parent
  outline's minus the hole's, within 1000 mm².
- **Planes:** `roof("roof-lantern", [west, east])` on storey-ground, each thickness 60,
  eavesHeight 3800 (kerb top), pitch `pitchFrom(mm(273), mm(750))` ≈ 20° — the neighbour's
  364/1000 slope scaled to the 750 half-depth. Ridge at midX, +4073. Eaves directions copy
  the neighbour's (west: start (x0,y1) → end (x0,y0); east: start (x1,y0) → end (x1,y1)).
- **Roof windows fill the slopes:** one per slope, `roofWindow(id, plane,
{alongEaves: 50, upSlope: 50}, lantern, {width: 2900, height: 690})`. The slope is
  hypot(750,273) ≈ 798 long, so 50 + 690 = 740 leaves 58 mm short of the ridge;
  50 + 2900 + 50 = 3000 fills the length. The remaining 50 mm plane borders read as the
  rafter edges, and the two top borders together as a ~100 mm ridge beam. Component:
  `window-type-lantern`, added with `addComponents` — frame 60, glazing columns [1,1,1,1],
  rows [1], barWidth 40 (the dining glazing's pattern): four panes per slope with bars
  running up it, ~665 × 570 of glass each. Its panes carry the `glazing` style
  (transparency 0.5) in the IFC and the viewer; the frame and bars `frame` white.
- **Ridge above the sill, accepted:** +4073 stands 473 above the first-floor sill (+3600).
  Any lantern rises above the flat roof the owner pinned below the sill; the lantern's west
  edge is 833 mm east of the house face, so it does not block the window — its west slope
  is visible from the bedroom. The owner chose the size seeing the ridge number.
- **Drainage untouched:** the lantern (x ≥ 9858, y ≤ 3998) is clear of `downpipe-rear`'s
  discharge at (9195, 4751) and of the rear gutter. The lantern's slopes shed onto the flat
  roof at their eaves, which still falls to `gutter-dining-rear`; the gutter's outlet
  remains elm-83's open decision.
- **Viewer behaviour:** the lantern's planes and roof windows are storey-ground roof parts,
  so they draw only at the Roof notch or with a storey above — exactly when the flat roof
  draws. The kerb ring, a ground-storey slab, draws whenever the ground storey does: at
  ground-only view it stands over the open room (the neighbour's quirk, accepted and
  flagged to the owner); at every notch where the roofs draw, the ground storey is shown
  too, so ring and lantern appear together. Verified in screenshots at ground-only, an
  intermediate notch, first-only and Roof.

## Risks / Trade-offs

- [Kerb visibility desyncs from the roofs at some Levels selection] → inherent: slabs follow
  their storey, roofs a two-condition rule. Ground storey leaves exactly one desync, the
  neighbour's ground-only floating quirk; accepted and flagged, with the no-kerb alternative
  offered to the owner. A test pins the ring to the ground storey so the choice is deliberate.
- [Ring planes gap or overlap at the hole] → a test pins each plane's outline and the
  summed area against the parent outline minus the hole (tolerance 1000 mm² for the
  whole-mm taper rounding), and that the hole's centre lies in no plane and no kerb slab.
- [Roof window overruns the slope] → the slope is only ~798 long; a test pins
  upSlope + height ≤ slope length and the along-eaves insets.
- [Glass reads solid in some viewer style] → the glazing style is semi-transparent in the
  IFC style; checked in drawing-wash too (screenshots from above, at an angle and from
  inside the room show the room through the panes).
- [Lantern drifts off centre or off the roof] → tests pin the footprint against the
  parent plane's own outline and the margins on all four sides.
- [Something measured moves] → the only changed element is `roof-dining`'s plane ring; a
  test deep-equals the drainage against the parent and runs `checkModel`, and the
  constraints all pass (38/38).

## Open Questions

- None blocking. The flat-roof gutter's outlet remains elm-83's open decision.
