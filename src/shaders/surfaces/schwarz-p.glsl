// surfaces/schwarz-p.glsl
// F(p) = cos(x) + cos(y) + cos(z)
// Primitive cubic minimal surface — the simplest TPMS.

float field_schwarzP(vec3 p) {
  return cos(p.x) + cos(p.y) + cos(p.z);
}

vec3 grad_schwarzP(vec3 p) {
  return vec3(-sin(p.x), -sin(p.y), -sin(p.z));
}
