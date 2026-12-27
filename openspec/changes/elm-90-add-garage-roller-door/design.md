# Design

## Context

See proposal.md, under Why. The code paths today:

- `DoorSchema` (src/shared/schema/schema.ts) has `swing`, `doorway` and `sliding`. A refine stops
  `sliding` being combined with the other two.
- `doorDivision` (src/shared/geometry/door.ts) builds a door's frame and leaf. The leaf is plain,
  four-panel, glazed or sliding-glazed.
- `drawDoor` (src/shared/render/plan.ts) branches to `drawSlidingDoor`. The wall-top gap overlay
  repeats a sliding door's symbol.
- `IfcWriter.door` and `components` (src/backend/ifc/writer.ts) choose the operation from
  `sliding` or the swing handing.
- `glazedDoorIssues` (src/backend/checks/components.ts) checks a glazed leaf.

ELM-86 added `sliding` through exactly these places, so this change follows its pattern.

The garden storey (models/elmstead/garden.ts) has several pieces the garage meets:

- The paving: `slab-rear-garden-paving`, the last 5 m of the garden, 200 mm above the lawn at
  −1200.
- Two sheds: `wall-garden-shed-1-*`, `wall-garden-shed-2-*` and their roofs.
- The gate, `gate-garden`, in `wall-garden-boundary`, 300 mm from the far corner.
- `wall-garden-rear-boundary`, and `wall-garden-party-fence` from the extension's rear corner.

The boundary walls stand 2.7 m above the garden, which is 2.1 m above the street at −600. Six
garden constraints pin the sheds.

## Goals / Non-Goals

**Goals:**

- A door can say it is a roller shutter: a slatted curtain in 3D, a curtain symbol on the plan
  and `ROLLINGUP` in the IFC.
- The garage revision is a single-file sibling revision, `elmstead@garage-flat-roof`, that
  changes only the garden storey's far end.
- A door without `rolling` draws and writes exactly as it does today.

**Non-Goals:**

- The shutter's coil box above the opening, guide rails as separate geometry, an open (rolled-up)
  state, motors.
- Sectional or up-and-over doors. The owner chose a roller.
- A metal door material. The shutter uses the existing `pvc` (white) framing colours. A
  `material: "metal"` would be a further change.
- Any change to the base model, the lawn, the borders or the patio steps.

## Decisions

### The door type

- **Shape:** `Door.rolling: z.boolean().optional()`, refined so that it excludes `swing`,
  `doorway` and `sliding`. It is a second flag beside `sliding`, not an operation enum, for two
  reasons:
  - An enum would migrate the existing `sliding` models and the JSON Schema.
  - Each flag is independently absent-means-unchanged.

  Rejected alternative: replace `sliding` with `operation: "swing" | "sliding" | "rolling"`. It is
  cleaner, but it is a breaking schema change for one more variant.

- **Slats:** `doorDivision` with `rolling` divides the leaf from the bottom on a 100 mm pitch.
  It makes `n = floor(h / 100)` slats (`members`), each but the top one 90 mm high with a 10 mm
  groove (`panels`) above it. The top slat takes what is left, from 100 mm up to just under
  200 mm, and has no groove, so the pieces tile the leaf and no sliver slat is left at the head.
  The garage door's 2140 mm leaf gives 21 slats and 20 grooves, with a 140 mm top slat. The
  rolling branch is taken before the glazed and four-panel branches, whatever `panelled` says. The writer already gives `members`
  the framing depth (50 mm) and colour, and `panels` the inset depth (20 mm) and panel colour. So
  the curtain reads as ribbed in 3D with no new writer geometry or style. A design's `frame`
  remains the jambs and head: the guides and the head box face.
- **Plan symbol (my call):** one line along the opening at mid-depth (`(left + right) / 2`),
  stroke 1.6 in `C.opening`. At each end sits a filled 60 × 60 mm guide block, centred on the
  line and clamped inside the wall's thickness. There is no arc. The symbol differs from a
  single sliding leaf, which has end ticks and overlaps its neighbours. The group keeps the
  `door` class and `data-id`, and adds `data-rolling="true"`. `renderWallTops` draws the same
  symbol over a rolling door's gap, as ELM-86 does for sliding doors, so the viewer's top view
  does not show a bare hole. The plan-style floor layer (`doorSwings`)
  also calls `drawDoor`, so it draws the curtain symbol on the floor as it already does for
  sliding leaves. That is accepted, the same as today's sliding behaviour.
- **IFC:** `IfcDoor.OperationType` is `ROLLINGUP` when the door rolls, checked before the sliding
  and swing branches. On the type, `IfcDoorType` gets `ROLLINGUP` when every door using the
  component rolls, else the sliding rule, else `NOTDEFINED`. `IfcDoorTypeEnum` stays `DOOR`.
- **Checks:** a new ERROR in `checkComponents`: a rolling door whose design has `glazing`.
  `glazedDoorIssues` is skipped for rolling doors, because the glazing is reported instead.

### The revision (`models/elmstead/revisions/garage-flat-roof.ts`)

The owner's decisions (27 Dec 2026) and my provisional calls. None of these are measured.

- **Footprint** (owner): the whole paving, from `gardenPavingX` (`gardenOuterX − 5 m`) to the rear
  boundary, and from the tapered boundary to the party line. This needs the paving's x and y,
  which garden.ts keeps private. The revision derives them the same way from the exported
  `gardenOuterX` and `plotBoundaryY`, and does not edit the base.
- **Walls:** all dry stone (`material: "stone"`, 350 mm), like the boundary they replace. Each
  stands on the garden storey with height `wallTop − gardenTop`, where `wallTop` is the floor
  plus 2.6 m (+2000). The door head is at +1600, so the walls stand 400 mm above it for the
  lintel and roof build-up. The walls are:
  - `wall-garden-boundary` is replaced by a copy that ends at the paving line. Its start is
    unchanged, so nothing on it moves. Its only opening, the gate, is removed.
  - `wall-garage-street` continues the same line from the paving line to the far corner, at
    garage height.
  - `wall-garden-rear-boundary` is updated to garage height.
  - `wall-garden-party-fence` is replaced by a copy that ends at the paving line.
  - `wall-garage-party` runs along the party line, its face on the line and its body inside the
    plot, like the fence.
  - `wall-garage-front` runs across the plot at the paving line, facing the lawn.
- **Floor** (owner, street level): the paving slab is removed. The room `room-garage`, "Garage",
  runs between the walls' inner faces. `slab-garage-floor` has the room's outline, with
  `elevationOffset` 600 and thickness 600, so it is a solid build-up from the garden level to the
  street level, like the paving was. Its material is `concrete`. It lies between the walls, not
  under them. Found by looking, 27 Dec 2026: laid on the paving's outline, its 600 mm edge shared
  the walls' outer faces, and the viewer drew the concrete over the stone along the lawn.
- **Roller door** (owner, 3000 × 2200): `door-garage` is centred along `wall-garage-street`, at
  sill 600, so it stands on the garage floor and the street outside. It uses component
  `door-type-garage-roller` with `material: "pvc"` and frame 60.
- **Garden door (my call):** the owner removed the gate, so the garage becomes the way from the
  garden to the street. `door-garage-garden` is 900 × 2100, centred in `wall-garage-front`, at
  sill 600, hinged and opening into the garage. `stair-garage-garden` climbs 4 risers of 150 from
  the lawn to the street storey (−600), which shares the garage floor's level. It stands outside
  the front wall, centred on the door. The lawn slab is left as it is, and the steps stand on it.
- **Roof:** `roof-garage` is one flat plane (`pitch: deg(0)`, thickness 150), the dining roof's
  pattern. Its outline is the walls' outer faces and its top is at `wallTop + 150`. It has no
  overhang, because the street and the party line are both boundaries.
- **Removals** (owner): every shed wall and roof, `gate-garden` and `slab-rear-garden-paving`.
  The revision's constraints file removes the six shed constraints, `large-shed-*` and
  `small-shed-*`. The `removeConstraint` reason for each is "owner, 27 Dec 2026: the garage
  replaces the sheds".

## Risks / Trade-offs

- **Existing doors drift.** Mitigation: the rolling branch is guarded by the flag. Unit cases pin
  a hinged door's and a sliding door's plan symbol and operation as before, and the whole suite
  runs.
- **The roof clashes with the wall faces.** Mitigation: the roof outline sits on the outer faces
  with no overhang, and `check` and IfcOpenShell report any overlap. Look at it in the 3D views.
- **The tapered street wall.** A door on a non-axis wall needs its offset measured along the
  wall. It uses `wallLength` of the new street wall, as the gate did.
- **A revision diff with many removals.** About 12 removed (8 shed walls, 2 shed roofs, the gate and the paving), 10 added
  and 3 changed (the boundary wall, the fence and the rear wall) is expected; read the real
  counts from `check`.
  The Diff picture is checked so it shows only the far end.

## Open Questions

- None that change the build. The garden door, its steps, the 2.6 m wall height and the PVC
  colour are my calls, recorded above for the owner to review in the viewer.
