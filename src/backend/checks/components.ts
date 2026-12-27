import type { BuildingModel, DoorGlazing, WindowComponent } from "../../shared/schema/schema.js";
import { RAIL_WIDTH, slidingLeafSpans } from "../../shared/geometry/door.js";
import { windowFrameWidth } from "../../shared/geometry/window.js";
import type { Issue } from "./issue.js";

/** Twice the frame and the bars between panes must leave glass across and up. Across counts the
 * rows' own columns when `rowColumns` is present (its widest entry), else `columns`. */
function glassIssues(id: string, width: number, height: number, design?: WindowComponent): Issue[] {
  const issues: Issue[] = [];
  const frame = 2 * windowFrameWidth(design);
  const g = design?.glazing;
  const across = g ? (g.rowColumns ? Math.max(...g.rowColumns.map((r) => r.length)) : g.columns.length) : 1;
  for (const [along, length, n] of [
    ["across", width, across],
    ["up", height, g?.rows.length ?? 1],
  ] as const) {
    const bars = (n - 1) * (g?.barWidth ?? 0);
    if (frame + bars < length) continue;
    const parts = [frame ? `${frame} mm of frame` : "", bars ? `${bars} mm of bars between ${n} panes` : ""]
      .filter(Boolean)
      .join(" and ");
    issues.push({
      level: "ERROR",
      id,
      message: `${parts} leave no glass ${along}: the window is only ${length} mm ${along === "across" ? "wide" : "high"}`,
    });
  }
  return issues;
}

/**
 * A glazed door's stiles, head rail, solid lower leaf and bars must leave glass across and up. The
 * leaf is what the opening leaves after its design's frame; the framework is `railWidth` wide
 * (100 mm without it) and `solidHeight` defaults to it. A sliding door's columns are its leaves,
 * so the stiles must fit the NARROWEST leaf
 * (no bars between leaves), measured with the division's own `slidingLeafSpans`; rows and their
 * bars apply within each leaf. The width in the message rounds to whole mm, as elsewhere.
 */
function glazedDoorIssues(
  id: string,
  leafWidth: number,
  leafHeight: number,
  glazing: DoorGlazing,
  sliding = false,
): Issue[] {
  const issues: Issue[] = [];
  const r = glazing.railWidth ?? RAIL_WIDTH;
  // The same snapped leaf spans the division builds, so check and geometry agree on the plain
  // fallback even where fractional ratios land a leaf exactly on the no-glass boundary.
  const narrowest = sliding ? Math.min(...slidingLeafSpans(leafWidth, glazing.columns).map(([, w]) => w)) : leafWidth;
  // The leaf's own grid: a sliding leaf's rows divide by rowColumns, else one pane; a non-sliding
  // leaf's by rowColumns, else columns. The widest row sets the bars across, as on a window.
  const acrossCount = Math.max(
    ...glazing.rows.map((_, j) => (glazing.rowColumns?.[j] ?? (sliding ? [1] : glazing.columns)).length),
  );
  const across = 2 * r + (acrossCount - 1) * glazing.barWidth;
  if (across >= narrowest) {
    const parts = [
      `${2 * r} mm of stiles`,
      acrossCount > 1 ? `${(acrossCount - 1) * glazing.barWidth} mm of bars between ${acrossCount} panes` : "",
    ]
      .filter(Boolean)
      .join(" and ");
    issues.push({
      level: "ERROR",
      id,
      message: `${parts} leave no glass across: ${sliding ? "the door's narrowest leaf" : "the door's leaf"} is only ${Math.round(narrowest)} mm wide`,
    });
  }
  const solid = glazing.solidHeight ?? r;
  const up = solid + r + (glazing.rows.length - 1) * glazing.barWidth;
  if (up >= leafHeight) {
    const parts = [
      solid ? `${solid} mm of solid leaf` : "",
      `${r} mm head rail`,
      glazing.rows.length > 1
        ? `${(glazing.rows.length - 1) * glazing.barWidth} mm of bars between ${glazing.rows.length} panes`
        : "",
    ]
      .filter(Boolean)
      .join(" and ");
    issues.push({
      level: "ERROR",
      id,
      message: `${parts} leave no glass up: the door's leaf is only ${leafHeight} mm high`,
    });
  }
  return issues;
}

/**
 * Door and window components: each opening's componentId names a component of its own kind, a
 * door's frame leaves room for its leaf, a glazed door's framing and bars leave room for glass,
 * and a window's frame and glazing bars leave room for glass. Id uniqueness is in checkIds.
 */
export function checkComponents(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const doorList = model.components?.doors ?? [];
  const windowList = model.components?.windows ?? [];
  const doors = new Set(doorList.map((c) => c.id));
  const windows = new Set(windowList.map((c) => c.id));
  const doorDesigns = new Map(doorList.map((c) => [c.id, c]));
  const windowDesigns = new Map(windowList.map((c) => [c.id, c]));
  for (const storey of model.storeys) {
    for (const o of storey.openings) {
      if (o.componentId === undefined) {
        if (o.kind !== "door") issues.push(...glassIssues(o.id, o.width, o.height));
        continue;
      }
      const own = o.kind === "door" ? doors : windows;
      const other = o.kind === "door" ? windows : doors;
      if (!own.has(o.componentId)) {
        const why = other.has(o.componentId)
          ? `is a ${o.kind === "door" ? "window" : "door"} component`
          : "is not in components";
        issues.push({ level: "ERROR", id: o.id, message: `componentId ${o.componentId} ${why}` });
        continue;
      }
      if (o.kind === "door") {
        const design = doorDesigns.get(o.componentId);
        const frame = design?.frame?.width ?? 0;
        let frameFits = true;
        for (const [along, length] of [
          ["across", o.width],
          ["up", o.height],
        ] as const) {
          const total = along === "across" ? 2 * frame : frame;
          if (total < length) continue;
          frameFits = false;
          issues.push({
            level: "ERROR",
            id: o.id,
            message: `${total} mm of frame leaves no leaf ${along}: the door is only ${length} mm ${along === "across" ? "wide" : "high"}`,
          });
        }
        if (o.rolling && design?.glazing) {
          issues.push({
            level: "ERROR",
            id: o.id,
            message: `a rolling door's design has no glazing: ${o.componentId} has glazing, which a slatted curtain cannot carry`,
          });
        } else if (frameFits && design?.glazing) {
          issues.push(
            ...glazedDoorIssues(o.id, o.width - 2 * frame, o.height - frame, design.glazing, o.sliding ?? false),
          );
        }
        continue;
      }
      const design = windowDesigns.get(o.componentId);
      if (!design) continue;
      issues.push(...glassIssues(o.id, o.width, o.height, design));
    }
    for (const d of storey.dormers ?? []) {
      const w = d.window;
      const id = `${d.id}#window`;
      if (w.componentId === undefined) {
        issues.push(...glassIssues(id, w.width, w.height));
        continue;
      }
      if (!windows.has(w.componentId)) {
        const why = doors.has(w.componentId) ? "is a door component" : "is not in components";
        issues.push({ level: "ERROR", id, message: `componentId ${w.componentId} ${why}` });
        continue;
      }
      const design = windowDesigns.get(w.componentId);
      if (!design) continue;
      issues.push(...glassIssues(id, w.width, w.height, design));
    }
  }
  return issues;
}
