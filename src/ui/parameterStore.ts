import { DEFAULT_PARAMS } from '../types/index.ts';
import type { AudioParams } from '../types/index.ts';

let snapshot = DEFAULT_PARAMS;
const subscribers = new Set<() => void>();
let apply: ((params: AudioParams) => void) | undefined;

export function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
export const getSnapshot = () => snapshot;
export function reflectParams(params: AudioParams) {
  snapshot = params;
  for (const listener of subscribers) listener();
}
export function connectEditor(onEdit: (params: AudioParams) => void) { apply = onEdit; }
export function editParams(patch: Partial<AudioParams>) {
  const next = { ...snapshot, ...patch };
  reflectParams(next);
  apply?.(next);
}
