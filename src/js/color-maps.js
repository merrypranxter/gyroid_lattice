// gyroid_lattice — color-maps.js
// 256px DataTexture ramps, sampled by a scalar in the shaders.

export const PALETTES = {
  // butterfly_chitin — iridescent structural color
  chitin: ['#0a001a', '#8338ec', '#ff006e', '#ffbe0b', '#fb5607'],
  // print_infill — clinical engineering matcap
  infill: ['#0d1117', '#3b4a5a', '#7fb3d5', '#d6e9f5', '#ffffff'],
  // labyrinth_descent — neon interior glow
  void_bloom: ['#000000', '#3a0ca3', '#f72585', '#4cc9f0', '#ffffff'],
  // phase_breathe — slow hypnotic swell/shrink
  plasma: ['#1a0000', '#8b0000', '#ff4500', '#ffd700', '#ffffff'],
};

export const PALETTE_NAMES = Object.keys(PALETTES);

function hexToRGB(hex) {
  const v = hex.replace('#', '');
  return [
    parseInt(v.slice(0, 2), 16),
    parseInt(v.slice(2, 4), 16),
    parseInt(v.slice(4, 6), 16),
  ];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Builds a 256x1 RGBA8 DataTexture by linearly interpolating the hex stops.
export function buildRamp(gl, hexArray) {
  const width = 256;
  const data = new Uint8Array(width * 4);
  const stops = hexArray.map(hexToRGB);
  const segments = stops.length - 1;

  for (let i = 0; i < width; i++) {
    const u = (i / (width - 1)) * segments;
    const seg = Math.min(Math.floor(u), segments - 1);
    const localT = u - seg;
    const [r0, g0, b0] = stops[seg];
    const [r1, g1, b1] = stops[seg + 1];
    const o = i * 4;
    data[o + 0] = lerp(r0, r1, localT);
    data[o + 1] = lerp(g0, g1, localT);
    data[o + 2] = lerp(b0, b1, localT);
    data[o + 3] = 255;
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export function buildAllRamps(gl) {
  const ramps = {};
  for (const name of PALETTE_NAMES) {
    ramps[name] = buildRamp(gl, PALETTES[name]);
  }
  return ramps;
}
