# gyroid_lattice

A creative coding project exploring **triply periodic minimal surfaces** — gyroid, Schwarz P/D, Neovius. Infinite smooth periodic skins dividing space into two interpenetrating labyrinths. Raymarched implicit surfaces.

## What Is a TPMS?

A triply periodic minimal surface has zero mean curvature and repeats in all three directions. The gyroid (`sin x cos y + sin y cos z + sin z cos x = t`) has no straight lines and no self-intersections. It appears in butterfly wing scales, 3D-print infill, and block copolymer chemistry.

## Project Structure

```
src/
  js/
    main.js           — WebGL setup, render loop, parameter UI
    color-maps.js     — 256px ramps
  shaders/
    surfaces/         — swappable level-set engines
      gyroid.glsl     — sin x cos y + sin y cos z + sin z cos x = t
      schwarz-p.glsl  — cos x + cos y + cos z = t
      schwarz-d.glsl  — diamond surface
      neovius.glsl    — 3(cos x+cos y+cos z) + 4 cos x cos y cos z = t
    raymarch.frag     — march F(p)−t, gradient normal, shade
    post-process.frag — bloom, fog
```

## Current Engines

- [x] gyroid — the star surface, chitin/wing-scale look
- [x] schwarz_p — primitive cubic minimal surface
- [x] schwarz_d — diamond surface
- [x] neovius — Neovius variant

## Aesthetic Regimes

- [x] butterfly_chitin — thin shell, structural-color iridescent shading
- [x] print_infill — engineering matcap, slicing animation, clinical
- [x] labyrinth_descent — fly through channels, neon interior glow, depth fog
- [x] phase_breathe — animate `t`, labyrinths swell and shrink

## Running

Serve the directory over HTTP — ES modules and the `fetch()` calls that
load shader sources need a real origin, not `file://`:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Controls

| Key / input  | Effect |
|--------------|--------|
| `1`–`4`      | switch surface: gyroid / schwarz_p / schwarz_d / neovius |
| `[` / `]`    | decrease / increase `level_t` |
| `-` / `=`    | decrease / increase `scale` |
| `,` / `.`    | decrease / increase shell `thickness` |
| `m`          | cycle mode: isosurface → shell → slice |
| `s`          | cycle shading: fresnel → matcap → iridescent |
| `p`          | cycle palette |
| `b`          | toggle `phase_breathe` (animates `level_t`) |
| `f`          | toggle fly-through camera (`labyrinth_descent`) |
| drag / wheel | orbit camera / zoom |

## Parameters

- `surface_type` — gyroid | schwarz_p | schwarz_d | neovius
- `level_t` — volume fraction / sheet thickness
- `scale` — spatial frequency
- `thickness` — shell thickness for `|F−t| < ε` mode
- `mode` — isosurface | shell | slice
- `shading` — fresnel | matcap | iridescent

## Ecosystem Hooks

Built on `raymarching` + `sdf_fields`. Shading borrows `structural_color` + `thin_film_iridescence`. Pairs with `crystalline`, `minerals`.

---

*No straight lines, no self-intersection, infinite repetition.*
