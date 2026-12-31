import { Button, Checkbox, Divider, HTMLSelect, Icon, Slider, Switch, Tree } from "@blueprintjs/core";
import type { IconName, TreeNodeInfo } from "@blueprintjs/core";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, HTMLAttributes } from "react";
import { CARDINAL_NAMES, CARDINALS, ELEVATION_NAMES, ELEVATIONS, type CameraView } from "../../shared/render/views.js";
import { EXISTING_ROW, existingTitle, reopenAbove, revisionTitle, rowId, toggled } from "../lib/revision-tree.js";
import { drawsGround, isStyleId, STYLE_INFO } from "../lib/view-style.js";
import { SUN_DEFAULT, sunLabel } from "../lib/sun.js";
import type { ViewerApi } from "../scene/engine.js";
import type { RevisionOption, ViewerState } from "../state/store.js";

const FALLBACK_VIEWS: { view: CameraView; label: string; title: string }[] = [
  ...CARDINALS.map((view) => ({
    view,
    label: view.toUpperCase(),
    title: `Isometric view from true ${CARDINAL_NAMES[view]}`,
  })),
  ...ELEVATIONS.map((view) => ({
    view,
    label: ELEVATION_NAMES[view],
    title: `Flat ${ELEVATION_NAMES[view].toLowerCase()} elevation`,
  })),
  { view: "top", label: "Top", title: "Top view" },
];

/**
 * Keep the viewer's keyboard shortcuts (Up / Down steps the storeys, Left / Right the revisions, D
 * toggles Diff) working after a choice from a select. They are ignored while a form control has focus,
 * and a pick from the popup or a programmatic change leaves the select focused, so the select lets go
 * of focus once it has a choice made with the pointer. A choice made with the keys (stepping through the
 * options with the arrows) keeps focus, so the stepping can go on.
 */
function useReleaseFocusAfterPick() {
  const keyboard = useRef(false);
  return {
    onKeyDown: () => {
      keyboard.current = true;
    },
    onPointerDown: () => {
      keyboard.current = false;
    },
    release: (event: ChangeEvent<HTMLSelectElement>) => {
      if (!keyboard.current) event.target.blur();
    },
  };
}

function ToolSwitch(props: {
  id: string;
  icon: IconName;
  label: string;
  title: string;
  checked: boolean;
  disabled?: boolean;
  /** Draw the switch as a child of the one above it: indented, with a connector rule. */
  nested?: boolean;
  /** The id of the element that says why the switch is as it is, for assistive technology. */
  describedBy?: string | undefined;
  innerLabel?: string;
  innerLabelChecked?: string;
  onChange: () => void;
}) {
  return (
    <Switch
      className={props.nested ? "nav-switch nav-switch-child" : "nav-switch"}
      id={props.id}
      checked={props.checked}
      disabled={props.disabled ?? false}
      aria-describedby={props.describedBy}
      alignIndicator="end"
      innerLabel={props.innerLabel ?? ""}
      innerLabelChecked={props.innerLabelChecked ?? ""}
      onChange={props.onChange}
      labelElement={
        <span className="nav-switch-label" title={props.title}>
          <Icon icon={props.icon} size={14} />
          {props.label}
        </span>
      }
    />
  );
}

/**
 * The shown model's states: Existing, with its built revisions nested beneath it, and each
 * revision's nested revisions beneath that, at any depth. Choosing a row switches in place, keeping
 * the view. A model with no revisions is a lone Existing row; Existing, and a parent revision that
 * is not built, is disabled.
 */
function RevisionTree({ state, engine }: { state: ViewerState; engine: ViewerApi | null }) {
  // Rows the user has collapsed. Another model opens fully expanded; another selection reopens the
  // rows above it (Existing, for Existing itself).
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => setCollapsed(new Set()), [state.model]);
  // The rows above every applied revision reopen, and Existing's when none is applied.
  useEffect(() => {
    const applied = state.checked.slice(0, state.step);
    setCollapsed((was) => (applied.length ? applied : [null]).reduce((open, r) => reopenAbove(open, r), was));
  }, [state.checked, state.step]);
  const clashing = new Set(state.clashes.flatMap((c) => c.layers));

  const [existing] = state.revisions;
  if (!existing) return null;
  const revisions = existing.children;
  const choose = (revision: RevisionOption) => {
    if (revision.disabled) return;
    void engine?.applyRevisionChoice(revision.value || null);
  };
  /** `blocked`: a revision above this one is not built, so it cannot be checked. */
  const toNode = (revision: RevisionOption, blocked = false): TreeNodeInfo => {
    const id = rowId(revision.value);
    const at = state.checked.indexOf(revision.value);
    const isChecked = at >= 0;
    const isApplied = isChecked && at < state.step;
    const off = revision.disabled || blocked;
    return {
      id,
      className: "revision-tree-node",
      icon: "git-branch",
      hasCaret: revision.children.length > 0,
      isExpanded: !collapsed.has(id),
      isSelected: isChecked,
      label: (
        <span className="revision-row" data-clash={clashing.has(revision.value) ? "true" : undefined}>
          <input
            type="checkbox"
            className="revision-check"
            data-revision-check={revision.value}
            checked={isChecked}
            disabled={off}
            aria-label={`Apply ${revision.text}`}
            title={isChecked ? `Uncheck ${revision.text}` : `Check ${revision.text}, on top of what is checked`}
            onChange={() =>
              void (isChecked ? engine?.uncheckRevision(revision.value) : engine?.checkRevision(revision.value))
            }
          />
          <button
            type="button"
            className="revision-tree-button"
            data-revision={revision.value}
            disabled={off}
            aria-current={isChecked ? "true" : undefined}
            title={revisionTitle(revision)}
            onClick={() => choose(revision)}
          >
            {revision.text}
          </button>
          {isChecked && !isApplied ? (
            <span className="revision-note" title="Checked, but not applied at this step">
              not applied
            </span>
          ) : null}
          {clashing.has(revision.value) ? (
            <Icon
              icon="warning-sign"
              size={12}
              className="revision-clash"
              title="Clashes with another checked revision; the later one wins (see the status line)"
            />
          ) : null}
        </span>
      ),
      childNodes: revision.children.map((child) => toNode(child, off)),
    };
  };
  const nodes: TreeNodeInfo[] = [
    {
      id: EXISTING_ROW,
      className: "revision-tree-node",
      icon: "office",
      hasCaret: revisions.length > 0,
      isExpanded: !collapsed.has(EXISTING_ROW),
      isSelected: state.checked.length === 0,
      label: (
        <button
          type="button"
          className="revision-tree-button"
          data-state="existing"
          disabled={existing.disabled}
          aria-current={state.checked.length === 0 ? "true" : undefined}
          title={existingTitle(existing, revisions)}
          onClick={() => choose(existing)}
        >
          Existing
        </button>
      ),
      childNodes: revisions.map((r) => toNode(r)),
    },
  ];
  const toggle = (node: TreeNodeInfo, open: boolean) => setCollapsed((was) => toggled(was, String(node.id), open));

  return (
    <Tree
      className="revision-tree"
      compact
      contents={nodes}
      onNodeExpand={(node) => toggle(node, true)}
      onNodeCollapse={(node) => toggle(node, false)}
    />
  );
}

export function Toolbar({ state, engine }: { state: ViewerState; engine: ViewerApi | null }) {
  const views = state.viewLabels.length ? state.viewLabels : FALLBACK_VIEWS;
  const viewsById = new Map(views.map((item) => [item.view, item]));
  const cameraSnap = (view: CameraView) => {
    const item = viewsById.get(view);
    if (!item) return null;
    return (
      <Button
        key={view}
        className={`camera-snap camera-snap-${view}`}
        data-view={view}
        title={view === "top" ? undefined : item.title}
        disabled={state.walking}
        variant="solid"
        size="small"
        onClick={() => void engine?.chooseView(view)}
      >
        {item.label}
      </Button>
    );
  };
  const storey = state.storeys[state.storeyIndex];
  // The handle's props reach the span; Blueprint's type lists only the aria labels.
  const storeyHandleProps: HTMLAttributes<HTMLSpanElement> & { "data-storey": string } = {
    id: "storeys",
    "data-storey": state.storeyCustom ? "" : (storey?.value ?? ""),
    "aria-label": "Levels",
    "aria-valuetext": state.storeyCustom ? "Custom" : (storey?.text ?? ""),
    title: "Show every storey up to and including this one (Up / Down arrows to step)",
  };
  const storeySteps = Math.max(state.storeys.length - 1, 1);
  const sunHandleProps: HTMLAttributes<HTMLSpanElement> = {
    id: "sun-slider",
    "aria-label": "Sun position, east to west",
    "aria-valuetext": sunLabel(state.sun ?? SUN_DEFAULT),
  };
  const styleInfo = STYLE_INFO.find((info) => info.id === state.style);
  const modelFocus = useReleaseFocusAfterPick();
  const styleFocus = useReleaseFocusAfterPick();
  const groundDrawn = drawsGround(state.style);

  return (
    <nav id="bar" aria-label="Viewer controls">
      <HTMLSelect
        id="model"
        fill
        aria-label="Model"
        title="Model in out/"
        value={state.model}
        onKeyDown={modelFocus.onKeyDown}
        onPointerDown={modelFocus.onPointerDown}
        onChange={(e) => {
          void engine?.chooseModel(e.target.value);
          modelFocus.release(e);
        }}
      >
        {state.models.map((model) => (
          <option key={model} value={model}>
            {model}
          </option>
        ))}
      </HTMLSelect>
      <div className="nav-group">
        <h2 className="nav-label">Model</h2>
        <div className="nav-field">
          <span className="nav-field-label">Revision</span>
          <RevisionTree state={state} engine={engine} />
        </div>
        <div className="nav-field">
          <span className="nav-field-label">Levels</span>
          <div className="storey-slider" style={{ "--storey-steps": storeySteps } as CSSProperties}>
            <Slider
              vertical
              min={0}
              max={Math.max(state.storeys.length - 1, 1)}
              stepSize={1}
              value={Math.min(state.storeyIndex, Math.max(state.storeys.length - 1, 1))}
              disabled={state.storeyDisabled}
              labelValues={state.storeys.map((_, index) => index)}
              labelRenderer={(value, options) => {
                const option = state.storeys[value];
                if (!option) return "";
                if (options?.isHandleTooltip) return <Icon icon="eye-open" size={12} />;
                return (
                  <span
                    className={value === state.storeyIndex ? "storey-option storey-option-current" : "storey-option"}
                    data-storey={option.value}
                    title={`Show ${option.text} and every storey below`}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (state.storeyDisabled) return;
                      if (!state.storeyCustom && value === state.storeyIndex) return;
                      void engine?.applyStoreyChoice(option.value);
                    }}
                  >
                    {option.text}
                  </span>
                );
              }}
              onChange={(value) => {
                const option = state.storeys[value];
                if (option) void engine?.applyStoreyChoice(option.value);
              }}
              handleHtmlProps={storeyHandleProps}
            />
          </div>
          {state.storeyCustom && <span className="nav-field-note storey-custom">Custom</span>}
        </div>
        <div className="nav-field">
          <label className="nav-field-label" htmlFor="style">
            Style
          </label>
          <HTMLSelect
            id="style"
            fill
            aria-describedby="style-description"
            value={state.style}
            disabled={!state.ready}
            onKeyDown={styleFocus.onKeyDown}
            onPointerDown={styleFocus.onPointerDown}
            onChange={(e) => {
              if (isStyleId(e.target.value)) void engine?.chooseStyle(e.target.value);
              styleFocus.release(e);
            }}
          >
            {STYLE_INFO.map((info) => (
              <option key={info.id} value={info.id} title={info.description}>
                {info.label}
              </option>
            ))}
          </HTMLSelect>
          <span id="style-description" className="nav-field-note style-description">
            {styleInfo?.description}
          </span>
        </div>
        <ToolSwitch
          id="sun"
          icon="flash"
          label="Sun"
          title="Light the model from a sun on an east to west arc, with shadows"
          checked={state.sun !== null}
          disabled={!state.ready}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleSun()}
        />
        <div className="nav-field">
          <label className="nav-field-label" htmlFor="sun-slider">
            Sun position
          </label>
          <div className="sun-slider">
            <Slider
              min={0}
              max={1}
              stepSize={0.01}
              value={state.sun ?? SUN_DEFAULT}
              disabled={state.sun === null}
              labelValues={[0, 0.5, 1]}
              labelRenderer={(value) => (value === 0 ? "E" : value === 0.5 ? "S" : value === 1 ? "W" : "")}
              onChange={(value) => engine?.setSun(value)}
              handleHtmlProps={sunHandleProps}
            />
          </div>
        </div>
        <ToolSwitch
          id="labels"
          icon="tag"
          label="Room Labels"
          title="Room labels and dimensions"
          checked={state.labels}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.toggleLabels()}
        />
        <ToolSwitch
          id="furniture"
          icon="cube"
          label="Furniture"
          title="Furniture and sanitary fittings in 3D"
          checked={state.furniture}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleFurniture()}
        />
        <ToolSwitch
          id="furniture-labels"
          icon="tag"
          label="Furniture Labels"
          title="Each furnishing's name and size (no effect while furniture is hidden)"
          checked={state.furnishingLabels}
          disabled={!state.furniture}
          nested
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.toggleFurnishingLabels()}
        />
        <ToolSwitch
          id="ground"
          icon="layers"
          label="Ground"
          title={
            groundDrawn
              ? "The ground at the building's ground level, with holes where the building stands and over sunken areas"
              : "Not drawn in Blueprint style, which draws its drafting grid instead"
          }
          checked={state.ground && groundDrawn}
          disabled={!groundDrawn}
          describedBy={groundDrawn ? undefined : "ground-note"}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleGround()}
        />
        {!groundDrawn && (
          <span id="ground-note" className="nav-field-note">
            Blueprint draws a grid instead
          </span>
        )}
        <ToolSwitch
          id="context"
          icon="layers"
          label="Context"
          title={
            state.contextAvailable
              ? "The models this one stands beside, as grey massing"
              : "This model has no context model loaded"
          }
          checked={state.context && state.contextAvailable}
          disabled={!state.contextAvailable}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleContext()}
        />
        {state.contextAvailable && state.contextGroups.length > 1 && (
          <div className="nav-switch-child context-groups" role="group" aria-label="Context groups">
            {state.contextGroups.map((group) => (
              <Checkbox
                key={group.id}
                id={`context-group-${group.id}`}
                className="context-group"
                checked={group.on}
                label={group.name}
                onChange={() => void engine?.toggleContextGroup(group.id)}
              />
            ))}
          </div>
        )}
        <ToolSwitch
          id="xray"
          icon={state.xray ? "eye-open" : "eye-off"}
          label="Transparency"
          title="Draw the elements see-through; with Diff, only the unchanged ones"
          checked={state.xray}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.toggleXray()}
        />
        <ToolSwitch
          id="diff"
          icon="comparison"
          label="Revision Diff"
          title={`Colour what this revision adds, changes and removes, against Existing (D)`}
          checked={state.diff}
          disabled={!state.diffAvailable}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleDiff()}
        />
      </div>
      <Divider />
      <div className="nav-group">
        <h2 className="nav-label">Camera</h2>
        <div className="camera-elevations">
          {cameraSnap("front")}
          {cameraSnap("back")}
          {cameraSnap("left")}
          {cameraSnap("right")}
          {cameraSnap("top")}
        </div>
        <div className="camera-pad">
          {cameraSnap("n")}
          {cameraSnap("w")}
          {cameraSnap("e")}
          {cameraSnap("s")}
        </div>
        <ToolSwitch
          id="orthographic"
          icon="grid"
          label="Orthographic"
          title="Orthographic keeps parallel edges parallel; off draws the view in perspective. Camera snaps choose their own."
          checked={state.orthographic}
          disabled={state.walking}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleOrthographic()}
        />
        <ToolSwitch
          id="walk"
          icon="walk"
          label="First Person"
          title="Free-fly first-person camera (W/S fly, A/D strafe, Q/E down and up)"
          checked={state.walking}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => void engine?.toggleWalk()}
        />
      </div>
      <Divider />
      <div className="nav-group">
        <h2 className="nav-label">Tools</h2>
        <ToolSwitch
          id="constraints"
          icon="selection"
          label="Show Constraints"
          title="Measured constraints as red labels and dotted lines"
          checked={state.constraints}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.toggleConstraints()}
        />
        <ToolSwitch
          id="ids"
          icon="property"
          label="Show IDs on Hover"
          title="Element ids on hover"
          checked={state.ids}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.toggleIds()}
        />
        <ToolSwitch
          id="perf"
          icon="dashboard"
          label="Show FPS"
          title="Frames per second drawn, and why the viewer is drawing"
          checked={state.perf}
          innerLabel="Off"
          innerLabelChecked="On"
          onChange={() => engine?.togglePerf()}
        />
        <Button
          id="measure"
          icon="map-marker"
          title="Measure between two points"
          active={state.measuring}
          aria-pressed={state.measuring}
          fill
          variant="minimal"
          alignText="left"
          onClick={() => void engine?.toggleMeasure()}
        >
          Measure
        </Button>
        <Button
          id="clear"
          icon="eraser"
          title="Remove all measurements"
          disabled={!state.canClear}
          fill
          variant="minimal"
          alignText="left"
          onClick={() => engine?.clearMeasurements()}
        >
          Clear
        </Button>
      </div>
      <div id="status" role="status">
        {state.status}
      </div>
    </nav>
  );
}
