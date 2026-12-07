# Spec Delta

## ADDED Requirements

### Requirement: Host wall changes reach their recesses

A recess whose host wall is changed SHALL be listed as changed, even when the recess's own JSON is
identical, because its position in space is measured along that wall. A recess that is added,
removed or changed SHALL be listed as such, and SHALL NOT make its wall changed on its own.

#### Scenario: Wall thickened

- **WHEN** a revision replaces `wall-end` with a thicker wall and leaves its recess alone
- **THEN** the diff lists `wall-end` and the recess as changed

#### Scenario: Recess widened

- **WHEN** a revision replaces a recess with a wider one on the same wall
- **THEN** the diff lists the recess as changed and the wall as unchanged

#### Scenario: Recess added

- **WHEN** a revision adds a recess to a wall
- **THEN** the diff lists the recess as added
