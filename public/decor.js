// Decor registry and scene settings. A decor builds, for a window size, a list
// of sessions and the settings: a background canvas and its height (taller
// than the window when rooms overflow), the zones Clawds walk in with their
// stations, depth-sorted props and an overlay drawn every frame.
import { bareDesk, buildOffice } from './office.js';
import { WORLDS } from './outdoors.js';
import { buildSite } from './site.js';
import { bareDesk as bareDeskNes, buildOffice as buildOfficeNes } from './nes/office.js';
import { buildSite as buildSiteNes } from './nes/site.js';
import { STYLES } from './style.js';

export const LAYOUTS = { rooms: 'Rooms', shared: 'Shared open space' };
export const PIXEL_SIZES = [1, 2, 3, 4, 5, 6];
export const OUTSIDES = { random: 'Random', none: 'None', ...WORLDS };
export const RENDERS = { classic: 'Classic', hd2d: 'HD-2D' };
export { STYLES };
export const DEFAULT_SETTINGS = { decor: 'open-space', layout: 'rooms', px: 4, notify: 'off', outside: 'random', desk: 'off', render: 'classic', style: 'nes' };

// Each decor is drawn twice over: in the NES style (nes/) and in the GBA one.
// Any change to one goes to the other too.
const byStyle = (nes, gba) => (width, height, names, options) => (options.style === 'gba' ? gba : nes)(width, height, names, options);

// No furniture: an empty floor split in columns, no stations, Clawds wander anywhere.
function buildBare(width, height, names, { px, desk = 'off', salt = '', style = 'nes' }) {
  const background = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  background.width = Math.round(width * dpr);
  background.height = Math.round(height * dpr);
  const g = background.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#f0eee6';
  g.fillRect(0, 0, width, height);

  const labelSpace = Math.max(20, Math.round(px * 5.6));
  const headRoom = 23 * px + 16; // keeps hats and flags inside the window
  const n = Math.max(1, names.length);
  const zoneWidth = width / n;
  const zones = Array.from({ length: n }, (_, i) => ({
    x0: i * zoneWidth + 8,
    x1: (i + 1) * zoneWidth - 8,
    y0: Math.min(headRoom, height - labelSpace),
    y1: height - labelSpace,
    stations: {},
  }));
  // On request, a desk per session (so per main Clawd), with a little decoration.
  const props = [];
  if (desk === 'on') {
    zones.forEach((zone, i) => {
      const d = (style === 'gba' ? bareDesk : bareDeskNes)(zone, px, `${salt}${names[i] ?? i}#desk`);
      props.push(...d.props);
      zone.stations.desk = [d.station];
    });
  }
  // Bare means bare: no costumes, no cat, nothing beyond the optional desks.
  return { background, height, zones, shared: false, props, overlay() {}, bare: true };
}

export const DECORS = {
  none: { label: 'None', build: buildBare },
  'open-space': { label: 'Office', build: byStyle(buildOfficeNes, buildOffice) },
  chantier: { label: 'Building site', build: byStyle(buildSiteNes, buildSite) },
};
