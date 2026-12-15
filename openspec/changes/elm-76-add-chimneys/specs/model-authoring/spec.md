# Spec Delta

## ADDED Requirements

### Requirement: Chimney helper

`chimney(id, start, end, { thickness, bottom, top, justification, name?, cap?, pots? })` SHALL make
a chimney with those points and values. It SHALL record no derived geometry, SHALL omit `name`
when it is not given, and SHALL omit `cap` and `pots` when they are not.

#### Scenario: Chimney over a breast

- **WHEN** `chimney("chimney-end", pt(0, 0), pt(1200, 0), { thickness: mm(600), bottom: mm(-2400), top: mm(5500), justification: "left" })` is called
- **THEN** it returns a chimney with that run, thickness, heights and side

#### Scenario: Capped chimney with pots

- **WHEN** `chimney` is called with `cap: { projection: mm(75), thickness: mm(150) }` and
  `pots: { count: 2, diameter: mm(200), height: mm(400) }`
- **THEN** the returned chimney carries both, and neither field when they are left out

#### Scenario: Without a name

- **WHEN** `chimney` is called without a name
- **THEN** the returned chimney has no `name` field
