#version 300 es
precision highp float;

// raymarch.frag — marches F(p) - t = 0 for the active TPMS engine.
// Surface field/gradient functions (field_*, grad_*) are concatenated
// above this source by main.js before compilation.

in vec2 vUv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_time;

uniform vec3 u_camPos;
uniform vec3 u_camRight;
uniform vec3 u_camUp;
uniform vec3 u_camForward;

uniform int u_surfaceType;   // 0 gyroid, 1 schwarz_p, 2 schwarz_d, 3 neovius
uniform float u_levelT;
uniform float u_scale;
uniform float u_thickness;
uniform int u_mode;          // 0 isosurface, 1 shell, 2 slice
uniform int u_shading;       // 0 fresnel, 1 matcap, 2 iridescent

uniform sampler2D u_paletteTex;

const float PI = 3.14159265359;
const int MAX_STEPS = 128;
const float MAX_DIST = 60.0;
const float HIT_EPS = 0.0008;

float evalField(vec3 q) {
  if (u_surfaceType == 0) return field_gyroid(q);
  if (u_surfaceType == 1) return field_schwarzP(q);
  if (u_surfaceType == 2) return field_schwarzD(q);
  return field_neovius(q);
}

vec3 evalGrad(vec3 q) {
  if (u_surfaceType == 0) return grad_gyroid(q);
  if (u_surfaceType == 1) return grad_schwarzP(q);
  if (u_surfaceType == 2) return grad_schwarzD(q);
  return grad_neovius(q);
}

// Conservative distance estimate to the level set / shell band, plus
// the analytic surface normal. TPMS fields are not true SDFs: the
// gradient-normalized step keeps marching safe without overshoot.
float mapScene(vec3 p, out vec3 normal, out float rawField) {
  vec3 q = p * u_scale;
  float f = evalField(q);
  vec3 worldGrad = evalGrad(q) * u_scale;
  float glen = max(length(worldGrad), 1e-3);
  normal = worldGrad / glen;
  rawField = f;

  float signedVal = f - u_levelT;
  if (u_mode == 1) {
    signedVal = abs(signedVal) - u_thickness;
  }
  return signedVal / glen;
}

vec3 palette(float x) {
  // u_paletteTex is CLAMP_TO_EDGE, so out-of-range x is already handled.
  return texture(u_paletteTex, vec2(x, 0.5)).rgb;
}

// Fake structural-color iridescence: thin-film phase shift driven by
// view angle and surface position, not a spectral simulation.
vec3 iridescence(float cosTheta, vec3 p) {
  float ridge = dot(p, vec3(0.6, 0.7, 0.5)) * 2.0;
  vec3 phase = vec3(0.0, 2.094, 4.188);
  return 0.5 + 0.5 * cos(6.2831 * (cosTheta * 1.8 + ridge * 0.15) + phase);
}

vec3 shade(vec3 p, vec3 n, vec3 viewDir, float rawField) {
  vec3 lightDir = normalize(vec3(0.5, 0.8, 0.3));
  float diff = max(dot(n, lightDir), 0.0);
  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  float ramp = clamp((rawField - u_levelT) * 0.5 + 0.5, 0.0, 1.0);

  if (u_shading == 1) {
    // matcap-ish: clinical lookup driven by the view-space normal
    vec2 muv = n.xy * 0.5 + 0.5;
    vec3 base = palette(muv.y);
    return base * (0.4 + 0.6 * diff) + fresnel * 0.15;
  } else if (u_shading == 2) {
    // iridescent chitin
    vec3 base = palette(ramp);
    vec3 irid = iridescence(max(dot(n, viewDir), 0.0), p);
    return mix(base, irid, 0.65) * (0.5 + 0.5 * diff) + fresnel * irid * 0.5;
  } else {
    // fresnel
    vec3 base = palette(ramp);
    return base * (0.35 + 0.65 * diff) + fresnel * vec3(1.0);
  }
}

vec3 background(vec3 rd) {
  float glow = pow(max(rd.y * 0.5 + 0.5, 0.0), 2.0);
  return mix(vec3(0.01, 0.0, 0.02), vec3(0.02, 0.01, 0.05), glow);
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.x *= u_resolution.x / u_resolution.y;

  vec3 ro = u_camPos;
  vec3 rd = normalize(u_camForward + uv.x * u_camRight + uv.y * u_camUp);

  if (u_mode == 2) {
    // Slice mode: flat cross-section through the world-space z=0 plane,
    // colored directly by the field value — no raymarching needed.
    float denom = rd.z;
    if (abs(denom) < 1e-5) { outColor = vec4(background(rd), 1.0); return; }
    float tPlane = -ro.z / denom;
    if (tPlane < 0.0) { outColor = vec4(background(rd), 1.0); return; }
    vec3 p = ro + rd * tPlane;
    float f = evalField(p * u_scale);
    float v = clamp((f - u_levelT) * 0.5 + 0.5, 0.0, 1.0);
    outColor = vec4(palette(v), 1.0);
    return;
  }

  float t = 0.0;
  vec3 n = vec3(0.0);
  float rawField = 0.0;
  bool hit = false;
  float glow = 0.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 p = ro + rd * t;
    vec3 stepN;
    float stepField;
    float d = mapScene(p, stepN, stepField);
    glow += 0.0015 / (0.02 + abs(d) * abs(d) * 40.0);
    if (abs(d) < HIT_EPS) {
      hit = true;
      n = stepN;
      rawField = stepField;
      break;
    }
    // Clamp the step: near critical points (∇F → 0) the gradient-normalized
    // distance estimate can explode and overshoot whole lattice chambers.
    float stepSize = min(max(abs(d), 0.001) * 0.55, 1.5 / u_scale);
    t += stepSize;
    if (t > MAX_DIST) break;
  }

  vec3 col;
  if (hit) {
    vec3 p = ro + rd * t;
    col = shade(p, n, -rd, rawField);
    float fog = exp(-t * 0.035);
    col = mix(background(rd), col, fog);
  } else {
    col = background(rd);
  }

  // Interior neon glow accumulated along the march — labyrinth_descent.
  col += glow * palette(0.5) * 0.18;

  outColor = vec4(col, 1.0);
}
