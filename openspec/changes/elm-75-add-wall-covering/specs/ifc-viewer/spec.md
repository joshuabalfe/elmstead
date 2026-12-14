# Spec Delta

## ADDED Requirements

### Requirement: The viewer shows a wall's covering

The viewer SHALL recognise an `IfcCovering` of type `CLADDING` as a covering, whatever its colour.
In the `measured` style a covering SHALL be filled in the wall tint, pushed toward its own colour,
with the measured style's lines and pigment treatment, and its faces SHALL not be tinted as the
wall under it. The `ifc` style SHALL show the covering's own colour. The `plan`, `blueprint` and
`sketch` styles SHALL draw the wall as they do now. The `exterior=0` URL switch SHALL remove
coverings from the view, and `exterior=1` (the default) show them.

#### Scenario: The measured style tints the covered face

- **WHEN** a model with a green covering is viewed with `style=measured`
- **THEN** the covered face is green-tinted and the uncovered faces keep the stone tint

#### Scenario: The switch hides coverings

- **WHEN** the same model is viewed with `exterior=0`
- **THEN** no covering is drawn and the walls show their own tint

#### Scenario: Other styles are unchanged

- **WHEN** the model is viewed with `style=plan`
- **THEN** the drawing is the same as without the covering
