# Spec Delta

## ADDED Requirements

### Requirement: Tree presentation

The viewer SHALL draw a tree's trunk and canopy in their IFC colours in 3D, and in plan style SHALL
leave those colours alone: neither painted charcoal like a wall's top nor discarded like a slab's.
A tree SHALL cast and receive the sun's shadow like any other element.

#### Scenario: Tree in the IFC style

- **WHEN** a model with a tree is shown with `style=ifc`
- **THEN** the trunk is brown and the canopy green

#### Scenario: Tree in the plan style

- **WHEN** the same model is shown in plan style
- **THEN** the trunk and canopy are recognised as trees, not as a wall or a slab, and keep their
  colours

#### Scenario: Tree shadow

- **WHEN** the sun is up and a tree stands on a lawn
- **THEN** the canopy casts a shadow on the grass

### Requirement: Tree storey visibility and framing

A tree SHALL be hidden and shown with its storey. Its canopy SHALL count towards the storey's
framed height and the shown bounds for 3D views and walk entry. It SHALL NOT count towards the
height the storey's section plane must clear, so a tall tree does not lift the plane of a lower
storey clear of the floors above it. In Diff mode a tree SHALL carry its own added, changed or
removed status.

#### Scenario: Storey hidden

- **WHEN** the garden storey is hidden
- **THEN** its trees are hidden with it

#### Scenario: Tall tree in the frame

- **WHEN** a storey's only tall element is a 12 m tree
- **THEN** the camera frames the whole tree

#### Scenario: Section plane under a tall tree

- **WHEN** the garden storey is shown alone and has a 12 m tree
- **THEN** its resting section plane clears the storey's walls, slabs and railings, not the tree,
  so the floors above the garden stay cut away

#### Scenario: Outlying canopy

- **WHEN** a canopy reaches beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Revision adds a tree

- **WHEN** a revision adds a tree
- **THEN** the changes panel lists the tree as added and Diff mode draws it in the added colour
