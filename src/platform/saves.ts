// Browser save storage. The previous save is kept as a backup before every
// write, so an interrupted write can never destroy progress.

import { loadSave, type SaveData } from '../game/save';

const KEY = 'eoa.save.v1';
const BACKUP = 'eoa.save.v1.bak';

export function readSave(): SaveData | null {
  for (const key of [KEY, BACKUP]) {
    try {
      const s = loadSave(localStorage.getItem(key));
      if (s) return s;
    } catch {
      // storage unavailable: fall through
    }
  }
  return null;
}

export function writeSave(s: SaveData): boolean {
  try {
    const text = JSON.stringify(s);
    const old = localStorage.getItem(KEY);
    if (old !== null && loadSave(old)) localStorage.setItem(BACKUP, old);
    localStorage.setItem(KEY, text);
    return true;
  } catch {
    return false;
  }
}

export function downloadSave(s: SaveData): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' }));
  a.download = `aldermere-save-${s.hero.toLowerCase()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Ask the player for a save file; resolves with its parsed content or null. */
export function pickSaveFile(): Promise<SaveData | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      resolve(file ? loadSave(await file.text()) : null);
    };
    input.click();
  });
}
