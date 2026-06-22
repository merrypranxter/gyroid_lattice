// surfaces/gyroid.glsl
// F(p) = sin(x)cos(y) + sin(y)cos(z) + sin(z)cos(x)
// Level set F(p) = t. No straight lines, no self-intersection.

float field_gyroid(vec3 p) {
  return sin(p.x) * cos(p.y) + sin(p.y) * cos(p.z) + sin(p.z) * cos(p.x);
}

// Analytic gradient, used for the surface normal and for the conservative
// step size (these are not true SDFs — step by |F-t|/|grad F|).
vec3 grad_gyroid(vec3 p) {
  float sx = sin(p.x), cx = cos(p.x);
  float sy = sin(p.y), cy = cos(p.y);
  float sz = sin(p.z), cz = cos(p.z);
  return vec3(
    cx * cy - sx * sz,
    cy * cz - sx * sy,
    cz * cx - sy * sz
  );
}
