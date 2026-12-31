/**
 * The status line's notes for what the viewer could not draw, one slot for each part of the viewer that
 * has something to say. Each part sets and clears only its own, so one part's refresh never wipes
 * another's note, and the line joins them in one fixed order.
 */

/**
 * Who a note is from, in the order the status line shows them: unknown `?storeys=` ids, a stack's layers,
 * what Diff could not draw, context models that are not built, and a ground infill built for fewer
 * context groups than the model has.
 */
export const NOTE_SOURCES = ["storeys", "layers", "diff", "context", "infill"] as const;
export type NoteSource = (typeof NOTE_SOURCES)[number];

/** The sources the snapshot note (`__elmsteadNote`) mirrors: what could not be drawn, not the storeys or layers. */
export const SNAPSHOT_NOTE_SOURCES: readonly NoteSource[] = ["diff", "context", "infill"];

export interface StatusNotes {
  /** Set a source's note; an empty one clears it. */
  set(source: NoteSource, text: string): void;
  get(source: NoteSource): string;
  /** Clear every source's note. */
  clear(): void;
  /** The notes of `sources` (every source by default), joined in the fixed order. */
  text(sources?: readonly NoteSource[]): string;
}

export function createStatusNotes(): StatusNotes {
  const notes = new Map<NoteSource, string>();
  return {
    set(source, text) {
      if (text) notes.set(source, text);
      else notes.delete(source);
    },
    get: (source) => notes.get(source) ?? "",
    clear: () => notes.clear(),
    text: (sources = NOTE_SOURCES) =>
      NOTE_SOURCES.filter((s) => sources.includes(s))
        .map((s) => notes.get(s) ?? "")
        .join(""),
  };
}
