import { useEffect } from "react";
import { isEmbedded, MODELS_MESSAGE, showRequest, type ModelsMessage } from "../lib/embed.js";
import { joinName, splitName } from "../lib/revisions.js";
import type { ViewerApi } from "../scene/engine.js";
import type { ViewerState, ViewerStore } from "../state/store.js";

const builtNames = async (): Promise<string[]> => (await (await fetch("/models.json")).json()) as string[];

/**
 * In embed mode, show what the embedding page asks for and tell it which models are built, each
 * time that changes. Does nothing for a viewer opened on its own. See lib/embed.ts.
 */
export function useEmbedBridge(engine: ViewerApi | null, store: ViewerStore, state: ViewerState): void {
  const embedded = isEmbedded();

  useEffect(() => {
    if (!embedded || !engine) return;
    let queue = Promise.resolve();
    const onMessage = (event: MessageEvent) => {
      const request = showRequest(event);
      if (!request) return;
      queue = queue.then(async () => {
        if (!(await builtNames()).includes(request.model)) return; // unknown or not built: ignored
        // The store, not the rendered state: a switch just made may not have rendered yet.
        const s = store.getSnapshot();
        const { model, revision } = splitName(request.model);
        if (joinName(s.model, s.revision) !== request.model) {
          if (model === s.model) await engine.applyRevisionChoice(revision);
          else await engine.show(request.model);
        }
        const now = store.getSnapshot();
        if (request.diff !== undefined && request.diff !== now.diff && (!request.diff || now.diffAvailable))
          await engine.toggleDiff();
      });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [embedded, engine, store]);

  // The revision tree changes when a model is rebuilt or another is shown: post the list then.
  const shown = joinName(state.model, state.revision);
  const tree = JSON.stringify(state.revisions);
  useEffect(() => {
    if (!embedded || !state.model) return;
    let cancelled = false;
    void builtNames()
      .then((models) => {
        if (cancelled) return;
        const message: ModelsMessage = { type: MODELS_MESSAGE, models, shown, diff: state.diff };
        window.parent.postMessage(message, "*");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [embedded, shown, tree, state.diff, state.model]);
}
