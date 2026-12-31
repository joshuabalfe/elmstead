# Design

## Context

See `proposal.md` for why. This design supersedes no existing requirement; the new behaviour lives in
the new `viewer-mcp` capability.

The viewer is a React page served by Vite (`src/frontend/vite/vite.config.ts`, `npm run view`). The
relevant pieces it already has:

- `createViewer(container, store)` in `src/frontend/scene/engine.ts` returns a `ViewerApi` with every
  control the toolbar uses (`chooseView`, `chooseStyle`, `applyStoreyChoice`, `checkRevision`, the
  toggles, `setSun`, …). Most changes run on the engine's serial queue and their promises resolve
  when the change has been applied and drawn; the scene modules beside the engine (`identify`,
  `labels`, `diff-mode`, `measure`, …) read the engine through a `SceneContext`.
- The page's discrete state is a plain `ViewerStore` (`ViewerState`: model, revision, storeys,
  style, switches, measurements, changes, status, error).
- The test and snapshot hooks (`window.__elmstead*`, present in every build,
  `src/shared/viewer-hooks.ts`) report scene facts for the browser tests and the snapshot driver
  (`__elmsteadRenderInfo`, `__elmsteadHover`, `__elmsteadRoomLabels`, `__elmsteadDiff`,
  `__elmsteadLayerKeys`, drawn counters).
- The Vite plugin (`src/frontend/vite/plugin.ts`) already adds routes to the dev server
  (`/models.json`, `/composed.ifc`, `/out/`, `/wasm/`), watches `out/` and tells open pages about a
  rebuilt IFC with `server.hot.send(IFC_EVENT, …)`.
- Vite's hot channel is bidirectional: a page can call `import.meta.hot.send(event, data)`, and a
  plugin receives it with `server.hot.on(event, (data, client) => …)`, where `client.send(event,
payload)` answers that one page. The plugin already depends on `server.hot`; no new WebSocket
  library or port is needed.
- The renderer is created with `preserveDrawingBuffer: true` (`engine.ts`), so the WebGL canvas can
  be read as a PNG at any time without capturing inside the draw call.
- The existing inspection loop is a Playwright script that loads the page in headless Chromium and
  screenshots it (`inspect-the-rendered-output` skill; the same driver renders the 3D snapshots).

Scope of "running viewer": a page opened from the Vite **dev** server. The preview server and the
production build (`viewer:build`) have no bridge. The hosted app (ELM-39) also runs the viewer from
a Vite dev server, so dev-server gating alone would not exclude it: the page side skips `?embed=1`
and the plugin turns the bridge off when `ELMSTEAD_BRIDGE=0`, which the hosted container sets.

## Goals / Non-Goals

**Goals:**

- An agent can read the running viewer's state, query the loaded model and scene, drive its
  controls, read the console and capture the rendered canvas, without launching a browser or
  reading PNGs for structured questions.
- It acts on the developer's own tab: same GPU, same HMR/reloads, same `?` URL state, same open
  model/revision/storey/style, and the result of an action is a real viewer state.
- Every call is request/response with a clear error when no dev server or no page is reachable.
- The bridge, dispatcher and tool logic are testable without a browser where possible.
- Nothing reaches production output; no schema, model, IFC, plan or snapshot change.

**Non-Goals:**

- Editing model files or running the pipeline through MCP; shell and file tools do that.
- Capturing the DOM toolbar, panels or overlay UI; `viewer_screenshot` returns the WebGL canvas.
- Starting or controlling a headless browser when no page is open (the Playwright recipe remains
  for that and for full-page pictures).
- Hosting, authentication, remote access, or changes to hosted chat / embed mode.
- Reworking the existing `__elmstead*` hooks or the snapshot driver.

## Decisions

### Approaches considered

(1) **A bridge inside the Vite dev server, driving the page the developer has open** (chosen).
(2) A Playwright MCP server that launches its own headless viewer: no app changes, but still a
browser with software GL, blind to the real tab and its state, and mostly a wrapper around the
existing recipe. (3) Attaching to the browser over the DevTools protocol: same tab, but a fragile
launch dance and no way to await the viewer's own queued work. (1) makes the running viewer the
program under test; its state is one store and its controls are one API, so the tools are thin.

### Transport: the Vite hot channel plus one HTTP route

The page talks to the dev server over Vite's existing hot channel (`import.meta.hot.send` /
`server.hot.on` with a per-client `send`). The stdio MCP server talks to the dev server over one
HTTP route, `POST /__elmstead/rpc`, added by the `elmstead` plugin in `configureServer` only. The
route assigns an id, sends the call to one connected page as a custom hot event, waits for the
page's reply event with the same id, and answers the HTTP request with the result or error.

- Alternative: a dedicated WebSocket or SSE endpoint. Rejected: Vite already provides a
  reconnecting, addressed channel the project already uses for `IFC_EVENT`; a second channel adds a
  protocol and a dependency for no gain.
- Alternative: the MCP server hosts the WebSocket and pages connect to it directly. Rejected: a
  page can only reach the latest MCP process, while one dev server can serve several agent sessions
  and tabs; with the dev server as hub, the page's lifetime is independent of any one agent.
- Alternative: an HTTP MCP endpoint on the dev server itself. Rejected: the port is dynamic
  (`strictPort: false`) and MCP client configuration is static; a stdio server with a discovery
  file is portable to other MCP clients and survives the dev server restarting.

The HTTP route accepts only requests whose remote address is a loopback address (`127.0.0.1`, `::1`
or its IPv4-mapped form) and answers anything else with 403, so running the dev server with
`--host` for a phone or another device does not expose `viewer_eval` to that network. The MCP server
runs on the same machine and is unaffected. Alternative: rely on Vite's default localhost bind.
Rejected: `--host` is a common developer action, and the route is one middleware check to close.

Every call has a timeout (default 30 s, overridable per tool call up to 120 s for model, revision
and eval calls). A page reload or tab close while a call is pending fails that call with a
"page disconnected/reloaded" error. Disconnection is detected from the client socket's close event
(not from a failed send, which Vite's hot channel drops silently), and the plugin removes the page
then. A timeout fails only that pending call and keeps the page registered: a slow evaluation does
not make a healthy tab unreachable.

### Hidden page (background tab or minimised window)

Browsers pause `requestAnimationFrame` in hidden tabs, and the viewer's own paths wait on it: view
and style changes await two frames or a fade, storey changes run a sweep loop of frames, `start()`
marks the viewer ready only after two frames, and the bridge would add its own two-frame wait.
Calls made from a terminal while the viewer sits behind another window would hang until the
timeout. The viewer therefore treats `document.hidden` like reduced motion: fades and storey sweeps
apply at once, and every frame wait (ready, view and style changes, the bridge's settle) returns
without waiting for frames when the page is hidden. `viewer_state` reports `hidden`; the renderer
does not draw while hidden, so `viewer_screenshot` returns the preserved drawing buffer with a note
that the page was hidden and the picture may predate later changes; the canvas redraws when the tab
becomes visible.

Alternative: require a visible tab and fail hidden calls fast. Rejected: the natural workflow is
the agent in the terminal and the viewer behind it; failing makes the tools unusable exactly then,
while skipping animations costs nothing for an unseen tab.

### Page lifecycle and readiness

The bridge starts from the `App` effect as soon as it runs, before the asynchronous viewer
creation finishes, so a page whose renderer fails to start still connects: console capture and
`viewer_state` work, and `viewer_state` reports the `error` the store recorded. The bridge holds the
`ViewerApi` once it exists. Before then, `viewer_state` reports `apiReady: false` alongside the
store state, `viewer_query` and `viewer_screenshot` return a "viewer not ready" error, `viewer_act`
returns the same error, and `viewer_eval` still runs with `store`, `inspect` and `api` undefined.
If the app remounts (Fast Refresh), the bridge is stopped and started again with the new API.

### Tool arguments and targeting

Every tool accepts the optional common arguments `client` (a connected page's id; default the most
recently connected page) and `timeoutMs` (bounded as above). `viewer_state` lists all connected
pages and reports the selected one. `viewer_act`'s `args` is a named object whose keys are the
action's parameters (for example `{ "storeys": ["ground", "first"] }`), validated against the
action's schema; a positional array is rejected. `viewer_query`'s kind and its arguments sit in one
named object alongside the common arguments.

### Discovery

When the dev server starts listening, the plugin writes `out/.viewer.json` with the loopback URL of
the dev server (and its pid); it removes the file when the server closes. The port is the one the
server actually listened on (from the HTTP server's address, since `strictPort` is false and
`--host 0.0.0.0` leaves `resolvedUrls.local` unset), and the URL is always `http://localhost:<port>`
(or `127.0.0.1`) even when `--host` exposes the server on a network: the RPC route accepts only
loopback requests. The output directory respects `ELMSTEAD_OUT_DIR` like every other output; the MCP
server reads the same variable, so a viewer and MCP server started with different values do not see
each other, which the docs state. Servers whose configured port is `0` (the browser tests and the
snapshot recipe) do not write the file, so test runs never clobber a developer's viewer. An https
dev server is not supported for the bridge (its self-signed certificate would fail the MCP server's
fetch); the docs say so. The plugin adds the RPC route, page tracking and discovery file only when
the bridge is enabled: by default on in `configureServer`, off when `ELMSTEAD_BRIDGE=0`, and never
in `configurePreviewServer`.

The MCP server resolves the URL per call: `ELMSTEAD_VIEWER_URL` if set, else the file. If the file
is missing or the server refuses the connection, the other tools return an error saying to run
`npm run view`, and `viewer_state` returns its disconnected result (see Errors below). If the dev
server is up but no page is connected, the HTTP route answers with a `no-page` error and
`viewer_state` also returns the disconnected result.

Alternative: scan likely ports. Rejected: the port can move and other dev servers may answer.
Alternative: the MCP server is itself part of `npm run view`. Rejected: MCP clients start their own
server process; the viewer stays where it is.

### Targeting a page

Each page sends a `hello` event when the bridge starts (carrying its URL) and receives an opaque
client id; it sends a further `hello` update when the shown model becomes known and when it changes,
so the page list reports the model each page shows. The plugin tracks connected pages, keyed by the
connection's client id, so an update refreshes the page's information without changing the
connection order. A call targets the most recently registered page unless the MCP tool passes
`client`; `viewer_state` lists the connected pages so an agent can choose. The dev server's RPC
route itself answers a page-list request, so `viewer_state` can list pages (and return its
disconnected result) even when no page will answer. When no page is connected the route answers
`no-page`. This handles several tabs and several agent sessions against one dev server without
broadcasting a call to all tabs.

### Page-side placement and the request dispatcher

- `src/shared/bridge.ts`: the protocol types shared by the page, the plugin and the MCP server
  (RPC request/reply, log entries, result shapes), the action and query tables and their zod
  schemas (zod is already a shared dependency); browser-safe, no Node imports.
- `src/frontend/bridge/console.ts`: installs the console/error capture before the viewer starts
  (wrapping `console` methods into a bounded ring buffer with a sequence number, listening for
  `error` and `unhandledrejection`; wrapping keeps each console method's return value and stack
  intact). Sequence numbers are monotonic for the life of the page and are not reset by a clear, so
  a `since` held before a clear never skips later entries. The buffer lives at module level, so it
  survives the viewer remounting and in-place model reloads within the page; a browser page reload
  starts a new page and a new buffer with sequence numbers starting again at 1.
- `src/frontend/bridge/handle.ts`: a pure dispatcher `handleRpc(request, deps)` over a small port
  (`store`, `api` possibly undefined, `inspect` possibly undefined, `logs`, `eval`). Unit tested with
  fakes in Node; it contains the tool semantics: action routing and argument validation, readiness
  errors, query shapes, result truncation, error mapping.
- `src/frontend/bridge/client.ts`: the `import.meta.hot` wiring — sends `hello` (and a `hello`
  update when the shown model changes), receives call events, calls `handleRpc`, sends the reply
  event; owns the console buffer. Started from the same `App` effect that creates the viewer
  (`App.tsx`) when `import.meta.env.DEV` and the URL does not ask for embed mode (`embed` absent),
  immediately and before `createViewer` resolves; the API is attached when it resolves, and the
  bridge is stopped on cleanup, so a Fast Refresh remount re-registers the new `ViewerApi`.
- `src/frontend/scene/inspect.ts`: a scene module beside the engine created with the
  `SceneContext` (like `identify`, `measure`, `labels`), exposed on `ViewerApi` as an `inspect`
  port. It reads what only the engine closure knows: the loaded model JSON, the drawn element ids,
  labels, diff state and resolved constraints, the pick under a point, and the canvas PNG. The drawn
  element ids are computed from the loaded Fragments models with the same per-model rule as the
  stacked-layer hook (`getItems`, `getVisible`, `ownerOfTag`): the shown model and the layers
  beneath it, one layer when revisions are not stacked. `element`'s drawn fact is membership in
  those ids (so storey selection and Diff visibility are reflected); `layers` lists them per model.
  Pick converts the tool's canvas-relative CSS pixel to viewport client coordinates with the
  canvas's bounding rect (the Fragments raycast takes client coordinates, as hover does), shares
  `identify`'s raycast path, and works whether or not the Ids toggle is on; its result is
  `{ id, name, status?, context? }`, matching what hover reports (removed ghosts get `status:
"removed"`, context hits `context: true`). Capture reads the canvas scaled to the optional
  maximum dimension.
- The engine wires the port and adds two `ViewerApi` methods: `setCamera(spec, proj?)` (the same
  spec as `?camera=`, reusing the existing internal function, and flushing the camera URL write
  before the call settles instead of waiting for its 250 ms debounce) and `setStoreys(ids)` (the
  same storey list as `?storeys=`). `chooseStorey` only ever selects a storey and those below it, so
  the common apply step (write `?storeys=`, update the selector, apply the storey motion, update
  the lowest elevation, status, sun and hover) is extracted from `chooseStorey` and shared with
  `setStoreys`; an unknown storey id is an error listing the valid ids, an empty list shows all
  storeys, and a custom list clears the Roof notch. The engine also treats `document.hidden` as
  reduced motion and routes its frame waits through one hidden-safe helper.

Production safety: `import.meta.env.DEV` is statically false in a build, so the bridge client,
console capture and dispatcher are dropped from the bundle; the page side checks for `embed` before
starting. The Vite config passes the server's `ELMSTEAD_BRIDGE` value into the page (`define`), so
the page-side client also skips when the server has the bridge off. The plugin mounts the RPC
route, page tracking and discovery file only in `configureServer` when `ELMSTEAD_BRIDGE` is not
`0`, never in `configurePreviewServer`, so the hosted container sets `ELMSTEAD_BRIDGE=0` alongside
its embed mode.

### MCP server process

`src/backend/mcp/` holds the stdio server: an entry that connects the MCP SDK's stdio transport to
the tool handlers, the tool definitions generated from the shared action/query table, the bridge
client (HTTP POST to `/__elmstead/rpc` with per-call timeout and error mapping), and the per-call
address resolution (`ELMSTEAD_VIEWER_URL`, then the discovery file). The server writes only
JSON-RPC protocol messages to stdout; diagnostics go to stderr, since anything else on stdout
corrupts the transport. `.mcp.json` launches it with the repo's installed `tsx` without network
fallback (`npx --no-install tsx src/backend/mcp/index.ts`), so a worktree without `node_modules`
fails fast with the install hint rather than downloading a package; `npm run mcp:viewer` runs the
same entry manually.

### Tools

All tools accept the common optional `client` and `timeoutMs` arguments described above; a tool's
own arguments are listed below. Tool results are JSON text (with `isError` for failures) except
`viewer_screenshot`, which returns an MCP image content item plus a short JSON note. Arguments are
validated with the project's zod (already a dependency); the MCP SDK is used with zod schemas for
input.

- **`viewer_state`**: connected pages (`client`, URL, model when known), the selected page's viewer
  state (`ViewerState`), whether the viewer API is ready, whether the page is hidden, the camera
  pose/projection/zoom and view height (from `__elmsteadRenderInfo`), renderer counters (style,
  post-processing, frames drawn/skipped, reasons, textures, pixel ratio), hover, the page URL, and
  whether the viewer has an error. With no page connected (including no dev server running) it
  returns a disconnected result naming `npm run view` rather than an error; a failed viewer still
  reports its error.
- **`viewer_act`** (`action`, `args?`): calls one `ViewerApi` method, mirroring its camelCase name
  and arguments: `chooseModel`, `reloadModel`, `chooseView`, `setCamera`, `chooseStyle`,
  `applyRevisionChoice`, `checkRevision`, `uncheckRevision`, `stepRevision`, `applyStoreyChoice`,
  `setStoreys`, `stepStorey`, the switches (`toggleLabels`, `toggleFurnishingLabels`,
  `toggleFurniture`, `toggleGround`, `toggleContext`, `toggleContextGroup`, `toggleConstraints`,
  `toggleIds`, `togglePerf`, `toggleMeasure`, `toggleWalk`, `toggleDiff`, `toggleXray`,
  `toggleOrthographic`, `toggleSun`), `setSun`, `clearMeasurements`, `setChangeCategory`,
  `flyToChange`. The action table gives each action's named parameters and validation (a positional
  array is rejected). It awaits the API promise, then the hidden-safe two frames so the new picture
  is drawn, and returns the fresh state; camera and view actions also flush the camera URL write so
  the returned URL is current. An unknown action fails with an error listing the actions.
- **`viewer_query`** (`kind` and its arguments):
  - `elements` — the shown model's elements from the viewer's loaded building JSON: `id`, `kind`,
    `storey`, filtered by `kind`, `storey`, `idPrefix` or `ids`, with an optional `limit`;
  - `element` — one element's JSON entry with its storey, whether the scene currently draws it
    (from the visible items of the shown model and its revision layers), and its diff status while
    Diff is on;
  - `pick` — `{ x, y }` in CSS pixels from the canvas's top-left: the element under that point
    through the same raycast hover uses (converted to viewport client coordinates with the canvas
    rect), or null; works with the Ids toggle off; returns `{ id, name, status?, context? }`;
  - `layers` — the element ids each drawn model layer currently draws from the visible items of the
    shown model and the revision layers (one entry when revisions are not stacked), optionally
    filtered to one layer and limited;
  - `labels` — room and furnishing label rows (the hooks' rows), optionally filtered by label kind
    and limited;
  - `diff` — the changes state, ids by status, detailed changed parts, ghost ids and outline counts
    while Diff is on, optionally filtered by status and limited;
  - `constraints` — the shown model's resolved constraints as the labels read them.
    The list-shaped kinds (`elements`, `layers`, `labels`, `diff`) share one cap: a list over it is
    truncated with a marker that tells the caller which filter or limit narrows it.
- **`viewer_logs`** (`since?`, `limit?`, `clear?`): entries after sequence number `since` (most
  recent `limit` by default), each with sequence, time, level and formatted text plus stack for
  errors; includes uncaught errors and unhandled rejections. `clear: true` returns the entries
  selected by the call's filters before emptying the buffer; sequence numbers keep rising after a
  clear.
- **`viewer_eval`** (`code`, `timeoutMs?`): runs `code` as the body of an async function in the page
  with `store` (the current state snapshot), `api` (the `ViewerApi`, undefined before the viewer is
  ready) and `inspect` (the inspection port, undefined before ready) in scope, plus `window` and
  `document`. Returns the JSON-serialisable result (or its string form when not serialisable),
  truncated to a sane size; a throw is a tool error with message and stack. The timeout stops the
  call waiting for a pending promise; code that blocks the page's event loop cannot be interrupted
  and freezes the tab until it is reloaded. This is the debugging escape hatch for anything the
  other tools do not expose. The bridge exists only on a loopback dev server; arbitrary code in
  one's own dev page is accepted, and the docs say so.
- **`viewer_screenshot`** (`maxDimension?`): waits for the viewer to settle (hidden-safe two frames),
  reads the WebGL canvas as PNG, and returns it as image content together with the returned pixel
  dimensions and whether it was scaled. When the longest edge exceeds `maxDimension` (default
  2048), the image is drawn scaled onto an offscreen canvas and encoded from that; the truncation
  rule does not apply to image bytes. Labels, constraints and measurements are in-scene and appear;
  the DOM toolbar and panels do not — `viewer_state` reports those. On a hidden page the picture is
  the preserved buffer and the note says so.

The tool descriptions document each argument (the action list with argument shapes, query kinds);
the list is generated from one table so the tool descriptions, validation and the shared types
cannot drift apart.

### Errors and result limits

- Missing discovery file or refused connection → the tools other than `viewer_state` return an
  error saying to run `npm run view`; `viewer_state` returns its disconnected result with the same
  hint.
- Dev server up, no page → `no-page`, naming the dev server URL; `viewer_state` returns the
  disconnected result.
- Viewer still starting or failed to start → `not-ready` for actions and queries; `viewer_state` still
  answers with the store state and error.
- Page error (unknown action, bad argument, scene not ready) → the tool returns that message as an
  error; a JS exception includes its stack.
- JSON results over a size cap (evaluations, element lists, logs) are truncated with an explicit
  marker rather than failing the call; `viewer_eval` and `viewer_query` accept filters to narrow.
  `viewer_screenshot` bounds its image with `maxDimension` instead.
- A page that is mid-load may answer with the viewer's `status`/`ready` false; tools do not block
  waiting for a model load except the `viewer_act` calls that trigger one (those await it).

### Logging and console capture

The capture wraps `console.log/info/warn/error/debug` in the page and keeps the most recent 500
entries; it is installed when the bridge module is first imported by `App` (before the viewer is
created), so load errors are caught. Error arguments carry stack traces; the wrappers preserve each
method's return value and stack. The buffer is module-level, so it survives the viewer remounting
and in-place IFC reloads; a browser page reload is a new page with a new buffer whose sequence
numbers start again at 1. `viewer_logs` clears it by returning the entries the call's filters select
and then emptying the buffer; sequence numbers continue rising, so a `since` from before the clear
remains valid.

### Docs and skills

- New `docs/mcp.md`: how to start the viewer and the MCP server, configure `.mcp.json` (Claude Code
  asks to approve a project MCP server once; other clients run `npm run mcp:viewer`), each tool with
  an example, and the limits: dev-only, loopback-only, off in embed mode and with
  `ELMSTEAD_BRIDGE=0`, the viewer and MCP server must share `ELMSTEAD_OUT_DIR`, an https dev server
  is unsupported, a hidden tab's screenshot may be the last drawn frame, and blocking code in
  `viewer_eval` freezes the tab.
- `docs/README.md`, `docs/development.md` and `AGENTS.md` link to it; `package.json` gains
  `mcp:viewer`.
- `inspect-the-rendered-output` is updated: use the MCP tools when a viewer is running for state,
  queries, driving the view and canvas pictures; keep the Playwright recipe for a headless run when
  no viewer is open and for full-page pictures; the comment about `ids=1` etc. stays.

## Risks / Trade-offs

- **A hot-channel change in Vite would break the bridge.** → The protocol is small and isolated in
  `plugin.ts` and `bridge/client.ts`; a browser test exercises it end to end, and the pinned Vite
  version makes a breaking change a deliberate upgrade.
- **No page open means no tools.** → Clear `no-page` error with the command to start one; the
  Playwright recipe remains documented for headless work.
- **Several tabs make the target ambiguous.** → Most-recent by default, listed in `viewer_state`,
  selectable with `client`.
- **Arbitrary evaluation is a code-execution surface.** → Dev server and bridge only, route accepts
  loopback requests only, absent from production builds, preview and embed mode (`embed` and
  `ELMSTEAD_BRIDGE=0`); documented. Blocking code in `viewer_eval` freezes the tab; the timeout
  covers pending promises only, and reloading the tab recovers it.
- **Screenshots are the canvas, not the UI.** → State reports the UI; full-page pictures stay with
  Playwright. Large canvases are scaled to `maxDimension` before encoding.
- **Hidden tabs pause animation frames.** → The viewer treats hidden as reduced motion and the
  bridge's frame waits have a timer fallback; a hidden page's screenshot is the preserved buffer
  and says so.
- **A pending action can outlive a page reload.** → Per-call timeouts and disconnect errors from the
  client socket close; a timeout keeps the page registered.
- **A full browser reload loses earlier console entries.** → The new page's buffer starts fresh and
  the bridge re-registers at load; startup errors after the reload are captured. Capturing across a
  reload would need storage outside the page and is not needed for the debugging loop.
- **The hosted app serves the viewer from a dev server too.** → The page skips the bridge with
  `embed` and the hosted container sets `ELMSTEAD_BRIDGE=0`; ELM-39's container change sets it.
- **Stdout pollution breaks the MCP transport.** → The server writes only JSON-RPC to stdout and all
  diagnostics to stderr; a test checks the stdout stream carries only protocol messages.
- **Existing browser tests now load the bridge client on every dev-served page.** → Console
  wrapping preserves return values and stacks; the affected browser groups run through
  `npm run test:changed` (a `src/frontend/` change selects all `browser-*` groups).
- **Discovery file stale after a crash.** → Each call probes the dev server and reports a clear
  error; a new dev server overwrites the file.

## Open Questions

None blocking. The exact output shapes of the query kinds can be tuned during implementation
without changing the capability or the approach.
