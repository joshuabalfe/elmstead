# model-diff Specification

## Purpose

Compares a revision with its base model element by element, using their shared ids, so the pipeline
and the viewer can say exactly what a proposal adds, removes and changes.

## Requirements

### Requirement: Elements are matched by id

The diff SHALL match a revision's elements with its base model's by id. The compared kinds SHALL be
every element kind the id walk names on a storey, plus storeys and components, taken from the
element-kind table rather than a separate list. A stair SHALL be compared as a whole, including its
segments.

#### Scenario: Same id in both

- **WHEN** the base and the revision both have `wall-west`
- **THEN** the diff compares the two `wall-west` elements with each other

#### Scenario: Renamed element

- **WHEN** a revision removes `window-rear` and adds an identical window as `window-rear-new`
- **THEN** the diff reports `window-rear` as removed and `window-rear-new` as added

#### Scenario: Every storey kind is compared

- **WHEN** a revision changes one element of every storey kind — a wall, a door, a window, a slab, a room, a stair and a railing
- **THEN** the diff lists each of them as changed, with no kind skipped

### Requirement: Added, removed and changed

An id only in the revision SHALL be added, and an id only in the base SHALL be removed. An id in
both SHALL be changed when the two elements' JSON differs, or when the element is on a different
storey. Otherwise it SHALL be unchanged. Unchanged elements SHALL NOT be listed.

#### Scenario: Added wall

- **WHEN** a revision adds `wall-ext-north` to the ground storey
- **THEN** the diff lists `wall-ext-north` as added, on `storey-ground`

#### Scenario: Removed wall

- **WHEN** a revision removes `wall-rear-kitchen`
- **THEN** the diff lists `wall-rear-kitchen` as removed, on the base storey it was on

#### Scenario: Lengthened wall

- **WHEN** a revision replaces `wall-east` with a longer wall of the same id
- **THEN** the diff lists `wall-east` as changed

#### Scenario: Revision with no edits

- **WHEN** a revision makes no edits to its base
- **THEN** the diff lists nothing as added, removed or changed

### Requirement: Component changes reach their openings

An opening whose component changed SHALL be listed as changed, even when the opening's own JSON
is identical. The component SHALL be listed as changed too.

#### Scenario: New glazing design

- **WHEN** a revision replaces the `front-window` component with a different design and leaves the windows that use it alone
- **THEN** the diff lists `front-window` and every opening using it as changed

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

### Requirement: Storeys compare their own fields

A revision has its base's storeys (ELM-15), so storeys SHALL never be added or removed. A storey
SHALL be changed only when its own fields, such as its name or elevation, differ. A change to an
element on a storey SHALL NOT make the storey itself changed.

#### Scenario: Edit on a storey

- **WHEN** a revision adds a wall to `storey-ground` and changes nothing else about the storey
- **THEN** the diff lists the wall as added and does not list `storey-ground`

#### Scenario: Hand-built revision with a raised storey

- **WHEN** a revision's default export keeps every storey id but raises one storey's elevation
- **THEN** the diff lists that storey as changed

### Requirement: Diff file

When `build` writes a revision's outputs, it SHALL also write `out/<model>@<revision>.diff.json`.
The file SHALL name the base and the revision, and list the added, removed and changed elements
with each one's id, kind and storey. It SHALL be formatted like the building JSON and be
byte-identical across builds of the same models. It SHALL NOT be written for a base model, or when
the build writes nothing.

#### Scenario: Revision build

- **WHEN** `npm run build models/elmstead/revisions/rear-extension.ts` succeeds
- **THEN** `out/elmstead@rear-extension.diff.json` lists the revision's added, removed and changed elements

#### Scenario: Folder revision

- **WHEN** `npm run build models/examples/example-cottage/revisions/rear-extension` succeeds on a folder revision
- **THEN** `out/example-cottage@rear-extension.diff.json` is written

#### Scenario: Base build

- **WHEN** `npm run build models/elmstead` succeeds
- **THEN** no diff file is written

#### Scenario: Deterministic

- **WHEN** the same revision is built twice without edits
- **THEN** the two diff files are byte-identical

#### Scenario: Failed build

- **WHEN** a revision's build stops on an ERROR
- **THEN** no diff file is written or changed

### Requirement: Diff summary

`build`, `check` and `all` on a revision SHALL print one line giving the counts:
`diff    <model>@<revision>: <a> added, <c> changed, <r> removed`. The diff SHALL NOT produce ERRORs
or WARNINGs, and SHALL NOT change the exit status.

#### Scenario: Summary line

- **WHEN** `check` runs on a revision that adds 7 elements, changes 3 and removes 2
- **THEN** it prints `diff    elmstead@rear-extension: 7 added, 3 changed, 2 removed`

### Requirement: Furnishings are compared

The diff SHALL list a furnishing like any other storey element: added when only the revision has its
id, removed when only the base has it, and changed when its JSON differs or its storey differs, with
the kind `furnishing` and its storey.

#### Scenario: Added furnishing

- **WHEN** a revision adds `sofa-living` to the ground storey
- **THEN** the diff lists `sofa-living` as added, of kind `furnishing`, on that storey

#### Scenario: Moved furnishing

- **WHEN** a revision changes the `at` of `table-kitchen`
- **THEN** the diff lists `table-kitchen` as changed

#### Scenario: Removed furnishing

- **WHEN** a revision removes `bed-main`
- **THEN** the diff lists `bed-main` as removed

### Requirement: Roof changes reach their roof windows

A roof window whose host plane is added, or changed in any field but its outline, SHALL be listed as
changed, even when the roof window's own JSON is identical, because its position in space is measured
in that plane's frame. A change to another plane of the same roof, or to the plane's outline, SHALL NOT
make it changed. A roof window whose component changed SHALL
be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window sits on, and leaves the roof
  window alone
- **THEN** the diff lists the roof and the roof window as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision changes one plane of a roof and leaves a roof window on another of its planes alone
- **THEN** the diff lists the roof as changed and does not list the roof window

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a corner off the plane a roof window sits on, and leaves the roof window alone
- **THEN** the diff lists the roof as changed and does not list the roof window

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window on an unchanged roof is not listed

### Requirement: A nested revision is diffed against its parent

A nested revision SHALL be diffed against its parent revision, not the base model. Its diff file
SHALL be `out/<name>.diff.json` under its full output name, and SHALL name the parent's output name
as its base. Its diff summary line SHALL use its full output name.

#### Scenario: Nested revision build

- **WHEN** `npm run build models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` succeeds
- **THEN** `out/elmstead@rear-extension@roof-terrace.diff.json` names `elmstead@rear-extension` as its base and lists only what `roof-terrace` adds, removes and changes on it

#### Scenario: Nested summary line

- **WHEN** `check` runs on a nested revision that adds 1 element to its parent
- **THEN** it prints `diff    elmstead@rear-extension@roof-terrace: 1 added, 0 changed, 0 removed`

### Requirement: Roof changes reach their dormers

A dormer whose host plane is added, or changed in any field but its outline, SHALL be listed as changed,
even when the dormer's own JSON is identical, because it is placed in that plane's frame. A change to
another plane of the same roof, or to the plane's outline, SHALL NOT make it changed. A dormer whose window component changed
SHALL be listed as changed, as other openings are.

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof and the dormer as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision cuts back the rear plane of a roof and leaves a dormer on its front plane alone
- **THEN** the diff lists the roof as changed and does not list the dormer

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a notch from the outline of the plane a dormer sits on, and leaves the dormer alone
- **THEN** the diff lists the roof as changed and does not list the dormer

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a dormer on an unchanged roof is not listed

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed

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

### Requirement: A revision's diff is a patch

Applying a revision's diff to the model it was computed against SHALL give back the revision: each
added element is added to its storey (or to the components) with the revision's value, each
removed element is removed, and each changed element is replaced by the revision's value, all by
id. Applying the diffs of several revisions in order SHALL replace, add or remove an id as the last diff
that lists it says, and SHALL report each id that two diffs list with different values as a clash.

#### Scenario: Round trip

- **WHEN** a revision's diff against its base is applied to the base
- **THEN** every element has the id and value it has in the revision, and no other element is left

#### Scenario: Nested revision

- **WHEN** a nested revision's diff against its parent is applied to the parent
- **THEN** the result is the nested revision

#### Scenario: Two revisions on different elements

- **WHEN** one revision changes `window-living` and another adds a porch, and both diffs are applied to the base in either order
- **THEN** the result has the changed window and the porch, and no clash is reported

#### Scenario: Two revisions on one element

- **WHEN** two revisions change `wall-north` differently and their diffs are applied in order
- **THEN** the result has the later revision's `wall-north`, and `wall-north` is reported as a clash

#### Scenario: Same result is not a clash

- **WHEN** two revisions change `wall-north` to the same value
- **THEN** no clash is reported

### Requirement: A patch names the hosts of changed openings

Besides its added, changed and removed lists, a revision's diff SHALL give the set of ids whose
drawn geometry differs. It SHALL hold every listed id, and the host of each door, window, roof window
or dormer that is added, removed or changed: its wall, or its roof. A host that is not listed SHALL be in this set
only, and SHALL NOT appear in the diff's lists, its summary or the changes panel's counts.

#### Scenario: Door added to an unchanged wall

- **WHEN** a revision adds `door-rear` to `wall-rear`, whose own value is unchanged
- **THEN** `wall-rear` is in the set of ids whose geometry differs, and is not listed as changed

#### Scenario: Window removed

- **WHEN** a revision removes `window-kitchen` from `wall-kitchen`
- **THEN** `wall-kitchen` is in that set

#### Scenario: Roof window added

- **WHEN** a revision adds a roof window to a plane of `roof-main`
- **THEN** `roof-main` is in that set

#### Scenario: Counts do not move

- **WHEN** a revision adds one door to an unchanged wall
- **THEN** the diff summary counts one added element and no changed element

### Requirement: A changed element's gained and lost parts

For each changed wall, slab, room and roof plane whose only change is its footprint (a wall's start and
end, with its thickness and every other field equal) or its outline, the diff SHALL give the plan region
the revision's element covers and the base's does not (gained), and the region the base's covers and the
revision's does not (lost), as polygons in plan millimetres. An element changed in any other field, or
whose footprint is the same, or that moved to another storey or has a recess added, removed or changed, SHALL have no parts, so it is treated whole. A lost region SHALL exclude what any other element of the same kind on the same storey covers in the revision, and a gained region what any other covered in the base, as a split, replacement or floor that grew into its neighbour is not a loss or a gain. Parts SHALL NOT change the
diff's added, changed and removed lists, its summary or its counts.

#### Scenario: Wall ends sooner

- **WHEN** a revision replaces `wall-rear` with the same wall ending 1 m sooner along its own line
- **THEN** its parts have no gained region and a 1 m long lost region the width of the wall

#### Scenario: Wall extended

- **WHEN** a revision extends a wall 600 mm along its own line
- **THEN** its parts have a 600 mm long gained region and no lost region

#### Scenario: Notch cut from a roof plane

- **WHEN** a revision keeps a roof plane's pitch, eaves and thickness and cuts a notch from its outline
- **THEN** the plane's parts have the notch as a lost region and no gained region

#### Scenario: Moved to another storey

- **WHEN** a revision moves a wall to another storey and also slides its end
- **THEN** the wall has no parts

#### Scenario: Recess changed on the wall

- **WHEN** a revision slides a wall's end and also adds a recess to it
- **THEN** the wall has no parts, so its body is drawn whole

#### Scenario: Wall split in two

- **WHEN** a revision shortens `wall-rear` and adds a new wall exactly over the stretch it gave up
- **THEN** `wall-rear` has no lost region, since the new wall covers it

#### Scenario: Another field changed too

- **WHEN** a revision both moves a wall's end and thickens the wall
- **THEN** the wall has no parts

#### Scenario: Moved to another storey or unchanged footprint

- **WHEN** a revision changes only a wall's covering
- **THEN** the wall has no parts

### Requirement: The diff file gives the parts

`out/<model>@<revision>.diff.json` SHALL give each element's parts by id, in the diff's own order,
under `parts`, with the same determinism as the rest of the file. An element without parts SHALL NOT be
listed. An element whose regions both end up empty because another element replaces what it gained or
lost SHALL be listed with empty regions, so it is drawn plain and its replacement carries the colour.

#### Scenario: Revision build

- **WHEN** `npm run build` succeeds on a revision that shortens a wall
- **THEN** the diff file's `parts` lists the wall's id with its lost region
