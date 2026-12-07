# Design

## Context

See `proposal.md` for why. Today `windowDivision(win, design)` in `src/shared/geometry/window.ts`
reads `design?.frame?.width ?? 0`: with no frame it returns no frame rectangles and one pane
filling the opening. The IFC writer (wall, roof and dormer windows), the round-trip expected volumes,
`dormerPartVolumes`, and both plan window symbols all call it, so they share one decision about
what frame a window has. `checkComponents` reads the frame width separately, and only for windows
that have a design.

## Goals / Non-Goals

**Goals:**

- Every window has a frame unless its design says otherwise by giving a different one.
- One place decides the width, so the IFC, the round-trip, the plan and the checks cannot disagree.

**Non-Goals:**

- A schema field for the default, a per-window override, or an opt-out for frameless glazing.
- Changing the frame's depth, colour or profile, or designs that already have a frame.
- Door frames: doors have their own leaf and frame, unchanged.

## Decisions

### D1: The default lives in `window.ts`

`window.ts` exports `DEFAULT_FRAME_WIDTH = 50` and `windowFrameWidth(design)`, returning
`design?.frame?.width ?? DEFAULT_FRAME_WIDTH`. `windowDivision` and `checkComponents` both use it.
The alternative, filling the default into the model when it is parsed or built, would put 50 mm
frames into the JSON, change every model's authored data and hide the rule from hand-written JSON.
Resolving at the point of use keeps the model as authored and makes the default apply to parsed
JSON too.

### D2: Applies to windows with no design as well

`windowDivision` already takes an optional design, so a window with none now returns the default
frame. `checkComponents` currently skips windows without a design; it now checks a design-less
window (wall, roof and dormer) against the default, so an under-100 mm window is an ERROR instead of
a pane with negative size. Doors are untouched.

### D3: No opt-out

The user chose a plain default over an opt-out, to keep the schema small. A design that wants a
different frame sets its own width. Genuinely frameless glazing becomes inexpressible; if it is
needed later, a `frame: false`-style opt-out can be added without changing this default.

## Risks / Trade-offs

- [Every existing model's window output changes] → Expected. The plan SVG snapshot, window tests and
  viewer pictures are regenerated, and the PR shows a before and after.
- [A small window under 100 mm now fails the build] → The check names the window; no current model
  has one, which `npm run build` over every model confirms.
- [A sill board sits beside a frame that is now always present] → The sill is below the opening and
  does not overlap the frame; ELM-45 is independent of this change.
- [A default frame hides an unspecified one in review] → The docs say what a window gets when its
  design has none.

## Migration

No data migration: the schema and model files are unchanged. Regenerate the plan SVG snapshot. The
change is reversible by setting the default to 0.
