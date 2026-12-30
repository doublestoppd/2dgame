// A browser may throw away what canvases hold: the graphics process of a phone
// is ended while the page is in the background, or it runs out of memory. The
// game paints most things once and keeps them, so it would go on with holes.
//
// Two small marks tell: one on a sheet as large as a screen, one on a sheet as
// large as a tile. (Browsers keep small canvases in ordinary memory, so often
// only the large ones are gone.) Large ones gone: everything that is kept large
// is painted again. The tiles gone as well: the page is loaded anew, and in the
// middle of play the hero goes on from where he stood.

const again: (() => void)[] = [];
/** Whoever keeps large pictures says here how to forget them. */
export function onLost(forget: () => void): void { again.push(forget); }
/** All large pictures are to be painted again. */
export function paintAnew(): void { for (const f of again) f(); }

export interface LossPorts {
  /** A new sheet. */
  sheet(w: number, h: number): CanvasRenderingContext2D;
  /** Seconds, always growing. */
  now(): number;
  /** The time of day in seconds: it goes on from one start of the page to the next. */
  clock(): number;
  /** Kept for this tab only. */
  store: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** The title screen; or play with nothing going on; or neither. */
  place(): 'title' | 'calm' | 'busy';
  /** Can the page be loaded at all? */
  online(): boolean;
  /** No quiet moment, and yet he may be saved and put back where he stands (enemies about, a menu open). If not, the last save holds. */
  safe(): boolean;
  /** Save, and note where the hero stands. */
  keep(): boolean;
  reload(): void;
}
const LOADED = 'eoa.lost.loaded';
/** The page is not loaded again for this within so many seconds. */
export const REST = 60;
/** So long it waits for a quiet moment; then it goes without one, because nothing can be seen. */
export const WAIT = 2;
/** When the marks are looked at after the page has come back: at once, and when the browser has had time to sort itself out. */
const LOOKS = [0, 0.5, 2];
const INK = [37, 91, 143] as const;

export class Losses {
  private marks: { large: CanvasRenderingContext2D; small: CanvasRenderingContext2D };
  /** (Some browsers answer with noise when they are asked for pixels: then the marks say nothing.) */
  readonly sure: boolean;
  private looks: number[] = [];
  /** The tiles are gone, since then. */
  private gone = -1;

  constructor(private p: LossPorts) {
    this.marks = { large: p.sheet(160, 144), small: p.sheet(16, 16) };
    this.ink();
    this.sure = this.there(this.marks.large) && this.there(this.marks.small);
  }
  private ink(): void { for (const c of [this.marks.large, this.marks.small]) { c.fillStyle = `rgb(${INK.join(',')})`; c.fillRect(0, 0, 4, 4); } }
  private there(c: CanvasRenderingContext2D): boolean { const d = c.getImageData(1, 1, 1, 1).data; return d[3] === 255 && INK.every((v, i) => d[i] === v); }

  /** The page can be seen again, or the browser says that it has given a canvas back. */
  returned(): void { if (this.sure && this.gone < 0) { const t = this.p.now(); this.looks = LOOKS.map((s) => t + s); } }

  /** Every frame. Cheap: it looks only when there is a reason. */
  step(): void {
    const t = this.p.now();
    if (this.gone >= 0) return this.leave(t);
    if (this.looks.length === 0 || t < this.looks[0]!) return;
    this.looks.shift();
    const large = this.there(this.marks.large), small = this.there(this.marks.small);
    if (large && small) return;
    this.ink();
    paintAnew();
    if (!small) this.gone = t;
  }
  private leave(t: number): void {
    const at = this.read(), place = this.p.place();
    if (!this.p.online() || (at !== '' && Math.abs(this.p.clock() - Number(at)) < REST) || (place === 'busy' && t - this.gone < WAIT)) return;
    try { this.p.store!.setItem(LOADED, String(this.p.clock())); } catch { return; } // (without a memory it could go round and round)
    if (this.read() === '') return;
    if (place === 'calm' || (place === 'busy' && this.p.safe())) this.p.keep();
    this.gone = Infinity;
    this.p.reload();
  }
  private read(): string { try { return this.p.store?.getItem(LOADED) ?? ''; } catch { return ''; } }
}
