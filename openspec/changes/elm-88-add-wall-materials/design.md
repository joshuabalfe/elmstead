# Design

## Context

See proposal.md — Why. The pipeline already has every precedent this change follows: slabs and doors
name a `material` that selects a `STYLES` colour; the writer maps materials through tables
(`SLAB_STYLES`, `DOOR_MATERIAL_STYLES`); the viewer recognises kinds by nearest IFC colour
(`styleOfColour`, 0.02 threshold) and patches shaders per kind (`stairBandsPatch`); the Drawing
styles hatch fills in world space (`measuredStripe`, `mHandHash`, `mHandNoise`, `textureDarken`,
`textureFade`). A look spike on `spike/wall-materials-look` proved the whole path end-to-end and
settled the patterns with the user: irregular large-block rubble for stone, upright pales for
timber, hatched poché on the plan. This design records what the spike learned, including its one
bug.

## Goals / Non-Goals

**Goals:**

- A wall's substance is named once in the model and reads as a material in every output that shows
  materials, with no geometry, check or constraint change.
- The spike's settled look survives the cleanup: wandering rubble joints, vertical-only timber
  grain, per-material plan hatch.

**Non-Goals:**

- No new element type: a fence is already a wall (a thin one); only its presentation was missing.
- No material on other elements, no free-colour materials, no texture images.
- No Sketch work: ELM-87 removes that style.
- No hatch in the viewer's plan-style wall tops (flat geometry; see Decisions).

## Decisions

1. **An optional `material` enum on Wall, not a covering and not a new type.** `covering` is a
   finish on one face with its own geometry (`IfcCovering`); a material is the wall's substance,
   presentation-only, exactly like a slab's `material`. Enum `stone | brick | timber` keeps the
   schema small; more materials are one enum member plus one palette entry each.

2. **Three `STYLES` entries appended last.** The blueprint and measured styles number classes by
   `KINDS.indexOf(kind) + 1`, so appending keeps every existing class number stable. Colours are
   provisional (stone cool grey, brick warm terracotta, timber tan), each ≥ 0.02 RGB from every
   other entry so `styleOfColour` recognises them; tuning them later is a one-table edit.

3. **Writer mapping like doors.** A `WALL_STYLES` table and `wallStyle(w)` replace the hardcoded
   `"wall"` in both the flat-wall and pitched-wall bodies. No material → `"wall"`, byte-identical
   output for unmarked models.

4. **Plan hatch lives in the drawing only; the wall-top overlay stays flat.** The spike filled wall
   polygons with `url(#hatch-…)` in `wallsAndOpenings`, which serves both `renderPlan` and
   `renderWallTops`. The viewer composites the overlay as flat THREE meshes and parses every fill
   as a colour, so pattern references raised `THREE.Color: Unknown color model` and misrendered the
   plan-style tops. `wallsAndOpenings` already distinguishes its callers (`doors: "swing"` for the
   plan, `"gap"` for the tops): hatch only on the plan path, plain `C.wall` on the overlay path, and
   the `<defs>` only in `renderPlan`. Resolving patterns to their base colour inside the overlay was
   considered and rejected: the defs never reach the overlay's node stream, and the tops are thin
   charcoal bands where a hatch would not read anyway.

5. **One parameterised rubble shader for stone and brick; a separate timber patch.** Both are
   `ShaderPatch`es gated to `style=ifc`, with a world-position varying so patterns stay fixed as the
   camera moves. Stone: noise-warped course and joint lines, per-block tone hash, dark mortar — the
   spike's settled look. Brick: the same shader with the warp off and regular running-bond
   dimensions, so brick reads as coursed masonry, not rubble (the spike shared stone's irregular
   pattern; regular courses are what tell brick apart). Course sizes are chosen for legibility at
   garden scale, decorative rather than literal. Timber: vertical board gaps plus vertical-only
   grain — the spike's diagonal grain term was removed on user feedback so boards read upright on
   every face.

6. **Drawing styles extend the existing hatch vocabulary.** The `Fill["hatch"]` union gains
   `"rubble"` and `"pales"`; `fillGlsl` implements them with the same `measuredStripe` / hand-noise
   helpers as the other hatches, so `textureDarken` and `textureFade` distance-fade them for free.
   Wash gets per-material tints, Shade grey steps; both palettes' poché `kinds` and `tops` include
   the three materials so a section cuts them solid. Timber's pales run upright on upright faces
   (`|normal.y| < 0.5` picks the face's horizontal axis).

7. **Blueprint: flat blue steps, no pattern.** Blueprint tells every class apart by lightness;
   three blue steps in the lightness gaps around the wall's own keep that language, each a colour no
   other class's fill uses (the first pass reused stair/roof/furniture blues; review asked for unique
   steps). No hatch union change there.

8. **Plan-versus-3D classifier needs no change.** Hatch stroke colours are neither the wall, room
   nor paper colour, so those pixels are skipped by the comparison; the pattern's charcoal base
   still classifies as wall. The existing comparison tests must pass unchanged — a task verifies
   this rather than assuming it.

9. **A covering's base follows its hosts' shared material.** Review of the first implementation
   found `coveringFill` basing every covering on the generic wall tint, so a covering on a material
   wall sat on a different base than the wall's uncovered faces. The model knows each covering
   colour's hosts, so `setCoveringColours` records the base and `coveringFill` takes it. One
   material serves every covering of a colour (Fragments groups by colour), so per-host bases are
   impossible without splitting materials per item; hosts that disagree keep the generic wall tint.
   Splitting covering materials per host was considered and rejected as out of proportion to a
   latent, subtle tint mismatch.

## Risks / Trade-offs

- [Provisional colours may not sit well beside every palette] → single `STYLES` table plus the two
  Drawing palettes; tuning touches no geometry or spec.
- [Fine brick courses could alias at distance in the ifc style, which has no texture fade] →
  legible course dimensions (~0.15 m) rather than literal 75 mm; acceptable for a decorative pattern.
- [A future overlay consumer could reintroduce `url(#…)` fills] → the plan-rendering spec now
  requires flat wall tops, and a unit test asserts the overlay's fills are plain colours.
- [ELM-87 removes Sketch concurrently] → this change touches no sketch code, so the two do not
  conflict.

## Migration Plan

Additive optional field: no migration. Unmarked models produce byte-identical IFC and plans.
Rollback is a revert; `schema/building.schema.json` is regenerated by `npm run schema`.
