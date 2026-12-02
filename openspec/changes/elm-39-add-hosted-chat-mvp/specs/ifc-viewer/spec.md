# Spec Delta

## ADDED Requirements

### Requirement: Extra allowed host names

The viewer's dev and preview servers SHALL accept requests addressed to any host name listed,
comma-separated, in `ELMSTEAD_VIEWER_HOSTS`, as well as the host names they accept by default.
Without that variable they SHALL accept only their defaults. The rebuild notification SHALL work
for an allowed host name.

#### Scenario: Through a proxy

- **WHEN** `ELMSTEAD_VIEWER_HOSTS=viewer.internal` is set and a request arrives with `Host: viewer.internal`
- **THEN** the viewer is served, and a rebuilt IFC is announced to that page

#### Scenario: Unlisted host

- **WHEN** `ELMSTEAD_VIEWER_HOSTS` is not set and a request arrives with `Host: viewer.internal`
- **THEN** the request is refused as it is today

### Requirement: Embed mode

With `?embed=1` the viewer SHALL hide its model picker, keep its revision tree, and otherwise behave as
without it, taking its starting model and Diff state from the URL.

#### Scenario: Embedded viewer

- **WHEN** the viewer is opened with `?embed=1&model=elmstead@rear-extension&diff=1`
- **THEN** it shows Diff mode for that revision, with the revision tree and no model picker

#### Scenario: Not embedded

- **WHEN** the viewer is opened without `embed`
- **THEN** the model picker and revision tree are shown as today

### Requirement: Embedding page drives the shown model

An embedded viewer SHALL accept a message from its parent window naming a model and whether Diff
is on, and SHALL show it as the model picker, revision tree and Diff switch would, without
reloading. It SHALL ignore messages from any other window and any message naming a model it
cannot find, and SHALL tell its parent which models are built when that list changes.

#### Scenario: Switch to the idea

- **WHEN** an embedded viewer showing `elmstead` receives a message from its parent naming `elmstead@rear-extension`
- **THEN** it shows the revision as a revision switch, keeping the view, without reloading the page

#### Scenario: Message from elsewhere

- **WHEN** a window other than the viewer's parent sends it a message naming a model
- **THEN** the shown model does not change

#### Scenario: A new revision is built

- **WHEN** a revision is built for the first time while the embedded viewer is open
- **THEN** the viewer sends its parent the updated list of built models
