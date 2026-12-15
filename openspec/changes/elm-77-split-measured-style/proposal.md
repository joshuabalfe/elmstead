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
- Drawing - Shade is drawn as an architect's sheet: what a section cuts (the inside of a solid the
  storey plane opens, and the tops of the top shown storey's walls) is solid ink, and a cut edge is
  drawn heavier; there is no
  pigment pooling, only flat tone and a clean edge; the pen runs more evenly; and a title block and the
  north arrow are drawn over the picture. It stays a hand's
  and not a machine's: a pen that still swells and drifts a little, white strokes whose lines are a little
  off their place and broken here and there, poché whose ink pools and thins, and hand lettering with a
  border ruled one line at a time. Contrast comes from highlights, not from changing the fills: faces turned
  to the light are lifted toward the paper's white and crossed by loose white strokes, glass is glinted
  white, and the poché has a few flecks of paper.
- Both styles are built from one effect and a palette each. Each palette's id keys its shader
  programs, so switching between them never reuses the other's compiled program, and the pigment's
  extra colour is set by the palette (near zero in Shade).
- Drawing - Wash takes a gentler version of what Shade learned: poché in a warm brown (not near black), highlights
  a little lighter (none on the ground, grass or soil), softer sun shading, a pen that drifts a little, and fine
  courses, grain and a glass glint in its fills. Its colours and pigment pooling are unchanged.
- Everything that was true of `measured` (coverings shown, ground line, sun, Transparency, Diff) is
  true of both.
- Not in this change: a colour toggle on one style, or a third palette.
