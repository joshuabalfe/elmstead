# Spec Delta

## Purpose

The hosted chat lets a homeowner build a model of their house and sketch changes to it by talking
to an LLM agent in the browser, with the viewer beside the chat. The agent edits the TypeScript
model and runs the same checks it does locally. This is the MVP.

## ADDED Requirements

### Requirement: Chat beside the viewer

A session's page SHALL show a chat pane and that session's viewer side by side. The viewer SHALL
show the models built in that session's clone and no other session's.

#### Scenario: Open a session

- **WHEN** a user opens a session's link
- **THEN** the page shows the chat and the viewer for that session's clone

### Requirement: First message

A new session's chat SHALL open by inviting the user to paste a link to their house's listing,
upload floor plans or photos, or describe the house.

#### Scenario: Empty session

- **WHEN** a new session's page opens
- **THEN** the chat invites a listing link, uploads or a description, and offers an upload control

### Requirement: Agent instructions for hosted sessions

The agent SHALL be given hosted-session instructions in addition to `AGENTS.md`. They SHALL state
that the user is a homeowner, that replies never show code, file paths, command output or git, that
failing checks are fixed or turned into a plain question, and that the user is never asked to run
a command.

#### Scenario: A check fails

- **WHEN** a build fails because a window does not fit its wall
- **THEN** the agent's reply describes the problem in plain words, or fixes it, and contains no file path, command or check output

### Requirement: The agent edits only its own house

The agent SHALL have no shell and no general file tools. Its only tools for files, the pipeline,
git and the web SHALL be the session's scoped model tools. After every turn, any change the turn
committed outside `models/` SHALL still be reverted with a new commit and shown in the debug view,
as a backstop.

#### Scenario: Edit outside its house

- **WHEN** the agent asks to write `src/backend/model/index.ts` or `models/elmstead/shared.ts` in a session working on `models/my-house/`
- **THEN** the tool refuses and nothing is written

#### Scenario: No shell

- **WHEN** the agent tries to run a shell command
- **THEN** no shell tool is available to it

### Requirement: Choosing the house

A session's agent SHALL fix the folder it works on once, by naming a new or existing model under
`models/`. Until then it SHALL be able to read but not write. After that it SHALL NOT be able to
change the folder.

#### Scenario: Start a model

- **WHEN** the agent names `my-house` for a new house
- **THEN** it can write under `models/my-house/` and nowhere else for the rest of the session

#### Scenario: Switch houses

- **WHEN** the agent has fixed `models/my-house/` and asks to work on `models/elmstead/`
- **THEN** the tool refuses

### Requirement: Scoped model tools

The scoped tools SHALL let the agent read, write, edit, list and delete files in its house's folder
including revisions; read the other models, `docs/`, `.agents/skills/`, `src/backend/model/`,
its session's outputs and uploads; run `check`, `build` and `render` on its house or a revision;
commit and undo its last commit; and fetch public web pages.

#### Scenario: Pipeline result

- **WHEN** the agent runs `build` on its house
- **THEN** the tool returns the machine-readable report and, after `render`, the plan PNG as an image

#### Scenario: Path escape

- **WHEN** the agent asks to read `models/my-house/../../.git/config`
- **THEN** the tool refuses

#### Scenario: Private address

- **WHEN** the agent asks the fetch tool for a private-range or metadata address
- **THEN** the tool refuses

### Requirement: Unsupported features are said plainly

When a house needs something the schema cannot express, the hosted-session instructions SHALL make
the agent leave it out, not approximate it with another element type and not change the pipeline,
and tell the user in plain words that it is not supported yet.

#### Scenario: Curved bay

- **WHEN** a listing shows a curved bay window and the schema has no curved walls
- **THEN** the model has no curved wall or stand-in for it, and the agent tells the user curved walls are not supported yet

### Requirement: Progress while the agent works

While the agent works on a turn, the chat SHALL show short plain-language progress steps derived
from what it is doing, and SHALL NOT show its raw tool calls, file contents or command output. The
viewer SHALL reload after each build the agent runs.

#### Scenario: Building a model

- **WHEN** the agent spends several minutes building a model from a listing
- **THEN** the chat shows progress steps during that time and the viewer shows each build as it lands

### Requirement: Debug view

The hosted app SHALL offer a debug view, behind the admin password, showing a session's raw agent
events, tool calls and command output.

#### Scenario: Owner looks at a session

- **WHEN** the owner opens a session's debug view
- **THEN** they see the agent's tool calls and command output for each turn

### Requirement: Viewer toggle

The page SHALL offer a toggle between the house as it is (the base model), the user's idea (the
session's revision) and the Diff between them. It SHALL offer only the choices that exist in the
session's built models. With more than one idea, the user chooses one in the viewer's own revision
tree, and the idea and Diff choices follow the one chosen there.

#### Scenario: Only a base model

- **WHEN** the session has built a base model and no revision
- **THEN** the toggle offers only the house as it is

#### Scenario: An idea

- **WHEN** the session has built `<model>@<revision>`
- **THEN** the toggle offers the house as it is, the idea, and the Diff, and choosing Diff shows the viewer's Diff mode for that revision

#### Scenario: Several ideas

- **WHEN** the session has built two revisions and the user chooses one in the viewer's revision tree
- **THEN** the toggle's idea and Diff choices show that revision

### Requirement: Status line

The page SHALL show, under the viewer, whether the latest build passed and how many recorded
measurements it keeps, taken from that build's machine-readable report.

#### Scenario: Build passed

- **WHEN** the latest build passed with 12 of 12 constraints met
- **THEN** the status line says the checks pass and 12 measurements are kept

#### Scenario: Build failed

- **WHEN** the latest build failed
- **THEN** the status line says the latest change did not pass and the viewer still shows the last good build

### Requirement: Measurements guardrail

After every agent turn, the server SHALL compare the constraints each built model resolves to
before and after the turn. A constraint removed, replaced or changed in that turn, which the user
did not confirm in that turn, SHALL be raised in the chat as a plain question naming the
measurement. A constraint added in that turn SHALL NOT be raised.

#### Scenario: Revision removes a measurement

- **WHEN** in one turn the agent writes a new revision constraints file that removes a base constraint, and the user did not ask for it
- **THEN** the chat asks the user, in plain words, whether that measurement no longer applies

#### Scenario: Measurement added

- **WHEN** the user gives a measurement and the agent adds it as a constraint
- **THEN** nothing is raised

#### Scenario: Confirmed change

- **WHEN** the agent asked to change a measurement, the user agreed in that turn, and the agent changed it
- **THEN** nothing is raised

#### Scenario: Guardrail stays out of the conversation

- **WHEN** the guardrail decides whether a change was confirmed, and the session is later reopened
- **THEN** the resumed chat and the agent's conversation contain no trace of that decision

### Requirement: LLM provider configuration

The LLM provider, model and key SHALL be set in the server's configuration. The key SHALL be given
only to session containers, and SHALL NOT be written to a clone, a branch or a page.

#### Scenario: Key stays out of the branch

- **WHEN** a session ends
- **THEN** no commit on `session/<id>` and no page served contains the key

### Requirement: Text-only models

The server's configuration SHALL say whether the model accepts images. With a text-only model the
hosted-session instructions SHALL tell the agent so, and the agent SHALL ask the user for room
sizes and layout instead of reading floor plans or photos.

#### Scenario: Text-only model with a listing

- **WHEN** a text-only model is configured and a user pastes a listing link
- **THEN** the agent reads the listing's text and asks the user for the room sizes and layout it cannot get from images
