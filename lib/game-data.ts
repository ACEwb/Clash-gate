// ── GENERATED GAME DATA ───────────────────────

export const P: Record<string, string | null> = {
  '.': null, 'K': '#080c14', 'k': '#14202e',
  'W': '#dce8f4', 'w': '#90a8bc',
  'Y': '#f8d018', 'y': '#b09010',
  'F': '#e8b870', 'f': '#c07838',
  'O': '#e09030', 'o': '#9c6020',
  'V': '#9030c8', 'v': '#5a188a',
  'B': '#2070d8', 'b': '#0c3ea0',
  'R': '#e02828', 'r': '#941010',
  'G': '#22c838', 'g': '#108820',
  'T': '#10b880', 't': '#087048',
  'M': '#d020a8', 'm': '#8a0060',
  'A': '#6890a8', 'a': '#3c5870',
  'D': '#7c3c10', 'd': '#3e1a06',
  'H': '#d05020', 'h': '#883010',
  'C': '#38b8f0', 'c': '#1868b8',
  'X': '#f88020', 'x': '#b04010',
  'Z': '#f0f0a0', 'z': '#b0b060',
  'N': '#1a2840', 'n': '#0e1828',
  'Q': '#e8e0d0', 'q': '#a09080',
  'S': '#ff8888', 's': '#cc4444',
  'I': '#88ffcc', 'i': '#40b880',
  'L': '#cc88ff', 'l': '#884ab8',
  'E': '#ff4444', 'e': '#881818',
};

const BASE_SPRITES: Record<string, string[] | string[][]> = {
  king: [
    ['..YYYY..', '.YYYYYY.', '..FFFF..', '.FKWWKF.', '.OOOOOO.', 'OOOOOOOOO', '.OOOOOO.', '.oooooo.', '.oK..Ko.', 'oKK..Ko.', '..K..KK.'],
    ['..YYYY..', '.YYYYYY.', '..FFFF..', '.FKWWKF.', '.OOOOOO.', 'OOOOOOOOO', '.OOOOOO.', '.oooooo.', '.oK..Ko.', '.KK..KoK', '.KK..K..'],
  ],
  skeleton: [
    ['.WWWW.', 'WwWWwW', 'WWWWWW', '.WWWW.', 'W....W', '.WWWW.', 'W....W', 'WW..WW', '.WW.W.'],
    ['.WWWW.', 'WwWWwW', 'WWWWWW', '.WWWW.', 'W....W', '.WWWW.', 'W....W', '.WW.WW', '.W.WW.'],
  ],
  hog: [
    ['..FFF...', '.FFFFFf.', '.FKfKFF.', 'HHFfFFHH', 'HHHHHHHH', 'hHHHHHHh', '.hHHHHh.', '.HH..HH.', '.hh..hh.', '.KK..KK.'],
    ['..FFF...', '.FFFFFf.', '.FKfKFF.', 'HHFfFFHH', 'HHHHHHHH', 'hHHHHHHh', '.hHHHHh.', '.HH..HH.', '.KK..hh.', '.hh..KK.'],
  ],
  pekka: [
    ['.VVVVVVV.', 'VVVVVVVVV', 'VVvBBBvVV', 'VVBWwWBVV', 'VVvBBBvVV', '.VAAAAAV.', '.VAAAAAV.', '.VAaAaAV.', '..VA..AV..', '..VVV.VVV.', '..KVK..KVK', '...K....K.'],
    ['.VVVVVVV.', 'VVVVVVVVV', 'VVvBBBvVV', 'VVBWwWBVV', 'VVvBBBvVV', '.VAAAAAV.', '.VAAAAAV.', '.VAaAaAV.', '..VA..AV..', '..VVV.VVV.', '...KVK.KVK', '...K....K.'],
  ],
  dragon: [
    ['..kRRk..', '.kRXXRk.', 'kRRXXRRk', 'RXrXXrXR', 'kRRXXRRk', '.kRRRRk.', '..kRRk..', '...kk...'],
    ['..kRRk..', '.kRXXRk.', 'kRRXXRRk', 'RXrXXrXR', 'kRRXXRRk', '.kRRRRk.', '..kXWXk.', '..kRRk..'],
  ],
};

// ── GENERATE 300 SPRITES ──────────────────────
export const SPRITES: Record<string, string[] | string[][]> = { ...BASE_SPRITES };

const PALETTE_KEYS = Object.keys(P).filter(k => P[k] !== null && k !== '.');

function generateSprite(baseKey: string, id: number) {
  const base = BASE_SPRITES[baseKey];
  const newKey = `${baseKey}_${id}`;
  
  const swapMap: Record<string, string> = {};
  PALETTE_KEYS.forEach(k => {
    swapMap[k] = PALETTE_KEYS[(PALETTE_KEYS.indexOf(k) + id) % PALETTE_KEYS.length];
  });

  const transformRow = (row: string) => row.split('').map(c => swapMap[c] || c).join('');

  if (Array.isArray(base[0])) {
    SPRITES[newKey] = (base as string[][]).map(frame => frame.map(transformRow));
  } else {
    SPRITES[newKey] = (base as string[]).map(transformRow);
  }
  return newKey;
}

// ── GENERATE 300 CARDS ────────────────────────
export interface CardDef {
  id: number;
  nm: string;
  sk: string;
  col: string;
  cost: number;
  hp: number;
  r: number;
  sp: number;
  dm: number;
  ar: number;
  uc: number;
}

const PREFIXES = ['Elite', 'Dark', 'Mega', 'Swift', 'Iron', 'Shadow', 'Frost', 'Flame', 'Storm', 'Void'];
const SUFFIXES = ['Warrior', 'Guard', 'Rider', 'Beast', 'Knight', 'Slayer', 'Mage', 'Wraith', 'Titan', 'Ghost'];

export const CARD_DEFS: CardDef[] = [];

const BASE_TYPES = ['skeleton', 'hog', 'pekka', 'dragon'];

for (let i = 0; i < 300; i++) {
  const baseType = BASE_TYPES[i % BASE_TYPES.length];
  const spriteKey = generateSprite(baseType, i);
  
  const prefix = PREFIXES[Math.floor(i / 30) % PREFIXES.length];
  const suffix = SUFFIXES[i % SUFFIXES.length];
  
  const rarity = Math.floor(i / 100); // 0: Common, 1: Rare, 2: Epic
  const col = P[PALETTE_KEYS[i % PALETTE_KEYS.length]] || '#ffffff';

  CARD_DEFS.push({
    id: i,
    nm: `${prefix} ${suffix}`,
    sk: spriteKey,
    col: col,
    cost: 2 + (i % 6),
    hp: 40 + (i * 2) + (rarity * 100),
    r: 6 + (i % 12),
    sp: 1.0 + (Math.random() * 1.5),
    dm: 10 + (i * 1.5) + (rarity * 50),
    ar: 20 + (i % 30),
    uc: i * 50 + (rarity * 1000),
  });
}

// ── SKILL DEFS ────────────────────────────────
export const SKILL_DEFS = [
  { id: 'k0', nm: 'IRON GRIP', desc: '-1 RELOAD', path: 0, pre: null, cost: 200 },
  { id: 'k1', nm: 'QUICK DRAW', desc: '-1 RELOAD', path: 0, pre: 'k0', cost: 300 },
  { id: 'k2', nm: 'HEAVY SHOT', desc: '+10 DMG', path: 0, pre: 'k0', cost: 300 },
  { id: 'k3', nm: 'IRON SKIN', desc: '+80 MAX HP', path: 0, pre: 'k2', cost: 450 },
  { id: 't0', nm: 'GATE SENSE', desc: '+5 SPAWN', path: 1, pre: null, cost: 250 },
  { id: 't1', nm: 'AMPLIFY', desc: 'MULT +0.5', path: 1, pre: 't0', cost: 400 },
  { id: 't2', nm: 'ELXR PUMP', desc: 'REGEN +40%', path: 1, pre: 't0', cost: 300 },
  { id: 's0', nm: 'WAR DRUMS', desc: 'UNITS+20%HP', path: 2, pre: null, cost: 300 },
  { id: 's1', nm: 'ZEAL', desc: 'SPD +25%', path: 2, pre: 's0', cost: 300 },
  { id: 's2', nm: 'WAR PACK', desc: 'CAP +30', path: 2, pre: 's0', cost: 500 },
];
