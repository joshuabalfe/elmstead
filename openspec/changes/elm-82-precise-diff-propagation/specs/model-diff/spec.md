# Spec Delta

## MODIFIED Requirements

### Requirement: Host wall changes reach their openings

An opening whose host wall is changed SHALL be listed as changed, even when the opening's own JSON
is identical, because its position in space is measured along that wall. A wall whose only change is
its end moving along the wall's own line SHALL NOT make its openings changed, because an opening is
measured from the wall's start and does not move.

#### Scenario: Wall start moved

- **WHEN** a revision replaces `wall-north` with a wall whose start is 500 mm further west, and leaves `window-kitchen` on it alone
- **THEN** the diff lists `wall-north` and `window-kitchen` as changed

#### Scenario: Wall removed

- **WHEN** a revision removes a wall and re-hosts its door on a new wall
- **THEN** the diff lists the wall as removed, the new wall as added and the door as changed

#### Scenario: Wall lengthened

- **WHEN** a revision replaces `wall-rear` with the same wall extended 1 m further along its own line, and leaves `window-bedroom` on it alone
- **THEN** the diff lists `wall-rear` as changed and does not list `window-bedroom`

#### Scenario: Wall shortened

- **WHEN** a revision replaces `wall-rear` with the same wall ending 1 m sooner along its own line, and leaves `window-bedroom` on it alone
- **THEN** the diff lists `wall-rear` as changed and does not list `window-bedroom`

#### Scenario: Wall end turned

- **WHEN** a revision moves a wall's end off the wall's line, and leaves its window alone
- **THEN** the diff lists the wall and the window as changed

#### Scenario: Wall lengthened and thickened

- **WHEN** a revision extends a wall and also thickens it, and leaves its window alone
- **THEN** the diff lists the wall and the window as changed

### Requirement: Host wall changes reach their recesses

A recess whose host wall is changed SHALL be listed as changed, even when the recess's own JSON is
identical, because its position in space is measured along that wall, except when the wall's only
change is its end moving along its own line. A recess that is added,
removed or changed SHALL be listed as such, and SHALL also make its wall changed, because the wall's
body is what changes and the viewer can paint only that.

#### Scenario: Wall thickened

- **WHEN** a revision replaces `wall-end` with a thicker wall and leaves its recess alone
- **THEN** the diff lists `wall-end` and the recess as changed

#### Scenario: Wall lengthened

- **WHEN** a revision extends `wall-end` along its own line and leaves its recess alone
- **THEN** the diff lists `wall-end` as changed and does not list the recess

#### Scenario: Recess widened

- **WHEN** a revision replaces a recess with a wider one on the same wall
- **THEN** the diff lists the recess and the wall as changed

#### Scenario: Recess added

- **WHEN** a revision adds a recess to a wall
- **THEN** the diff lists the recess as added and the wall as changed

### Requirement: Roof changes reach their roof windows

A roof window whose host plane is added or changed SHALL be listed as changed, even when the roof
window's own JSON is identical, because its position in space is measured on that plane. A change to
another plane of the same roof SHALL NOT make it changed. A roof window whose component changed SHALL
be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window sits on, and leaves the roof
  window alone
- **THEN** the diff lists the roof and the roof window as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision changes one plane of a roof and leaves a roof window on another of its planes alone
- **THEN** the diff lists the roof as changed and does not list the roof window

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window on an unchanged roof is not listed

### Requirement: Roof changes reach their dormers

A dormer whose host plane is added or changed SHALL be listed as changed, even when the dormer's own
JSON is identical, because it is placed on that plane. A change to another plane of the same roof
SHALL NOT make it changed. A dormer whose window component changed
SHALL be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof and the dormer as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision cuts back the rear plane of a roof and leaves a dormer on its front plane alone
- **THEN** the diff lists the roof as changed and does not list the dormer

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a dormer on an unchanged roof is not listed

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed
