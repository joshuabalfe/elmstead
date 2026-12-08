## MODIFIED Requirements

### Requirement: Revisions are edits on the base

The authoring helpers SHALL offer `revise(base, edits)`. It SHALL return a new `BuildingModel` and
SHALL NOT change `base`. The edits SHALL be able to:

- remove elements or components by id;
- replace an element or component with another of the same id, in the same place;
- update an element or component by id, from the element as it is when the edit is applied;
- add elements to a named storey under an explicitly named collection;
- add components.

Edits SHALL be applied in the order given.

#### Scenario: Remove

- **WHEN** a revision removes `wall-rear-kitchen`
- **THEN** the revision has no element with that id and the base model still has it

#### Scenario: Replace

- **WHEN** a revision replaces `wall-east` with a longer wall of the same id
- **THEN** the revision's `wall-east` is the longer wall, on the same storey and in the same position in the walls list

#### Scenario: Update

- **WHEN** a revision updates `room-bed2` with a function that renames the room it is given
- **THEN** the revision's `room-bed2` has the new name and the rest of the room as the base has it, in the same place

#### Scenario: Add to a storey

- **WHEN** a revision adds `{ walls: [wallExtNorth], openings: [doorExt] }` to `storey-ground`
- **THEN** the wall is in the ground storey's walls and the door in its openings

#### Scenario: Add a component

- **WHEN** a revision adds a new window component and a window that uses it
- **THEN** the revision builds and the window's component resolves

## ADDED Requirements

### Requirement: Update edits fail loudly

An update SHALL fail with an ERROR naming the id, as a replacement does, when the id is not in the
model, when its function returns a value the element's collection does not accept, or when the value
it returns has a different id. An error thrown by its function SHALL fail it with an ERROR naming
the id, unless it is a failed lookup's, which names the id it looked for; and so SHALL a function
that returns a promise. The function SHALL get a copy, so changing it in place SHALL NOT change the
model being revised.

#### Scenario: Unknown id

- **WHEN** a revision updates `wall-rear-kitchen` and the base has no such element
- **THEN** loading the revision fails with an ERROR naming `wall-rear-kitchen`

#### Scenario: Changed id

- **WHEN** an update's function returns the wall with another id
- **THEN** loading the revision fails with an ERROR naming the updated id

#### Scenario: Not a valid element

- **WHEN** an update's function returns a wall with a negative thickness
- **THEN** loading the revision fails with an ERROR naming that id

#### Scenario: The function throws

- **WHEN** an update's function for `wall-north` throws a TypeError
- **THEN** loading the revision fails with an ERROR naming `wall-north`, with where in the file it was thrown

#### Scenario: An async function

- **WHEN** an update's function is `async`
- **THEN** loading the revision fails with an ERROR naming the id, saying the function returned a promise

### Requirement: A nested update sees its parent

In a nested revision, an update's function SHALL get the element as the parent revision has it,
with the parent's edits applied, not as the model the parent revises has it.

#### Scenario: Parent renamed the room

- **WHEN** a parent revision renames `room-bathroom` to Study, and its nested revision updates `room-bathroom` to change its outline
- **THEN** the nested revision's `room-bathroom` is called Study and has the new outline

### Requirement: Typed lookups in revisions

The authoring helpers SHALL offer lookups that find a storey, or an element of a given kind, by id
in a model: walls, rooms, slabs, openings, doors, windows and furnishings. Each SHALL report an
ERROR naming the id when the model has no element of that kind with that id.

#### Scenario: Door found

- **WHEN** a revision looks up the door `door-bedroom` in its base
- **THEN** it gets that door, typed as a door

#### Scenario: Wrong kind

- **WHEN** a revision looks up `window-living` as a door
- **THEN** it fails with an ERROR naming `window-living`

#### Scenario: Missing id

- **WHEN** a revision looks up the wall `wall-gone` and its base has no wall with that id
- **THEN** it fails with an ERROR naming `wall-gone`
