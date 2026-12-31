import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChangesPanel } from "./components/ChangesPanel.js";
import { Compass } from "./components/Compass.js";
import { Hints } from "./components/Hints.js";
import { MeasurementList } from "./components/MeasurementList.js";
import { Toolbar } from "./components/Toolbar.js";
import { useViewerShortcuts } from "./hooks/useViewerShortcuts.js";
import { IFC_EVENT, type IfcEventPayload } from "./lib/ifc-event.js";
import type { BridgeHandle } from "./bridge/client.js";
import { createViewer, type ViewerApi } from "./scene/engine.js";
import type { ViewerStore } from "./state/store.js";

export interface AppProps {
  store: ViewerStore;
}

export function App({ store }: AppProps) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [engine, setEngine] = useState<ViewerApi | null>(null);
  const container = useRef<HTMLDivElement>(null);
  useViewerShortcuts(engine, state);

  useEffect(() => {
    if (!container.current) return;
    let cancelled = false;
    let off: (() => void) | undefined;
    let bridge: BridgeHandle | undefined;
    let api: ViewerApi | null = null;
    // The MCP bridge connects before the viewer finishes creating, so a viewer that fails to start
    // still connects and reports its error; embed mode and ELMSTEAD_BRIDGE=0 leave it off.
    const embed = new URLSearchParams(location.search).has("embed");
    if (import.meta.env.DEV && !embed && !__ELMSTEAD_BRIDGE_OFF__) {
      void import("./bridge/client.js").then(({ startBridge }) => {
        if (cancelled) return;
        bridge = startBridge(store);
        if (api) bridge.setApi(api);
      });
    }
    const viewer = createViewer(container.current, store);
    viewer
      .then(async (created) => {
        if (cancelled) return;
        api = created;
        bridge?.setApi(created);
        setEngine(created);
        if (import.meta.hot) {
          // The engine holds a notice that arrives before it has shown the first model.
          const onIfc = (payload: IfcEventPayload) =>
            // A rebuilt IFC outside this page's picture is not something to reload; ignore it.
            void created.reloadModel(payload.name).catch(() => {});
          import.meta.hot.on(IFC_EVENT, onIfc);
          off = () => import.meta.hot?.off(IFC_EVENT, onIfc);
        }
        await created.start();
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = String(error);
        store.set({ status: message, error: message });
      });
    // Fast Refresh or a remount runs this effect again: the next viewer gets the container to itself.
    return () => {
      cancelled = true;
      off?.();
      bridge?.stop();
      setEngine(null);
      void viewer.then(
        (created) => created.dispose(),
        () => {},
      );
    };
  }, [store]);

  useEffect(() => {
    document.body.dataset.style = state.style; // the stylesheet restyles the compass for the sheet
  }, [state.style]);

  useEffect(() => {
    document.body.classList.toggle("measuring", state.measuring);
  }, [state.measuring]);

  return (
    <>
      <div id="container" ref={container} />
      <Toolbar state={state} engine={engine} />
      <Hints state={state} />
      <MeasurementList state={state} />
      <ChangesPanel changes={state.changes} engine={engine} />
      <Compass engine={engine} />
    </>
  );
}
