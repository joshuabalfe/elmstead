/**
 * `?perf=1`: a small panel in the corner that says how the renderer spent the last second, and why.
 * It counts frames drawn and ticks skipped, and for the drawn ones which of the renderer's reasons held
 * (see post.ts: the frame's fingerprint changed, a window after input or a call was open, a draw was
 * requested, the sharp frame after motion was owed, the heartbeat was due), and names what changed the
 * last time the fingerprint did. A viewer at rest should read no frames at all (or one a second, all
 * heartbeat, with `?heartbeat=1000`). Anything else at rest says what to look at. The panel updates once a second and is plain DOM, outside
 * the canvas.
 */
import type { DrawReason, StyledRenderer } from "./post.js";

const ORDER: readonly DrawReason[] = ["changed", "window", "request", "sharp", "heartbeat", "always"];

export function startPerfOverlay(renderer: StyledRenderer, parent: HTMLElement, signal: AbortSignal): void {
  const panel = document.createElement("pre");
  panel.id = "perf";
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
  const tick = () => {
    const now = renderer.describe();
    const seconds = Math.max(0.001, (performance.now() - at) / 1000);
    const per = (a: number, b: number) => ((a - b) / seconds).toFixed(1).padStart(5);
    const why = ORDER.map((r) => [r, now.reasons[r] - before.reasons[r]] as const)
      .filter(([, n]) => n > 0)
      .map(([r, n]) => `${r} ${n}`)
      .join(", ");
    panel.textContent = [
      `drawn   ${per(now.framesDrawn, before.framesDrawn)} /s`,
      `skipped ${per(now.framesSkipped, before.framesSkipped)} /s`,
      `why     ${why || "(nothing drew)"}`,
      `changed by  ${now.lastChangedBy || "-"}`,
      `pixel ratio ${now.pixelRatio} of ${window.devicePixelRatio}${now.moving ? ", moving" : ""}`,
    ].join("\n");
    before = now;
    at = performance.now();
  };
  const timer = window.setInterval(tick, 1000);
  signal.addEventListener("abort", () => {
    clearInterval(timer);
    panel.remove();
  });
}
