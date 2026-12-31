/**
 * Waiting for the renderer to draw. A hidden tab (a background tab or a minimised window) pauses
 * `requestAnimationFrame`, so a hidden page resolves at once instead of hanging until it is visible:
 * the viewer's state is already applied and the canvas redraws when the tab returns.
 */
export interface FrameClock {
  readonly hidden: boolean;
  requestAnimationFrame(callback: () => void): number;
}

export function waitFrames(clock: FrameClock, count = 2): Promise<void> {
  if (clock.hidden || count <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    let left = count;
    const tick = () => {
      left--;
      if (left <= 0) resolve();
      else clock.requestAnimationFrame(tick);
    };
    clock.requestAnimationFrame(tick);
  });
}
