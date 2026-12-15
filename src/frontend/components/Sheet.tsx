import { useEffect, useState } from "react";
import { lengthText, scaleBar } from "../lib/scale-bar.js";
import { drawsSheet } from "../lib/view-style.js";
import type { ViewerApi } from "../scene/engine.js";
import type { ViewerState } from "../state/store.js";

/**
 * The furniture of an architect's sheet, drawn over Drawing - Shade: a title block, and in an
 * orthographic view, where a length on the screen is a length in the model, a scale bar. (The north
 * arrow is the viewer's compass, restyled for the sheet.)
 */
export function Sheet({ engine, state }: { engine: ViewerApi | null; state: ViewerState }) {
  const [view, setView] = useState<{ orthographic: boolean; metresPerPixel: number } | null>(null);
  const shown = drawsSheet(state.style);

  useEffect(() => {
    if (!engine || !shown) return;
    return engine.onSheet(setView);
  }, [engine, shown]);

  if (!shown) return null;
  const bar = view?.orthographic ? scaleBar(view.metresPerPixel) : null;
  const title = state.model;
  const revision = state.revision || "Existing";
  return (
    <div id="sheet" aria-label="Drawing title block">
      <div className="sheet-title">
        <div className="sheet-name">{title}</div>
        <div className="sheet-sub">
          {revision} · {view?.orthographic ? "Axonometric" : "Perspective"}
        </div>
      </div>
      {bar && (
        <svg
          className="sheet-scale"
          width={bar.px + 24}
          height="34"
          role="img"
          aria-label={`Scale bar, ${lengthText(bar.metres)}`}
        >
          <g transform="translate(12 8)" stroke="currentColor" fill="none" strokeWidth="1.2">
            <rect x="0" y="6" width={bar.px / 2} height="5" fill="currentColor" />
            <rect x={bar.px / 2} y="6" width={bar.px / 2} height="5" />
            <path d={`M0 2 V17 M${bar.px / 2} 4 V15 M${bar.px} 2 V17`} />
          </g>
          <g fill="currentColor" fontSize="10" textAnchor="middle" stroke="none">
            <text x="12" y="32">
              0
            </text>
            <text x={12 + bar.px} y="32">
              {lengthText(bar.metres)}
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}
