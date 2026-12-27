import { BODY, SHADE, clamp, lerp, mix, type Pt } from './logo';

/**
 * A little cube rolls along the ribbon of the mark and unfolds it behind itself, one tile a turn, in a single
 * trip: in along the bar, up the stem, round the roof, down the hull and up from the foot. It settles into the
 * last gap as the final tile, rests, then rolls back the way it came and folds everything up again.
 * The cube is drawn at the angle the mark itself is drawn at. While the mark lies flat, the real SVG is shown.
 */
type V3 = [number, number, number];

// The mark's own projection: x runs up to the right, y down to the right, z straight up.
const RUN = 0.707, SLOPE = 0.29, RISE = 0.912;
const C = 63; // the cube
const flatten = ([x, y, z]: V3): Pt => [(x + y) * RUN, (y - x) * SLOPE - z * RISE];
const VIEW: V3 = [-0.645, 0.645, 0.41]; // towards the reader

/** Where the cube stands (the middle of the tile under it), the wall it leans on, and the piece it leaves. */
type Stop = { at: Pt; wall: 'y' | 'x'; tile: Pt[] };

const between = (a: Pt, b: Pt, x: number) => lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
const upright = (x0: number, x1: number, y: (x: number) => number, h = 42): Pt[] => [
	[x0, y(x0) - h], [x1, y(x1) - h], [x1, y(x1) + h], [x0, y(x0) + h]
];
const level = (l: number, r: number, y0: number, y1: number): Pt[] => [[l, y0 + 11], [r, y0 - 11], [r, y1 - 11], [l, y1 + 11]];

const bar = (x: number) => between([177.5, 280], [314.4, 225.5], x);
const arm = (x: number) => between([177.5, 173.5], [316, 113], x);
const right = (x: number) => between([177.5, 27], [347, 95], x);
const left = (x: number) => between([0, 103], [177.5, 27], x);
const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, t: number) => {
	const p = mix(a, b, t), q = mix(b, c, t), w = mix(c, d, t);
	return mix(mix(p, q, t), mix(q, w, t), t);
};
// Across the turn of the hull, from its inner edge to its outer one.
const inner = (t: number) => cubic([44.389, 275], [45.995, 308.306], [76.95, 337.527], [126.264, 366.25], t);
const outer = (t: number) => cubic([0.014, 282.5], [-1.189, 326.983], [74.895, 400.399], [177.264, 466.875], t * 0.76);
const turn = (a: number, b: number): Pt[] => {
	const ts = Array.from({ length: 9 }, (_, i) => lerp(a, b, i / 8));
	return [...ts.map(inner), ...ts.map(outer).reverse()];
};

const STOPS: Stop[] = [
	...[291, 245, 198, 152].map((x, i): Stop => ({ at: [x, bar(x)], wall: 'y', tile: upright([320, 268, 222, 175][i], [268, 222, 175, 124][i], bar) })),
	{ at: [152, 237], wall: 'y', tile: level(120, 184, 268, 210) },
	{ at: [152, 184], wall: 'y', tile: level(120, 184, 212, 140) },
	...[193, 234, 275, 316].map((x, i): Stop => {
		const a = [170, 213, 254, 295][i], b = [213, 254, 295, 350][i];
		const top = (v: number) => (v > 285 ? between([285, 97.5], [346.9, 68.1], v) : between([126.3, 166.25], [285, 97.5], v));
		return { at: [x, arm(x)], wall: 'y', tile: [[a, top(a)], ...(a < 285 && b > 285 ? [[285, 97.5] as Pt] : []), [b, top(b)], [b, top(b) + 90], [a, top(a) + 90]] };
	}),
	...[320, 260, 200].map((x, i): Stop => ({ at: [x, right(x)], wall: 'x', tile: upright([350, 290, 230][i], [290, 230, 177.5][i], right, 60) })),
	...[154, 110, 66, 22].map((x, i): Stop => ({ at: [x, left(x)], wall: 'y', tile: upright([177.5, 132, 88, 44.4][i], [132, 88, 44.4, -4][i], left) })),
	...[150, 206, 262].map((y, i): Stop => ({ at: [22, y], wall: 'y', tile: [[-4, [118, 178, 234][i]], [52, [118, 178, 234][i]], [52, [178, 234, 275][i]], [-4, [178, 234, 283][i]]] })),
	...[0.28, 0.72].map((t, i): Stop => ({ at: mix(inner(t), outer(t), 0.5), wall: 'y', tile: turn([0, 0.5][i], [0.5, 1][i]) })),
	{ at: [152, 398], wall: 'y', tile: [[92, 356], [126.3, 366], [184, 366], [184, 475], [92, 475]] },
	{ at: [152, 342], wall: 'y', tile: [[120, 300], [184, 300], [184, 368], [120, 368]] },
	{ at: [152, 290], wall: 'y', tile: [] } // home: the bar already laid this one
];
const IN_SHADE = (s: Stop) => s.wall === 'x';

/** Each roll: which way, over which edge, and how far the cube has to be turned to keep square to its path. */
type Roll = { from: Pt; to: Pt; d: V3; n: V3; skew: number };
const stand = (s: Stop): Pt => {
	const o = flatten(s.wall === 'y' ? [0, C / 2, 0] : [-C / 2, 0, 0]);
	return [s.at[0] + o[0], s.at[1] + o[1]];
};
let heading = Math.PI;
const ROLLS: Roll[] = STOPS.slice(1).map((s, i) => {
	const p = STOPS[i], from = stand(p), to = stand(s);
	if (IN_SHADE(s)) return { from, to, d: [0, -1, 0], n: [-1, 0, 0], skew: 0 };
	if (IN_SHADE(p)) return { from, to, d: [-1, 0, 0], n: [0, 1, 0], skew: 0 };
	// how far along x and z the step goes, seen on the wall
	const x = (s.at[0] - p.at[0]) / RUN, z = -(s.at[1] - p.at[1] + x * SLOPE) / RISE;
	const straight = Math.abs(s.at[0] - p.at[0]) < 1 ? Math.sign(z) * (Math.PI / 2) : Math.atan2(z, x);
	const now = i < 16 ? Math.round(straight / (Math.PI / 2)) * (Math.PI / 2) : straight;
	let skew = (heading - now) % (Math.PI / 2);
	if (skew > Math.PI / 4) skew -= Math.PI / 2;
	if (skew < -Math.PI / 4) skew += Math.PI / 2;
	heading = now;
	return { from, to, d: [Math.cos(now), 0, Math.sin(now)], n: [0, 1, 0], skew };
});

// Seconds.
const STEP = 0.185;
const BACK = 0.09;
const START = 0.55; // the cube alone
const SETTLE = 0.4; // into the last gap, and out of it
const REST = 3;
const OUT = START + ROLLS.length * STEP;
const FLAT = OUT + SETTLE;
const LIFT = FLAT + REST;
const HOME = LIFT + SETTLE;
const LOOP = HOME + ROLLS.length * BACK;

const smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
/** How many rolls the cube has made, and how much of its depth is left. */
function where(t: number): [number, number] {
	if (t < START) return [0, 1];
	if (t < OUT) return [(t - START) / STEP, 1];
	if (t < FLAT) return [ROLLS.length, 1 - smooth((t - OUT) / SETTLE)];
	if (t < LIFT) return [ROLLS.length, 0];
	if (t < HOME) return [ROLLS.length, smooth((t - LIFT) / SETTLE)];
	return [ROLLS.length - (t - HOME) / BACK, 1];
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sum = (a: V3, x: number, b: V3, y: number, c: V3, z: number): V3 => [0, 1, 2].map((k) => a[k] * x + b[k] * y + c[k] * z) as V3;

type Face = { points: Pt[]; n: V3 };
/** The faces of the cube that can be seen, `u` of the way through a roll. */
function cube(r: Roll, u: number, depth: number): Face[] {
	const { d, n } = r, s = cross(n, d), a = (u * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
	const e = r.skew * (1 - u), ce = Math.cos(e), se = Math.sin(e);
	// Over the leading edge: the middle of the cube swings along an arc.
	const along = (C / 2) * (1 - ca + sa), away = (C / 2) * (ca + sa - 1);
	const arc = flatten(sum(d, along - C * u, n, away, s, 0));
	const sunk = flatten(sum(d, 0, n, (-C / 2) * (1 - depth), s, 0));
	const middle: Pt = [lerp(r.from[0], r.to[0], u) + arc[0] + sunk[0], lerp(r.from[1], r.to[1], u) + arc[1] + sunk[1]];
	const place = ([x, y, z]: V3): V3 => {
		const X = x * ca + y * sa, Y = (y * ca - x * sa) * depth;
		return sum(d, X * ce - z * se, n, Y, s, X * se + z * ce);
	};
	const h = C / 2, out: Face[] = [];
	for (const k of [0, 1, 2]) for (const side of [-1, 1]) {
		const axis = (v: number, p = 0, q = 0): V3 => { const w: V3 = [0, 0, 0]; w[k] = v; w[(k + 1) % 3] = p; w[(k + 2) % 3] = q; return w; };
		const facing = place(axis(side));
		const L = Math.hypot(...facing) || 1, normal: V3 = [facing[0] / L, facing[1] / L, facing[2] / L];
		if (dot(normal, VIEW) <= 0.001) continue;
		const points = ([[-h, -h], [h, -h], [h, h], [-h, h]] as Pt[]).map(([p, q]): Pt => {
			const f = flatten(place(axis(side * h, p, q)));
			return [middle[0] + f[0], middle[1] + f[1]];
		});
		out.push({ points, n: normal });
	}
	return out;
}

export function createRoll({ canvas, flat }: { canvas: HTMLCanvasElement; flat: SVGElement | HTMLElement }) {
	const c = canvas.getContext('2d');
	if (!c) return null; // the still mark stays
	const body = new Path2D(BODY), shade = new Path2D(SHADE);
	const teal = c.createLinearGradient(299.138, 44.375, 42.1382, 348.375);
	teal.addColorStop(0, '#34A7AC');
	teal.addColorStop(1, '#137395');
	const dusk = c.createLinearGradient(200.639, 43.75, 312.639, 85.75);
	dusk.addColorStop(0, 'rgb(19 115 149 / 0)');
	dusk.addColorStop(1, '#06242F');

	let W = 0, H = 0, ratio = 1, x0 = 0, y0 = 0, s = 0;
	let t = 0, last = 0, raf = 0, running = false;

	function measure() {
		const a = canvas.getBoundingClientRect(), b = flat.getBoundingClientRect();
		ratio = Math.min(2, devicePixelRatio || 1);
		W = a.width;
		H = a.height;
		s = Math.min(b.width / 347, b.height / 467);
		x0 = (b.left + b.right) / 2 - a.left - 173.5 * s;
		y0 = (b.top + b.bottom) / 2 - a.top - 233.5 * s;
		canvas.width = Math.round(W * ratio);
		canvas.height = Math.round(H * ratio);
	}

	function trace(points: Pt[]) {
		c!.beginPath();
		points.forEach((p, i) => (i ? c!.lineTo(p[0], p[1]) : c!.moveTo(p[0], p[1])));
		c!.closePath();
	}

	function draw() {
		if (!(s > 0) || !c) return;
		const [rolled, depth] = where(t), still = depth === 0;
		flat.style.opacity = still ? '1' : '0';
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, canvas.width, canvas.height);
		if (still) return;
		c.setTransform(s * ratio, 0, 0, s * ratio, x0 * ratio, y0 * ratio);

		const k = Math.min(ROLLS.length - 1, Math.floor(rolled)), u = rolled - k;
		const laid = STOPS.slice(0, u >= 1 ? STOPS.length : k + 1);
		c.save();
		c.clip(body, 'evenodd');
		c.fillStyle = c.strokeStyle = teal;
		c.lineWidth = 1.2; // closes the hairline between two tiles
		for (const q of laid) {
			if (IN_SHADE(q)) continue;
			trace(q.tile);
			c.fill();
			c.stroke();
		}
		const roof = laid.filter(IN_SHADE);
		if (roof.length) {
			// in one piece, or the shadow would double where two tiles meet
			trace([...roof.map((q) => q.tile[0]), roof.at(-1)!.tile[1], roof.at(-1)!.tile[2], roof[0].tile[3]]);
			c.clip(shade);
			c.fill();
			c.globalAlpha = 0.69;
			c.globalCompositeOperation = 'multiply';
			c.fillStyle = dusk;
			c.fill();
		}
		c.restore();

		// Each turn starts slowly and drops.
		for (const f of cube(ROLLS[k], u >= 1 ? 1 : u ** 1.6, depth)) {
			trace(f.points);
			c.lineJoin = 'round';
			c.lineWidth = 0.8;
			c.fillStyle = c.strokeStyle = teal; // facing the reader, it has the colour of the tile it becomes
			c.fill();
			c.stroke();
			const light = Math.max(0, f.n[2]) * 0.34, dark = Math.max(0, -f.n[0]) * 0.5;
			c.fillStyle = c.strokeStyle = light > dark ? `rgb(214 242 240 / ${light - dark})` : `rgb(6 36 47 / ${dark - light})`;
			c.fill();
		}
	}

	function frame(now: number) {
		raf = 0;
		t = (t + Math.min(0.05, Math.max(0, (now - last) / 1000))) % LOOP;
		last = now;
		draw();
		if (running) raf = requestAnimationFrame(frame);
	}
	const ro = new ResizeObserver(() => {
		measure();
		draw();
	});
	ro.observe(canvas);

	return {
		run(on: boolean) {
			if (on === running) return;
			running = on;
			last = performance.now();
			if (on) raf ||= requestAnimationFrame(frame);
			else {
				cancelAnimationFrame(raf);
				raf = 0;
			}
		},
		destroy() {
			running = false;
			cancelAnimationFrame(raf);
			ro.disconnect();
		}
	};
}
