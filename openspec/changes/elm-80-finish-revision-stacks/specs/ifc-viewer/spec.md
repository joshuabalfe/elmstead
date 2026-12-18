## ADDED Requirements

### Requirement: Tools follow the stack

Hover identification, the measure tool, storey motion and the sun's shadow casters SHALL use every
applied layer, so each agrees with what is drawn. The constraint labels SHALL be those of the last
applied revision, or of Existing at step 0.

#### Scenario: Hover on a layered element

- **WHEN** `rear-extension` is applied and the pointer is over its added room's wall
- **THEN** the hover label names that wall

#### Scenario: Measure across layers

- **WHEN** two revisions are applied and the user measures from an element of one to an element of the other
- **THEN** the distance is between those elements as drawn

#### Scenario: Constraints of the last revision

- **WHEN** two revisions are applied and the last has no constraints of its own
- **THEN** no constraint labels are drawn

#### Scenario: Sun on a stack

- **WHEN** the sun is on and an applied revision adds a wall
- **THEN** the wall casts a shadow

### Requirement: A stack needs Existing built

When Existing is not built the viewer SHALL show one revision whole, as it did before stacking: the
revision rows act as radio buttons, nothing is stepped, and the status line says to build the base.

#### Scenario: Only revisions built

- **WHEN** `out/` holds `elmstead@a` and `elmstead@b` but no `elmstead.ifc`, and `a` is shown
- **THEN** checking `b` shows `b` alone and unchecks `a`, and the status line says to build `elmstead`
