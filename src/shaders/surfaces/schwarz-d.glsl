// surfaces/schwarz-d.glsl
// F(p) = sinx siny sinz + sinx cosy cosz + cosx siny cosz + cosx cosy sinz
// The diamond surface — dual lattice to Schwarz P.

float field_schwarzD(vec3 p) {
  float sx = sin(p.x), cx = cos(p.x);
  float sy = sin(p.y), cy = cos(p.y);
  float sz = sin(p.z), cz = cos(p.z);
  return sx * sy * sz + sx * cy * cz + cx * sy * cz + cx * cy * sz;
}

vec3 grad_schwarzD(vec3 p) {
  float sx = sin(p.x), cx = cos(p.x);
  float sy = sin(p.y), cy = cos(p.y);
  float sz = sin(p.z), cz = cos(p.z);
  float dx = cx * sy * sz + cx * cy * cz - sx * sy * cz - sx * cy * sz;
  float dy = sx * cy * sz - sx * sy * cz + cx * cy * cz - cx * sy * sz;
  float dz = sx * sy * cz - sx * cy * sz - cx * sy * sz + cx * cy * cz;
  return vec3(dx, dy, dz);
}
