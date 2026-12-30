// The gifts of the eight tablets, one file each in gifts/: when the light comes out of the stone, when the spell is all
// there and shows what it is, when it folds into the wand, and when it is in; and what is heard.

import type { SPELL_INK } from '../platform/art/spellart';
import { blink } from './gifts/blink';
import { echo } from './gifts/echo';
import { flame } from './gifts/flame';
import { frost } from './gifts/frost';
import { gale } from './gifts/gale';
import { lightning } from './gifts/lightning';
import { revelation } from './gifts/revelation';
import { telekinesis } from './gifts/telekinesis';
import type { Gift } from './gifts/gift';

export type { Gift } from './gifts/gift';
export type GiftId = keyof typeof SPELL_INK;
export const GIFTS: Readonly<Record<GiftId, Gift>> = { flame, frost, telekinesis, gale, lightning, revelation, blink, echo };
