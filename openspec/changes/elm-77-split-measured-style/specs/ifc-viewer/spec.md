# Spec Delta

## ADDED Requirements

### Requirement: Two drawing styles

The viewer SHALL have two drawing styles, Drawing - Wash (`drawing-wash`) and Drawing - Shade
(`drawing-shade`), in place of the single `measured` style, six styles in all. Both SHALL draw the
same ruled drawing on the same paper, with the same line-work, overshoots, pigment pooling,
ground line, sun, Transparency and Diff behaviour, and differ only in their fills. Drawing - Wash
SHALL tint each class its own hue. Drawing - Shade SHALL fill every class in one warm grey-brown, apart
from glazing, sanitary ware and drainage, which may keep a faint cool tint, and SHALL NOT enrich the
pigment's colour. A wall covering SHALL show in both, in Shade more faintly than in Wash. `?style=measured`
SHALL open Drawing - Wash.

#### Scenario: Both styles are listed

- **WHEN** the Style selector is opened
- **THEN** it lists Drawing - Wash and Drawing - Shade, and choosing either draws the model without reloading it

#### Scenario: The old id still works

- **WHEN** the viewer is opened with `?style=measured`
- **THEN** it opens in Drawing - Wash, and the URL then says `style=drawing-wash`

#### Scenario: Switching between them

- **WHEN** the style is switched from Drawing - Wash to Drawing - Shade and back
- **THEN** each draws its own colours, and neither is drawn in the other's
