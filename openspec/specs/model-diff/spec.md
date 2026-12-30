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

### Requirement: Every kind records its host

The element-kind table SHALL give every kind either no host, or a host (a wall or a roof plane, by id)
and how the element enters the host's drawn geometry: cut from it, part of its body, or drawn on its own.
The diff and the patch SHALL read hosts only from it. The hosts SHALL be:

| Kind        | Host           | Enters the host's geometry |
| ----------- | -------------- | -------------------------- |
| door        | its wall       | cut from it                |
| window      | its wall       | cut from it                |
| recess      | its wall       | part of its body           |
| canopy      | its wall       | drawn on its own           |
| surround    | its wall       | drawn on its own           |
| roof window | its roof plane | cut from its roof          |
| dormer      | its roof plane | cut from its roof          |
| every other | none           |                            |

#### Scenario: Every kind decides

- **WHEN** a kind is added to the element-kind table without saying whether it has a host
- **THEN** the typecheck fails

### Requirement: Hosted elements follow their host

A hosted element SHALL be listed as changed, even when its own JSON is identical, when its host moves,
because its position in space is measured on that host. A wall moves its hosted elements when it is
changed, except when its only change is its end moving along its own line, as they are measured from its
start. A roof plane moves them when it is added, or changed in any field but its outline, as they are
placed in its frame (eaves, eaves height, pitch, thickness); a change to another plane of the same roof,
or to the plane's outline, SHALL NOT move them.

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

#### Scenario: Wall with a canopy and a surround moved

- **WHEN** a revision moves a wall's start, and leaves the canopy and the surround on it alone
- **THEN** the diff lists the wall, the canopy and the surround as changed

#### Scenario: Wall with a canopy lengthened

- **WHEN** a revision extends a wall along its own line, and leaves the canopy and the surround on it alone
- **THEN** the diff lists the wall as changed and does not list the canopy or the surround

#### Scenario: Canopy changed

- **WHEN** a revision makes a canopy deeper and leaves its wall alone
- **THEN** the diff lists the canopy as changed and does not list the wall

#### Scenario: Pitch changed

- **WHEN** a revision changes the pitch of the plane a roof window or dormer sits on, and leaves it alone
- **THEN** the diff lists the roof and the roof window or dormer as changed

#### Scenario: Other plane of the roof changed

- **WHEN** a revision changes one plane of a roof and leaves a roof window or dormer on another of its planes alone
- **THEN** the diff lists the roof as changed and does not list the roof window or dormer

#### Scenario: Plane outline changed

- **WHEN** a revision cuts a corner off the plane a roof window or dormer sits on, and leaves it alone
- **THEN** the diff lists the roof as changed and does not list the roof window or dormer

#### Scenario: Other roof changed

- **WHEN** a revision changes a roof on another storey
- **THEN** a roof window or dormer on an unchanged roof is not listed

#### Scenario: Wall thickened under a recess

- **WHEN** a revision replaces `wall-end` with a thicker wall and leaves its recess alone
- **THEN** the diff lists `wall-end` and the recess as changed

#### Scenario: Wall lengthened under a recess

- **WHEN** a revision extends `wall-end` along its own line and leaves its recess alone
- **THEN** the diff lists `wall-end` as changed and does not list the recess

### Requirement: A recess changes its wall

A hosted element that is part of its host's body, a recess, SHALL make its host changed too when it is
added, removed or changed, in the model it is in and the model it was in, because the host's body is
what changes and the viewer can paint only that. A host changed only this way SHALL NOT move the other
elements on it.

#### Scenario: Recess widened

- **WHEN** a revision replaces a recess with a wider one on the same wall
- **THEN** the diff lists the recess and the wall as changed, and not the windows or canopies on the wall

#### Scenario: Recess added

- **WHEN** a revision adds a recess to a wall
- **THEN** the diff lists the recess as added and the wall as changed

#### Scenario: Recess moved to another wall

- **WHEN** a revision moves a recess from one wall to another
- **THEN** the diff lists both walls and the recess as changed

### Requirement: The window of a dormer follows its component

A dormer whose window component changed SHALL be listed as changed, as an opening whose component
changed is.

#### Scenario: Window component changed

- **WHEN** a revision points a dormer's window at another component
- **THEN** the diff lists the dormer as changed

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

### Requirement: A patch names the hosts of changed openings

Besides its added, changed and removed lists, a revision's diff SHALL give the set of ids whose
drawn geometry differs. It SHALL hold every listed id, and the host of each element that is cut from its
host or part of its host's body (a door, window, recess, roof window or dormer, see _Hosted elements
follow their host_) that is added, removed or changed: its wall, or the roof of its plane. The host of an
element drawn on its own, such as a canopy or a surround, SHALL NOT be in the set for it. A host that is
not listed SHALL be in this set only, and SHALL NOT appear in the diff's lists, its summary or the changes
panel's counts.

#### Scenario: Door added to an unchanged wall

- **WHEN** a revision adds `door-rear` to `wall-rear`, whose own value is unchanged
- **THEN** `wall-rear` is in the set of ids whose geometry differs, and is not listed as changed

#### Scenario: Window removed

- **WHEN** a revision removes `window-kitchen` from `wall-kitchen`
- **THEN** `wall-kitchen` is in that set

#### Scenario: Roof window added

- **WHEN** a revision adds a roof window to a plane of `roof-main`
- **THEN** `roof-main` is in that set

#### Scenario: Canopy changed

- **WHEN** a revision changes only a canopy
- **THEN** the canopy is in that set and its wall is not

#### Scenario: Counts do not move

- **WHEN** a revision adds one door to an unchanged wall
- **THEN** the diff summary counts one added element and no changed element

### Requirement: A stacked host's picture includes what is cut from it or part of it

When revisions are stacked, an element cut from a host or part of its body SHALL count as part of that
host's picture, so a host whose own value and whose hosted elements come from different revisions is
merged. And a hosted element's host SHALL count as part of the hosted element's picture, as it is placed
on it, so a hosted element whose own value and whose host come from different revisions is merged.

#### Scenario: A recess and a door from different revisions

- **WHEN** one revision adds a recess to `wall-south` and another adds a door to it, and both are stacked
- **THEN** `wall-south` is merged, so it is drawn with both the recess and the door

#### Scenario: A wall moved in one revision and its canopy changed in a later one

- **WHEN** one revision thickens `wall-east` and a later one makes `canopy-east` on it deeper, and both are stacked
- **THEN** `canopy-east` is merged, so it is drawn deeper and on the thickened wall, and `wall-east` is drawn from the first revision

#### Scenario: The last revision holds the hosted element and its host

- **WHEN** one revision makes `canopy-east` deeper and a revision built on it thickens `wall-east`, and both are stacked
- **THEN** `canopy-east` is not merged, and is drawn from the later revision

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
