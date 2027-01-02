# Design

## Context

Elmstead refers to Nos 2 to 5 (`models/elmstead/context/`) as grey context, each placed one frontage
(`houseDepth`, 7425 mm) further along +y; No 2 starts at y = 8425 (`coreD`), so No 6 would start at 38125. The
viewer greys a context model by highlighting its items with one material per tone (`CONTEXT_MATERIAL_PREFIX`) at
a fixed `CONTEXT_OPACITY` (0.6) (`scene/context-models.ts`), and already patches those materials' shaders for
sun shadows (`contextShadowPatch` in `scene/style.ts`). The plan draws context only inside a 2000 mm band round
the building (`CONTEXT_BAND`), so the far houses never reach it. The ground has a hole for each context
model's footprint (`groundFootprint`, `placedGround`). See proposal.md for why.

## Goals / Non-Goals

**Goals:**

- A terrace that visibly continues past No 5 and dissolves smoothly, over one full frontage, with no hard edge.
- The fade is a property of how a model is placed, so it works for any context model and any direction.

**Non-Goals:**

- The plan drawing, the IFC of any model, checks, constraints, diff and revisions.
- Picking: a fading house can still be hovered where it is nearly gone.
- A fade for the building itself, or a fade driven by anything but distance along a line.

## Decisions

**The fade is on the reference, as `fade: { from, to }`, two plan points in the referencing model's plan.**
The direction of a terrace depends on where the model is placed, so the placement is the right owner, not the
model. Two points in the same coordinates as `at` need no axis or rotation rule and handle any direction. Full
context opacity at the projection onto the line at `from`, none at `to`, eased with a smoothstep so both ends
meet their surroundings without a visible kink. Alternatives: an `axis` of `x`/`y` in the model's own frame (more
rules, no gain); a fade on the model itself (breaks as soon as it is placed another way); slicing the placeholder
into pieces of falling opacity (bands, and bloats the IFC).

**The viewer does it in the shader, by patching the context materials.** A patch beside `contextShadowPatch`
passes the fragment's world position, multiplies the alpha by the eased factor and discards below a small
threshold. The line and span are uniforms set when the reference is attached (`attach` in
`scene/context-models.ts`), so a model referenced twice by different models gets its own. Materials are already
per tone and per loaded model. Alternatives: a screen-space fade in post (moves with the camera, wrong), and a
fade by changing the material's opacity (one value per material, so no gradient).

**It works in every style, and the post-processed styles need more than an alpha fade.** The Drawing styles and
`blueprint` draw their ink in a post pass, from a G-buffer of normal, depth and class that a second render with an
override material writes (`scene/effects/measured-pass.ts`, `blueprint-pass.ts`). That render is not blended, and it
skips a whole material only when its opacity is under `GONE_OPACITY` (0.1). A fade on the fill's alpha therefore
leaves the ink lines at full strength all the way to the far end, which is a hard edge. The fade has to reach the
G-buffer: the override material carries the same fade factor (a channel in the G-buffer, or dithered coverage) and
the composite scales line weight and fill by it. This is the largest piece of the work, so it is tried first on a
throwaway spike in the Wash style (task 2.2) before the rest is built on it.

**The fade factor is set per draw, not per material.** The viewer's context materials are created by Fragments by
their `customId` (one per tone), and it is not established that two loaded context models do not share one. Uniforms
on a shared material cannot differ per reference, so the fade line is written to the material's uniforms from the
model's `onBeforeRender`, as the draws are sequential. If the materials turn out to be per model, a plain uniform
set in `attach` is enough.

**A fading model leaves the ground whole and casts a fading shadow.** A ground hole is a rectangle in the ground;
at the far end it would stand in the open with nothing over it. The placeholder has no basement, so there is nothing
for a hole to show. It still casts a sun shadow: the caster-fade map and the projected ground-shadow pass thin it
along the fade line (the lesser of the caster's and ground point's remaining fade, with the early cut-off), so the
shadow fades out with the house and no full-strength shadow stands where it has gone. The shadow the house receives
is darkened by the existing context shadow patch by a factor chosen for a 0.6-opaque face; on a fading surface
the factor scales with the remaining fade, so a shadow falling on the fading house keeps about the weight it has
on a solid context model while the house is visible and goes out with it.

**The plan ignores `fade`.** The far houses are outside the 2000 mm band, and a model that stands inside it keeps
drawing as it does now: the fade is a presentation of the distant street, not of the building's plan.

**The placeholder is `models/elmstead/context/06-next-house`, a massing**, not a copy of No 5. Its outline,
eaves, ridge and roof pitch are the terrace's (`terrace/shell.ts` is reused where it fits), with no openings, so
it reads as "another house" without inventing detail. It stands on the street level, so no gap shows under it
as it fades. The pavement (`context/pavement`) is extended along the same frontage and gets the same fade. The street behind carries on the same way: Culver Park house 6 is house 5 again on the next terrace plot (`terracePlot(6)` is exactly No 6's frontage, so it shares the fade line), and its pavement is carried on in `06-pavement` too.

## Risks / Trade-offs

- [Ink lines in the Drawing and blueprint styles do not follow a fill's alpha, so the far end keeps a full-strength
  outline] → the fade is carried into the G-buffer pass (see Decisions) and a spike proves it before the rest is
  built; if it cannot be made smooth, the fallback is to fade the ink by dithered coverage, and to say so in the PR.
- [Growing the ground] → the ground is sized to cover every context model's extent
  (`groundSurface`), so the placeholder and the pavement make Elmstead's ground slab larger. That is expected and is
  the only IFC change; the tasks say so and check it.
- [A translucent house is two-sided, so its faces overlap and the fade could compound] → the factor is applied per
  fragment on the same alpha the existing coverage maths already assumes (`CONTEXT_COVERAGE`); verify by looking at
  the near end beside No 5, where the two must match.
- [Transparency sorting in three.js can flicker where translucent faces cross] → the context materials are already
  translucent; check it does not get worse at the fade, and keep `depthWrite` as it is.
- [A fade is drawn in the viewer only, so a snapshot taken with another renderer would not show it] → snapshots are
  taken from the viewer in headless Chromium, so they match.
- [The placeholder's massing is a guess at No 6] → say so in its header comment, as the other context houses do.
