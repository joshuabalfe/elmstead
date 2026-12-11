# Spec Delta

## MODIFIED Requirements

### Requirement: Slab material

A slab MAY have a `material` of `concrete`, `ground`, `paving`, `grass` or `soil`, defaulting to
`concrete` when omitted. The material SHALL only select the slab's presentation colour and SHALL NOT
change its geometry.

#### Scenario: Ground material accepted

- **WHEN** a slab has `material: "ground"`
- **THEN** schema validation passes

#### Scenario: Paving material accepted

- **WHEN** a slab has `material: "paving"`
- **THEN** schema validation passes

#### Scenario: Grass material accepted

- **WHEN** a slab has `material: "grass"`
- **THEN** schema validation passes

#### Scenario: Soil material accepted

- **WHEN** a slab has `material: "soil"`
- **THEN** schema validation passes

#### Scenario: Material omitted

- **WHEN** a slab omits `material`
- **THEN** schema validation passes and consumers treat the slab as `concrete`

#### Scenario: Unknown material rejected

- **WHEN** a slab has `material: "timber"`
- **THEN** schema validation fails
