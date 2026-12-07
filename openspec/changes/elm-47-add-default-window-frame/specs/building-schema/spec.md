## ADDED Requirements

### Requirement: Default window frame

A window, roof window or dormer window SHALL have a 50 mm frame, the same width all round, when its
design does not specify a `frame`: either the window has no `componentId`, or its component has no
`frame`. A design's own `frame` SHALL always be used instead. The default SHALL lie inside the
window's width and height as a design's frame does. The schema SHALL NOT change, and a window SHALL
NOT be able to opt out.

#### Scenario: Window with no component

- **WHEN** a window has no `componentId`
- **THEN** it divides into a 50 mm frame around a single pane

#### Scenario: Component with no frame

- **WHEN** a window's component has glazing bars but no `frame`
- **THEN** the window has a 50 mm frame, and the bars divide what is inside it

#### Scenario: Component with a frame

- **WHEN** a window's component has a 100 mm frame
- **THEN** the window has a 100 mm frame and no default
