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
