## ADDED Requirements

### Requirement: Roof window helper

`roofWindow(id, plane, { alongEaves, upSlope }, component, { width, height }, { name? })` SHALL make
a roof window on `plane`, its `roofPlaneId` the plane's id and its `componentId` the component's id
when one is given. It SHALL compute no heights or plan positions.

#### Scenario: Velux-style window

- **WHEN** `roofWindow("roof-window-bathroom", rearPlane, { alongEaves: mm(1200), upSlope: mm(600) }, velux, { width: mm(780), height: mm(980) })` is called
- **THEN** it returns `{ kind: "roofWindow", id: "roof-window-bathroom", roofPlaneId: rearPlane.id, componentId: velux.id, offsetAlongEaves: 1200, offsetUpSlope: 600, width: 780, height: 980 }`

#### Scenario: Without a design

- **WHEN** `roofWindow` is called with `undefined` for the component
- **THEN** the roof window has no `componentId` field
