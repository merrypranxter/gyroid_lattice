# Math Reference

## Core Equations

Triply periodic minimal surfaces are implicit level sets `F(p) = t` where `t`
is the volume fraction (which labyrinth dominates / sheet thickness).

| Surface    | `F(x, y, z)` |
|------------|--------------|
| Gyroid     | `sin(x)cos(y) + sin(y)cos(z) + sin(z)cos(x)` |
| Schwarz P  | `cos(x) + cos(y) + cos(z)` |
| Schwarz D  | `sin(x)sin(y)sin(z) + sin(x)cos(y)cos(z) + cos(x)sin(y)cos(z) + cos(x)cos(y)sin(z)` |
| Neovius    | `3(cos(x) + cos(y) + cos(z)) + 4cos(x)cos(y)cos(z)` |

None of these have straight lines or self-intersections on their `t = 0`
sheet, and all have a spatial period of `2π` before the `u_scale` uniform
is applied.

## Analytic Gradients

`∇F` gives the surface normal directly (`normalize(∇F)`) and bounds the
safe raymarch step (see Shader Snippets below).

- **Gyroid**: `∂F/∂x = cos(x)cos(y) − sin(x)sin(z)`, `∂F/∂y = cos(y)cos(z) − sin(x)sin(y)`, `∂F/∂z = cos(z)cos(x) − sin(y)sin(z)`
- **Schwarz P**: `∇F = (−sin(x), −sin(y), −sin(z))`
- **Schwarz D**: expanded product-rule terms — see `src/shaders/surfaces/schwarz-d.glsl`, no closed form shorter than the code.
- **Neovius**: `∂F/∂x = −sin(x)(3 + 4cos(y)cos(z))`, and cyclic permutations for `y`, `z`.

## Shader Snippets

Conservative sphere-tracing step (these are not true SDFs):

```glsl
float d = (F(p * scale) - levelT) / (scale * length(gradF(p * scale)));
t += abs(d) * 0.55; // safety factor below 1.0
```

Stepping by `abs(d)` rather than the signed value matters here: the field
oscillates between both labyrinths, so the signed value can point the
"wrong way" depending which side of the sheet the camera ray currently
occupies. The unsigned step still converges because, locally, `|F − t| /
|∇F|` is a first-order estimate of distance to the nearest level-set
crossing in *either* direction.

Fake structural-color iridescence (no spectral simulation — a phase-shifted
cosine palette driven by view angle and surface position):

```glsl
vec3 iridescence(float cosTheta, vec3 p) {
  float ridge = dot(p, vec3(0.6, 0.7, 0.5)) * 2.0;
  vec3 phase = vec3(0.0, 2.094, 4.188);
  return 0.5 + 0.5 * cos(6.2831 * (cosTheta * 1.8 + ridge * 0.15) + phase);
}
```

## References

- Alan Schoen, "Infinite Periodic Minimal Surfaces Without Self-Intersections" (NASA TN D-5541, 1970) — origin of the gyroid.
- John C. Hart, "Sphere Tracing: A Geometric Method for the Antialiased Ray Tracing of Implicit Surfaces" (1996) — the conservative-step trick above generalizes sphere tracing to non-Lipschitz-1 fields by normalizing the step against `|∇F|` instead of assuming a true signed distance function.
