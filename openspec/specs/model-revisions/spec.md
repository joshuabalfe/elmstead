# model-revisions Specification

## Purpose

Revisions are named variants of a folder model, such as proposed extensions or alterations. Each is
written as explicit edits to the base model's geometry and constraints, and is built through the
same pipeline under its own output name.

## Requirements

### Requirement: Revisions live beside their model

A folder model's revisions SHALL live in its `revisions/` folder. A revision SHALL be either a file
`revisions/<revision>.ts` or a folder `revisions/<revision>/` with an `index.ts`, and SHALL
default-export a `BuildingModel`. A folder revision SHALL be free to contain any structure of files
and folders beneath its `index.ts`, except its own `revisions/` folder (see Nested revisions).
The revision's name SHALL be its file or folder name, in kebab-case. A single-file model SHALL have
no revisions.

#### Scenario: Single-file revision

- **WHEN** `models/elmstead/revisions/rear-extension.ts` exists
- **THEN** `rear-extension` is a revision of `elmstead`

#### Scenario: Folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/index.ts` exists, importing modules from `ground/` and `first/` beneath it
- **THEN** `rear-extension` is a revision of `elmstead`, and the modules beneath it are not revisions themselves

#### Scenario: Nested base folder

- **WHEN** `models/examples/example-cottage/revisions/porch.ts` exists
- **THEN** `porch` is a revision of `example-cottage`

#### Scenario: Name not kebab-case

- **WHEN** a command is given `models/elmstead/revisions/Rear_Extension.ts`
- **THEN** it reports an ERROR that the revision name must be kebab-case and writes nothing

### Requirement: Revision output names

A revision SHALL be built, checked and rendered by giving its path to `build`, `check`, `render` or
`all`, exactly like a model. The path SHALL be accepted as the revision file, the revision folder,
or its `index.ts`. The revision's outputs SHALL be named `<model>@<revision>`. The base model's name
and outputs SHALL NOT change because it has revisions.

#### Scenario: Building a revision

- **WHEN** `npm run build models/elmstead/revisions/rear-extension` is run on a valid folder revision
- **THEN** it writes `out/elmstead@rear-extension.building.json` and `out/elmstead@rear-extension.ifc`

#### Scenario: Base unaffected

- **WHEN** `npm run build models/elmstead` is run on a model that has revisions
- **THEN** it writes `out/elmstead.building.json` and `out/elmstead.ifc` only

#### Scenario: Rendering a revision

- **WHEN** `npm run render models/elmstead/revisions/rear-extension.ts` is run after building it
- **THEN** its plans and snapshots are written under the name `elmstead@rear-extension`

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

### Requirement: Edits fail loudly

Loading the revision SHALL fail with an ERROR naming the id when an edit:

- removes or replaces an id the model does not have;
- adds an id that already exists;
- adds to a storey that does not exist;
- replaces an element with a value the replaced element's collection does not accept.

Removing an element SHALL NOT remove what depends on it. The revision SHALL remove or re-host a
removed wall's openings, or the model checks report them.

#### Scenario: Base element renamed

- **WHEN** a revision removes `wall-rear-kitchen` and the base model renames that wall
- **THEN** loading the revision fails with an ERROR naming `wall-rear-kitchen`

#### Scenario: Duplicate id

- **WHEN** a revision adds a wall with an id the base already uses
- **THEN** loading the revision fails with an ERROR naming that id

#### Scenario: Wrong collection

- **WHEN** a revision replaces a wall with a railing of the same id
- **THEN** loading the revision fails with an ERROR naming that id

#### Scenario: Orphaned opening

- **WHEN** a revision removes a wall but not the door hosted in it
- **THEN** the model checks report the door's missing host wall as an ERROR

### Requirement: Revisions keep the base's storeys

A revision SHALL have exactly the base model's storey ids. The edits SHALL NOT add, remove or replace
storeys. A command run on a revision whose storey ids differ from its base's SHALL report an ERROR
naming each missing or extra storey, and SHALL write nothing.

#### Scenario: Storey edit

- **WHEN** a revision tries to remove or replace `storey-attic`
- **THEN** loading the revision fails with an ERROR that revisions cannot change storeys

#### Scenario: Hand-built revision with an extra storey

- **WHEN** a revision's default export has a storey its base does not
- **THEN** the command reports an ERROR naming that storey and writes nothing

### Requirement: Revisions inherit the base's constraints

A revision without its own constraints file SHALL be checked against every constraint of its
nearest ancestor with a constraints file, exactly as that ancestor is: its parent revision, then
that one's parent, up to the base model. When an inherited constraint is unmet or cannot be
measured on the revision, the ERROR SHALL say that the revision's constraints file can remove or
replace it.

#### Scenario: Untouched building

- **WHEN** a revision without a constraints file leaves every measured element alone
- **THEN** every base constraint is checked on the revision and met

#### Scenario: Broken by the revision

- **WHEN** a revision without a constraints file removes `wall-rear-kitchen`, which a base constraint measures
- **THEN** the command reports an ERROR against that constraint, naming the missing wall and the revision constraints file that could remove it, and writes nothing

#### Scenario: Parent's constraints

- **WHEN** a nested revision has no constraints file and its parent revision has one
- **THEN** the nested revision is checked against its parent's constraints, and the summary line names the parent's constraints file

#### Scenario: No constraints file in between

- **WHEN** neither a nested revision nor its parent has a constraints file
- **THEN** the nested revision is checked against the base model's constraints

### Requirement: Revision constraints file

A revision's constraints file SHALL be `revisions/<revision>.constraints.ts` for a file revision, or
`constraints.ts` in a folder revision, and SHALL default-export constraint groups. When the file
exists, its groups SHALL be the revision's constraints in place of its base's. They SHALL NOT be
checked on the base or on other revisions, except on the revision's nested revisions that inherit
them.

#### Scenario: Folder revision constraints

- **WHEN** `models/elmstead/revisions/rear-extension/constraints.ts` exists
- **THEN** building that revision checks its groups and not `models/elmstead/constraints.ts` directly

#### Scenario: Base unaffected

- **WHEN** the base model is built
- **THEN** no revision's constraints file is read

#### Scenario: Nested revision constraints

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.constraints.ts` exists
- **THEN** building `roof-terrace` checks its groups and not `rear-extension`'s directly, and building `rear-extension` does not read it

### Requirement: Revisions edit constraints explicitly

The constraint helpers SHALL offer `reviseConstraints(base, edits)`, returning new groups without
changing `base`. The edits SHALL be able to:

- remove a constraint by id, with a required note;
- replace a constraint with another of the same id, in the same group;
- add groups.

#### Scenario: Removing a demolished wall's constraint

- **WHEN** the revision constraints file removes `kitchen-rear-wall-length` with the note "rear wall demolished for the extension"
- **THEN** that constraint is not checked on the revision and is still checked on the base

#### Scenario: Proposal dimension

- **WHEN** the revision constraints file adds a group requiring the extension's inside width to be 3600 mm and the revision meets it
- **THEN** building the revision reports that constraint as met

#### Scenario: Replaced measurement

- **WHEN** the revision constraints file replaces `living-width` with a constraint of the same id and a new distance
- **THEN** the revision is checked against the new distance and the base against the old one

#### Scenario: Unknown constraint id

- **WHEN** the revision constraints file removes or replaces an id the base constraints do not have
- **THEN** loading the constraints fails with an ERROR naming that id

#### Scenario: Removal without a note

- **WHEN** a removal gives an empty note
- **THEN** loading the constraints fails with an ERROR naming that id

### Requirement: Revision constraint summary

For a revision, the commands SHALL print one summary line in the model's format, naming the
constraints file that supplied the groups. When that file is the revision's own, the line SHALL add
how many base constraints it removed, replaced and added. `out/<model>@<revision>.constraints.json`
SHALL list the constraints checked on the revision.

#### Scenario: Inherited

- **WHEN** a revision has no constraints file and all 32 base constraints are met
- **THEN** the command prints `constr  models/elmstead/constraints.ts: 32 of 32 met`

#### Scenario: Revised

- **WHEN** the revision's constraints file removes 2 base constraints, replaces 1 and adds 3, and all 33 are met
- **THEN** the command prints `constr  models/elmstead/revisions/rear-extension/constraints.ts: 33 of 33 met (2 removed, 1 replaced, 3 added)`

### Requirement: Revisions can furnish a storey

`addTo` SHALL accept a `furnishings` collection, and `remove` and `replace` SHALL work on a
furnishing by id like any other element. A furnishing SHALL be replaced only by a furnishing.

#### Scenario: Furnish a storey in a revision

- **WHEN** a revision adds `{ furnishings: [bed, wardrobeShelf] }` to `storey-first`
- **THEN** both furnishings are in that storey's `furnishings` and the base model has none of them

#### Scenario: Replace a furnishing

- **WHEN** a revision replaces `sofa-living` with a furnishing of the same id and a different position
- **THEN** the revision's `sofa-living` is at the new position, in the same place in the list

#### Scenario: Remove a furnishing

- **WHEN** a revision removes `table-kitchen`
- **THEN** the revision has no element with that id and the base model still has it

#### Scenario: Wrong collection

- **WHEN** a revision replaces a furnishing with a railing of the same id
- **THEN** loading the revision fails with an ERROR naming that id

### Requirement: Nested revisions

A folder revision's `revisions/` folder SHALL hold its nested revisions, laid out and named as a
model's revisions are. The folder revision SHALL be their parent. Nesting SHALL work at any depth.
A file revision SHALL have no nested revisions.

#### Scenario: Revision of a folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` exists
- **THEN** `roof-terrace` is a nested revision whose parent is the `rear-extension` revision of `elmstead`

#### Scenario: Nested folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace/index.ts` exists
- **THEN** `roof-terrace` is a nested revision of `rear-extension`, and may itself have nested revisions

#### Scenario: Helpers beside a nested revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/shared/` holds helpers and no `index.ts`
- **THEN** it is not a revision, as a helper folder under a model's `revisions/` is not

### Requirement: Nested revision output names

A nested revision SHALL be built, checked and rendered by giving its path to a command, as a
revision is. Its outputs SHALL be named by its model and every revision from the top down, joined by
`@`. Every revision name in that path SHALL be kebab-case. Building a revision SHALL NOT change its
parent's outputs, nor the parent's its nested revisions' outputs.

#### Scenario: Building a nested revision

- **WHEN** `npm run build models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` is run on a valid nested revision
- **THEN** it writes `out/elmstead@rear-extension@roof-terrace.building.json` and `out/elmstead@rear-extension@roof-terrace.ifc`, and leaves `out/elmstead@rear-extension.*` untouched

#### Scenario: Parent unaffected

- **WHEN** `npm run build models/elmstead/revisions/rear-extension` is run on a folder revision that has nested revisions
- **THEN** it writes `out/elmstead@rear-extension.building.json` and `out/elmstead@rear-extension.ifc` only

#### Scenario: Parent name not kebab-case

- **WHEN** a command is given `models/elmstead/revisions/Rear_Extension/revisions/roof-terrace.ts`
- **THEN** it reports an ERROR that the revision name `Rear_Extension` must be kebab-case and writes nothing

### Requirement: A nested revision's base is its parent

For a nested revision, "its base" in every revision requirement SHALL mean its parent revision.
Loading it SHALL load and validate its parent as its base, and the parent's own base in turn. When
an ancestor fails to load, the command SHALL report that ancestor's issues and an ERROR that the
revision's base did not validate, and SHALL write nothing.

#### Scenario: Storeys kept from the parent

- **WHEN** a nested revision's default export has a storey its parent does not
- **THEN** the command reports an ERROR naming that storey and writes nothing

#### Scenario: Edits on the parent

- **WHEN** a nested file revision imports its parent from `../index.js`, or a nested folder revision from `../../index.js`, and removes an element the parent added
- **THEN** the nested revision builds without that element, and the parent still has it

#### Scenario: Parent changes under it

- **WHEN** a nested revision replaces an element its parent added, and the parent then stops adding it
- **THEN** loading the nested revision fails with an ERROR naming that element's id

#### Scenario: Broken parent

- **WHEN** a nested revision's parent no longer validates
- **THEN** the command reports the parent's issues and an ERROR that the revision's base did not validate, and writes nothing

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
