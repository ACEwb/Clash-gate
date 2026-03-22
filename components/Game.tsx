'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';

import { P, SPRITES, CARD_DEFS, SKILL_DEFS, CardDef } from '@/lib/game-data';

// ── TYPES ─────────────────────────────────────
interface Entity {
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

interface Unit extends Entity {
  sk: string;
  col: string;
  spd: number;
  dm: number;
  ar: number;
  atkT: number;
  vx: number;
  vy: number;
  bob: number;
  faceL: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dm: number;
  r: number;
  life: number;
}

interface Gate {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  bad: boolean;
  type: 'flat' | 'mul' | 'div' | 'dmg' | 'slow' | 'gamble';
  val: number;
  hit: boolean;
  hitT: number;
  gamble: boolean;
}

interface Turret extends Entity {
  arm: boolean;
  fort: boolean;
  fireT: number;
  angle: number;
  dead: boolean;
  sprKey: string;
  dm: number;
  pinX?: number;
}

interface Pin {
  x: number;
  y: number;
  r: number;
  ok: boolean;
  done: boolean;
}

interface PinGroup {
  x: number;
  done: boolean;
  pns: Pin[];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
  r: number;
}

interface Floater {
  wx: number;
  wy: number;
  msg: string;
  col: string;
  life: number;
  vy: number;
}

interface Enemy extends Unit {
  dead: boolean;
}

interface EnemyBullet extends Bullet {}

// ── CONSTANTS ─────────────────────────────────
const W = 410, H = 270, WALL = 36, MAX_ELX = 10;
const CT = WALL, CB = H - WALL, CY = H / 2, WORLD_W = 5600;

const GSYMS = [
  { id: 'sword', col: '#b0c0d8', weight: 4 },
  { id: 'coin', col: '#f8d018', weight: 4 },
  { id: 'crown', col: '#f0c030', weight: 3 },
  { id: 'skull', col: '#dce8f4', weight: 2 },
  { id: 'star', col: '#f0f080', weight: 1 },
  { id: 'bomb', col: '#e82020', weight: 2 },
];

const GPOOL: string[] = [];
for (const s of GSYMS) for (let i = 0; i < s.weight; i++) GPOOL.push(s.id);

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // ── GAME STATE ────────────────────────────────
  const [gameState, setGameState] = useState<'MENU' | 'PLAY' | 'SHOP' | 'SKILL' | 'GAMBLE' | 'WIN' | 'OVER' | 'EXTRACT'>('MENU');
  const [coins, setCoins] = useState(0);
  const [skills, setSkills] = useState<Record<string, boolean>>({});
  const [cOwned, setCOwned] = useState<Record<number, boolean>>({ 0: true, 1: true });
  const [cLevel, setCLevel] = useState<Record<number, number>>({});
  
  // Refs for high-frequency game logic
  const stateRef = useRef(gameState);
  const coinsRef = useRef(coins);
  const skillsRef = useRef(skills);
  const cOwnedRef = useRef(cOwned);
  const cLevelRef = useRef(cLevel);
  const frameRef = useRef(0);
  const animTRef = useRef(0);
  const camXRef = useRef(0);
  const camXtRef = useRef(0);
  const shakeRef = useRef(0);
  const flashTRef = useRef(0);
  const flashCRef = useRef('#e8202040');
  const scoreRef = useRef(0);
  const elixirRef = useRef(5);
  const elixTickRef = useRef(0);
  const activeCRef = useRef(0);
  const armyNRef = useRef(0);
  const zoneMsgRef = useRef('');
  const zoneMsgTRef = useRef(0);
  const nextSpawnXRef = useRef(1800);
  const levelRef = useRef(1);
  
  const plRef = useRef({ x: 120, y: CY, r: 8, hp: 200, maxHp: 200, angle: 0, fireCd: 0, invince: 0, slow: 0, bob: 0 });
  const bulletsRef = useRef<Bullet[]>([]);
  const gatesRef = useRef<Gate[]>([]);
  const turretsRef = useRef<Turret[]>([]);
  const armyRef = useRef<Unit[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const ebRef = useRef<EnemyBullet[]>([]);
  const partsRef = useRef<Particle[]>([]);
  const floatersRef = useRef<Floater[]>([]);
  const pinGroupsRef = useRef<PinGroup[]>([]);
  const zoneMarkersRef = useRef<{ x: number; label: string; shown: boolean }[]>([]);
  const thRef = useRef<{ x: number; y: number; hp: number; maxHp: number; fireT: number; dead: boolean; hitFlash: number } | null>(null);
  const bossRef = useRef<Turret | null>(null);
  const chopperRef = useRef<{ x: number; y: number; r: number; active: boolean; spin: number; spinSpd: number } | null>(null);
  const bossSpawnedRef = useRef(false);
  
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ sx: W / 2, sy: CY, down: false, click: false });
  const hovIdRef = useRef<string | null>(null);

  const smRef = useRef({ fr: 0, bd: 0, hp: 0, gb: 0, gm: 1, em: 1, uH: 1, uS: 1, cap: 0 });

  // Gamble State
  const gsRef = useRef({
    active: false,
    phase: 'idle' as 'idle' | 'spinning' | 'result',
    reels: [
      { pos: 0, spd: 0, stop: 0, done: false },
      { pos: 0, spd: 0, stop: 0, done: false },
      { pos: 0, spd: 0, stop: 0, done: false }
    ],
    results: ['coin', 'coin', 'coin'],
    spinT: 0,
    reward: null as any,
    flash: 0,
    flashCol: '#f8d018',
  });

  // ── AUDIO ─────────────────────────────────────
  const acRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    stateRef.current = gameState;
    coinsRef.current = coins;
    skillsRef.current = skills;
    cOwnedRef.current = cOwned;
    cLevelRef.current = cLevel;
  }, [gameState, coins, skills, cOwned, cLevel]);

  const initAudio = useCallback(() => {
    if (!acRef.current) {
      try {
        acRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      } catch (e) {}
    }
  }, []);

  const beep = useCallback((f: number, dur: number, tp: OscillatorType = 'square', vol = 0.1, d = 0) => {
    if (!acRef.current) return;
    try {
      const o = acRef.current.createOscillator();
      const gn = acRef.current.createGain();
      o.connect(gn);
      gn.connect(acRef.current.destination);
      o.type = tp;
      o.frequency.value = f;
      const t0 = acRef.current.currentTime + d;
      gn.gain.setValueAtTime(vol, t0);
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }, []);

  const sfx = useCallback((n: string) => {
    switch (n) {
      case 'shoot': beep(380, .04, 'square', .07); break;
      case 'hit': beep(180, .08, 'sawtooth', .14); break;
      case 'die': beep(110, .5, 'sawtooth', .22); beep(80, .6, 'sawtooth', .18, .1); break;
      case 'good': [660, 880, 1100].forEach((f, i) => beep(f, .07, 'square', .12, i * .06)); break;
      case 'bad': beep(130, .28, 'sawtooth', .2); break;
      case 'coin': beep(1000, .04, 'sine', .1); beep(1200, .05, 'sine', .09, .04); break;
      case 'spawn': beep(440, .06, 'square', .1); break;
      case 'boss': beep(80, .4, 'sawtooth', .22); beep(60, .5, 'sawtooth', .18, .1); break;
      case 'win': [550, 770, 990, 1320].forEach((f, i) => beep(f, .1, 'sine', .14, i * .09)); break;
      case 'buy': [660, 880, 1100].forEach((f, i) => beep(f, .07, 'square', .1, i * .07)); break;
      case 'skill': [440, 660, 880, 1100].forEach((f, i) => beep(f, .07, 'square', .1, i * .06)); break;
    }
  }, [beep]);

  // ── HELPERS ───────────────────────────────────
  const rebuildSM = () => {
    const sm = { fr: 0, bd: 0, hp: 0, gb: 0, gm: 1, em: 1, uH: 1, uS: 1, cap: 0 };
    if (skillsRef.current.k0) sm.fr++;
    if (skillsRef.current.k1) sm.fr++;
    if (skillsRef.current.k2) sm.bd += 10;
    if (skillsRef.current.k3) sm.hp += 80;
    if (skillsRef.current.t0) sm.gb += 5;
    if (skillsRef.current.t1) sm.gm += 0.5;
    if (skillsRef.current.t2) sm.em += 0.4;
    if (skillsRef.current.s0) sm.uH += 0.2;
    if (skillsRef.current.s1) sm.uS += 0.25;
    if (skillsRef.current.s2) sm.cap += 30;
    smRef.current = sm;
  };

  const cardStats = (id: number) => {
    const b = CARD_DEFS[id];
    const lv = cLevelRef.current[id] || 0;
    const lf = 1 + (lv >= 1 ? .25 : 0) + (lv >= 2 ? .25 : 0) + (lv >= 3 ? .25 : 0);
    return {
      ...b,
      hp: Math.round(b.hp * lf * smRef.current.uH),
      dm: Math.round(b.dm * (1 + (lv >= 2 ? .2 : 0))),
      sp: +(b.sp * (1 + (lv >= 3 ? .2 : 0)) * smRef.current.uS).toFixed(2),
      ar: Math.round(b.ar * (lv >= 2 ? .85 : 1))
    };
  };

  const d2 = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;

  // ── RENDER HELPERS ────────────────────────────
  const drawSpr = (g: CanvasRenderingContext2D, id: string, x: number, y: number, sc = 2, flipX = false) => {
    const def = SPRITES[id];
    if (!def) return;
    const rows = (Array.isArray(def[0])) ? (def as string[][])[animTRef.current % def.length] : (def as string[]);
    const rx = Math.round(x), ry = Math.round(y);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const cw = row.length;
      for (let c = 0; c < cw; c++) {
        const ch = flipX ? row[cw - 1 - c] : row[c];
        const col = P[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(rx + c * sc, ry + r * sc, sc, sc);
      }
    }
  };

  const sw = (id: string, sc = 2) => {
    const d = SPRITES[id];
    if (!d) return 0;
    const r = Array.isArray(d[0]) ? d[0] : d;
    return (r as string[])[0].length * sc;
  };

  const sh = (id: string, sc = 2) => {
    const d = SPRITES[id];
    if (!d) return 0;
    const r = Array.isArray(d[0]) ? d[0] : d;
    return (r as string[]).length * sc;
  };

  const px = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill?: string, stroke?: string, lw = 1) => {
    const rx = Math.round(x), ry = Math.round(y);
    if (fill) { g.fillStyle = fill; g.fillRect(rx, ry, w, h); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(rx + .5, ry + .5, w - 1, h - 1); }
  };

  const pxtxt = (g: CanvasRenderingContext2D, str: string | number, x: number, y: number, col = '#dce8f4', sz = 6, al: CanvasTextAlign = 'left') => {
    g.font = `${sz}px var(--font-game), monospace`;
    g.textAlign = al;
    g.fillStyle = col;
    g.fillText(String(str), Math.round(x), Math.round(y));
    g.textAlign = 'left';
  };

  const bar = useCallback((g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, bg: string, fg: string, bd?: string) => {
    px(g, x, y, w, h, bg, bd);
    if (frac > 0) px(g, x, y, Math.ceil(w * Math.min(1, Math.max(0, frac))), h, fg);
  }, []);

  const btn = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, hot = false, bg = '#0e1828', bd = '#3858b0', tc = '#d0e8ff') => {
    px(g, x, y, w, h, hot ? '#1a2e5a' : bg, hot ? '#80a8ff' : bd, hot ? 2 : 1);
    if (hot) { px(g, x, y, w, 2, 'rgba(255,255,255,0.12)'); }
    pxtxt(g, label, x + w / 2, y + h / 2 + 3, tc, 5, 'center');
  };

  // ── GAME LOGIC ────────────────────────────────
  const initRun = useCallback(() => {
    rebuildSM();
    bulletsRef.current = [];
    ebRef.current = [];
    gatesRef.current = [];
    turretsRef.current = [];
    armyRef.current = [];
    enemiesRef.current = [];
    partsRef.current = [];
    floatersRef.current = [];
    pinGroupsRef.current = [];
    zoneMarkersRef.current = [];
    bossRef.current = null;
    thRef.current = null;
    chopperRef.current = null;
    bossSpawnedRef.current = false;
    scoreRef.current = 0;
    elixirRef.current = 5;
    elixTickRef.current = 0;
    activeCRef.current = 0;
    armyNRef.current = 0;
    frameRef.current = 0;
    animTRef.current = 0;
    camXRef.current = 0;
    camXtRef.current = 0;
    shakeRef.current = 0;
    flashTRef.current = 0;
    zoneMsgRef.current = '';
    zoneMsgTRef.current = 0;
    levelRef.current = 1;
    
    plRef.current = { x: 120, y: CY, r: 8, hp: 200 + smRef.current.hp, maxHp: 200 + smRef.current.hp, angle: 0, fireCd: 0, invince: 0, slow: 0, bob: 0 };
    nextSpawnXRef.current = 1800;

    // Level Gen
    const zmk = (x: number, label: string) => zoneMarkersRef.current.push({ x, label, shown: false });
    const gp = (x: number, cy: number, lA: string, bA: boolean, tA: Gate['type'], vA: number, lB: string, bB: boolean, tB: Gate['type'], vB: number) => {
      const gh = 70, gap = 40;
      const ab = (t: string, v: number) => t === 'flat' ? v + smRef.current.gb : t === 'mul' ? v + (smRef.current.gm - 1) : v;
      gatesRef.current.push({ x, y: cy - gap / 2 - gh, w: 60, h: gh, label: lA, bad: bA, type: tA, val: ab(tA, vA), hit: false, hitT: 0, gamble: false });
      gatesRef.current.push({ x, y: cy + gap / 2, w: 60, h: gh, label: lB, bad: bB, type: tB, val: ab(tB, vB), hit: false, hitT: 0, gamble: false });
    };
    const addT = (x: number, y: number, arm: boolean) => {
      turretsRef.current.push({ x, y, r: arm ? 18 : 14, hp: arm ? 200 : 100, maxHp: arm ? 200 : 100, arm, fort: false, fireT: Math.random() * 60 | 0, angle: 0, dead: false, sprKey: arm ? 'turret_arm' : 'turret', hitFlash: 0, dm: arm ? 25 : 15 });
    };

    const addE = (x: number, y: number, type: 'skeleton' | 'hog' | 'pekka' | 'dragon') => {
      const def = CARD_DEFS.find(c => c.sk.startsWith(type)) || CARD_DEFS[0];
      enemiesRef.current.push({
        x, y, r: def.r, hp: def.hp * 0.8, maxHp: def.hp * 0.8, hitFlash: 0,
        sk: def.sk, col: '#ff4444', spd: def.sp * 0.7, dm: def.dm * 0.5, ar: 120, atkT: Math.random() * 60,
        vx: 0, vy: 0, bob: Math.random() * Math.PI * 2, faceL: true, dead: false
      });
    };

    zmk(300, 'ZONE 1: ENTRY');
    gp(280, CY, '+5', false, 'flat', 5, '÷2', true, 'div', 2);
    gp(480, CY, '+8', false, 'flat', 8, '−20', true, 'dmg', 20);
    addE(600, CY - 40, 'skeleton');
    addE(600, CY + 40, 'skeleton');
    addE(700, CY, 'skeleton');

    zmk(780, 'ZONE 2: GAUNTLET');
    addT(760, CY - 80, false); addT(760, CY + 80, false);
    addE(1100, CY - 50, 'hog');
    addE(1100, CY + 50, 'hog');
    gp(920, CY, '×2', false, 'mul', 2, '÷3', true, 'div', 3);
    
    zmk(1300, 'ZONE 3: REINFORCED');
    addT(1400, CY - 100, true); addT(1400, CY + 100, true);
    addE(1500, CY - 30, 'pekka');
    addE(1500, CY + 30, 'pekka');
    gp(1600, CY, '+20', false, 'flat', 20, '×1.5', false, 'mul', 1.5);
    
    thRef.current = { x: 4860, y: CY, hp: 2000, maxHp: 2000, fireT: 0, dead: false, hitFlash: 0 };
    chopperRef.current = { x: 5220, y: CY - 18, r: 38, active: false, spin: 0, spinSpd: 0 };

    setGameState('PLAY');
  }, []);

  const spawnChunk = useCallback((x: number) => {
    const lvl = levelRef.current;
    if (lvl > 30) {
      setGameState('WIN');
      return;
    }
    const diffMult = 1 + (lvl - 1) * 0.25; // 25% increase per level - very aggressive
    const gateNerf = Math.max(0.1, 1 - (lvl - 1) * 0.04); // Gates get 4% worse per level

    const gp = (x: number, cy: number, lA: string, bA: boolean, tA: Gate['type'], vA: number, lB: string, bB: boolean, tB: Gate['type'], vB: number) => {
      const gh = 70, gap = 40;
      const ab = (t: string, v: number) => {
        let base = t === 'flat' ? v + smRef.current.gb : t === 'mul' ? v + (smRef.current.gm - 1) : v;
        if (!bA && !bB) { // If it's a "good" gate, apply nerf
           if (t === 'flat') base *= gateNerf;
           if (t === 'mul') base = 1 + (base - 1) * gateNerf;
        }
        return base;
      };
      gatesRef.current.push({ x, y: cy - gap / 2 - gh, w: 60, h: gh, label: lA, bad: bA, type: tA, val: ab(tA, vA), hit: false, hitT: 0, gamble: false });
      gatesRef.current.push({ x, y: cy + gap / 2, w: 60, h: gh, label: lB, bad: bB, type: tB, val: ab(tB, vB), hit: false, hitT: 0, gamble: false });
    };

    const addT = (x: number, y: number, arm: boolean) => {
      const hp = (arm ? 200 : 100) * diffMult;
      turretsRef.current.push({ x, y, r: arm ? 18 : 14, hp, maxHp: hp, arm, fort: false, fireT: Math.random() * 60 | 0, angle: 0, dead: false, sprKey: arm ? 'turret_arm' : 'turret', hitFlash: 0, dm: (arm ? 25 : 15) * diffMult });
    };

    const addE = (x: number, y: number, type: 'skeleton' | 'hog' | 'pekka' | 'dragon') => {
      const def = CARD_DEFS.find(c => c.sk.startsWith(type)) || CARD_DEFS[0];
      enemiesRef.current.push({
        x, y, r: def.r, hp: def.hp * 0.8 * diffMult, maxHp: def.hp * 0.8 * diffMult, hitFlash: 0,
        sk: def.sk, col: '#ff4444', spd: def.sp * 0.7 * (1 + (lvl - 1) * 0.02), dm: def.dm * 0.5 * diffMult, ar: 120, atkT: Math.random() * 60,
        vx: 0, vy: 0, bob: Math.random() * Math.PI * 2, faceL: true, dead: false
      });
    };

    zoneMarkersRef.current.push({ x, label: `LEVEL ${lvl}`, shown: false });

    const r = Math.random();
    if (r < 0.3) {
      gp(x, CY, `+${Math.round(10 * gateNerf)}`, false, 'flat', 10, '−' + Math.round(15 * diffMult), true, 'dmg', 15 * diffMult);
      for (let i = 0; i < Math.min(3 + lvl, 10); i++) {
        addE(x + 200 + i * 40, CY + (Math.random() - 0.5) * 160, 'skeleton');
      }
    } else if (r < 0.6) {
      gp(x, CY, '×' + (1 + (1 * gateNerf)).toFixed(1), false, 'mul', 2, '÷2', true, 'div', 2);
      addT(x + 150, CY - 100, lvl > 10);
      addT(x + 150, CY + 100, lvl > 5);
      if (lvl > 15) addT(x + 250, CY, true);
    } else {
      gp(x, CY, `+${Math.round(25 * gateNerf)}`, false, 'flat', 25, '×' + (1 + (0.5 * gateNerf)).toFixed(1), false, 'mul', 1.5);
      addE(x + 200, CY - 40, 'hog');
      addE(x + 200, CY + 40, 'hog');
      if (lvl > 8) addE(x + 300, CY, 'pekka');
      if (lvl > 20) addE(x + 400, CY, 'dragon');
    }

    levelRef.current++;
    nextSpawnXRef.current += 1000;
  }, []);

  const spawnUnits = useCallback((n: number, wx: number, wy: number) => {
    const def = cardStats(activeCRef.current);
    const nn = Math.min(n, MAX_ARMY() - armyNRef.current);
    if (nn <= 0) return;
    for (let i = 0; i < nn; i++) {
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 48;
      armyRef.current.push({
        x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d,
        hp: def.hp, maxHp: def.hp, r: def.r, col: def.col, sk: def.sk,
        spd: def.sp, dm: def.dm, ar: def.ar, atkT: Math.random() * def.ar | 0,
        vx: 0, vy: 0, bob: Math.random() * Math.PI * 2, faceL: false, hitFlash: 0
      });
      armyNRef.current++;
    }
    burst(wx, wy, CARD_DEFS[activeCRef.current].col, 22);
    shakeRef.current = Math.min(shakeRef.current + 3, 28);
    sfx('spawn');
  }, [sfx]);

  const burst = (wx: number, wy: number, col: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4.5;
      partsRef.current.push({ x: wx, y: wy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 16 + Math.random() * 22, col, r: 1 + Math.random() * 2.5 });
    }
  };
  const MAX_ARMY = () => 100 + smRef.current.cap;

  const floatAt = (x: number, y: number, label: string, col = '#fff') => {
    floatersRef.current.push({ wx: x, wy: y - 6, msg: label, col, life: 80, vy: -0.35 });
  };

  const trigGate = useCallback((gt: Gate) => {
    if (gt.hit) return;
    gt.hit = true;
    gt.hitT = 90;
    if (gt.gamble) {
      startGamble();
      return;
    }
    if (!gt.bad) {
      if (gt.type === 'mul') {
        const add = Math.round(armyNRef.current * (gt.val - 1));
        spawnUnits(Math.max(add, Math.round(gt.val) * 2), gt.x + gt.w / 2, gt.y + gt.h / 2);
      } else {
        spawnUnits(gt.val, gt.x + gt.w / 2, gt.y + gt.h / 2);
      }
      sfx('good');
    } else {
      sfx('bad');
      if (gt.type === 'slow') {
        plRef.current.slow = 160;
        burst(plRef.current.x, plRef.current.y, '#4488ff', 18);
        shakeRef.current = Math.min(shakeRef.current + 5, 28);
      } else if (gt.type === 'dmg') {
        plRef.current.hp -= gt.val;
        shakeRef.current = Math.min(shakeRef.current + 12, 28);
        flashTRef.current = 15;
        flashCRef.current = '#e8202040';
        floatAt(plRef.current.x, plRef.current.y, '-' + gt.val + ' HP', '#e82020');
        burst(plRef.current.x, plRef.current.y, '#e82020', 22);
        if (plRef.current.hp <= 0) {
          setGameState('SHOP');
          sfx('die');
        }
      } else if (gt.type === 'div') {
        const rm = Math.min(Math.floor(armyNRef.current * (1 - 1 / gt.val)), armyRef.current.length);
        for (let i = 0; i < rm; i++) {
          if (armyRef.current.length) {
            const u = armyRef.current.pop()!;
            burst(u.x, u.y, '#ff6600', 8);
            armyNRef.current--;
          }
        }
        shakeRef.current = Math.min(shakeRef.current + 14, 28);
        flashTRef.current = 9;
        flashCRef.current = '#ff660025';
      }
    }
  }, [sfx, spawnUnits]);

  const startGamble = () => {
    gsRef.current.active = true;
    gsRef.current.phase = 'idle';
    gsRef.current.reels = [
      { pos: Math.random() * GSYMS.length * 20, spd: 0, stop: 0, done: false },
      { pos: Math.random() * GSYMS.length * 20, spd: 0, stop: 0, done: false },
      { pos: Math.random() * GSYMS.length * 20, spd: 0, stop: 0, done: false }
    ];
    gsRef.current.reward = null;
    gsRef.current.flash = 0;
    setGameState('GAMBLE');
  };

  const doSpin = () => {
    if (gsRef.current.phase !== 'idle') return;
    gsRef.current.phase = 'spinning';
    gsRef.current.spinT = 0;
    // sfx('spin'); // Add spin sfx if needed
    
    const lucky = Math.random() < 0.45;
    if (lucky) {
      const sym = GPOOL[Math.floor(Math.random() * GPOOL.length)];
      gsRef.current.results = [sym, sym, Math.random() < 0.33 ? sym : GPOOL[Math.floor(Math.random() * GPOOL.length)]];
    } else {
      gsRef.current.results = GPOOL.sort(() => Math.random() - .5).slice(0, 3);
    }
    
    for (let i = 0; i < 3; i++) {
      const symIdx = GSYMS.findIndex(s => s.id === gsRef.current.results[i]);
      const targetBase = symIdx * 20;
      gsRef.current.reels[i].spd = 14 + Math.random() * 5;
      gsRef.current.reels[i].stop = targetBase + GSYMS.length * 20 * 3;
      gsRef.current.reels[i].done = false;
    }
  };

  const resolveGamble = useCallback(() => {
    const r = gsRef.current.results;
    let effect: any = null;
    const allSame = r[0] === r[1] && r[1] === r[2];
    const twoSame = r[0] === r[1] || r[1] === r[2] || r[0] === r[2];
    const matchSym = allSame ? r[0] : (r[0] === r[1] ? r[0] : r[1] === r[2] ? r[1] : r[0] === r[2] ? r[0] : null);
    
    if (allSame) {
      if (r[0] === 'star') effect = { type: 'jackpot', label: '★ JACKPOT! ×5 ARMY + 300¢', col: '#f0f080', armyMul: 5, coins: 300 };
      else if (r[0] === 'crown') effect = { type: 'big', label: '♛ TRIPLE CROWN! ×4 ARMY', col: '#f0c030', armyMul: 4 };
      else if (r[0] === 'sword') effect = { type: 'good', label: '⚔ TRIPLE SWORD! ×3 ARMY', col: '#b0c0d8', armyMul: 3 };
      else if (r[0] === 'coin') effect = { type: 'good', label: '◉ TRIPLE COIN! +200¢', col: '#f8d018', coins: 200 };
      else if (r[0] === 'skull') effect = { type: 'bad', label: '☠ TRIPLE SKULL! ÷2 ARMY', col: '#dce8f4', armyDiv: 2 };
      else if (r[0] === 'bomb') effect = { type: 'bad', label: '✸ TRIPLE BOMB! -100HP', col: '#e82020', dmg: 100 };
    } else if (twoSame && matchSym) {
      if (matchSym === 'star') effect = { type: 'good', label: '★★ DOUBLE STAR +150¢', col: '#f0f080', coins: 150 };
      else if (matchSym === 'crown') effect = { type: 'good', label: '♛♛ DOUBLE CROWN ×2 ARMY', col: '#f0c030', armyMul: 2 };
      else if (matchSym === 'sword') effect = { type: 'good', label: '⚔⚔ DOUBLE SWORD ×1.5', col: '#b0c0d8', armyMul: 1.5 };
      else if (matchSym === 'coin') effect = { type: 'good', label: '◉◉ DOUBLE COIN +80¢', col: '#f8d018', coins: 80 };
      else if (matchSym === 'skull') effect = { type: 'bad', label: '☠☠ TWO SKULLS ÷1.5', col: '#dce8f4', armyDiv: 1.5 };
      else if (matchSym === 'bomb') effect = { type: 'bad', label: '✸ BOMB! -40HP', col: '#e82020', dmg: 40 };
    } else {
      effect = { type: 'miss', label: 'NO MATCH... +5 ELIXIR', col: '#6888a8', elixBonus: 5 };
    }
    
    gsRef.current.reward = effect;
    if (effect.armyMul) spawnUnits(Math.round(armyNRef.current * (effect.armyMul - 1)), plRef.current.x, plRef.current.y);
    if (effect.armyDiv) {
      const rm = Math.floor(armyNRef.current * (1 - 1 / effect.armyDiv));
      for (let i = 0; i < rm; i++) if (armyRef.current.length) { armyRef.current.pop(); armyNRef.current--; }
    }
    if (effect.coins) setCoins(c => c + effect.coins);
    if (effect.dmg) {
      plRef.current.hp -= effect.dmg;
      if (plRef.current.hp <= 0) setGameState('SHOP');
    }
    if (effect.elixBonus) elixirRef.current = Math.min(elixirRef.current + effect.elixBonus, MAX_ELX);
    
    gsRef.current.flash = 30;
    gsRef.current.flashCol = effect.col;
    sfx(effect.type === 'bad' ? 'bad' : 'good');
  }, [sfx, spawnUnits]);

  const updateGamble = useCallback((dt: number) => {
    if (!gsRef.current.active) return;
    if (gsRef.current.flash > 0) gsRef.current.flash -= dt;
    if (gsRef.current.phase === 'spinning') {
      gsRef.current.spinT += dt * 60;
      let allDone = true;
      for (let i = 0; i < 3; i++) {
        const reel = gsRef.current.reels[i];
        if (reel.done) continue;
        const stopAt = [120, 160, 200];
        if (gsRef.current.spinT > stopAt[i]) {
          reel.spd = Math.max(0, reel.spd - (i === 0 ? 0.35 : 0.45) * dt * 60);
          if (reel.spd <= 0) {
            reel.spd = 0;
            reel.done = true;
            // sfx('reel_stop');
          }
        }
        reel.pos = (reel.pos + reel.spd * dt) % (GSYMS.length * 20);
        if (!reel.done) allDone = false;
      }
      if (allDone) {
        gsRef.current.phase = 'result';
        resolveGamble();
      }
    }
  }, [resolveGamble]);

  // ── MAIN LOOP ─────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!offscreenCanvasRef.current) {
      offscreenCanvasRef.current = document.createElement('canvas');
      offscreenCanvasRef.current.width = W;
      offscreenCanvasRef.current.height = H;
    }
    const g = offscreenCanvasRef.current.getContext('2d', { alpha: false });
    if (!g) return;
    g.imageSmoothingEnabled = false;

    let lastTS = 0;
    let requestId: number;


    const update = (dt: number) => {
      if (gsRef.current.active) {
        updateGamble(dt);
        return;
      }

      // Player
      const pl = plRef.current;
      if (pl.slow > 0) pl.slow -= dt;
      const moving = keysRef.current['KeyW'] || keysRef.current['KeyS'] || keysRef.current['KeyA'] || keysRef.current['KeyD'] || keysRef.current['ArrowUp'] || keysRef.current['ArrowDown'] || keysRef.current['ArrowLeft'] || keysRef.current['ArrowRight'];
      pl.bob += dt * (moving ? 0.16 : 0.06);
      const spd = 1 * (pl.slow > 0 ? 0.33 : 1);
      let dx = 0, dy = 0;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) dy -= 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) dy += 1;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) dx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) dx += 1;
      if (dx && dy) { dx *= 0.707; dy *= 0.707; }
      pl.x += dx * spd * dt * 16;
      pl.y += dy * spd * dt * 16;
      pl.y = clamp(pl.y, CT + pl.r + 2, CB - pl.r - 2);
      pl.x = Math.max(pl.x, 60);
      pl.angle = Math.atan2(mouseRef.current.sy - pl.y, mouseRef.current.sx - (pl.x - camXRef.current));
      if (pl.fireCd > 0) pl.fireCd -= dt;
      if (pl.invince > 0) pl.invince -= dt;

      // Cam
      camXtRef.current = pl.x - W * 0.3;
      if (camXtRef.current < 0) camXtRef.current = 0;
      camXRef.current += (camXtRef.current - camXRef.current) * 0.11;

      // Endless Spawning
      if (pl.x > nextSpawnXRef.current - 800) {
        spawnChunk(nextSpawnXRef.current);
        nextSpawnXRef.current += 600 + Math.random() * 400;
      }

      // Shooting
      if (mouseRef.current.down && pl.fireCd <= 0) {
        const fr = Math.max(2, 5 - smRef.current.fr);
        pl.fireCd = fr;
        const bd = 11 + smRef.current.bd, a = pl.angle;
        const fire = (ang: number, sp: number, dm: number) => bulletsRef.current.push({ x: pl.x, y: pl.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dm, r: 3, life: 76 });
        fire(a, 6.5, bd);
        sfx('shoot');
      }

      // Gates
      for (let i = gatesRef.current.length - 1; i >= 0; i--) {
        const gt = gatesRef.current[i];
        if (gt.hitT > 0) {
          gt.hitT -= dt;
          if (gt.hitT <= 0) {
            gatesRef.current.splice(i, 1);
            continue;
          }
        }
        if (!gt.hit && pl.x + pl.r > gt.x && pl.x - pl.r < gt.x + gt.w && pl.y + pl.r > gt.y && pl.y - pl.r < gt.y + gt.h) {
          trigGate(gt);
        }
      }

      // Bullets
      for (let i = bulletsRef.current.length - 1; i >= 0; i--) {
        const b = bulletsRef.current[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0) { bulletsRef.current.splice(i, 1); continue; }
        
        // Gate collision
        // Removed bullet-gate collision as per user request

        // Collision with turrets
        for (let ti = turretsRef.current.length - 1; ti >= 0; ti--) {
          const t = turretsRef.current[ti];
          if (!t.dead && d2(b, t) < (t.r + b.r) ** 2) {
            t.hp -= b.dm; t.hitFlash = 6;
            burst(t.x, t.y, '#ff8040', 6);
            bulletsRef.current.splice(i, 1);
            if (t.hp <= 0) {
              t.dead = true;
              burst(t.x, t.y, '#ff6000', 28);
              scoreRef.current += 100;
              setCoins(c => c + 10);
              sfx('die');
              turretsRef.current.splice(ti, 1);
            }
            break;
          }
        }
      }

      // Army Behavior
      for (let i = armyRef.current.length - 1; i >= 0; i--) {
        const u = armyRef.current[i];
        if (u.hitFlash > 0) u.hitFlash -= dt;
        u.bob += dt * 0.12;
        
        // Find nearest enemy
        let target: any = null, minDist = 999999;
        for (const e of enemiesRef.current) {
          const d = d2(u, e);
          if (d < minDist) { minDist = d; target = e; }
        }
        for (const t of turretsRef.current) {
          const d = d2(u, t);
          if (d < minDist) { minDist = d; target = t; }
        }

        if (target) {
          const dist = Math.sqrt(minDist);
          if (dist < u.ar) {
            u.atkT -= dt;
            if (u.atkT <= 0) {
              u.atkT = 45; // Attack every 45 frames (~0.75s)
              target.hp -= u.dm;
              target.hitFlash = 6;
              bulletsRef.current.push({
                x: u.x, y: u.y,
                vx: (target.x - u.x) / dist * 6,
                vy: (target.y - u.y) / dist * 6,
                dm: u.dm, r: 2, life: 30
              });
            }
          } else {
            const ang = Math.atan2(target.y - u.y, target.x - u.x);
            u.x += Math.cos(ang) * u.spd * dt;
            u.y += Math.sin(ang) * u.spd * dt;
            u.faceL = Math.cos(ang) < 0;
          }
        } else {
          // Follow player
          const dP = d2(u, pl);
          if (dP > 1600) {
            const ang = Math.atan2(pl.y - u.y, pl.x - u.x);
            u.x += Math.cos(ang) * u.spd * dt;
            u.y += Math.sin(ang) * u.spd * dt;
            u.faceL = Math.cos(ang) < 0;
          }
        }

        if (u.hp <= 0) {
          burst(u.x, u.y, u.col, 12);
          armyRef.current.splice(i, 1);
          armyNRef.current--;
          continue;
        }
      }

      // Enemy Behavior
      for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
        const e = enemiesRef.current[i];
        if (e.hitFlash > 0) e.hitFlash -= dt;
        e.bob += dt * 0.1;

        // Target army or player
        let target: any = pl, minDist = d2(e, pl);
        for (const u of armyRef.current) {
          const d = d2(e, u);
          if (d < minDist) { minDist = d; target = u; }
        }

        const dist = Math.sqrt(minDist);
        if (dist < e.ar) {
          e.atkT -= dt;
          if (e.atkT <= 0) {
            e.atkT = 60;
            ebRef.current.push({
              x: e.x, y: e.y,
              vx: (target.x - e.x) / dist * 4,
              vy: (target.y - e.y) / dist * 4,
              dm: e.dm, r: 3, life: 100
            });
          }
        } else {
          const ang = Math.atan2(target.y - e.y, target.x - e.x);
          e.x += Math.cos(ang) * e.spd * dt;
          e.y += Math.sin(ang) * e.spd * dt;
          e.faceL = Math.cos(ang) < 0;
        }

        if (e.hp <= 0) {
          burst(e.x, e.y, '#ff4444', 15);
          enemiesRef.current.splice(i, 1);
          scoreRef.current += 50;
          setCoins(c => c + 5);
          sfx('die');
          continue;
        }
      }

      // Enemy Bullets
      for (let i = ebRef.current.length - 1; i >= 0; i--) {
        const b = ebRef.current[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0) { ebRef.current.splice(i, 1); continue; }

        // Hit player
        if (d2(b, pl) < (pl.r + b.r) ** 2) {
          pl.hp -= b.dm;
          flashTRef.current = 10;
          flashCRef.current = '#ff000033';
          shakeRef.current += 4;
          ebRef.current.splice(i, 1);
          if (pl.hp <= 0) {
            setGameState('SHOP');
            sfx('die');
          }
          continue;
        }

        // Hit army
        for (let j = armyRef.current.length - 1; j >= 0; j--) {
          const u = armyRef.current[j];
          if (d2(b, u) < (u.r + b.r) ** 2) {
            u.hp -= b.dm;
            u.hitFlash = 5;
            ebRef.current.splice(i, 1);
            break;
          }
        }
      }

      // Turret Firing at Army
      for (const t of turretsRef.current) {
        if (t.dead) continue;
        if (t.hitFlash > 0) t.hitFlash -= dt;
        t.fireT -= dt;
        if (t.fireT <= 0) {
          t.fireT = Math.max(20, 80 - (levelRef.current - 1) * 2);
          let target: any = pl, minDist = d2(t, pl);
          for (const u of armyRef.current) {
            const d = d2(t, u);
            if (d < minDist) { minDist = d; target = u; }
          }
          const dist = Math.sqrt(minDist);
          if (dist < 350) {
            ebRef.current.push({
              x: t.x, y: t.y,
              vx: (target.x - t.x) / dist * 5,
              vy: (target.y - t.y) / dist * 5,
              dm: t.dm, r: 4, life: 120
            });
            sfx('shoot');
          }
        }
      }

      // Elixir
      elixTickRef.current += dt;
      const rt = 14 / smRef.current.em;
      if (elixTickRef.current >= rt) {
        elixTickRef.current = 0;
        elixirRef.current = Math.min(elixirRef.current + 1, MAX_ELX);
      }

      // Particles
      for (let i = partsRef.current.length - 1; i >= 0; i--) {
        const p = partsRef.current[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .84; p.vy *= .84; p.life -= dt;
        if (p.life <= 0) partsRef.current.splice(i, 1);
      }
      
      // Shake
      shakeRef.current *= 0.78;
    };

    const render = (g: CanvasRenderingContext2D) => {
      g.fillStyle = '#08091a';
      g.fillRect(0, 0, W, H);

      if (gsRef.current.active) {
        renderGamble(g);
        return;
      }

      const sX = (Math.random() - .5) * shakeRef.current | 0;
      const sY = (Math.random() - .5) * shakeRef.current | 0;

      g.save();
      g.translate(Math.round(sX - camXRef.current), Math.round(sY));

      // Grid
      const ts = 44, fo = camXRef.current % ts;
      for (let tx = camXRef.current - fo - ts; tx < camXRef.current + W + ts; tx += ts) {
        for (let ty = CT; ty < CB; ty += ts) {
          g.fillStyle = ((Math.floor((tx + camXRef.current % ts) / ts) & 1) ^ (Math.floor(ty / ts) & 1)) ? '#0b0f1c' : '#0e131f';
          g.fillRect(tx, ty, ts, ts);
        }
      }

      // Gates
      for (const gt of gatesRef.current) {
        if (gt.hit) {
          g.globalAlpha = Math.max(0, gt.hitT / 90);
        } else {
          const pulse = Math.sin(frameRef.current * .1 + gt.y * .04) * .25 + .75;
          g.globalAlpha = pulse;
        }
        px(g, gt.x, gt.y, gt.w, gt.h, gt.bad ? 'rgba(180,20,20,.2)' : 'rgba(20,100,200,.2)');
        g.globalAlpha = 1;
        pxtxt(g, gt.label, gt.x + gt.w / 2, gt.y + gt.h / 2 + 4, gt.bad ? '#ff8888' : '#88ddff', 8, 'center');
      }

      // Turrets
      for (const t of turretsRef.current) {
        const hf = t.hitFlash > 0;
        drawSpr(g, t.sprKey, t.x - sw(t.sprKey) / 2, t.y - sh(t.sprKey) / 2);
        if (hf) {
          g.globalCompositeOperation = 'lighter';
          drawSpr(g, t.sprKey, t.x - sw(t.sprKey) / 2, t.y - sh(t.sprKey) / 2);
          g.globalCompositeOperation = 'source-over';
        }
        bar(g, t.x - t.r, t.y - t.r - 6, t.r * 2, 3, t.hp / t.maxHp, '#111', '#e82020');
      }

      // Enemies
      for (const e of enemiesRef.current) {
        const bob = Math.sin(e.bob) * 1.8;
        const hf = e.hitFlash > 0;
        drawSpr(g, e.sk, e.x - sw(e.sk) / 2, e.y - sh(e.sk) / 2 + bob, 2, e.faceL);
        if (hf) {
          g.globalCompositeOperation = 'lighter';
          drawSpr(g, e.sk, e.x - sw(e.sk) / 2, e.y - sh(e.sk) / 2 + bob, 2, e.faceL);
          g.globalCompositeOperation = 'source-over';
        }
        bar(g, e.x - e.r, e.y - e.r - 6, e.r * 2, 2, e.hp / e.maxHp, '#111', '#ff4444');
      }

      // Army
      for (const u of armyRef.current) {
        const bob = Math.sin(u.bob) * 1.8;
        const hf = u.hitFlash > 0;
        drawSpr(g, u.sk, u.x - sw(u.sk) / 2, u.y - sh(u.sk) / 2 + bob, 2, u.faceL);
        if (hf) {
          g.globalCompositeOperation = 'lighter';
          drawSpr(g, u.sk, u.x - sw(u.sk) / 2, u.y - sh(u.sk) / 2 + bob, 2, u.faceL);
          g.globalCompositeOperation = 'source-over';
        }
      }

      // Bullets
      for (const b of bulletsRef.current) {
        g.fillStyle = '#f8e820';
        g.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 2, 6, 4);
      }

      // Enemy Bullets
      for (const b of ebRef.current) {
        g.fillStyle = '#ff4444';
        g.beginPath();
        g.arc(Math.round(b.x), Math.round(b.y), b.r, 0, Math.PI * 2);
        g.fill();
      }

      // Player
      const pl = plRef.current;
      const bob = Math.sin(pl.bob) * 1.6;
      drawSpr(g, 'king', pl.x - sw('king') / 2, pl.y - sh('king') / 2 + bob, 2, pl.angle < -Math.PI / 2 || pl.angle > Math.PI / 2);

      // Particles
      for (const p of partsRef.current) {
        g.globalAlpha = clamp(p.life / 28, 0, 1);
        g.fillStyle = p.col;
        g.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.r), Math.ceil(p.r));
      }
      g.globalAlpha = 1;

      g.restore();

      // HUD
      px(g, 0, 0, W, CT, 'rgba(4,6,18,.94)');
      pxtxt(g, `LVL ${levelRef.current}`, W - 6, 14, '#f8e820', 8, 'right');
      pxtxt(g, 'HP', 3, 14, '#5878c0', 5);
      bar(g, 22, 5, 128, 11, pl.hp / pl.maxHp, '#181e2e', '#22c838', '#1c2e60');
      pxtxt(g, coinsRef.current, 172, 14, '#f8d018', 6);
      pxtxt(g, 'ARMY:' + armyNRef.current, W >> 1, 14, '#60ddf8', 5, 'center');
      
      // Elixir
      px(g, 0, CB, W, WALL, 'rgba(4,6,18,.94)');
      pxtxt(g, 'ELX', 3, CB + 13, '#9050d8', 5);
      bar(g, 28, CB + 5, 90, 8, elixirRef.current / MAX_ELX, '#170530', '#d040ff', '#380860');
      pxtxt(g, elixirRef.current | 0, 122, CB + 14, '#c080ff', 5);

      // Cards
      const CW = 66, CG = 4, SX = W - 4 * CW - 3 * CG - 6;
      for (let i = 0; i < 4; i++) {
        const cd = CARD_DEFS[i];
        const owned = !!cOwnedRef.current[cd.id];
        const cx = SX + i * (CW + CG), cy = CB + 2;
        const act = i === activeCRef.current;
        px(g, cx, cy, CW, WALL - 4, act ? cd.col + '44' : 'rgba(10,14,26,.96)', act ? cd.col : owned ? '#283c70' : '#141c28', act ? 2 : 1);
        pxtxt(g, owned ? cd.nm.slice(0, 4) : 'LOCK', cx + CW / 2, cy + WALL - 9, act ? '#fff' : '#4868a0', 4, 'center');
        if (owned) pxtxt(g, cd.cost, cx + CW - 7, cy + 9, elixirRef.current >= cd.cost ? '#c880ff' : '#282840', 4, 'center');
      }
    };

    const renderGamble = (g: CanvasRenderingContext2D) => {
      const mx = W / 2 - 140, my = H / 2 - 85, mw = 280, mh = 170;
      px(g, mx, my, mw, mh, '#0a0c1e', '#f8d018', 3);
      pxtxt(g, '♣ JACKPOT GATE ♣', mx + mw / 2, my + 13, '#f8d018', 5, 'center');
      
      const rw = 70, rh = 80, rpad = 14;
      for (let ri = 0; ri < 3; ri++) {
        const rx2 = mx + 18 + ri * (rw + rpad);
        const ry2 = my + 26;
        px(g, rx2, ry2, rw, rh, '#06081a', '#2848a0', 2);
        
        g.save();
        g.beginPath(); g.rect(rx2 + 2, ry2 + 2, rw - 4, rh - 4); g.clip();
        const reel = gsRef.current.reels[ri];
        for (let si = 0; si < 6; si++) {
          const symIdx = (si + Math.floor(reel.pos / 20)) % GSYMS.length;
          const sy2 = ry2 + 2 + (si * 24) - (reel.pos % 20);
          const symDef = GSYMS[symIdx];
          px(g, rx2 + 2, sy2, rw - 4, 20, symDef.col + '22');
          const skid = 'sym_' + symDef.id;
          drawSpr(g, skid, rx2 + 2 + (rw - 4) / 2 - sw(skid) / 2, sy2 + (20 - sh(skid)) / 2, 2);
        }
        g.restore();
      }

      if (gsRef.current.phase === 'idle') {
        pxtxt(g, 'PRESS SPACE TO SPIN', mx + mw / 2, my + mh - 20, '#f8d018', 6, 'center');
      } else if (gsRef.current.phase === 'result' && gsRef.current.reward) {
        pxtxt(g, gsRef.current.reward.label, mx + mw / 2, my + mh - 20, gsRef.current.reward.col, 5, 'center');
        pxtxt(g, 'PRESS SPACE TO CONTINUE', mx + mw / 2, my + mh - 10, '#4868a0', 4, 'center');
      }
    };

    const gameLoop = (ts: number) => {
      const dt = Math.min((ts - lastTS) / 16.667, 2.5);
      lastTS = ts;
      frameRef.current++;
      if (frameRef.current % 8 === 0) animTRef.current++;

      if (stateRef.current === 'PLAY' || stateRef.current === 'EXTRACT') {
        update(dt);
      }

      render(g);
      
      // Draw offscreen to main
      ctx.drawImage(offscreenCanvasRef.current!, 0, 0, canvas.width, canvas.height);
      
      requestId = requestAnimationFrame(gameLoop);
    };

    requestId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestId);
  }, [updateGamble, sfx, trigGate, bar, spawnChunk]);

  // ── INPUT HANDLERS ────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      
      if (gsRef.current.active) {
        if (e.code === 'Space' || e.code === 'Enter') {
          if (gsRef.current.phase === 'idle') doSpin();
          else if (gsRef.current.phase === 'result') {
            gsRef.current.active = false;
            setGameState('PLAY');
          }
        }
        return;
      }

      if (e.code === 'KeyR') initRun();
      if (e.code === 'Space') {
        const d = CARD_DEFS[activeCRef.current];
        if (cOwnedRef.current[d.id] && elixirRef.current >= d.cost) {
          elixirRef.current -= d.cost;
          spawnUnits(4, plRef.current.x, plRef.current.y);
        }
      }
      for (let i = 1; i <= 4; i++) if (e.code === 'Digit' + i) activeCRef.current = i - 1;
    };
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current[e.code] = false;
    const handleMouseMove = (e: MouseEvent) => {
      const r = canvasRef.current?.getBoundingClientRect();
      if (r) {
        mouseRef.current.sx = (e.clientX - r.left) * (W / r.width);
        mouseRef.current.sy = (e.clientY - r.top) * (H / r.height);
      }
    };
    const handleMouseDown = () => {
      mouseRef.current.down = true;
      initAudio();
      if (stateRef.current === 'MENU') initRun();
    };
    const handleMouseUp = () => mouseRef.current.down = false;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [initAudio, initRun, spawnUnits]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#02030a] p-4 font-game">
      <div className="relative border-4 border-[#1a2048] shadow-2xl shadow-blue-900/20 rounded-lg overflow-hidden">
        <canvas
          ref={canvasRef}
          width={820}
          height={540}
          className="image-rendering-pixelated cursor-crosshair max-w-full h-auto"
        />
        
        {gameState === 'MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm">
            <h1 className="text-4xl text-[#f8d018] mb-2 tracking-tighter">CLASH GATE</h1>
            <h2 className="text-xl text-[#d0e8ff] mb-8">PROTOCOL</h2>
            <p className="text-[#3858a0] text-[10px] mb-12">BASE · CARDS · GAMBLE · SHOOTER</p>
            <button 
              onClick={() => { initAudio(); initRun(); }}
              className="px-8 py-4 bg-[#1a1060] border-2 border-[#f8d018] text-[#f8d018] hover:bg-[#2a1a80] transition-colors animate-pulse"
            >
              CLICK TO START
            </button>
            <div className="mt-12 flex gap-4">
              <button onClick={() => setGameState('SHOP')} className="px-4 py-2 bg-[#0e1828] border border-[#3858b0] text-[10px]">SHOP</button>
              <button onClick={() => setGameState('SKILL')} className="px-4 py-2 bg-[#0e1828] border border-[#3858b0] text-[10px]">SKILLS</button>
            </div>
          </div>
        )}

        {gameState === 'WIN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md z-50">
            <h1 className="text-6xl text-[#f8d018] mb-4 tracking-tighter animate-bounce font-bold">VICTORY</h1>
            <p className="text-[#d0e8ff] text-xl mb-8">YOU CONQUERED ALL 30 LEVELS!</p>
            <div className="text-3xl text-[#f8d018] mb-12 font-mono">+5000 COINS</div>
            <button 
              onClick={() => { 
                setCoins(c => c + 5000);
                setGameState('SHOP'); 
              }}
              className="px-12 py-6 bg-[#1a1060] border-4 border-[#f8d018] text-[#f8d018] text-2xl hover:bg-[#2a1a80] transition-all transform hover:scale-110"
            >
              COLLECT & UPGRADE
            </button>
          </div>
        )}

        {gameState === 'SHOP' && (
          <div className="absolute inset-0 bg-[#03040c] p-8 flex flex-col">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl text-[#f8d018]">CARD SHOP (300 CARDS)</h2>
              <button onClick={() => setGameState('MENU')} className="px-4 py-2 bg-[#0e1828] border border-[#3858b0]">BACK</button>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
              <div className="grid grid-cols-2 gap-4">
                {CARD_DEFS.map(cd => {
                  const owned = cOwned[cd.id];
                  const lv = cLevel[cd.id] || 0;
                  return (
                    <div key={cd.id} className={`p-4 border-2 ${owned ? 'border-[#f8d018]' : 'border-[#182040]'} bg-[#080b16] flex flex-col`}>
                      <div className="flex justify-between mb-2">
                        <span className="text-[10px]" style={{ color: owned ? cd.col : '#283460' }}>{cd.nm}</span>
                        <span className="text-[#f8d018] text-[10px]">{owned ? `LV ${lv}` : `${cd.uc}¢`}</span>
                      </div>
                      <div className="flex gap-4 items-center mb-4">
                        <div className="w-12 h-12 bg-black/40 flex items-center justify-center border border-white/5">
                           {/* Mini preview would go here */}
                           <div className="w-4 h-4" style={{ backgroundColor: cd.col }}></div>
                        </div>
                        <div className="text-[6px] text-[#4868a0] flex-1">
                          HP: {cd.hp} | DMG: {cd.dm} | SPD: {cd.sp}
                        </div>
                      </div>
                      {!owned ? (
                        <button 
                          disabled={coins < cd.uc}
                          onClick={() => {
                            if (coins >= cd.uc) {
                              setCoins(c => c - cd.uc);
                              setCOwned(prev => ({ ...prev, [cd.id]: true }));
                              sfx('buy');
                            }
                          }}
                          className="w-full py-2 bg-[#1a1060] text-[#f8d018] text-[8px] disabled:opacity-50 hover:bg-[#2a1a80]"
                        >
                          UNLOCK
                        </button>
                      ) : (
                        <div className="text-[8px] text-green-500 text-center uppercase">Owned</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {gameState === 'SKILL' && (
          <div className="absolute inset-0 bg-[#03040c] p-8 overflow-y-auto">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl text-[#f8d018]">SKILL TREE</h2>
              <button onClick={() => setGameState('MENU')} className="px-4 py-2 bg-[#0e1828] border border-[#3858b0]">BACK</button>
            </div>
            <div className="grid grid-cols-3 gap-8">
              {['KING', 'TACTICIAN', 'SUMMONER'].map((path, pi) => (
                <div key={path} className="flex flex-col gap-4">
                  <h3 className="text-center text-sm mb-4" style={{ color: ['#f8d018', '#2070d8', '#22c838'][pi] }}>{path}</h3>
                  {SKILL_DEFS.filter(s => s.path === pi).map(sk => {
                    const owned = skills[sk.id];
                    const preOk = !sk.pre || skills[sk.pre];
                    return (
                      <button
                        key={sk.id}
                        disabled={owned || !preOk || coins < sk.cost}
                        onClick={() => {
                          if (!owned && preOk && coins >= sk.cost) {
                            setCoins(c => c - sk.cost);
                            setSkills(prev => ({ ...prev, [sk.id]: true }));
                            sfx('skill');
                          }
                        }}
                        className={`p-2 text-[8px] border ${owned ? 'border-green-500 bg-green-900/20' : 'border-[#162030] bg-[#080c1c]'} disabled:opacity-50`}
                      >
                        <div className="mb-1">{sk.nm}</div>
                        <div className="text-[6px] opacity-60">{sk.desc}</div>
                        {!owned && <div className="mt-1 text-[#f8d018]">{sk.cost}¢</div>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      
      <div className="mt-6 text-[#4868a0] text-[8px] text-center max-w-2xl leading-relaxed uppercase">
        WASD to Move • Mouse to Aim & Shoot • 1-4 Select Cards • Space Deploy • R Restart
      </div>
      
      <div className="mt-4 flex gap-8 text-[10px] text-[#f8d018]">
        <div>COINS: {coins}¢</div>
        <div>SCORE: {scoreRef.current}</div>
      </div>
    </div>
  );
}
