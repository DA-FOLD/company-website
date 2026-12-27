/** Geometry of the mark, in the units of brand/dafold-logo.svg (347 × 467). */
export type Pt = [number, number];

export const BODY =
	'M346.889 68.125V109.375C347.684 124.997 343.406 135.646 330.014 140.625L177.514 202.5V248.75L314.389 195V240.352C314.527 250.234 309.043 255.743 296.889 261.25L177.514 311.25L177.264 466.875C74.8952 400.399 -1.18884 326.983 0.0141602 282.5V76.25L177.514 0L346.889 68.125ZM44.3892 108.75V275C45.9952 308.306 76.9502 337.527 126.264 366.25V166.25L285.014 97.5L177.514 54.375L44.3892 108.75Z';
export const SHADE = 'M285.014 97.5L346.889 68.125L177.514 0V54.375L285.014 97.5Z';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (p: Pt, q: Pt, t: number): Pt => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => ((x = clamp(x)), x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
