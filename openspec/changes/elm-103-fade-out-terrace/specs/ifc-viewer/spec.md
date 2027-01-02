# Spec Delta

## ADDED Requirements

### Requirement: Fading context models

The viewer SHALL draw a context model whose reference has a `fade` with an opacity that is the context opacity at
and before the fade's `from`, falls smoothly to nothing at its `to`, and is nothing beyond it, along the line from
`from` to `to` in the referencing model's plan. This SHALL hold in every style, in snapshots and for every camera,
and SHALL follow the reference's `at`, `rotation` and `elevation`. A context model with no `fade` SHALL be drawn
as before.

#### Scenario: A terrace that fades out

- **WHEN** a model has a context house with a fade over one frontage and is opened in the `ifc` style
- **THEN** the house is drawn as solid as its neighbour at the near end, its opacity falls evenly along the
  frontage, and nothing is drawn at the far end, with no visible edge there

#### Scenario: Another style

- **WHEN** the same model is opened in a Drawing style
- **THEN** the house is drawn in that style's context fill, fading in the same way

#### Scenario: Seeing through it

- **WHEN** a fading house stands over the grid and the ground
- **THEN** they show through it more and more as it fades, so it dissolves to nothing and not to a flat patch of background
  or of the style's paper tone

#### Scenario: Line-work

- **WHEN** the model is opened in a Drawing style or `blueprint`
- **THEN** the outlines and edge lines on the fading house fade with its fill, and none is left at the far end

#### Scenario: Context off

- **WHEN** Context is switched off
- **THEN** the fading house is not drawn, as for any context model

### Requirement: A fading context model casts a fading shadow

A context model with a `fade` SHALL cast a sun shadow, thinned along its fade line as the model fades
and gone before the model's last trace (at a third or less remaining), and a shadow cast on it SHALL be
drawn no darker than the model's remaining opacity allows.

#### Scenario: Sun on

- **WHEN** the sun is on and a fading house stands in it
- **THEN** it casts a shadow on the ground that fades out with the house and is gone before the house's
  last trace, and the shadow it receives from a neighbour fades with it

### Requirement: Shadows fall on a fading context model

A shadow cast on a context model with a `fade` SHALL be drawn with the shadowed-colour weight of a solid
context surface scaled by the model's remaining fade, so the shadow on the fading surface thins with the
model and not faster than it, while staying within the model's remaining opacity.

#### Scenario: Sun on

- **WHEN** the sun casts a shadow from a solid wall or fence onto a fading house's wall, roof or garden plate
- **THEN** the shadow darkens the fading surface in step with its remaining fade, keeping about the weight it
  has on a solid context model while the house is visible and going out with the house

### Requirement: The plan drawing ignores a fade

The plan drawing SHALL draw a context model with a `fade` exactly as one without, within the context band.

#### Scenario: Plan

- **WHEN** a plan is drawn for a model with a fading context model
- **THEN** the plan is identical to the plan of the same model with the `fade` removed
