# Design

## Context

See openspec/changes/archive (ELM-103, `elm-103-fade-out-terrace`) for the fade. The post-processed styles give a fading
model's materials classes `FADED_CLASS_OFFSET` (100) above the rest and read one fade line from a single uniform set
(`scene/effects/fade.ts`). The G-buffer packs `class * 4 + bits` (the blueprint's `class * 2 + bit`) in a half float, exact to 2048.

## Goals / Non-Goals

**Goals:** several fade lines at once in the ink; a way to keep the ground cut.
**Non-Goals:** other fade shapes (radial, fade-in); a fading shadow; faded picking; the blueprint's coverage approximation.

## Decisions

**Line index in the class.** A fading class is `base + 100 * (k + 1)` for line number `k` (0 to 3), so the composite finds the
line from the class (`floor(class / 100) - 1`) and reads it from a uniform array of four. The effect assigns `k` as it patches
materials, in the order lines are first seen, and reuses it for an equal line. The highest class is below 500, so a G-buffer
value stays under 2000 and exact. A fifth line takes `k = 3`. Alternatives: a second G-buffer channel (a wider target for
every picture) and dithering (speckled edges inside faces).

**`cutGround` is on the fade, not on the reference**, because it only means something for a model that fades; a
reference with no fade already cuts. Default false keeps ELM-103's behaviour. The hole does not fade, which is stated in
the docs: it is for a model whose hole matters more than a clean dissolve, or one that fades over a short distance.

## Risks / Trade-offs

- [More than four lines] → documented; one more line shares the fourth rather than failing.
- [Shader arrays indexed by a computed int] → GLSL ES 3.00 allows it; checked in the browser groups.
