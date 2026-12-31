# Viewer MCP tools

When the viewer is running from the Vite dev server, a model can read and drive it directly through
an MCP server instead of launching a headless browser and reading screenshots. The tools talk to the
page you already have open: same GPU, same hot reloads, same URL state.

## Starting it

1. Run the viewer: `npm run view` (development only).
2. Start the MCP server. Claude Code reads the project's `.mcp.json` and asks once to approve the
   `elmstead-viewer` server. Other MCP clients run `npm run mcp:viewer` over stdio, or configure the
   same command: `./node_modules/.bin/tsx src/backend/mcp/index.ts` (run `npm install` first so
   `tsx` is present).

The dev server writes `out/.viewer.json` with the address the MCP server connects to. Set
`ELMSTEAD_VIEWER_URL` to point at a dev server elsewhere. The viewer and MCP server must use the same
`ELMSTEAD_OUT_DIR` (both default to `out/`).

## Tools

Every tool accepts two optional arguments:

- `client` — the id of the connected page to talk to. The default is the most recently connected
  page; `viewer_state` lists the pages with their ids, URLs and models (`model@revision` for a
  revision).
- `timeoutMs` — how long to wait for the page (default 30000, max 120000).

| Tool                | What it does                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `viewer_state`      | Connected pages and the selected page's state, camera, renderer counters, hover and URL. Returns a disconnected result, not an error, when no viewer or page is open. |
| `viewer_act`        | Calls one viewer control and returns the state once the change has been applied and drawn. `action` names the control, `args` is a named object of its arguments.     |
| `viewer_query`      | Reads the shown model and scene: elements, one element, pick under a canvas point, layers, labels, diff, constraints.                                                 |
| `viewer_logs`       | Recent console entries and uncaught errors with sequence numbers; `since`, `limit`, `clear`.                                                                          |
| `viewer_eval`       | Runs JavaScript in the page as the body of an async function with `store`, `api` and `inspect` in scope, returning its JSON result.                                   |
| `viewer_screenshot` | Returns the rendered canvas as a PNG, with its pixel dimensions and whether it was scaled (`maxDimension`, default 2048) or the page was hidden.                      |

### viewer_act actions

Each action mirrors the viewer API's name and takes a named object of its arguments:

- model and revision: `chooseModel({model})`, `reloadModel({name})` (an output name: `model`,
  `model@revision` or a context model), `applyRevisionChoice({rev})` (`null` shows Existing),
  `checkRevision({rev})`, `uncheckRevision({rev})`, `stepRevision({direction: 1|-1})`
- view and look: `chooseView({view})` with any viewer snap: `"sw"`, `"se"`, `"ne"`, `"nw"`, `"top"`,
  the cardinals `"n"`, `"e"`, `"s"`, `"w"`, or the elevations `"front"`, `"back"`, `"left"`,
  `"right"`; `setCamera({spec, projection?})` (the `?camera=` spec, projection
  `"orthographic"` or `"perspective"`); `chooseStyle({id: "plan"|"ifc"|"blueprint"|"drawing-wash"|"drawing-shade"})`;
  `toggleOrthographic()`, `toggleSun()`, `setSun({value})`
- storeys: `applyStoreyChoice({topId})`, `setStoreys({ids})` (the `?storeys=` list; `[]` shows all),
  `stepStorey({direction: 1|-1})`
- switches: `toggleLabels()`, `toggleFurnishingLabels()`, `toggleFurniture()`, `toggleGround()`,
  `toggleContext()`, `toggleContextGroup({group})`, `toggleConstraints()`, `toggleIds()`,
  `togglePerf()`, `toggleMeasure()`, `clearMeasurements()`, `toggleWalk()`, `toggleDiff()`,
  `toggleXray()`
- changes panel: `setChangeCategory({status: "added"|"changed"|"removed", on})`,
  `flyToChange({id, status, storey})`

A model, revision or storey name the viewer does not know fails with an error listing the valid
names, instead of silently doing nothing.

Examples:

```json
{ "action": "chooseView", "args": { "view": "nw" } }
{ "action": "chooseStyle", "args": { "id": "blueprint" } }
{ "action": "setCamera", "args": { "spec": "6,4,8,3,1,2,1", "projection": "orthographic" } }
{ "action": "setStoreys", "args": { "ids": ["storey-ground"] } }
```

### viewer_query kinds

- `elements` — `{elementKind?, storey?, idPrefix?, ids?, limit?}`: ids, kinds and storeys from the
  shown model's JSON.
- `element` — `{id}`: the element's JSON, its storey, whether the scene currently draws it (visible
  items of the shown model and revision layers) and its diff status while Diff is on.
- `pick` — `{x, y}` in CSS pixels from the canvas's top-left: the element under that point by the
  same hit test as hover, or `null`. Works with the Ids toggle off.
- `layers` — `{layer?, limit?}`: element ids each drawn model layer draws (one entry when revisions
  are not stacked).
- `labels` — `{labelKind?: "room"|"furnishing", limit?}`: room and furnishing label rows.
- `diff` — `{status?: "added"|"changed"|"removed", limit?}`: changes state, ids by status, changed
  parts, ghosts and outlines while Diff is on.
- `constraints` — the shown model's resolved constraints.

List answers over the shared cap are truncated with `"truncated": true` and a `hint` saying which
filter or limit narrows them. Separately, any tool result whose JSON exceeds 200,000 characters is
replaced by `{ "truncated": true, "hint": "...", "preview": "<the first 200,000 characters>" }`.

### viewer_logs

Returns `{ entries, truncated, latestSeq, hint? }`. `since` keeps entries with a higher sequence
number, `limit` keeps the most recent (default 200), and `clear` returns the selected entries — the
whole buffer unless `since` or `limit` narrows it — then empties it. `latestSeq` is the highest
sequence number the page has assigned; a `since` above it means a page reload reset the buffer
(sequence numbers restart at 1): the result carries a hint and a `clear` with that stale `since`
leaves the buffer intact rather than discarding entries the caller has not seen.

### viewer_eval

```json
{ "code": "return { model: store.model, storeys: store.storeys.map(s => s.value) };" }
```

The code runs as the body of an async function with `store` (the viewer state snapshot), `api` (the
viewer API) and `inspect` (the scene inspection), plus `window` and `document`. Results are JSON (or
a string form for a value JSON cannot serialise) and are truncated past 16000 characters. A thrown
error comes back with its message and stack. `timeoutMs` stops the call waiting for a pending
promise; **code that blocks the page's event loop cannot be interrupted** and freezes the tab until
it is reloaded.

## Limits

- **Development only.** The bridge exists only in the Vite dev server. Production builds, the
  preview server (`viewer:preview`), embed-mode pages (`?embed=1`) and a dev server started with
  `ELMSTEAD_BRIDGE=0` have no bridge.
- **Local only.** The dev server's `/__elmstead/rpc` route accepts loopback requests only (403
  otherwise), rejects any request carrying an `Origin` header (browser pages always send one) and
  requires `Content-Type: application/json`, so a web page in the same browser cannot call
  `viewer_eval`; `npm run view -- --host` for a phone does not expose it to that network either.
- **No https dev server.** An https development server writes no discovery record, so the MCP server
  reports no running viewer unless `ELMSTEAD_VIEWER_URL` names it (and its self-signed certificate
  is trusted by Node); use plain `http://localhost` for the bridge.
- **Hidden pages.** A background tab or minimised window pauses animation frames; the viewer treats
  it like reduced motion so calls complete, but the canvas does not redraw. `viewer_screenshot` on a
  hidden page returns the preserved canvas with a note that it may predate later changes, and
  `viewer_state` reports `hidden: true`.
- **Screenshots are the canvas.** Labels, constraints and measurements are in-scene and appear; the
  toolbar and panels do not. Use `viewer_state` for the UI state, and the Playwright recipe in the
  `inspect-the-rendered-output` skill for full-page pictures or a headless run with no viewer open.
- **Console history is per page.** Entries survive viewer remounts and in-place IFC reloads; a
  browser reload starts a new buffer with sequence numbers starting again at 1.
- **No viewer, no tools.** Start `npm run view`; tools report a clear error (`viewer_state` returns a
  disconnected result) when nothing is running.
