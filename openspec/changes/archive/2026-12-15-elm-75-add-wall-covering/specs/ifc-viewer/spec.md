# Spec Delta

## ADDED Requirements

### Requirement: The viewer recognises a covering

The viewer SHALL recognise a material of one of the colours the model's walls name as a covering,
whatever the colour, and SHALL not treat it as a material of no kind. The sun SHALL let a covering cast and receive
as its wall does.

#### Scenario: A covering of any colour is recognised

- **WHEN** coverings are red in one model and green in another
- **THEN** the viewer treats both as coverings and neither as a wall

### Requirement: The viewer shows a wall's covering

In the Drawing styles a covering SHALL be filled in the wall tint, pushed toward its own colour in
Drawing - Wash and toward the grey of its own lightness in Drawing - Shade, with the style's lines
and pigment treatment. The `ifc` style SHALL show the covering's
own colour. The `plan`, `blueprint` and `sketch` styles SHALL hide coverings and draw the wall as
they do now. The `exterior=0` URL switch SHALL remove coverings from every style, and
`exterior=1` (the default) show them.

#### Scenario: The Drawing styles tint the covered face

- **WHEN** a model with a green covering is viewed with `style=drawing-wash`
- **THEN** the covered face is green-tinted and the uncovered faces keep the stone tint

#### Scenario: Shade shows the covering as a darker grey

- **WHEN** the same model is viewed with `style=drawing-shade`
- **THEN** the covered face is a darker grey than the uncovered faces, with no green

#### Scenario: The switch hides coverings

- **WHEN** the same model is viewed with `exterior=0`
- **THEN** no covering is drawn and the walls show their own tint

#### Scenario: Other styles are unchanged

- **WHEN** the model is viewed with `style=plan`, `blueprint` or `sketch`
- **THEN** no covering is drawn and the picture is the same as without it

#### Scenario: The sun treats a covering as its wall

- **WHEN** the sun is on and a wall is covered
- **THEN** its shadow is the same as the uncovered wall's
