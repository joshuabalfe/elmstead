# Spec Delta

## ADDED Requirements

### Requirement: Dormer helper

`dormer(id, plane, { alongEaves, upSlope }, { width, depth, frontHeight, wallThickness,
roofThickness }, roof, window, { name? })` SHALL make a dormer on `plane`, its `roofPlaneId` the
plane's id. It SHALL record the roof's `kind` and `pitch`, and the window's `width`, `height`,
`sillHeight` and the component's id when one is given. It SHALL compute no heights, parts or plan
positions, and SHALL omit every option that is not given.

#### Scenario: Shed dormer

- **WHEN** `dormer("dormer-attic", rear, { alongEaves: mm(1200), upSlope: mm(800) }, { width: mm(1500), depth: mm(1600), frontHeight: mm(1200), wallThickness: mm(100), roofThickness: mm(150) }, { kind: "shed", pitch: deg(15) }, { width: mm(900), height: mm(1000), sillHeight: mm(300), component: casement })` is called
- **THEN** it returns a dormer with those values, `roofPlaneId` `rear.id` and `componentId`
  `casement.id`

#### Scenario: Gabled dormer

- **WHEN** `dormer` is called with `roof: { kind: "gabled", pitch: deg(40) }`
- **THEN** the stored roof has that kind and pitch

#### Scenario: Without a design

- **WHEN** `dormer` is called with `undefined` for the window's component
- **THEN** the dormer's window has no `componentId` field

#### Scenario: Without a name

- **WHEN** `dormer` is called with no name option
- **THEN** the returned dormer has no `name` field
