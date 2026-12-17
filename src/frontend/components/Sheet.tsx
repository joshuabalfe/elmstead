import { useEffect, useState } from "react";
import { drawsSheet } from "../lib/view-style.js";
import type { ViewerApi } from "../scene/engine.js";
import type { ViewerState } from "../state/store.js";

/**
 * The furniture of an architect's sheet, drawn over Drawing - Shade: a title block, and in an
 * which says whether the view is orthographic or perspective. (The north
 * arrow is the viewer's compass, restyled for the sheet.)
 */
export function Sheet({ engine, state }: { engine: ViewerApi | null; state: ViewerState }) {
  const [view, setView] = useState<{ orthographic: boolean } | null>(null);
  const shown = drawsSheet(state.style);

  useEffect(() => {
    if (!engine || !shown) return;
    return engine.onSheet(setView);
  }, [engine, shown]);

  if (!shown) return null;
  const title = state.model;
  const revision = state.revision || "Existing";
  return (
    <div id="sheet" aria-label="Drawing title block">
      {/* Four lines ruled one at a time, each running a little past its corner and a little off true, as a hand draws a border. */}
      <svg className="sheet-border" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round">
          <path vectorEffect="non-scaling-stroke" d="M-1.2 3.2 L101.4 2.2" />
          <path vectorEffect="non-scaling-stroke" d="M98.6 -2 L99.4 102.6" />
          <path vectorEffect="non-scaling-stroke" d="M102 96.6 L-1.8 97.8" />
          <path vectorEffect="non-scaling-stroke" d="M1.4 102.4 L0.6 -1.6" />
        </g>
      </svg>
      <div className="sheet-title">
        <div className="sheet-name">{title}</div>
        <div className="sheet-sub">
          {revision} · {view?.orthographic ? "Axonometric" : "Perspective"}
        </div>
      </div>
    </div>
  );
}
