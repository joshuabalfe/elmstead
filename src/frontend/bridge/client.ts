/**
 * The page's MCP bridge client: registers with the dev server over Vite's hot channel, answers its
 * requests with `handleRpc`, and sends a `hello` update when the shown model changes. Started from
 * the `App` effect in development, before the viewer finishes creating; the API is attached once it
 * resolves, so a viewer that failed to start still connects.
 */
import {
  HELLO_EVENT,
  RPC_REPLY_EVENT,
  RPC_REQUEST_EVENT,
  type RpcMethod,
  type RpcReply,
  type RpcRequest,
} from "../../shared/bridge.js";
import type { ViewerApi } from "../scene/engine.js";
import type { ViewerStore } from "../state/store.js";
import { logBuffer } from "./console.js";
import { handleRpc, type PagePort } from "./handle.js";

interface HotChannel {
  send(event: string, data?: unknown): void;
  on(event: string, listener: (data: unknown) => void): void;
  off(event: string, listener: (data: unknown) => void): void;
}

export interface BridgeHandle {
  /** Attach the viewer API once the viewer has been created. */
  setApi(api: ViewerApi): void;
  /** Unregister from the hot channel and stop watching the store. */
  stop(): void;
}

export function startBridge(store: ViewerStore): BridgeHandle {
  const hot = import.meta.hot as unknown as HotChannel | undefined;
  let api: ViewerApi | undefined;
  const page: PagePort = {
    hidden: () => document.hidden,
    url: () => location.href,
    renderInfo: () => window.__elmsteadRenderInfo?.() ?? null,
    hover: () => window.__elmsteadHover ?? null,
  };

  function send(event: string, data: unknown): void {
    try {
      hot?.send(event, data);
    } catch {
      // The page is going away; nothing to tell the dev server.
    }
  }

  /** The shown model, as `model` or `model@revision`, or "" before one is chosen. */
  function shownName(): string {
    const snapshot = store.getSnapshot();
    if (!snapshot.model) return "";
    return snapshot.revision ? `${snapshot.model}@${snapshot.revision}` : snapshot.model;
  }

  function hello(): void {
    const model = shownName();
    send(HELLO_EVENT, { url: location.href, ...(model ? { model } : {}) });
  }

  const onRequest = (data: unknown): void => {
    if (typeof data !== "object" || data === null) return;
    const request = data as Partial<RpcRequest>;
    if (typeof request.id !== "number" || typeof request.method !== "string") return;
    const id = request.id;
    void handleRpc(
      {
        method: request.method as RpcMethod,
        ...(request.params !== undefined ? { params: request.params } : {}),
        ...(typeof request.timeoutMs === "number" ? { timeoutMs: request.timeoutMs } : {}),
      },
      {
        store,
        ...(api ? { api, inspect: api.inspect } : {}),
        logs: logBuffer,
        page,
      },
    ).then((reply: RpcReply) => send(RPC_REPLY_EVENT, { id, ...reply }));
  };

  let lastShown = shownName();
  const unsubscribe = store.subscribe(() => {
    const next = shownName();
    if (next === lastShown) return;
    lastShown = next;
    hello();
  });

  hot?.on(RPC_REQUEST_EVENT, onRequest);
  hello();

  return {
    setApi(next) {
      api = next;
    },
    stop() {
      hot?.off(RPC_REQUEST_EVENT, onRequest);
      unsubscribe();
    },
  };
}
