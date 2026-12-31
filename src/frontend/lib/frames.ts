/**
 * Waiting for the renderer to draw. A hidden tab (a background tab or a minimised window) pauses
 * `requestAnimationFrame`, so a hidden page resolves at once instead of hanging until it is visible:
 * the viewer's state is already applied and the canvas redraws when the tab returns.
 */
export interface FrameClock {
  readonly hidden: boolean;
  requestAnimationFrame(callback: () => void): number;
  /**
   * Subscribe to visibility changes (document's visibilitychange); returns an unsubscribe. When the
   * page becomes hidden mid-wait, waitFrames resolves at once instead of waiting for frames a hidden
   * tab never draws.
   */
  onVisibilityChange?(listener: () => void): () => void;
}

export function waitFrames(clock: FrameClock, count = 2): Promise<void> {
  if (clock.hidden || count <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    let left = count;
    let done = false;
    let off: (() => void) | undefined;
    const finish = () => {
      if (done) return;
      done = true;
      off?.();
      resolve();
    };
    const tick = () => {
      left--;
      if (left <= 0) finish();
      else clock.requestAnimationFrame(tick);
    };
    if (clock.onVisibilityChange)
      off = clock.onVisibilityChange(() => {
        if (clock.hidden) finish();
      });
    clock.requestAnimationFrame(tick);
  });
}
