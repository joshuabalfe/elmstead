# Design

## Context

See [proposal.md](proposal.md) for motivation. Today a door component is a design (frame, glazing)
shared by openings, and every door leaf is styled from two global presentation entries:
`STYLES.door` (wood brown) for framing and `STYLES.doorPanel` (darker brown) for recessed panels.
The viewer recognises a material by nearest match against `STYLES` within 0.02 in linear RGB
(`styleOf`), and the blueprint style keys a fill per entry. The plan draws doors as ink lines and
uses no door colour.

## Goals / Non-Goals

**Goals:**

- A door design can declare `material: "wood" | "pvc"`, and the IFC and viewer show the difference.
- Wood doors, including every door whose design omits the field, render byte-for-byte as today.
- The new colours are recognisable by `styleOf` everywhere the viewer matches materials.

**Non-Goals:**

- Window components and roof windows: they keep their current colours.
- Semantic IFC materials (`IfcMaterial` / `IfcRelAssociatesMaterial`) or property sets about
  construction. The field selects presentation, like a slab's `material`.
- Any plan-drawing change, any geometry, volume or check change.
- Arbitrary per-door colours: the palette stays a closed, semantic set.

## Decisions

**`material` lives on the door component, not the opening.** A door's construction is part of its
design, shared by every opening that uses it, exactly like `frame` and `glazing`. A per-opening
override would let two instances of one `IfcDoorType` differ without a design difference and would
add a field to every door row for a property that does not vary by size or position.

**An enum, not a free colour.** `material: "wood" | "pvc"` mirrors the slab's `material` enum. A
free colour would bypass `STYLES`, so `styleOf` could not name it and the blueprint would draw it
as `other`; a named palette entry (`style: "doorPvc"`) would put presentation vocabulary into the
building model. The enum keeps the model semantic and the palette in one place.

**Two new entries, appended to `STYLES`.** A recessed panel is a darker shade of its leaf so it
reads as set back; a PVC door needs both. `doorPvc` is a neutral off-white, sRGB
`[0.93, 0.93, 0.92]` (linear ≈ 0.848, 0.848, 0.828); `doorPvcPanel` is sRGB
`[0.86, 0.86, 0.85]` (linear ≈ 0.711, 0.711, 0.692). Their nearest neighbours in linear RGB are
sill at 0.109, terrain at 0.162 and wall at 0.163 for `doorPvc`, and terrain at 0.078 and wall at
0.112 for `doorPvcPanel`; they are 0.237 apart from each other. Every distance is far above the
0.02 match tolerance, so `styleOf` cannot confuse either with a frame, sill, terrain or wall. They
are appended because the blueprint numbers material classes by table index, so existing classes
keep their numbers, as when `paving` was added.

**One material-to-styles map in the IFC writer.** `DOOR_MATERIAL_STYLES` maps each material to the
framing and panel `StyleName`s: wood → `door`/`doorPanel`, pvc → `doorPvc`/`doorPvcPanel`, with an
omitted field read as wood. The `door()` writer looks the pair up once and passes the names to
`piece()`, replacing the three hard-coded `"door"`/`"doorPanel"` arguments. This mirrors
`SLAB_STYLES`, keeps the choice in one line, and makes the `Record<...>` type force colours for any
material added later. Glazing panes (`glazing`) and the opening's frame (`frame`) do not change:
they are the same whatever the leaf is made of.

**The blueprint's hidden-line set gains both kinds.** `BEHIND` in `blueprint.ts` lists the classes
the Transparency pass draws as dashed hidden lines. It is a hand-written list, not a compiler-checked
record, so both new kinds join it and a test pins the list; otherwise a PVC door would silently lose
the hidden lines a wooden one gets.

**The plan and the checks are untouched.** Door symbols are drawn in ink, so the plan has no door
colour to change; piece thicknesses and areas are unchanged, so round-trip volumes and every model
check stay as they are. No new check is needed: the enum is validated by the schema and cannot make
geometry invalid.

**Elmstead's three basement external designs get `material: "pvc"`.** `basementFrontDoor`,
`glazedBackDoor` and `patioDoor` are the PVC doors; the ground-floor front door and the internal
doors omit the field and stay wood. Because wood is the default, only those three lines change in
the model, and the IFC and 3D pictures change only where those doors appear.

## Risks / Trade-offs

- **A PVC leaf is close to the white opening frame and sills** → the nearest neighbour is 0.109 in
  linear RGB, well over the 0.02 tolerance, and a real uPVC door beside a white frame is expected
  to read as one white family.
- **A PVC-panelled door is not in Elmstead** (its PVC doors are glazed) → the panel colour is
  exercised by a test fixture with a PVC internal door, so it cannot rot unnoticed.
- **Elmstead's IFC and 3D snapshots change** → regenerate with `npm run all` and put before/after
  pictures in the PR; the plan PNG should be unchanged and is worth checking.
- **The blueprint could draw an unknown material as `other`** → the new fills are entries in the
  compiler-checked `FILLS` record, so leaving one out fails the build.

## Migration Plan

None: `material` is optional, omitting it keeps `wood`, and existing files validate unchanged.
Roll back by removing the enum value and the presentation entries.
