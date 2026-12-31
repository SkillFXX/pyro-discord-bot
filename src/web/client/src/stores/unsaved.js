import { writable } from 'svelte/store';

// Save bars holding changes that have not been sent to the server yet
const pending = new Set();

// Incremented after each successful save
export const savedTick = writable(0);

export function setUnsaved(key, value) {
  if (value) pending.add(key);
  else pending.delete(key);
}

export function hasUnsaved() {
  return pending.size > 0;
}

export function clearUnsaved() {
  pending.clear();
}
