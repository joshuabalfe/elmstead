# Spec Delta

## Purpose

Hosted sessions let a person work on a building model from a browser: each session gets an isolated
copy of the repo on its own branch, run in its own sandbox, kept as a branch of the server's repo
after the session ends. This is the MVP: one server, one shared password.

## ADDED Requirements

### Requirement: Shared password

The hosted app SHALL require one shared password, set in the server's configuration, before it
serves any page, session API or proxied viewer request. A request without a valid password SHALL
be refused with no session data in the response. Admin routes SHALL need the admin password
instead (see Admin password).

#### Scenario: No password

- **WHEN** a browser requests the hosted app without having entered the password
- **THEN** it is asked for the password and sees no session

#### Scenario: Proxied viewer

- **WHEN** a request for a session's viewer arrives without a valid password
- **THEN** it is refused and nothing from the session's container is returned

### Requirement: New session

Starting a session SHALL create an unguessable session id, a clone of the server's repo made from
`main`, and a new branch `session/<id>` in that clone. The id SHALL be at least 128 bits of
randomness and SHALL be the session's link.

#### Scenario: Start a session

- **WHEN** a user starts a session
- **THEN** a new clone exists on branch `session/<id>`, checked out from the server's current `main`, and the browser is sent to that session's link

#### Scenario: Two sessions

- **WHEN** two sessions are started
- **THEN** they have different ids, different clones and different branches

### Requirement: Session isolation

Each session SHALL run in its own container holding only its own clone, its uploads folder and its
agent's data. A container SHALL NOT have the server's repo, another session's clone or files, or
the server's secrets other than its own LLM key mounted or reachable.

#### Scenario: Another session's branch

- **WHEN** the agent in one session lists branches or reads files
- **THEN** it sees no other session's branch, clone, uploads or chat

#### Scenario: The server's repo

- **WHEN** the agent in a session writes a git hook or git config in its clone
- **THEN** nothing it wrote runs on the server

### Requirement: Session network

A session's container SHALL be able to reach its configured LLM provider and the public web over
HTTP and HTTPS, and SHALL NOT be able to reach the server's own services, other containers, or
private network ranges.

#### Scenario: Fetch a listing

- **WHEN** the agent fetches a public estate agent listing
- **THEN** the page is returned

#### Scenario: Private address

- **WHEN** the agent requests a private-range or link-local address, including a cloud metadata address
- **THEN** the request fails

### Requirement: Session toolchain

A session's container SHALL run `npm run check`, `build`, `render` and `all` on its clone without
installing anything or downloading packages at session start, including the IfcOpenShell
validation and the 3D snapshots.

#### Scenario: First build in a new session

- **WHEN** the agent runs `npm run all` on a model in a freshly started session
- **THEN** it builds, validates and renders, including 3D snapshots, with no package download

### Requirement: Branch kept on the server

After every agent turn and when a session ends, the server SHALL copy the session's branch into the
server's repo as `session/<id>` from a git bundle the container writes, never by reading the
clone's repository. Nothing from the clone SHALL run on the server. The server SHALL NOT push or
merge a session branch by itself.

#### Scenario: After a turn

- **WHEN** the agent commits during a turn and the turn ends
- **THEN** the server's repo has branch `session/<id>` at the clone's latest commit

#### Scenario: Nothing leaves the server

- **WHEN** a session ends
- **THEN** its branch exists in the server's repo, has not been pushed to any remote, and `main` is unchanged

#### Scenario: Clone owned by another user

- **WHEN** the clone's files belong to the container's user, not the server's
- **THEN** the branch still reaches the server's repo, and no `safe.directory` exception is configured for the clone

### Requirement: Admin password

The server SHALL require a separate admin password, set in its configuration, for its admin
routes: the session list, a session's debug view and pushing a session. The shared password SHALL
NOT open an admin route.

#### Scenario: Homeowner tries an admin route

- **WHEN** a request with only the shared password asks for the session list
- **THEN** it is refused

### Requirement: Push a session

The server SHALL offer an admin action, protected by the admin password, that pushes one named
session branch to the repo's configured remote. It SHALL push only that branch.

#### Scenario: Push

- **WHEN** an admin pushes session `<id>`
- **THEN** the remote gains branch `session/<id>` and no other ref changes

### Requirement: Uploads

Files a user uploads in a session SHALL be stored in that session's uploads folder, readable by its
agent, outside its clone, and SHALL NOT be committed.

#### Scenario: Upload a floor plan

- **WHEN** a user uploads a floor plan image
- **THEN** the agent can read it, and no commit on `session/<id>` contains it

### Requirement: Ending a session

Ending a session, by the user or after an idle timeout set in the server's configuration, SHALL
fetch its branch, then stop and remove its container and clone. Its branch, chat history and
uploads SHALL be kept.

#### Scenario: Idle session

- **WHEN** a session has had no user message for longer than the idle timeout
- **THEN** its container and clone are removed and its branch remains in the server's repo

### Requirement: Reopening a session

Opening the link of an ended session SHALL start a new container with a new clone checked out on
its branch, and SHALL show the chat history so far. The agent SHALL continue the same conversation.

#### Scenario: Come back later

- **WHEN** a user opens the link of a session that ended after the agent built a model
- **THEN** the chat shows the earlier messages, the viewer shows that model, and the agent answers a new message knowing the earlier conversation

#### Scenario: Unknown link

- **WHEN** a link names a session id that does not exist
- **THEN** the app says the session was not found and starts nothing

### Requirement: Concurrent sessions limit

The server SHALL run at most a configured number of session containers at once. Starting or
reopening a session past the limit SHALL tell the user to try again later and start nothing.

#### Scenario: At the limit

- **WHEN** the limit is 3, three sessions are running and a fourth is started
- **THEN** the user is told to try again later and no container or clone is created
