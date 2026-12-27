## ADDED Requirements

### Requirement: Door leaf position in the IFC

A door's `IfcDoor` SHALL be placed across its wall at the middle of the wall's thickness, unless the
door sets `leafAt`. Then it SHALL be placed so that its 70 mm deep body's face is `setback` back
from the named face. The door's opening SHALL still cut the wall's full thickness.

#### Scenario: A shutter behind the opening

- **WHEN** a rolling door in a 450 mm wall sets `leafAt: { face: "left" }`
- **THEN** its `IfcDoor` is placed 35 mm inside the wall's left face, and the opening cuts all
  450 mm

#### Scenario: No leaf position

- **WHEN** a door has no `leafAt`
- **THEN** its `IfcDoor` is placed at the middle of its wall, as before
