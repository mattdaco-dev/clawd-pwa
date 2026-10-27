// Shared colours for the GBA-era look (Pokémon Ruby / FireRed interiors).
// Drawing rules, for every sprite and tile:
// - light comes from the top left: the top and left edges of a shape are the
//   light tones, the bottom and right ones the dark tones;
// - each material has three to five tones, from `hi` (a glint, a few pixels)
//   to `deep`; flat areas use `mid`, never a single flat colour on a big shape;
// - outlines are one pixel, in the material's `line` (a very dark shade of
//   it), never pure black; inner edges between parts use `deep` or `line`;
// - furniture is seen in three-quarter view: its top surface shows as one or
//   two rows of light tones above the front face;
// - floors and walls are tiles with texture (planks, wallpaper, stones),
//   kept low in contrast so the furniture and the Clawds stand out.
// Use them as `sprite(rows, { a: WOOD.light, b: WOOD.mid, ... })`.

export const WOOD = { hi: '#f4d09a', light: '#e6b47a', mid: '#c48a52', dark: '#94603a', deep: '#6e4426', line: '#3a2412' };
export const DARK_WOOD = { hi: '#c8946a', light: '#a8744c', mid: '#865836', dark: '#643e24', deep: '#4a2c18', line: '#2a170c' };
export const METAL = { hi: '#ffffff', light: '#eceef4', mid: '#b8bccc', dark: '#8a8ea0', deep: '#5c6072', line: '#2c2e3a' };
export const DARK_METAL = { hi: '#9aa0b4', light: '#6c7286', mid: '#4c5266', dark: '#363a4a', deep: '#24273a', line: '#121420' };
export const LEAF = { hi: '#c4f088', light: '#74c450', mid: '#449c3c', dark: '#2a6c2c', deep: '#1c4c20', line: '#14301a' };
export const TERRACOTTA = { hi: '#f8b890', light: '#f4a070', mid: '#d46a3a', dark: '#a04a28', deep: '#7a3418', line: '#4a1e0e' };
export const SOIL = { light: '#7a5434', mid: '#5a3a20', dark: '#3e2614' };
export const SCREEN = { hi: '#e4f8ff', light: '#a8dcfc', mid: '#78c8f8', dark: '#3a88d0', deep: '#1e5aa0', line: '#0e2a50' };
export const PAPER = { hi: '#ffffff', light: '#f8f6ee', mid: '#e8e2d0', dark: '#c4bca8', deep: '#9a927e', line: '#5a5446' };
export const STONE = { hi: '#f0f0ea', light: '#d8d8d0', mid: '#b4b4ac', dark: '#8c8c84', deep: '#64645e', line: '#34342e' };
export const BRICK = { hi: '#f09878', light: '#d87050', mid: '#b4523a', dark: '#8a3a28', deep: '#64281c', line: '#3a160e' };
export const GLASS = { hi: '#ffffff', light: '#dcf2ff', mid: '#b8e0f8', dark: '#88bce0', deep: '#5a90bc', line: '#2a4a6a' };
export const WATER = { hi: '#e8f8ff', light: '#90d0f8', mid: '#58a8e8', dark: '#3478c0', deep: '#204e90', line: '#10284a' };
export const GRASS = { hi: '#b8f088', light: '#88d860', mid: '#60b848', dark: '#409034', deep: '#2c6a28', line: '#183c16' };
export const SAND = { hi: '#fff4cc', light: '#f8e4a8', mid: '#ecd08a', dark: '#d0ac68', deep: '#a8844a', line: '#5a4424' };
export const SNOW = { hi: '#ffffff', light: '#f4f8ff', mid: '#dce6f4', dark: '#b8c6dc', deep: '#8a9ab4', line: '#4a5468' };
export const GOLD = { hi: '#fff8c0', light: '#f8d860', mid: '#e0b030', dark: '#b08420', deep: '#7a5810', line: '#402c08' };

// Fabrics, books, toys: bright and saturated, as in the games.
export const RED = { hi: '#ffb0a0', light: '#f07060', mid: '#d84040', dark: '#a82c30', deep: '#781c22', line: '#400c10' };
export const BLUE = { hi: '#b8d8ff', light: '#78a8f8', mid: '#4878e0', dark: '#3050b0', deep: '#203480', line: '#101a40' };
export const GREEN = { hi: '#c0f0a8', light: '#80d070', mid: '#50a850', dark: '#357a3a', deep: '#245428', line: '#122a14' };
export const YELLOW = { hi: '#fff8c8', light: '#f8e070', mid: '#f0c040', dark: '#c09030', deep: '#8a6420', line: '#45320c' };
export const ORANGE = { hi: '#ffd0a0', light: '#f8a858', mid: '#f08030', dark: '#c05a20', deep: '#8a3c14', line: '#451c08' };
export const PURPLE = { hi: '#e8c8ff', light: '#b888e8', mid: '#9060c8', dark: '#6a4098', deep: '#482870', line: '#24123a' };
export const PINK = { hi: '#fff0f4', light: '#f8c8d8', mid: '#f0a0b8', dark: '#d07090', deep: '#a04a68', line: '#501e30' };
export const WHITE = { hi: '#ffffff', light: '#f8f8f8', mid: '#e4e4ea', dark: '#c0c0cc', deep: '#9090a0', line: '#4a4a56' };
export const BLACK = { hi: '#7a7a8a', light: '#54545e', mid: '#3a3a44', dark: '#26262e', deep: '#18181e', line: '#0a0a0e' };

// Clawd, its body colour (#d77757) as the mid tone.
export const CLAWD = { hi: '#f6b896', light: '#e8906c', mid: '#d77757', dark: '#a9533a', deep: '#86402c', line: '#5a2a1c' };

// Interior tiles.
export const FLOOR_WOOD = { light: '#eed6a4', mid: '#e2c08c', seam: '#c89c6a' };
export const WALLPAPER = { light: '#f4ecd4', mid: '#e6dac0', motif: '#d8a8a0', molding: '#a07850', moldingDark: '#7a5634' };
export const BASEBOARD = { light: '#d8a870', mid: '#b88250', dark: '#7a5232' };
// A soft shadow at the foot of walls and under furniture and Clawds.
export const SHADOW = 'rgb(60 40 20 / 0.22)';
