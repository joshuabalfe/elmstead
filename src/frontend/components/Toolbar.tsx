import { Button, Divider, HTMLSelect, Icon, Slider, Switch, Tree } from "@blueprintjs/core";
import type { IconName, TreeNodeInfo } from "@blueprintjs/core";
import { useEffect, useState } from "react";
import type { CSSProperties, HTMLAttributes } from "react";
import { CARDINAL_NAMES, CARDINALS, ELEVATION_NAMES, ELEVATIONS, type CameraView } from "../../shared/render/views.js";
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

function ToolSwitch(props: {
  id: string;
  icon: IconName;
  label: string;
  title: string;
  checked: boolean;
  disabled?: boolean;
  /** Draw the switch as a child of the one above it: indented, with a connector rule. */
  nested?: boolean;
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

/** What the shown revision is diffed against: its parent revision's own name, or Existing. */
function diffBase(chain: string | null): string {
  const segments = chain?.split("@") ?? [];
  return segments.length > 1 ? segments.at(-2)! : "Existing";
}

/** The tree node ids above revision `chain` (`a@b` → Existing and `a`), so they can be expanded. */
function ancestorIds(chain: string | null): string[] {
  if (chain === null) return [];
  const segments = chain.split("@");
  return [
    "revision:existing",
    ...segments.slice(0, -1).map((_, i) => `revision:${segments.slice(0, i + 1).join("@")}`),
  ];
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
  useEffect(
    () =>
      setCollapsed((was) => {
        const open = new Set(state.revision === null ? ["revision:existing"] : ancestorIds(state.revision));
        return new Set([...was].filter((id) => !open.has(id)));
      }),
    [state.revision],
  );

  const [existing] = state.revisions;
  if (!existing) return null;
  const revisions = existing.children;
  const choose = (revision: RevisionOption) => {
    if (revision.disabled) return;
    void engine?.applyRevisionChoice(revision.value || null);
  };
  const toNode = (revision: RevisionOption): TreeNodeInfo => {
    const id = `revision:${revision.value}`;
    const selected = state.revision === revision.value;
    return {
      id,
      className: "revision-tree-node",
      icon: "git-branch",
      hasCaret: revision.children.length > 0,
      isExpanded: !collapsed.has(id),
      isSelected: selected,
      label: (
        <button
          type="button"
          className="revision-tree-button"
          data-revision={revision.value}
          disabled={revision.disabled}
          aria-current={selected ? "true" : undefined}
          title={
            revision.disabled
              ? `${revision.text} is not built`
              : `${revision.text} (Left / Right arrows step revisions)`
          }
          onClick={() => choose(revision)}
        >
          {revision.text}
        </button>
      ),
      childNodes: revision.children.map(toNode),
    };
  };
  const firstBuilt = (rows: RevisionOption[]): RevisionOption | undefined => {
    for (const r of rows) {
      const found = r.disabled ? firstBuilt(r.children) : r;
      if (found) return found;
    }
    return undefined;
  };
  const nodes: TreeNodeInfo[] = [
    {
      id: "revision:existing",
      className: "revision-tree-node",
      icon: "office",
      hasCaret: revisions.length > 0,
      isExpanded: !collapsed.has("revision:existing"),
      isSelected: state.revision === null,
      label: (
        <button
          type="button"
          className="revision-tree-button"
          data-state="existing"
          disabled={existing.disabled}
          aria-current={state.revision === null ? "true" : undefined}
          title={
            existing.disabled
              ? `Existing is not built; opens ${firstBuilt(revisions)?.text ?? "no revision"}`
              : `Existing${revisions.length ? " (Left / Right arrows step revisions)" : ""}`
          }
          onClick={() => choose(existing)}
        >
          Existing
        </button>
      ),
      childNodes: revisions.map(toNode),
    },
  ];
  const toggle = (node: TreeNodeInfo, open: boolean) =>
    setCollapsed((was) => {
      const next = new Set(was);
      if (open) next.delete(String(node.id));
      else next.add(String(node.id));
      return next;
    });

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

  return (
    <nav id="bar" aria-label="Viewer controls">
      <HTMLSelect
        id="model"
        fill
        aria-label="Model"
        title="Model in out/"
        value={state.model}
        onChange={(e) => void engine?.chooseModel(e.target.value)}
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
          title={`Colour what this revision adds, changes and removes, against ${diffBase(state.revision)} (D)`}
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
