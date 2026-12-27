# Spec Delta

## ADDED Requirements

### Requirement: A surround fits its wall

A surround's `wallId` SHALL name a wall on its own storey. Its inner rectangle SHALL fit the wall:
`offsetAlongWall + width` at most the wall's length; the band itself MAY run past the wall's ends
into an adjoining wall. Its `face` SHALL be an outside face: no room beside it over its inner run.
Its strips — each jamb, the head, and a bottom band when `sillHeight` is above 0 — SHALL clear every
opening and recess on that face; touching an opening's edge SHALL be allowed, the band framing it.
A surround that fails any of these SHALL be an ERROR against it.

#### Scenario: Surround on another storey's wall

- **WHEN** a surround's `wallId` names a wall on another storey
- **THEN** an ERROR against the surround says its wall is not on its storey

#### Scenario: Inner rectangle past the wall's end

- **WHEN** a surround's `offsetAlongWall + width` exceeds its wall's length
- **THEN** an ERROR against the surround says it does not fit the wall

#### Scenario: Band dying into a neighbour

- **WHEN** a surround's band runs past its wall's start but its inner rectangle fits
- **THEN** no fit ERROR is reported for it

#### Scenario: Surround on an internal face

- **WHEN** a room lies beside a surround's face over its inner run
- **THEN** an ERROR against the surround says its face is not an outside face

#### Scenario: Band over an opening

- **WHEN** a surround's jamb, head or bottom band overlaps an opening on its face
- **THEN** an ERROR against the surround says the band overlaps the opening

#### Scenario: Band framing an opening

- **WHEN** a surround's inner rectangle is an opening's rectangle and its strips only touch its
  edges
- **THEN** no fit ERROR is reported for it
