/**
 * The renderer's debug panel, switched by the **Show FPS** control in the viewer's Tools section or
 * shown from the start by `?perf=1`: a small panel in the corner that says how the renderer spent the
 * last second, and why. It counts frames drawn and ticks skipped, and for the drawn ones which of the
 * renderer's reasons held (see post.ts: the frame's fingerprint changed, a window after input or a call
 * was open, a draw was requested, the sharp frame after motion was owed, the heartbeat was due), and
 * names what changed the last time the fingerprint did. A viewer at rest should read no frames at all
 * (or one a second, all heartbeat, with `?heartbeat=1000`). Anything else at rest says what to look at.
 *
 * The first line is the recent drawing rate, in frames a second. A viewer at rest draws nothing, so the
 * rate is kept for `HOLD_MS` after the last frame drawn and then reads `idle`: an orbit leaves its rate
 * on the panel for a moment, and a viewer doing nothing does not read zero as though it were slow.
 *
 * The panel updates once a second and is plain DOM, outside the canvas. It is created hidden; showing it
 * starts the update and hiding it stops it.
 */
import type { DrawReason, StyledRenderer } from "./post.js";

const ORDER: readonly DrawReason[] = ["changed", "window", "request", "sharp", "heartbeat", "always"];

/** How long, in milliseconds, the panel keeps showing the rate it last saw after the last frame drawn. */
const HOLD_MS = 2000;

/** The panel: created hidden, updated once a second while it is shown. */
export interface PerfOverlay {
  /** Show or hide the panel; the update runs only while it is shown. */
  setVisible(visible: boolean): void;
  visible(): boolean;
}

export function createPerfOverlay(renderer: StyledRenderer, parent: HTMLElement, signal: AbortSignal): PerfOverlay {
  const panel = document.createElement("pre");
  panel.id = "perf-panel";
  panel.hidden = true;
  Object.assign(panel.style, {
    position: "fixed",
    right: "8px",
    bottom: "8px",
    margin: "0",
    padding: "6px 8px",
    font: "11px/1.35 ui-monospace, Menlo, monospace",
    color: "#e8e8e8",
    background: "rgba(20, 20, 20, 0.82)",
    borderRadius: "4px",
    pointerEvents: "none",
    zIndex: "10",
    whiteSpace: "pre",
  });
  parent.appendChild(panel);
  let before = renderer.describe();
  let at = performance.now();
  let timer = 0;
  let lastRate = 0;
  let lastDrawnAt = -Infinity;
  const tick = () => {
    const now = performance.now();
    const described = renderer.describe();
    const seconds = Math.max(0.001, (now - at) / 1000);
    const per = (a: number, b: number) => ((a - b) / seconds).toFixed(1).padStart(5);
    const rate = (described.framesDrawn - before.framesDrawn) / seconds;
    if (rate > 0) {
      lastRate = rate;
      lastDrawnAt = now;
    }
    const fps = now - lastDrawnAt <= HOLD_MS ? String(Math.round(lastRate)).padStart(5) : " idle";
    const why = ORDER.map((r) => [r, described.reasons[r] - before.reasons[r]] as const)
      .filter(([, n]) => n > 0)
      .map(([r, n]) => `${r} ${n}`)
      .join(", ");
    panel.textContent = [
      `fps     ${fps}`,
      `drawn   ${per(described.framesDrawn, before.framesDrawn)} /s`,
      `skipped ${per(described.framesSkipped, before.framesSkipped)} /s`,
      `why     ${why || "(nothing drew)"}`,
      `changed by  ${described.lastChangedBy || "-"}`,
      `pixel ratio ${described.pixelRatio} of ${window.devicePixelRatio}${described.moving ? ", moving" : ""}`,
    ].join("\n");
    before = described;
    at = now;
  };
  const start = () => {
    before = renderer.describe();
    at = performance.now() - 1000; // the first reading is a second's worth, with nothing drawn yet
    lastRate = 0;
    lastDrawnAt = -Infinity;
    tick();
    timer = window.setInterval(tick, 1000);
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
  };
  signal.addEventListener("abort", () => {
    stop();
    panel.remove();
  });
  return {
    setVisible(visible) {
      if (visible === !panel.hidden) return;
      panel.hidden = !visible;
      if (visible) start();
      else stop();
    },
    visible: () => !panel.hidden,
  };
}
