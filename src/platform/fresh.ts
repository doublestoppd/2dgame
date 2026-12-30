// A tab that stays open for days would play an old version for ever. When the
// page comes back from the background, and once in a while on the title screen,
// this asks for the page's own document and compares the files it names with
// the ones that are running. A newer version is taken up by loading the page
// again: at once on the title screen, in the middle of play only in a quiet
// moment right after coming back (see src/game/resume.ts), never otherwise.
//
// Nothing is sent but the request for the page itself, to where it came from,
// and every fault (no net, no storage, half a release) means: leave it be.

/** Every version this tab has run or tried, one to a line, and when it last loaded itself. */
const TRIED = 'eoa.fresh.tried';
const LOADED = 'eoa.fresh.loaded';
/** On the title screen the question is asked this often, in seconds. */
export const ASK_EVERY = 600;
/** ... and when he comes to the title screen, unless it was asked this short a while ago. */
export const ASK_AGAIN = 20;
/** How long after its return the page still counts as just come back. */
export const BACK_FOR = 5;
/** So long an answer is good enough to load the page on it. */
export const SURE_FOR = 3;
/** After this long without an answer the question is given up. */
export const PATIENCE = 10;
/** The page never loads itself twice within this time, whatever the answers say. */
export const REST = 300;

/** What a document runs: its built scripts and styles, and the stamp of the maps. Empty for a page that was not built. */
export function versionOf(html: string): string {
  const names = new Set<string>();
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const file = /\b(?:src|href)\s*=\s*["'](?:[^"']*\/)?assets\/([\w.-]+\.(?:js|css))["']/i.exec(tag);
    if (file) names.add(file[1]!);
  }
  // Without a built script this is the development server, or not our page at all.
  if (![...names].some((n) => n.endsWith('.js'))) return '';
  const stamp = /<meta\b[^>]*\bname="maps"[^>]*\bcontent="([\w-]+)"/i.exec(html);
  return [...names].sort().concat(stamp ? [stamp[1]!] : []).join(' ');
}

export interface FreshPorts {
  /** The version that is running (versionOf the page as it was loaded). */
  running: string;
  /** The page's address, without anything a player might have added to it. */
  page: string;
  fetch(url: string, init: RequestInit): Promise<{ ok: boolean; text(): Promise<string> }>;
  /** Kept for this tab only. */
  store: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** Seconds, always growing. */
  now(): number;
  /** The time of day in seconds: it goes on from one start of the page to the next. */
  clock(): number;
  /** The title screen with nothing open; or play with nothing going on; or neither. */
  place(): 'title' | 'calm' | 'busy';
  /** Save, and note where the hero stands. False: it could not be written, so stay. */
  keep(): boolean;
  reload(): void;
}

export class Freshness {
  /** A version that is there and not running here, and when that was last seen for certain. */
  private newer = '';
  private seen = -Infinity;
  private back = -Infinity;
  private asked = -Infinity;
  /** The question that is out, if any. An answer to one that was given up is not listened to. */
  private asking: AbortController | null = null;
  private gone = false;
  private atTitle = false;

  constructor(private p: FreshPorts) {}

  /** Is this a moment in which the page may be loaded again, and what has to be written down first? (lost.ts asks too.) */
  place(): 'title' | 'calm' | 'busy' { return this.p.place(); }
  keep(): boolean { return this.p.keep(); }

  /** The page can be seen again. What was known before, or asked before, is worth nothing by now. */
  returned(): void {
    this.back = this.p.now();
    this.newer = '';
    this.giveUp();
    void this.ask();
  }

  /** Every frame: is this the moment? Cheap, and asks the net only on the title screen and rarely. */
  step(): void {
    if (this.gone || this.p.running === '') return;
    const now = this.p.now();
    if (this.asking && now - this.asked > PATIENCE) this.giveUp();
    if (this.newer === '') {
      if (now - this.asked < ASK_AGAIN) return;
      const title = this.p.place() === 'title', came = title && !this.atTitle;
      this.atTitle = title;
      if (title && (came || now - this.asked >= ASK_EVERY)) void this.ask();
      return;
    }
    const place = this.p.place();
    if (place === 'busy' || (place === 'calm' && now - this.back > BACK_FOR) || this.resting()) return;
    // Loading the page without a net would throw the running game away: so never on an old answer.
    if (now - this.seen > SURE_FOR) void this.ask();
    else this.take(place);
  }

  private take(place: 'title' | 'calm'): void {
    const version = this.newer;
    this.newer = '';
    if (this.tried().includes(version)) return;
    if (place === 'calm' && !this.p.keep()) return;
    // Without a memory of what was tried there could be a loop: then rather an old version.
    // (The one that runs now is noted as well: where two servers disagree for a while, it does not go to and fro.)
    try {
      this.p.store!.setItem(TRIED, [...this.tried(), this.p.running, version].slice(-20).join('\n'));
      this.p.store!.setItem(LOADED, String(this.p.clock()));
    } catch {
      return;
    }
    if (!this.tried().includes(version) || !this.resting()) return;
    this.gone = true;
    this.p.reload();
  }

  private read(key: string): string {
    try {
      return this.p.store?.getItem(key) ?? '';
    } catch {
      return '';
    }
  }
  private tried(): string[] {
    return this.read(TRIED).split('\n').filter((v) => v !== '');
  }
  /** It has loaded itself only a short while ago. */
  private resting(): boolean {
    const at = this.read(LOADED);
    return at !== '' && Math.abs(this.p.clock() - Number(at)) < REST;
  }

  private giveUp(): void {
    this.asking?.abort();
    this.asking = null;
  }

  async ask(): Promise<void> {
    if (this.asking || this.gone || this.p.running === '') return;
    const mine = (this.asking = new AbortController());
    this.asked = this.p.now();
    let newer = '';
    try {
      const init: RequestInit = { credentials: 'omit', referrerPolicy: 'no-referrer', signal: mine.signal };
      // ('reload': past the cache, and the answer replaces what the cache holds, so that loading the page finds it.)
      const r = await this.p.fetch(this.p.page, { ...init, cache: 'reload' });
      const there = r.ok ? versionOf(await r.text()) : '';
      if (this.asking !== mine) return;
      if (there !== '' && there !== this.p.running && !this.tried().includes(there)) {
        // A release that is only half there yet would leave a black screen.
        const main = there.split(' ').filter((n) => n.endsWith('.js') || n.endsWith('.css'));
        const all = await Promise.all(main.map((n) => this.p.fetch(new URL(`assets/${n}`, this.p.page).href, { ...init, method: 'HEAD', cache: 'no-store' })));
        if (all.every((a) => a.ok)) newer = there;
      }
    } catch {
      // no net: nothing is known
    }
    if (this.asking !== mine) return;
    this.asking = null;
    this.newer = newer;
    this.seen = this.p.now();
  }
}
