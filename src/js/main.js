// gyroid_lattice — main.js
// Entry point. WebGL2 context, shader programs, FBO ping-pong, render loop.

import { buildAllRamps, PALETTE_NAMES } from './color-maps.js';

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const gl = canvas.getContext('webgl2');
if (!gl) throw new Error('WebGL2 not supported');
// Float FBOs (needed for HDR bloom) require this extension; fall back to a
// plain RGBA8 target — clamped but still functional — when it's missing.
const supportsFloatBuffer = !!gl.getExtension('EXT_color_buffer_float');

const hud = document.createElement('div');
hud.id = 'hud';
hud.style.cssText = [
  'position:fixed', 'top:10px', 'left:12px', 'color:#dfe', 'font:12px monospace',
  'background:rgba(0,0,0,0.45)', 'padding:8px 10px', 'border-radius:4px',
  'pointer-events:none', 'white-space:pre', 'line-height:1.5',
].join(';');
document.body.appendChild(hud);

// ---- params -----------------------------------------------------------

const SURFACE_NAMES = ['gyroid', 'schwarz_p', 'schwarz_d', 'neovius'];
const MODE_NAMES = ['isosurface', 'shell', 'slice'];
const SHADING_NAMES = ['fresnel', 'matcap', 'iridescent'];

const state = {
  surfaceType: 0,
  levelT: 0.0,
  scale: 1.6,
  thickness: 0.35,
  mode: 0,
  shading: 2,
  paletteIndex: 0,
  phaseBreathe: false,
  flying: false,
  yaw: 0.6,
  pitch: 0.3,
  dist: 3.2,
  flyT: 0.0,
};

// ---- shader loading -----------------------------------------------------

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`failed to fetch ${url}`);
  return res.text();
}

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`shader compile error: ${log}`);
  }
  return shader;
}

function linkProgram(vsSource, fsSource) {
  const vs = compileShader(gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`program link error: ${log}`);
  }
  return program;
}

// raymarch.frag declares `#version 300 es` itself; the surface engines are
// plain GLSL functions concatenated in right after the version pragma.
// Splits on lines (handling \r\n) and locates the directive dynamically,
// rather than assuming a fixed byte offset, so CRLF checkouts still compile.
function spliceSurfaceEngines(raymarchSource, engineSources) {
  const lines = raymarchSource.split(/\r?\n/);
  const versionIndex = lines.findIndex((line) => line.trim().startsWith('#version'));
  if (versionIndex === -1) {
    throw new Error('No #version directive found in raymarch shader');
  }
  const before = lines.slice(0, versionIndex + 1).join('\n');
  const after = lines.slice(versionIndex + 1).join('\n');
  const precisionLine = 'precision highp float;';
  // precision must be declared before the spliced engine functions use floats
  return `${before}\n${precisionLine}\n${engineSources.join('\n')}\n${after}`;
}

async function buildPrograms() {
  const [vertSrc, raymarchSrc, postSrc, gyroid, schwarzP, schwarzD, neovius] = await Promise.all([
    fetchText('src/shaders/fullscreen.vert'),
    fetchText('src/shaders/raymarch.frag'),
    fetchText('src/shaders/post-process.frag'),
    fetchText('src/shaders/surfaces/gyroid.glsl'),
    fetchText('src/shaders/surfaces/schwarz-p.glsl'),
    fetchText('src/shaders/surfaces/schwarz-d.glsl'),
    fetchText('src/shaders/surfaces/neovius.glsl'),
  ]);

  const raymarchFull = spliceSurfaceEngines(raymarchSrc, [gyroid, schwarzP, schwarzD, neovius]);
  const raymarchProgram = linkProgram(vertSrc, raymarchFull);
  const postProgram = linkProgram(vertSrc, postSrc);
  return { raymarchProgram, postProgram };
}

// ---- FBO ----------------------------------------------------------------

let sceneFBO, sceneTex;

function createSceneFBO(width, height) {
  if (sceneTex) gl.deleteTexture(sceneTex);
  if (sceneFBO) gl.deleteFramebuffer(sceneFBO);

  const [internalFormat, type] = supportsFloatBuffer
    ? [gl.RGBA16F, gl.HALF_FLOAT]
    : [gl.RGBA8, gl.UNSIGNED_BYTE];

  sceneTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sceneTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, gl.RGBA, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  sceneFBO = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    throw new Error(`scene framebuffer incomplete: 0x${status.toString(16)}`);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  gl.viewport(0, 0, w, h);
  createSceneFBO(w, h);
}

// ---- camera ---------------------------------------------------------------

function cameraBasis() {
  const { yaw, pitch, dist } = state;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const forward = normalize([cy * cp, sp, sy * cp]);
  const worldUp = [0, 1, 0];
  const right = normalize(cross(forward, worldUp));
  const up = cross(right, forward);
  const camPos = state.flying ? flyOrigin() : scale3(forward, -dist);
  return { camPos, right, up, forward };
}

function flyOrigin() {
  return [state.flyT * 0.4, Math.sin(state.flyT * 0.3) * 0.3, state.flyT * 0.4];
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function scale3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }

// ---- input ------------------------------------------------------------

let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  state.yaw += dx * 0.005;
  state.pitch = clamp(state.pitch - dy * 0.005, -1.4, 1.4);
});
canvas.addEventListener('wheel', (e) => {
  state.dist = clamp(state.dist + e.deltaY * 0.003, 0.6, 12.0);
});

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

window.addEventListener('keydown', (e) => {
  switch (e.key) {
    case '1': case '2': case '3': case '4':
      state.surfaceType = Number(e.key) - 1;
      break;
    case '[': state.levelT = clamp(state.levelT - 0.05, -2.5, 2.5); break;
    case ']': state.levelT = clamp(state.levelT + 0.05, -2.5, 2.5); break;
    case '-': state.scale = clamp(state.scale - 0.05, 0.3, 6.0); break;
    case '=': state.scale = clamp(state.scale + 0.05, 0.3, 6.0); break;
    case ',': state.thickness = clamp(state.thickness - 0.02, 0.02, 1.5); break;
    case '.': state.thickness = clamp(state.thickness + 0.02, 0.02, 1.5); break;
    case 'm': state.mode = (state.mode + 1) % MODE_NAMES.length; break;
    case 's': state.shading = (state.shading + 1) % SHADING_NAMES.length; break;
    case 'p': state.paletteIndex = (state.paletteIndex + 1) % PALETTE_NAMES.length; break;
    case 'b': state.phaseBreathe = !state.phaseBreathe; break;
    case 'f': state.flying = !state.flying; break;
    default: return;
  }
});

// ---- render loop --------------------------------------------------------

async function main() {
  const { raymarchProgram, postProgram } = await buildPrograms();
  const ramps = buildAllRamps(gl);

  resize();
  window.addEventListener('resize', resize);

  const rmUniforms = {
    resolution: gl.getUniformLocation(raymarchProgram, 'u_resolution'),
    time: gl.getUniformLocation(raymarchProgram, 'u_time'),
    camPos: gl.getUniformLocation(raymarchProgram, 'u_camPos'),
    camRight: gl.getUniformLocation(raymarchProgram, 'u_camRight'),
    camUp: gl.getUniformLocation(raymarchProgram, 'u_camUp'),
    camForward: gl.getUniformLocation(raymarchProgram, 'u_camForward'),
    surfaceType: gl.getUniformLocation(raymarchProgram, 'u_surfaceType'),
    levelT: gl.getUniformLocation(raymarchProgram, 'u_levelT'),
    scale: gl.getUniformLocation(raymarchProgram, 'u_scale'),
    thickness: gl.getUniformLocation(raymarchProgram, 'u_thickness'),
    mode: gl.getUniformLocation(raymarchProgram, 'u_mode'),
    shading: gl.getUniformLocation(raymarchProgram, 'u_shading'),
    paletteTex: gl.getUniformLocation(raymarchProgram, 'u_paletteTex'),
  };

  const postUniforms = {
    scene: gl.getUniformLocation(postProgram, 'u_scene'),
    resolution: gl.getUniformLocation(postProgram, 'u_resolution'),
    time: gl.getUniformLocation(postProgram, 'u_time'),
  };

  const vao = gl.createVertexArray();

  function drawFullscreenTriangle() {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function updateHUD() {
    hud.textContent =
      `surface  [1-4] : ${SURFACE_NAMES[state.surfaceType]}\n` +
      `mode     [m]   : ${MODE_NAMES[state.mode]}\n` +
      `shading  [s]   : ${SHADING_NAMES[state.shading]}\n` +
      `palette  [p]   : ${PALETTE_NAMES[state.paletteIndex]}\n` +
      `level_t  [ ]/[]: ${state.levelT.toFixed(2)}\n` +
      `scale    [-]/[=]: ${state.scale.toFixed(2)}\n` +
      `thickness[,]/[.]: ${state.thickness.toFixed(2)}\n` +
      `phase_breathe [b]: ${state.phaseBreathe ? 'on' : 'off'}\n` +
      `fly-through   [f]: ${state.flying ? 'on' : 'off'}\n` +
      `drag to orbit, wheel to zoom`;
  }

  let lastFrame = performance.now();

  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    const t = now / 1000;

    if (state.phaseBreathe) {
      state.levelT = Math.sin(t * 0.4) * 1.2;
    }
    if (state.flying) {
      state.flyT += dt * 1.5;
    }

    const { camPos, right, up, forward } = cameraBasis();

    // pass 1: raymarch into the scene FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    gl.useProgram(raymarchProgram);
    gl.uniform2f(rmUniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(rmUniforms.time, t);
    gl.uniform3fv(rmUniforms.camPos, camPos);
    gl.uniform3fv(rmUniforms.camRight, right);
    gl.uniform3fv(rmUniforms.camUp, up);
    gl.uniform3fv(rmUniforms.camForward, forward);
    gl.uniform1i(rmUniforms.surfaceType, state.surfaceType);
    gl.uniform1f(rmUniforms.levelT, state.levelT);
    gl.uniform1f(rmUniforms.scale, state.scale);
    gl.uniform1f(rmUniforms.thickness, state.thickness);
    gl.uniform1i(rmUniforms.mode, state.mode);
    gl.uniform1i(rmUniforms.shading, state.shading);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ramps[PALETTE_NAMES[state.paletteIndex]]);
    gl.uniform1i(rmUniforms.paletteTex, 0);
    drawFullscreenTriangle();

    // pass 2: post-process to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(postProgram);
    gl.uniform2f(postUniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(postUniforms.time, t);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(postUniforms.scene, 0);
    drawFullscreenTriangle();

    updateHUD();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  hud.textContent = `error: ${err.message}`;
});
