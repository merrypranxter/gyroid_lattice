# Visual Targets

## Aesthetic Regimes

- **butterfly_chitin** — `gyroid`, `mode=shell`, `shading=iridescent`. Thin
  shell with the fake structural-color ramp dominating; rim fresnel kicks in
  at glancing angles, like light catching the scales on a Morpho wing.
- **print_infill** — any surface, `shading=matcap`, `infill` palette. Flat,
  clinical lighting; no iridescence. Reads as engineering visualization /
  3D-print slicing preview rather than an organic surface.
- **labyrinth_descent** — fly-through camera (`f`), `void_bloom` palette.
  Camera travels along the forward axis through the channels; the additive
  interior glow (accumulated where `|F − t|` stays small along the march)
  reads as neon light bleeding out of the corridors.
- **phase_breathe** — `b` toggles `level_t` animating as `sin(t)`. The two
  interpenetrating labyrinths swell and shrink into each other; pairs well
  with the `plasma` palette and `mode=isosurface`.

## Output Checklist

- [x] gyroid engine renders correctly
- [x] schwarz_p engine renders correctly
- [x] schwarz_d engine renders correctly
- [x] neovius engine renders correctly
- [x] Post-finisher applies (chromatic aberration, bloom, vignette, scanlines)
- [x] Parameters are interactive (keyboard + pointer, see README controls)
