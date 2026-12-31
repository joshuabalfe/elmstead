# viewer-mcp Specification

## Purpose

Development-time MCP access to the running elmstead viewer: a bridge from the development viewer
server into the open page, and MCP tools that let an agent read the viewer's state, query and drive
it, read its console and capture its rendered canvas without a separate browser or screenshots.

## Requirements

### Requirement: Bridge is available only in the development viewer

The viewer SHALL expose the bridge only when its page is served by the development viewer server
(`npm run view`) and the bridge is not switched off. The production build, the preview server, an
embed-mode page (`embed` in the URL) and a development server started with `ELMSTEAD_BRIDGE=0` SHALL
contain no page-side bridge, no bridge endpoint on the server and no discovery record.

#### Scenario: Development viewer is reachable

- **WHEN** the development viewer server is running and a viewer page is open on it
- **THEN** MCP tool calls reach that page and return its answers

#### Scenario: Preview or production build

- **WHEN** the viewer is served by the preview server or a production build
- **THEN** the page registers no bridge client and the server exposes no bridge endpoint

#### Scenario: Embed mode

- **WHEN** a viewer page is opened from the development server with `embed` in its URL
- **THEN** the page registers no bridge client

#### Scenario: Bridge switched off

- **WHEN** the development viewer server is started with `ELMSTEAD_BRIDGE=0` and a page is open on it
- **THEN** the server exposes no bridge endpoint and writes no discovery record, and the page
  registers no bridge client

#### Scenario: Development server without a page

- **WHEN** the development viewer server is running and no viewer page is connected
- **THEN** tools answer with a `no-page` error naming the server address, and `viewer_state` returns
  its disconnected result

### Requirement: Bridge accepts only local requests

The bridge endpoint on the development server SHALL accept requests only from loopback addresses
and SHALL reject requests from any other address with a 403 response.

#### Scenario: Request from another machine

- **WHEN** the development server is reachable on a network address and the bridge endpoint is
  requested from another machine
- **THEN** the request is rejected with 403 and no page action runs

#### Scenario: Request from the local machine

- **WHEN** the MCP server on the same machine calls the bridge endpoint
- **THEN** the call is handled normally

### Requirement: Viewer discovery

The development viewer server SHALL publish its loopback address in a discovery record when it
listens and remove it when it closes. The MCP server SHALL resolve the viewer address from
`ELMSTEAD_VIEWER_URL` when set, and otherwise from the discovery record, on every call. A
development server on an ephemeral port SHALL NOT publish a discovery record.

#### Scenario: Discovery from the record

- **WHEN** `ELMSTEAD_VIEWER_URL` is unset and the discovery record names a running development server
- **THEN** tool calls go to that server

#### Scenario: Environment override

- **WHEN** `ELMSTEAD_VIEWER_URL` names a running development server
- **THEN** tool calls go to that address and ignore the discovery record

#### Scenario: No running viewer

- **WHEN** no discovery record exists or the address it names refuses the connection
- **THEN** a tool other than `viewer_state` returns an error that says to start the viewer with
  `npm run view`, and `viewer_state` returns its disconnected result with that hint

#### Scenario: Stale record

- **WHEN** the discovery record names an address that no longer answers
- **THEN** a tool call returns the same "start the viewer" error rather than hanging

### Requirement: Targeting a connected page

The bridge SHALL track the connected viewer pages, list them in `viewer_state`, and send a call to
the most recently connected page unless the call names a page by its client identifier. A page
reload or Fast Refresh remount SHALL register the page again. A call to a page that has disconnected
SHALL fail with an error rather than wait for the timeout.

#### Scenario: Default target

- **WHEN** two viewer pages are connected and a tool call names no client
- **THEN** the most recently connected page answers

#### Scenario: Named client

- **WHEN** a tool call names a connected client identifier
- **THEN** that page answers, whichever connected most recently

#### Scenario: Page list

- **WHEN** `viewer_state` is called with pages connected
- **THEN** it lists each connected page's client identifier, URL and, when known, model

#### Scenario: Model becomes known

- **WHEN** a connected page finishes loading a model, or switches to another
- **THEN** `viewer_state` lists that page with the model it now shows

#### Scenario: Page disappears during a call

- **WHEN** the target page reloads or closes while a call is pending
- **THEN** the call fails with a disconnect error

#### Scenario: Timeout keeps the page registered

- **WHEN** a call to a page times out
- **THEN** that call fails with a timeout error and later calls still reach the same page

### Requirement: Hidden viewer page

When the target page is hidden (a background tab or a minimised window), the viewer SHALL treat the
change like reduced motion, applying view, style and storey changes without waiting for visible
frames, and tool calls SHALL still complete. `viewer_state` SHALL report whether the page is
hidden. `viewer_screenshot` on a hidden page SHALL return the preserved canvas with a note that the
picture may predate later changes.

#### Scenario: Action on a hidden page

- **WHEN** `viewer_act` changes the style or storey on a page whose page is hidden
- **THEN** the call completes normally without animation waits and the returned state reports the
  page hidden

#### Scenario: Capture on a hidden page

- **WHEN** `viewer_screenshot` is called on a hidden page
- **THEN** it returns the preserved canvas and says the picture may be from before later changes

### Requirement: Viewer state tool

`viewer_state` SHALL return the selected page's viewer state (model, revision, checked revisions,
storeys, style, switches, measurements, changes, status and error), whether its API is ready,
whether the page is hidden, its camera pose, projection, zoom and view height, its renderer
counters, its hovered element and the page URL. With no page connected it SHALL return a
disconnected result and the command that starts a viewer rather than an error.

#### Scenario: State of the open viewer

- **WHEN** a viewer page shows a model with a chosen storey and style
- **THEN** `viewer_state` reports that model, storey, style and the camera pose shown in the page

#### Scenario: No viewer connected

- **WHEN** no page is connected to a running viewer, or no viewer server is running
- **THEN** the result says no viewer is connected and names `npm run view`

#### Scenario: Viewer failed to start

- **WHEN** the viewer page failed to create its scene and recorded an error
- **THEN** the page is connected and `viewer_state` returns that error

### Requirement: Viewer action tool

`viewer_act` SHALL invoke one viewer control by its viewer API name with its named arguments,
covering model and revision choice, views, camera, style, storeys, revision stacking and stepping,
the display switches, the sun, measurement clearing and change-panel selection. It SHALL answer
only after the viewer has applied and drawn the change, and return the resulting viewer state whose
URL is current. An unknown action SHALL fail with an error listing the valid actions.

#### Scenario: A view and style change

- **WHEN** `viewer_act` sets the view to north-west and the style to blueprint
- **THEN** the page shows that view and style when the call answers, and the returned state reports
  them and the same camera in its URL

#### Scenario: Storey choice

- **WHEN** `viewer_act` applies a storey choice
- **THEN** the page draws only that storey and below when the call answers, and the returned state
  reports the storey selection

#### Scenario: Unknown action

- **WHEN** `viewer_act` is called with an action that does not exist
- **THEN** it fails with an error that lists the valid actions

#### Scenario: Positional arguments rejected

- **WHEN** `viewer_act` is given a positional array instead of a named object for its arguments
- **THEN** it fails with an error naming the action's expected arguments

#### Scenario: Viewer reports an error

- **WHEN** the invoked control throws in the page
- **THEN** the call fails with that error's message

### Requirement: Camera and storey-list controls

The viewer API SHALL provide a camera control taking the same `camera=` specification as a viewer
URL and an optional projection, and a storey-list control taking the same storey list as a viewer
URL. Both SHALL be reachable through `viewer_act`, and the viewer URL SHALL reflect the resulting
view when the call answers. A storey list naming an unknown storey SHALL fail with an error listing
the valid storey ids; an empty list SHALL show every storey.

#### Scenario: Close-up by camera specification

- **WHEN** `viewer_act` sets a camera by position, target and zoom, orthographic
- **THEN** the viewer shows that pose in an orthographic projection and its state reports the camera
  and projection

#### Scenario: Storey list

- **WHEN** `viewer_act` sets the shown storeys to a list of storey ids
- **THEN** the viewer draws exactly those storeys and the URL names them

#### Scenario: Unknown storey

- **WHEN** `viewer_act` sets a storey list naming a storey the model does not have
- **THEN** it fails with an error listing the valid storey ids and the shown storeys do not change

### Requirement: Viewer query tool for model elements

`viewer_query` with kind `elements` SHALL list the shown model's element ids, kinds and storeys,
filterable by kind, storey, id prefix or id list. Kind `element` SHALL answer one element's data,
its storey, whether the scene draws it (among the visible items of the shown model and its revision
layers) and its diff status while Diff is on.

#### Scenario: Element data

- **WHEN** `viewer_query` asks for an element present in the shown model
- **THEN** the answer gives its data, its storey and whether the scene draws it

#### Scenario: Element hidden by the storey selection

- **WHEN** `viewer_query` asks for an element on a storey not currently shown
- **THEN** the answer says the scene does not draw it

#### Scenario: Filtered list

- **WHEN** `viewer_query` lists elements filtered by kind and storey
- **THEN** the result contains only those elements

### Requirement: Viewer query tool for picking

`viewer_query` kind `pick` SHALL answer the element under a canvas point, given as CSS pixels from
the canvas's top-left, using the same hit test as hover. The answer SHALL give the element id, its
name and, where they apply, its diff status and whether it is a context hit. Picking SHALL work
whether or not the Ids toggle is on.

#### Scenario: Pick under a point

- **WHEN** `viewer_query` picks a canvas point over a wall with the Ids toggle off
- **THEN** the answer names that wall's element id and name

#### Scenario: Pick outside the model

- **WHEN** `viewer_query` picks a canvas point over empty space
- **THEN** the answer says no element is there

### Requirement: Viewer query tool for layers and annotations

`viewer_query` SHALL answer `layers` (elements drawn per model layer, one entry when revisions are
not stacked), `labels` (room and furnishing label rows), `diff` (changes state, ids by status,
changed parts, ghosts and outlines while Diff is on) and `constraints` (the model's resolved
constraints). The list answers `layers`, `labels` and `diff` SHALL accept an optional limit and a
filter that narrows them.

#### Scenario: Diff data

- **WHEN** a revision is shown in Diff mode and `viewer_query` asks for diff data
- **THEN** the answer lists added, changed and removed ids matching the changes panel

#### Scenario: Layers without revisions stacked

- **WHEN** `viewer_query` asks for layers while the model is shown without stacked revisions
- **THEN** the answer lists one layer with the elements it draws

### Requirement: Unknown query kind

`viewer_query` SHALL fail with an error listing the valid kinds when given a kind that does not
exist.

#### Scenario: Unknown query kind

- **WHEN** `viewer_query` is called with an unknown kind
- **THEN** it fails with an error listing the valid kinds

### Requirement: Console log tool

`viewer_logs` SHALL return recent page console entries and uncaught errors and unhandled rejections,
each with a sequence number, time, level and formatted text (with stack traces for errors), in
order, optionally filtered to entries after a sequence number and limited in count. Sequence numbers
SHALL keep rising after a clear. The buffer SHALL retain the most recent entries across viewer
remounts and in-place model reloads within the page; a browser page reload starts a new buffer.

#### Scenario: Console entry visible

- **WHEN** the page logs a warning and `viewer_logs` is called
- **THEN** the warning appears with its sequence number and level

#### Scenario: Incremental read

- **WHEN** `viewer_logs` is called with the last sequence number it returned
- **THEN** only entries with later sequence numbers are returned

#### Scenario: Uncaught error

- **WHEN** the page throws an uncaught error
- **THEN** `viewer_logs` returns it with its message and stack

### Requirement: Console log clear

`viewer_logs` with `clear` set SHALL return the entries selected by the call's filters, then empty
the buffer; entries logged afterwards SHALL have sequence numbers higher than every earlier one.

#### Scenario: Clear

- **WHEN** `viewer_logs` is called with `clear` set
- **THEN** it returns the selected entries, the next call finds the buffer empty, and a new entry's
  sequence number is higher than the cleared ones

### Requirement: Evaluation tool

`viewer_eval` SHALL run given JavaScript as the body of an asynchronous function in the page with
the viewer state snapshot, the viewer API and the inspection port in scope when they exist, plus
the page's global objects. It SHALL return the JSON result, a string form for a value that is not
JSON-serialisable, or an error with the message and stack for a throw, and SHALL stop waiting at
the given timeout.

#### Scenario: Read state by expression

- **WHEN** `viewer_eval` returns a value computed from the viewer state
- **THEN** the tool returns that value as JSON

#### Scenario: Await inside the code

- **WHEN** `viewer_eval` awaits an asynchronous call
- **THEN** the tool returns its resolved value

#### Scenario: Thrown error

- **WHEN** `viewer_eval` code throws
- **THEN** the call fails with an error carrying the message and stack

#### Scenario: Timeout

- **WHEN** `viewer_eval` code does not resolve within the timeout
- **THEN** the call fails with a timeout error, the page keeps running and the page remains
  reachable for later calls

### Requirement: Evaluation blocking code

Code that blocks the page's event loop SHALL NOT be interruptible by the timeout; the call SHALL
fail at the timeout and the page SHALL stay unresponsive until it is reloaded.

#### Scenario: Blocking code

- **WHEN** `viewer_eval` code blocks the page's event loop without yielding
- **THEN** the call fails at the timeout and the page stays unresponsive until it is reloaded

### Requirement: Canvas capture tool

`viewer_screenshot` SHALL return the viewer's rendered canvas for the current view as a PNG image
with the returned pixel dimensions and whether it was scaled. An optional maximum dimension (2048
pixels by default) SHALL bound the longest edge, scaling the image down when it is exceeded.
In-scene annotations such as labels, constraints and measurements SHALL appear; the page's toolbar
and panels SHALL NOT.

#### Scenario: Picture of the current view

- **WHEN** `viewer_screenshot` is called after a view and style are chosen
- **THEN** the returned PNG shows that view and style at the canvas's pixel size, or at the maximum
  dimension when the canvas is larger

#### Scenario: In-scene labels

- **WHEN** room labels and constraints are switched on and `viewer_screenshot` is called
- **THEN** the returned PNG shows them

#### Scenario: Large canvas scaled

- **WHEN** the canvas's longest edge exceeds the maximum dimension
- **THEN** the returned PNG's longest edge is the maximum dimension and the result says it was
  scaled

### Requirement: Result limits and truncation

JSON tool results that exceed a size limit SHALL be truncated with a marker that says so, and the
query list kinds (`elements`, `layers`, `labels`, `diff`) and `viewer_logs` SHALL accept a limit or
filter so a full result is reachable.

#### Scenario: Large evaluation result

- **WHEN** `viewer_eval` returns a value larger than the size limit
- **THEN** the result is truncated and carries a marker saying it was truncated

#### Scenario: Truncated list names its filter

- **WHEN** a query list exceeds its cap
- **THEN** the result is truncated and its marker says which filter or limit narrows it

#### Scenario: Common targeting arguments

- **WHEN** a tool is called with a client identifier and a timeout
- **THEN** the call targets that page and waits up to that timeout
