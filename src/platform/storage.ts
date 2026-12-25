// Thin wrapper over localStorage so the rest of the code never touches the
// browser storage API directly (and keeps working when storage is blocked).

/** Editor working copies: { [mapId]: serialized map text }. */
export const KEY_EDITOR_MAPS = 'eoa.editor.maps.v1';
/** Bundle handed from the editor to a playtest tab. */
export const KEY_PLAYTEST = 'eoa.playtest.bundle.v1';

export function loadJson<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text === null ? null : (JSON.parse(text) as T);
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
