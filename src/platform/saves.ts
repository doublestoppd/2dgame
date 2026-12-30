// Browser save storage. The previous save is kept as a backup before every
// write, so an interrupted write can never destroy progress.

import { isOlderSave, loadSave, normalizeSettings, type SaveData, type Settings } from '../game/save';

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

/** The save as this tab last took it up or wrote it. */
let known: string | null = null;

/** The save to play on with: from here on this tab knows it. */
export function takeSave(): SaveData | null {
  const s = readSave();
  try {
    known = localStorage.getItem(KEY);
  } catch {
    known = null;
  }
  return s;
}

/** Does the store hold something this tab neither took up nor wrote (another tab has saved)? */
export function savedElsewhere(): boolean {
  try {
    return localStorage.getItem(KEY) !== known;
  } catch {
    return true;
  }
}

/** Is there nothing to continue but a save from an older version of the game? It stays where it is until a new game is saved. */
export function hasOlderSave(): boolean {
  try {
    return readSave() === null && isOlderSave(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

const SETTINGS = 'eoa.settings.v1';

/** Settings kept apart from the save, so they hold before a game is saved and across a new game. */
export function readSettings(): Settings | null {
  try {
    const text = localStorage.getItem(SETTINGS);
    return text === null ? null : normalizeSettings(JSON.parse(text));
  } catch {
    return null;
  }
}

export function writeSettings(s: Settings): boolean {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function writeSave(s: SaveData): boolean {
  try {
    const text = JSON.stringify(s);
    const old = localStorage.getItem(KEY);
    if (old !== null && loadSave(old)) localStorage.setItem(BACKUP, old);
    localStorage.setItem(KEY, text);
    known = text;
    return true;
  } catch {
    return false;
  }
}

/** The first save of a new game. The backup of the game before it goes too: a damaged save must never turn into somebody else's. */
export function beginSave(s: SaveData): boolean {
  if (!writeSave(s)) return false;
  try {
    localStorage.removeItem(BACKUP);
  } catch {
    // ignore
  }
  return true;
}

export function downloadSave(s: SaveData): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' }));
  a.download = `aldermere-save-${s.hero.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'hero'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export type PickResult = { status: 'ok'; save: SaveData } | { status: 'bad' } | { status: 'old' } | { status: 'cancel' };

/** Parse the text of a save file picked by the player. */
export function parseSaveFile(text: string): PickResult {
  const save = loadSave(text);
  return save ? { status: 'ok', save } : { status: isOlderSave(text) ? 'old' : 'bad' };
}

/**
 * Ask the player for a save file. Resolves 'ok' with the validated save,
 * 'bad' when the file is not a save, 'old' when it comes from an older version, or 'cancel' when no file was chosen.
 */
export function pickSaveFile(): Promise<PickResult> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    const done = (r: PickResult): void => {
      input.remove();
      resolve(r);
    };
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return done({ status: 'cancel' });
      // Saves are a few kB: refuse anything huge without reading it.
      if (file.size > 2_000_000) return done({ status: 'bad' });
      file.text().then((t) => done(parseSaveFile(t)), () => done({ status: 'bad' }));
    });
    input.addEventListener('cancel', () => done({ status: 'cancel' }));
    // Some browsers only open the picker for inputs that are in the page.
    document.body.appendChild(input);
    input.click();
  });
}
