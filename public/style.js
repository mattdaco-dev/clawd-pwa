// The drawing style of the scene: 'nes', the original flat pixel art, or
// 'gba', shaded and outlined like a Pokémon overworld. Decors, Clawds,
// costumes and the cat each keep both and draw the current one.
export const STYLES = { nes: 'NES', gba: 'GBA' };
export let style = 'nes';

export function setStyle(next) {
  if (next in STYLES) style = next;
}
