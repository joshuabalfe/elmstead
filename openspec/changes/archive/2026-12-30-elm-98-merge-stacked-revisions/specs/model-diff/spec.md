## MODIFIED Requirements

### Requirement: A revision's diff is a patch

Applying a revision's diff to the model it was computed against SHALL give back the revision: each
added element is added to its storey (or to the components) with the revision's value, each
removed element is removed, and each changed element is replaced by the revision's value, all by
id. Applying the diffs of several revisions in order SHALL replace, add or remove an id as the last diff
that lists it says, except that an element two diffs change SHALL be merged field by field against the
model the diffs were computed against: a field only one diff changes takes that diff's value, and a field
two diffs change to the same value is kept. A field two diffs change differently SHALL take the later
diff's value and be reported as a clash, naming the id and the field. An element one diff changes and
another removes SHALL be removed and reported as a clash, and an element two diffs add differently SHALL
take the later diff's value and be reported as a clash.

#### Scenario: Round trip

- **WHEN** a revision's diff against its base is applied to the base
- **THEN** every element has the id and value it has in the revision, and no other element is left

#### Scenario: Nested revision

- **WHEN** a nested revision's diff against its parent is applied to the parent
- **THEN** the result is the nested revision

#### Scenario: Two revisions on different elements

- **WHEN** one revision changes `window-living` and another adds a porch, and both diffs are applied to the base in either order
- **THEN** the result has the changed window and the porch, and no clash is reported

#### Scenario: Two revisions on different fields of one element

- **WHEN** one revision changes the `end` of `wall-north` and another changes its `start`, and their diffs are applied in either order
- **THEN** the result has the wall with both new points, and no clash is reported

#### Scenario: Two revisions on one element

- **WHEN** two revisions change the `end` of `wall-north` differently and their diffs are applied in order
- **THEN** the result has the later revision's `end`, and `wall-north.end` is reported as a clash

#### Scenario: A wall and its opening

- **WHEN** one revision changes the `end` of `wall-north` and another changes `window-north`, which is in it
- **THEN** the result has both changes, and no clash is reported

#### Scenario: Changed and removed

- **WHEN** one revision moves `gate-garden` and another removes it
- **THEN** the gate is removed in either order, and `gate-garden` is reported as a clash

#### Scenario: Same result is not a clash

- **WHEN** two revisions change the `end` of `wall-north` to the same value
- **THEN** no clash is reported
