// Ikoner fra Lucide. Bare de vi bruker, blir med i den ferdige siden.
import {
  createElement, House, Swords, ListOrdered, ChartNoAxesColumn, History, Sun, Moon, SunMoon, Share2, Play, Pause, Plus, Minus, X,
  Undo2, Users, Trophy, ArrowUp, ArrowDown, ChevronRight, ChevronLeft, ChevronDown, Settings2, QrCode, Tv, Pencil, Trash2, Download, Copy, Shuffle, Scale,
  Search, Volume2, VolumeOff, Vibrate, VibrateOff, SkipForward, TimerReset, UserRoundPen, Flag, Info, Repeat, Maximize, CloudOff, Image, Check, Lock,
} from 'lucide';

const IKONER = {
  hjem: House, spill: Swords, tabell: ListOrdered, statistikk: ChartNoAxesColumn, historikk: History, sol: Sun, måne: Moon, auto: SunMoon,
  del: Share2, start: Play, pause: Pause, pluss: Plus, minus: Minus, lukk: X, angre: Undo2, folk: Users, pokal: Trophy, opp: ArrowUp, ned: ArrowDown,
  høyre: ChevronRight, venstre: ChevronLeft, åpne: ChevronDown, innstillinger: Settings2, qr: QrCode, tv: Tv, rediger: Pencil, slett: Trash2, lastned: Download, kopier: Copy,
  stokk: Shuffle, vekt: Scale, søk: Search, lyd: Volume2, lydløs: VolumeOff, vibrer: Vibrate, ikkevibrer: VibrateOff, hopp: SkipForward, mertid: TimerReset,
  bytt: UserRoundPen, flagg: Flag, info: Info, gjenta: Repeat, fullskjerm: Maximize, frakoblet: CloudOff, bilde: Image, hake: Check, lås: Lock,
};

export function ikon(navn, størrelse = 20) {
  const node = createElement(IKONER[navn], { width: størrelse, height: størrelse, 'stroke-width': 2 });
  node.setAttribute('aria-hidden', 'true');
  node.classList.add('ikon');
  return node;
}
