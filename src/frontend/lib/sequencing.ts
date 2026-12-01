/**
 * The two ordering helpers the viewer's reloads and view changes share, apart from the scene so the
 * rules can be tested without a browser.
 */

/** Tasks that run one after another, so two quick changes can't interleave their work. */
export interface TaskQueue {
  /**
   * Run `task` after every earlier one. A failure is the task's own: the queue carries on with the
   * next one either way. With `onError` the failure is handled there and this resolves; without it,
   * this rejects with the failure.
   */
  enqueue(task: () => Promise<void>, onError?: (error: unknown) => void): Promise<void>;
  /** Resolves once nothing is queued, including tasks queued while it waited. */
  idle(): Promise<void>;
}

export function createTaskQueue(): TaskQueue {
  let chain: Promise<void> = Promise.resolve();
  return {
    enqueue(task, onError) {
      const turn = chain.then(task);
      const settled = onError ? turn.catch(onError) : turn;
      // The caller sees its own failure; the next task starts regardless.
      chain = settled.catch(() => {});
      return settled;
    },
    async idle() {
      for (let waiting = chain; ; waiting = chain) {
        await waiting;
        if (waiting === chain) break;
      }
    },
  };
}

/**
 * Pauses the renderer while a scene is replaced, so the canvas keeps showing the previous picture
 * until the new one is complete. Holds nest: the renderer draws again only when the last one ends.
 */
export interface FrameHold {
  /** Pause drawing; call the result to end this hold. */
  hold(): () => void;
  /** Hold for the duration of `work`, ending the hold when it settles. */
  during(work: () => Promise<void>): Promise<void>;
}

export function createFrameHold(setDrawing: (on: boolean) => void): FrameHold {
  let holding = 0;
  const hold = () => {
    holding++;
    setDrawing(false);
    return () => setDrawing(--holding === 0);
  };
  return {
    hold,
    async during(work) {
      const release = hold();
      try {
        await work();
      } finally {
        release();
      }
    },
  };
}
