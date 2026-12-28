export interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

const DEFAULT_MAX_HISTORY = 60

export function createHistory<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] }
}

export function canUndo<T>(h: HistoryState<T>): boolean {
  return h.past.length > 0
}

export function canRedo<T>(h: HistoryState<T>): boolean {
  return h.future.length > 0
}

export function pushHistory<T>(
  h: HistoryState<T>,
  next: T,
  maxEntries = DEFAULT_MAX_HISTORY,
): HistoryState<T> {
  if (Object.is(h.present, next)) return h
  const nextPast = [...h.past, h.present]
  const trimmedPast =
    nextPast.length > maxEntries ? nextPast.slice(nextPast.length - maxEntries) : nextPast
  return {
    past: trimmedPast,
    present: next,
    future: [],
  }
}

export function replacePresent<T>(h: HistoryState<T>, next: T): HistoryState<T> {
  return { ...h, present: next }
}

export function undoHistory<T>(h: HistoryState<T>): HistoryState<T> {
  if (h.past.length === 0) return h
  const previous = h.past[h.past.length - 1]
  return {
    past: h.past.slice(0, -1),
    present: previous,
    future: [h.present, ...h.future],
  }
}

export function redoHistory<T>(h: HistoryState<T>): HistoryState<T> {
  if (h.future.length === 0) return h
  const next = h.future[0]
  return {
    past: [...h.past, h.present],
    present: next,
    future: h.future.slice(1),
  }
}
