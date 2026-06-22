// surfaces/neovius.glsl
// F(p) = 3(cosx + cosy + cosz) + 4 cosx cosy cosz
// Neovius surface — rounder labyrinths than Schwarz P, bulbous chambers.

float field_neovius(vec3 p) {
  float cx = cos(p.x), cy = cos(p.y), cz = cos(p.z);
  return 3.0 * (cx + cy + cz) + 4.0 * cx * cy * cz;
}

vec3 grad_neovius(vec3 p) {
  float sx = sin(p.x), cx = cos(p.x);
  float sy = sin(p.y), cy = cos(p.y);
  float sz = sin(p.z), cz = cos(p.z);
  return vec3(
    -sx * (3.0 + 4.0 * cy * cz),
    -sy * (3.0 + 4.0 * cx * cz),
    -sz * (3.0 + 4.0 * cx * cy)
  );
}
