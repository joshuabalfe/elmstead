# Spec Delta

## ADDED Requirements

### Requirement: Chimney helper

`chimney(id, start, end, { thickness, bottom, top, justification, name? })` SHALL make a chimney
with those points and values. It SHALL record no derived geometry and SHALL omit `name` when it is
not given.

#### Scenario: Chimney over a breast

- **WHEN** `chimney("chimney-end", pt(0, 0), pt(1200, 0), { thickness: mm(600), bottom: mm(-2400), top: mm(5500), justification: "left" })` is called
- **THEN** it returns a chimney with that run, thickness, heights and side

#### Scenario: Without a name

- **WHEN** `chimney` is called without a name
- **THEN** the returned chimney has no `name` field
