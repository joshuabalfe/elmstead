# Proposal

## Why

The `measured` style is one coloured, hand-washed drawing. A second, muted version of the same
drawing lets a model be read for its form without its colours, and the two read as a pair.

## What Changes

- The `measured` style is renamed **Drawing - Wash** (id `drawing-wash`). `?style=measured` still
  opens it, so old URLs and snapshots keep working.
- A new style **Drawing - Shade** (id `drawing-shade`) draws the same drawing in one warm grey, told apart by tone and texture:
  paper, ink, line weights, overshoots, pigment pooling and the ground line are the same; the fills
  are steps of one warm grey with no tints, classes are separated by hatching (grass, bare earth,
  glass, covering courses) where lightness runs close, a wall covering takes the grey of its own
  lightness, and Diff keeps its colours.
- Both styles are built from one effect and a palette each. Each palette's id keys its shader
  programs, so switching between them never reuses the other's compiled program, and the pigment's
  extra colour is set by the palette (near zero in Shade).
- Everything that was true of `measured` (coverings shown, ground line, sun, Transparency, Diff) is
  true of both.
- Not in this change: a colour toggle on one style, or a third palette.
