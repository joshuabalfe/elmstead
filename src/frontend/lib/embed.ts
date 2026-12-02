/**
 * Embed mode, `?embed=1`: the viewer inside another page, such as the hosted chat, which chooses
 * the model itself. The model picker and revision tree are hidden, and the embedding page drives
 * the shown model with a message and hears which models are built:
 *
 *   parent → viewer  { type: "elmstead:show", model: "house@idea", diff: true }
 *   viewer → parent  { type: "elmstead:models", models: ["house", "house@idea"], shown: "house", diff: false }
 *
 * A viewer opened on its own neither listens nor posts.
 */

export const SHOW_MESSAGE = "elmstead:show";
export const MODELS_MESSAGE = "elmstead:models";

export interface ShowMessage {
  type: typeof SHOW_MESSAGE;
  model: string;
  diff?: boolean;
}

export interface ModelsMessage {
  type: typeof MODELS_MESSAGE;
  /** Every built model and revision, by full name. */
  models: string[];
  /** The full name shown, and whether Diff is on. */
  shown: string;
  diff: boolean;
}

/** True for `?embed=1` in a frame; a viewer opened on its own, even with the flag, is not embedded. */
export function isEmbedded(search: string = location.search, win: Window = window): boolean {
  return new URLSearchParams(search).get("embed") === "1" && win.parent !== win;
}

/** The show request in a message event, or undefined when it is not one from the embedding page. */
export function showRequest(event: MessageEvent, parent: Window = window.parent): ShowMessage | undefined {
  if (event.source !== parent) return undefined;
  const d: unknown = event.data;
  if (typeof d !== "object" || d === null) return undefined;
  const m = d as Partial<ShowMessage>;
  if (m.type !== SHOW_MESSAGE || typeof m.model !== "string") return undefined;
  return { type: SHOW_MESSAGE, model: m.model, ...(typeof m.diff === "boolean" ? { diff: m.diff } : {}) };
}
