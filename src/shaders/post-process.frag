#version 300 es
precision highp float;

// post-process.frag — finisher pass: chromatic aberration, bloom,
// vignette, scanlines. Samples the raymarch FBO.

in vec2 vUv;
out vec4 outColor;

uniform sampler2D u_scene;
uniform vec2 u_resolution;
uniform float u_time;

vec3 sampleScene(vec2 uv) {
  // u_scene is CLAMP_TO_EDGE, so out-of-range uv is already handled.
  return texture(u_scene, uv).rgb;
}

vec3 chromaticAberration(vec2 uv) {
  vec2 d = (uv - 0.5) * 0.0035;
  float r = sampleScene(uv - d).r;
  float g = sampleScene(uv).g;
  float b = sampleScene(uv + d).b;
  return vec3(r, g, b);
}

// Gaussian-weighted 5x5 tap. Normalizing by the *applied* weight sum (not a
// flat tap count) keeps small bright features — thin neon lines, specular
// highlights — from getting diluted by surrounding dark taps.
vec3 bloom(vec2 uv) {
  vec2 px = 1.0 / u_resolution;
  vec3 sum = vec3(0.0);
  float totalWeight = 0.0;
  for (int x = -2; x <= 2; x++) {
    for (int y = -2; y <= 2; y++) {
      vec2 offset = vec2(float(x), float(y)) * px * 2.5;
      float gaussian = exp(-(float(x * x + y * y)) * 0.22);
      vec3 s = sampleScene(uv + offset);
      float bright = max(max(s.r, s.g), s.b);
      float weight = smoothstep(0.6, 1.5, bright) * gaussian;
      sum += s * weight;
      totalWeight += gaussian;
    }
  }
  return sum / max(totalWeight, 1e-4);
}

void main() {
  vec2 uv = vUv;
  vec3 base = chromaticAberration(uv);
  vec3 glow = bloom(uv);
  vec3 col = base + glow * 0.6;

  float vignette = smoothstep(1.1, 0.25, length(uv - 0.5));
  col *= mix(0.55, 1.0, vignette);

  float scan = sin(uv.y * u_resolution.y * 1.3 - u_time * 4.0) * 0.5 + 0.5;
  col *= 1.0 - scan * 0.04;

  col = col / (1.0 + col * 0.6); // soft tonemap
  outColor = vec4(col, 1.0);
}
