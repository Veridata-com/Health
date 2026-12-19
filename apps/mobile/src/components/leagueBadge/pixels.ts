/**
 * Pixel-art league badges, built from a few rules instead of hand-drawn
 * images. Each league is a frame in its own metal or gem that grows grander
 * up the ladder (a medallion, a ribboned medallion, a shield, a spiked
 * shield, then wings and a crown), holding a tree of life at one more stage
 * of growth: a seed in Bronze, a crowned tree in Diamond. The result is a
 * list of filled shapes per color on a 24 by 24 grid, drawn by
 * LeagueBadge.tsx and LeagueBadge.web.tsx.
 */

export const BADGE_GRID = 24;

/** Outline, dark, mid and light metal, the field behind the tree, and the shine. */
interface Metal {
  o: string;
  d: string;
  m: string;
  l: string;
  f: string;
  w: string;
}

/** The art's own palette: league metals and gems, kept apart from the app's job colors. */
const METALS: Metal[] = [
  { o: '#5a2d12', d: '#9a4f1f', m: '#c8763a', l: '#eaa76c', f: '#fbe6d2', w: '#fff3e6' },
  { o: '#3a4350', d: '#7b8796', m: '#aab5c2', l: '#dbe2ea', f: '#eef2f7', w: '#ffffff' },
  { o: '#6b4700', d: '#c88a00', m: '#f2b81c', l: '#ffe27a', f: '#fff5d6', w: '#fffbea' },
  { o: '#0f2d6b', d: '#1f5bd6', m: '#4a8bff', l: '#a9c9ff', f: '#e3edff', w: '#ffffff' },
  { o: '#3b166e', d: '#7a3fd6', m: '#a56bff', l: '#d5b9ff', f: '#f2e9ff', w: '#ffffff' },
  { o: '#0b4a33', d: '#0f8a5b', m: '#22c08a', l: '#8ff0c8', f: '#e2fbf0', w: '#ffffff' },
  { o: '#124a5e', d: '#2a9fc4', m: '#6fd6f2', l: '#c9f4ff', f: '#f0fcff', w: '#ffffff' },
];

/** The tree's colors, the same in every league. */
const TREE: Record<string, string> = {
  g: '#4caf3a',
  G: '#2e7a23',
  b: '#8a5a2b',
  B: '#5e3b1a',
  n: '#b07a45',
  N: '#7c5228',
  y: '#ff8fc3',
  r: '#ff5a4f',
  s: '#fff1a6',
  S: '#ffc83a',
};

/** The tree at each stage, 12 by 12, from a seed to a tree crowned with a star. */
const TREES: string[][] = [
  [
    '............',
    '............',
    '............',
    '............',
    '......g.....',
    '.....gG.....',
    '....bbBb....',
    '...bbbbBb...',
    '....bbBb....',
    '..nnnnnnnn..',
    '.nNnnnnnNnn.',
    '............',
  ],
  [
    '............',
    '............',
    '............',
    '..gg....gg..',
    '.gGgg..ggGg.',
    '..gGgggggG..',
    '.....gg.....',
    '.....bb.....',
    '.....bb.....',
    '..nnnbBnnn..',
    '.nNnnnnnNnn.',
    '............',
  ],
  [
    '............',
    '.....gg.....',
    '....gGgg....',
    '..gg.gb.gg..',
    '.gGgg.bgGgg.',
    '..gggbbggg..',
    '....gbbg....',
    '.....bb.....',
    '.....bB.....',
    '..nnnbBnnn..',
    '.nNnnnnnNnn.',
    '............',
  ],
  [
    '............',
    '....gggg....',
    '..ggGggggg..',
    '.gggggGgggg.',
    '.gGggggggGg.',
    '.gggGggggg..',
    '..gggbbggg..',
    '....gbb.....',
    '.....bb.....',
    '.....bB.....',
    '..nnnbBnnn..',
    '.nNnnnnnNnn.',
  ],
  [
    '............',
    '....gygg....',
    '..ggGggygg..',
    '.gyggggGgyg.',
    '.gGggyggggg.',
    '.ggyGggggyg.',
    '..gggbbggg..',
    '....gbb.....',
    '.....bb.....',
    '.....bB.....',
    '..nnnbBnnn..',
    '.nNnnnnnNnn.',
  ],
  [
    '...gggggg...',
    '.ggGggrgggg.',
    'gggggggGgggg',
    'gGgrggggggrg',
    'ggggGgggGggg',
    '.gggggrgggg.',
    '..ggbbbbgg..',
    '.....bb.....',
    '.....bB.....',
    '....bbBb....',
    '..nbbnnBbn..',
    '.nNnnnnnNnn.',
  ],
  [
    '.....ss.....',
    '....sSSs....',
    '...gsSSsg...',
    '.ggGgssggg..',
    'gggrgggGgggg',
    'gGgggggggrgg',
    'ggggGgrgGggg',
    '.gggbbbbggg.',
    '.....bB.....',
    '....bbBb....',
    '..nbbnnBbn..',
    '.nNnnnnnNnn.',
  ],
];

type Cell = keyof Metal | keyof typeof TREE | null;

/** One wing from y = 3 down, its columns from the tip in to the shield. */
const WING = ['...#', '..##', '.###', '####', '####', '..##', '.###', '####', '..##', '.###', '..##'];

/** Diamond's crown, 12 wide, sitting on the shield. */
const CROWN = ['.#...##...#.', '.#..####..#.', '###.####.###', '############'];

/** The frame's outer shape for a tier, before the outline and shading. */
function inFrame(tier: number, x: number, y: number): boolean {
  const cx = 11.5;
  // Bronze is a plain medallion; Silver's rim is scalloped like a coin's.
  if (tier <= 1) {
    const a = Math.atan2(y - 11.5, x - cx);
    const r = Math.hypot(x - cx, y - 11.5);
    return r <= (tier === 1 ? 10.4 - (Math.cos(a * 10) > 0.2 ? 0 : 1.1) : 10.4);
  }
  const winged = tier >= 4;
  const half = winged ? 8 : 9.5;
  const top0 = tier === 6 ? 4 : winged ? 3 : 2;
  // From Sapphire up the top edge rises to a point in the middle.
  const topAt = tier >= 3 ? top0 - Math.max(0, 2 - Math.abs(x - cx) / 1.5) : top0;
  let shield = false;
  if (y >= topAt && y <= 13) shield = Math.abs(x - cx) <= half;
  else if (y > 13) shield = Math.abs(x - cx) <= half * (1 - (y - 13) / 10.5);
  // Wings from Amethyst up: layered feathers that get shorter further out.
  let wing = false;
  if (winged) {
    const col = x < cx ? x : 23 - x;
    wing = col <= 3 && WING[y - 3]?.[col] === '#';
  }
  const crown = tier === 6 && y < top0 && x >= 6 && x <= 17 && CROWN[y]?.[x - 6] === '#';
  return shield || wing || crown;
}

/** The badge as a grid of named colors. */
export function badgeCells(tier: number): Cell[][] {
  const t = Math.max(0, Math.min(METALS.length - 1, tier));
  const n = BADGE_GRID;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && inFrame(t, x, y);
  const grid: Cell[][] = Array.from({ length: n }, () => Array<Cell>(n).fill(null));
  // Distance in steps from the edge, so the rim is two pixels deep.
  const depth = (x: number, y: number) => {
    for (let k = 1; k <= 3; k++) {
      for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]] as const) if (!inside(x + dx, y + dy)) return k;
    }
    return 4;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inside(x, y)) continue;
      const d = depth(x, y);
      if (d === 1) grid[y]![x] = 'o';
      else if (d <= 3) grid[y]![x] = x + y < 20 ? (d === 2 && x + y < 13 ? 'w' : 'l') : x + y < 27 ? 'm' : 'd';
      else grid[y]![x] = 'f';
    }
  }
  // Wings read as their own shapes: metal feathers with a seam against the shield.
  if (t >= 4) {
    for (let y = 3; y < 3 + WING.length; y++) {
      for (const side of [0, 1]) {
        for (let col = 0; col <= 4; col++) {
          const x = side ? n - 1 - col : col;
          const cell = grid[y]![x];
          if (!cell) continue;
          if (col === 4) grid[y]![x] = 'o';
          else if (cell !== 'o') grid[y]![x] = col === 3 - (WING[y - 3]!.indexOf('#') === 0 ? 3 : 0) ? 'l' : y < 9 ? 'm' : 'd';
        }
      }
    }
  }
  // The crown is gold whatever the league.
  if (t === 6) for (let y = 0; y < 4; y++) for (let x = 0; x < n; x++) if (grid[y]![x] && grid[y]![x] !== 'o') grid[y]![x] = (x + y) % 3 === 0 ? 's' : 'S';
  // The tree sits in the field's middle; in a winged or crowned frame the field starts lower.
  const tree = TREES[t] as string[];
  const ox = 6;
  const oy = t <= 1 ? 5 : t === 6 ? 7 : 5;
  tree.forEach((row, ty) =>
    [...row].forEach((ch, tx) => {
      if (ch === '.') return;
      const gx = ox + tx;
      const gy = oy + ty;
      if (grid[gy]?.[gx] === 'f') grid[gy]![gx] = ch as Cell;
    }),
  );
  return grid;
}

export interface BadgeLayer {
  color: string;
  /** SVG path of 1 by 1 squares, runs merged per row. */
  d: string;
}

/** The badge as one path per color, ready for SVG or Skia. */
export function badgeLayers(tier: number): BadgeLayer[] {
  const t = Math.max(0, Math.min(METALS.length - 1, tier));
  const metal = METALS[t] as Metal;
  const colorOf = (c: Exclude<Cell, null>) => (c in metal ? metal[c as keyof Metal] : (TREE[c] as string));
  const paths = new Map<string, string[]>();
  badgeCells(t).forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (!c) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      const color = colorOf(c);
      const list = paths.get(color) ?? [];
      list.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
      paths.set(color, list);
      x = end;
    }
  });
  return [...paths].map(([color, parts]) => ({ color, d: parts.join('') }));
}

/** The league's main metal, for rings and bars next to its badge. */
export function badgeMetal(tier: number): string {
  return (METALS[Math.max(0, Math.min(METALS.length - 1, tier))] as Metal).m;
}
