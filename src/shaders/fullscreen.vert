#version 300 es
// Fullscreen triangle — no vertex buffer needed, position derived from gl_VertexID.
out vec2 vUv;

void main() {
  vec2 pos = vec2(
    (gl_VertexID == 2) ? 3.0 : -1.0,
    (gl_VertexID == 1) ? 3.0 : -1.0
  );
  gl_Position = vec4(pos, 0.0, 1.0);
  vUv = pos * 0.5 + 0.5;
}
