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
  return texture(u_scene, clamp(uv, 0.0, 1.0)).rgb;
}

vec3 chromaticAberration(vec2 uv) {
  vec2 d = (uv - 0.5) * 0.0035;
  float r = sampleScene(uv - d).r;
  float g = sampleScene(uv).g;
  float b = sampleScene(uv + d).b;
  return vec3(r, g, b);
}

vec3 bloom(vec2 uv) {
  vec2 px = 1.0 / u_resolution;
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int x = -2; x <= 2; x++) {
    for (int y = -2; y <= 2; y++) {
      vec2 offset = vec2(float(x), float(y)) * px * 2.5;
      vec3 s = sampleScene(uv + offset);
      float bright = max(max(s.r, s.g), s.b);
      float weight = smoothstep(0.6, 1.5, bright);
      sum += s * weight;
      total += 1.0;
    }
  }
  return sum / total;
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
