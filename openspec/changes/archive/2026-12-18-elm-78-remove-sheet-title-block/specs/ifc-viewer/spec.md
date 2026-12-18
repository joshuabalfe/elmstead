# Spec Delta

## MODIFIED Requirements

### Requirement: Two drawing styles

The viewer SHALL have two drawing styles, Drawing - Wash (`drawing-wash`) and Drawing - Shade
(`drawing-shade`), in place of the single `measured` style, six styles in all. Both SHALL draw the
same ruled drawing on the same paper, with the same line-work, overshoots, pigment pooling,
ground line, sun, Transparency and Diff behaviour, and differ only in their fills. Drawing - Wash
SHALL tint each class its own hue. Drawing - Shade SHALL fill every class in one warm grey, in steps of
lightness with no tints, SHALL tell classes apart by texture in the fill where lightness runs close
(hatching on grass and bare earth, a glint on glass, courses on walls and coverings, grain on timber, stipple on slabs and the ground), and SHALL NOT enrich the
pigment's colour. A wall covering SHALL show in both, in Shade as the grey of its own lightness. `?style=measured`
SHALL open Drawing - Wash.

#### Scenario: Shade draws a section as an architect's sheet

- **WHEN** Drawing - Shade shows a building cut at a storey
- **THEN** the tops of the cut walls, and the inside of any solid the plane opens, are solid ink, and
  their cut edges are heavier than a silhouette

#### Scenario: Shade is lit softly, with highlights

- **WHEN** the sun is on in Drawing - Shade
- **THEN** its faces are shaded with soft tone as in Drawing - Wash, with no ruled hatching of the shade, and the faces turned to the sun are lifted toward the paper's white

#### Scenario: Shade draws the sheet's furniture

- **WHEN** Drawing - Shade is shown
- **THEN** the north arrow is drawn over the picture, whether the labels are on or off, as a plain ink
  arrow with its N; no title block is drawn, and no other style shows the arrow with the labels off

#### Scenario: Wash takes a gentler version

- **WHEN** a building is cut at a storey in Drawing - Wash
- **THEN** the tops of the cut walls are a warm brown ink, the faces turned to the light are lifted toward
  the paper's white, and the fills and the pigment's pooling are as they were

#### Scenario: Both styles are listed

- **WHEN** the Style selector is opened
- **THEN** it lists Drawing - Wash and Drawing - Shade, and choosing either draws the model without reloading it

#### Scenario: The old id still works

- **WHEN** the viewer is opened with `?style=measured`
- **THEN** it opens in Drawing - Wash, and the URL then says `style=drawing-wash`

#### Scenario: Switching between them

- **WHEN** the style is switched from Drawing - Wash to Drawing - Shade and back
- **THEN** each draws its own colours, and neither is drawn in the other's
