// HD-2D look: the finished 2D scene goes through one WebGL pass that blurs what
// stands away from the floors the Clawds walk on (tilt-shift), makes the
// bright spots glow, grades the colors after the hour and darkens the corners
// of the visible part. The pixels in focus are copied as they are.
import { daylight } from './office.js';

const VERTEX = `#version 300 es
in vec2 pos;
out vec2 uv;
void main() {
  uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D scene;
uniform sampler2D focus;
uniform vec2 size;
uniform float maxLod;
uniform vec3 tint;
uniform float saturation;
uniform float contrast;
uniform float glow;
uniform float threshold;
uniform float vignette;
uniform vec2 view;

// A ring of taps, so the blur stays round instead of showing the mip squares.
const vec2 RING[8] = vec2[8](
  vec2(1.0, 0.0), vec2(0.707, 0.707), vec2(0.0, 1.0), vec2(-0.707, 0.707),
  vec2(-1.0, 0.0), vec2(-0.707, -0.707), vec2(0.0, -1.0), vec2(0.707, -0.707));

void main() {
  vec3 sharp = texelFetch(scene, ivec2(gl_FragCoord.xy), 0).rgb;
  float lod = texture(focus, uv).r * maxLod;
  vec3 c = sharp;
  if (lod > 0.02) {
    vec3 sum = textureLod(scene, uv, lod).rgb;
    float reach = exp2(lod) * 0.6;
    for (int i = 0; i < 8; i++) sum += textureLod(scene, uv + RING[i] * reach / size, lod).rgb;
    c = mix(sharp, sum / 9.0, clamp(lod, 0.0, 1.0));
  }

  // Glow: what stays bright once averaged over a wide area spills around.
  vec3 wide = textureLod(scene, uv, 4.0).rgb * 0.5 + textureLod(scene, uv, 5.5).rgb * 0.5;
  float bright = dot(wide, vec3(0.299, 0.587, 0.114));
  c += wide * max(bright - threshold, 0.0) / max(bright, 0.01) * glow;

  c = (c - 0.5) * contrast + 0.5;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(luma), c, saturation) * tint;

  // Over the visible part only, wherever the stage is scrolled to.
  vec2 seen = vec2(uv.x, (1.0 - uv.y - view.x) / view.y) - 0.5;
  c *= 1.0 - vignette * smoothstep(0.4, 0.85, length(seen * vec2(1.0, 0.85)));

  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const MAX_LOD = 2.6; // blur at the far end of the focus map, as a mip level
const FOCUS_STEP = 4; // CSS pixels per focus map cell
const FAR = 1; // outside the rooms: the walls' tops, the street, the sky
const WALL = 0.8; // the back wall, at its top
const FRONT = 0.4; // the front edge of a room

// How far from the focus each part of the scene is: 0 sharp, 1 blurred most.
// Each zone is sharp where the Clawds walk, its back wall fades out upwards
// and its front edge a little downwards.
export function focusMap(office, width, height, px) {
  const u = (n) => (n * px) / 5;
  const w = Math.ceil(width / FOCUS_STEP);
  const h = Math.ceil(height / FOCUS_STEP);
  const raw = document.createElement('canvas');
  raw.width = w;
  raw.height = h;
  const g = raw.getContext('2d');
  g.scale(1 / FOCUS_STEP, 1 / FOCUS_STEP);
  const grey = (v) => `rgb(${Math.round(v * 255)} 0 0)`;
  g.fillStyle = grey(FAR);
  g.fillRect(0, 0, width, height);
  // The least blur wins where zones overlap.
  g.globalCompositeOperation = 'darken';
  for (const zone of office.zones) {
    const top = zone.y0 - u(130);
    const bottom = zone.y1 + u(50);
    const ramp = g.createLinearGradient(0, top, 0, bottom);
    const at = (y) => Math.min(1, Math.max(0, (y - top) / (bottom - top)));
    ramp.addColorStop(0, grey(WALL));
    ramp.addColorStop(at(zone.y0 + u(10)), grey(0));
    ramp.addColorStop(at(zone.y1 - u(10)), grey(0));
    ramp.addColorStop(1, grey(FRONT));
    g.fillStyle = ramp;
    g.fillRect(zone.x0 - u(20), top, zone.x1 - zone.x0 + u(40), bottom - top);
  }
  // Softened, so the edges of the rooms fade instead of cutting.
  const map = document.createElement('canvas');
  map.width = w;
  map.height = h;
  const m = map.getContext('2d');
  m.fillStyle = grey(FAR);
  m.fillRect(0, 0, w, h);
  m.filter = 'blur(3px)';
  m.drawImage(raw, 0, 0);
  return map;
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const DAY_TINT = [1.01, 1.0, 0.98];
const GOLDEN_TINT = [1.1, 0.96, 0.82];
const NIGHT_TINT = [0.95, 0.97, 1.03];
const OVERCAST = { clear: 0, cloudy: 0.4, fog: 0.7, rain: 0.6, snow: 0.5, storm: 0.7 };

// Warm and saturated by day, golden at dawn and dusk, blue at night; bloom
// mostly at night, when the lamps and screens stand out of the dark.
export function gradeFor(date, weather = 'clear') {
  const { night, dusk, dawn } = daylight(date);
  const golden = Math.max(dusk, dawn);
  const grey = OVERCAST[weather] ?? 0;
  return {
    tint: mix(mix(DAY_TINT, GOLDEN_TINT, golden), NIGHT_TINT, night),
    saturation: 1.15 - 0.35 * night - 0.25 * grey,
    contrast: 1.06 + 0.04 * night,
    glow: 0.2 + 2.2 * night,
    threshold: 0.9 - 0.22 * night,
    vignette: 0.28 + 0.12 * night,
  };
}

// Draws through a WebGL canvas, or returns null where WebGL 2 is missing.
export function createFx(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'pos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  const texture = (unit, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const sceneTex = texture(0, gl.LINEAR_MIPMAP_LINEAR);
  const focusTex = texture(1, gl.LINEAR);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(
    ['scene', 'focus', 'size', 'maxLod', 'tint', 'saturation', 'contrast', 'glow', 'threshold', 'vignette', 'view'].map((n) => [n, at(n)]),
  );
  gl.uniform1i(u.scene, 0);
  gl.uniform1i(u.focus, 1);
  // Textures come top row first, as WebGL counts from the bottom.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  let lost = false;
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
  });

  return {
    get lost() {
      return lost;
    },
    // A new scene size: the canvas follows the 2D one, with its own focus map.
    layout(source, width, height, focus) {
      canvas.width = source.width;
      canvas.height = source.height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      gl.viewport(0, 0, source.width, source.height);
      gl.uniform2f(u.size, source.width, source.height);
      // Blurs reach as far on a sharper screen.
      gl.uniform1f(u.maxLod, MAX_LOD + Math.log2(window.devicePixelRatio || 1));
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, focus);
    },
    // top and seen: the visible band of the scene, as fractions of its height.
    render(source, grade, top, seen) {
      if (lost) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform3f(u.tint, ...grade.tint);
      gl.uniform1f(u.saturation, grade.saturation);
      gl.uniform1f(u.contrast, grade.contrast);
      gl.uniform1f(u.glow, grade.glow);
      gl.uniform1f(u.threshold, grade.threshold);
      gl.uniform1f(u.vignette, grade.vignette);
      gl.uniform2f(u.view, top, seen);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
