import { BODY, clamp, ease, lerp, mix, type Pt } from './logo';
import { LOOPS } from './brain';

/**
 * A tangled brain that pulls straight into the mark.
 * Seven closed threads become the ribbon, seven short strokes (cerebellum and stem) become the lower bar.
 * Every thread ends exactly parallel to the edges of the mark, and then the real SVG in `spot` takes over.
 */
type Options = { host: HTMLElement; canvas: HTMLCanvasElement; spot: HTMLElement; copy: HTMLElement };
type Thread = { from: Pt[]; to: Pt[]; closed: boolean; sharp: Set<number>; phase: number };

const LINE = '#34A7AC';
const PULL = 1.1; // seconds the brain is left alone
const CLOSE = 3.35; // threads are straight and start to thicken
const SOLID = 3.8;
const END = 4.3;
const COUNT = 7;

const STROKES: [Pt, Pt, Pt, Pt][] = [
	[[300, 300], [330, 288], [392, 288], [428, 262]],
	[[294, 316], [330, 304], [396, 304], [432, 274]],
	[[296, 332], [334, 322], [394, 318], [426, 290]],
	[[304, 347], [338, 340], [382, 334], [412, 310]],
	[[318, 360], [344, 356], [368, 350], [392, 330]],
	[[290, 340], [304, 366], [304, 394], [296, 424]],
	[[262, 332], [274, 360], [276, 388], [268, 420]]
];
const HULL_IN: [Pt, Pt, Pt, Pt] = [[44.389, 275], [45.995, 308.306], [76.95, 337.527], [126.264, 366.25]];
const HULL_OUT: [Pt, Pt, Pt, Pt] = [[0.014, 282.5], [-1.189, 326.983], [74.895, 400.399], [177.264, 466.875]];
const FOLD: Pt = [285.014, 97.5];

const curve = (b: Pt[], n: number): Pt[] =>
	Array.from({ length: n }, (_, i) => {
		const t = (i + 1) / n, u = 1 - t;
		const at = (k: 0 | 1) => u ** 3 * b[0][k] + 3 * u * u * t * b[1][k] + 3 * u * t * t * b[2][k] + t ** 3 * b[3][k];
		return [at(0), at(1)];
	});

function evenly(p: Pt[], n: number): Pt[] {
	const L = [0];
	for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
	let j = 1;
	return Array.from({ length: n }, (_, i) => {
		const d = (L[L.length - 1] * i) / (n - 1);
		while (j < p.length - 1 && L[j] < d) j++;
		return mix(p[j - 1], p[j], (d - L[j - 1]) / (L[j] - L[j - 1] || 1));
	});
}

/** Points of ribbon() that are true corners; the rest lie on curves. */
const CORNERS = [0, 1, 11, 12, 13];

/** Even spacing, but with a point exactly on every true corner. */
function cornered(p: Pt[], n: number) {
	const line = evenly(p, n + 1).slice(0, -1);
	const sharp = new Set<number>();
	for (const v of CORNERS.map((i) => p[i])) {
		let k = 0;
		line.forEach((q, i) => {
			if (Math.hypot(q[0] - v[0], q[1] - v[1]) < Math.hypot(line[k][0] - v[0], line[k][1] - v[1])) k = i;
		});
		line[k] = v;
		sharp.add(k);
	}
	return { line, sharp };
}

/** Where a line of the lower bar meets the bar's end, rounded corner included. */
const BAR_END = curve([[314.389, 240.352], [314.527, 250.234], [309.043, 255.743], [296.889, 261.25]], 60);
function barEnd(y: number, slope: number): Pt {
	const at = (x: number) => y + slope * (x - 177.514);
	if (at(314.389) <= 240.352) return [314.389, at(314.389)];
	return BAR_END.reduce((a, b) => (Math.abs(b[1] - at(b[0])) < Math.abs(a[1] - at(a[0])) ? b : a));
}

/** The ribbon at fraction t between its inner (0) and outer (1) edge, once round. Follows the master's own curves. */
function ribbon(t: number): Pt[] {
	const start = mix(HULL_IN[3], HULL_OUT[3], t);
	const end = (p: Pt) => mix(FOLD, p, t); // the arm's free end shrinks towards the inner corner of the fold
	return [
		start,
		mix([126.264, 166.25], [177.514, 202.5], t),
		end([330.014, 140.625]),
		...curve([end([330.014, 140.625]), end([343.406, 135.646]), end([347.684, 124.997]), end([346.889, 109.375])], 8),
		end([346.889, 68.125]),
		mix([177.514, 54.375], [177.514, 0], t),
		mix([44.389, 108.75], [0.014, 76.25], t),
		mix(HULL_IN[0], HULL_OUT[0], t),
		...curve(HULL_IN.map((p, k) => mix(p, HULL_OUT[k], t)), 20)
	];
}

const brainLoops = LOOPS.map((s) => {
	const n = s.split(' ').map(Number);
	return Array.from({ length: n.length / 2 }, (_, i): Pt => [n[2 * i], n[2 * i + 1]]);
});

/** Start and direct a loop so its points travel as little as possible. */
function align(from: Pt[], to: Pt[]): Pt[] {
	const n = from.length;
	let best = Infinity, out = from;
	for (const way of [from, [...from].reverse()])
		for (let s = 0; s < n; s += Math.ceil(n / 48)) {
			let sum = 0;
			for (let i = 0; i < n; i += 9) sum += Math.hypot(way[(i + s) % n][0] - to[i][0], way[(i + s) % n][1] - to[i][1]);
			if (sum < best) {
				best = sum;
				out = [...way.slice(s), ...way.slice(0, s)];
			}
		}
	return out;
}

export function createUntangle({ host, canvas, spot, copy }: Options) {
	const c = canvas.getContext('2d')!;
	const body = new Path2D(BODY);
	const solidMark = spot.firstElementChild as HTMLElement;
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	solidMark.style.animation = 'none'; // drop the no-script fallback, we are in charge now
	let W = 0, H = 0, x0 = 0, y0 = 0, s = 0, gap = 0, left = 0, right = 1;
	let threads: Thread[] = [];
	let start = 0, raf = 0;

	const rel = (el: HTMLElement) => {
		const a = host.getBoundingClientRect(), b = el.getBoundingClientRect();
		return { left: b.left - a.left, right: b.right - a.left, top: b.top - a.top, bottom: b.bottom - a.top };
	};

	function build() {
		W = host.clientWidth;
		H = host.clientHeight;
		const b = rel(spot), text = rel(copy);
		s = Math.min((b.right - b.left) / 347, (b.bottom - b.top) / 467);
		if (!(s > 0)) return;
		x0 = (b.left + b.right - 347 * s) / 2;
		y0 = (b.top + b.bottom - 467 * s) / 2;
		const d = Math.min(2, devicePixelRatio || 1);
		canvas.width = W * d;
		canvas.height = H * d;
		c.setTransform(d, 0, 0, d, 0, 0);

		// The brain is wider than the mark: let it use the free space, but never touch the words.
		const beside = text.right < b.left;
		left = beside ? text.right + 28 : 16;
		right = W - 16;
		const top = beside ? 12 : text.bottom + 16, bottom = Math.min(H - 12, b.bottom + 40);
		const k = Math.min((right - left) / 425, (bottom - top) / 410);
		const cx = Math.min(right - 212 * k, Math.max(left + 212 * k, x0 + 173 * s)), cy = (top + bottom) / 2;
		left = cx - 212 * k;
		right = cx + 212 * k;
		const brain = (p: Pt): Pt => [cx + (p[0] - 234) * k, cy + (p[1] - 221) * k];
		const place = (p: Pt): Pt => [x0 + p[0] * s, y0 + p[1] * s];

		// The outermost threads sit just inside the edges, so the last line drawing already is the outline of the mark.
		const edge = 0.75 / (51.25 * s);
		gap = (51.25 * s * (1 - 2 * edge)) / (COUNT - 1);
		threads = [];
		for (let i = 0; i < COUNT; i++) {
			const t = lerp(edge, 1 - edge, i / (COUNT - 1));
			const loop = brainLoops[i].map(brain);
			const { line: to, sharp } = cornered(ribbon(t).map(place), loop.length);
			threads.push({ from: align(loop, to), to, closed: true, sharp, phase: i * 2.4 });
			const y = lerp(248.75, 311.25, t), slope = lerp(-53.75 / 136.875, -50 / 119.375, t);
			const bar: Pt[] = [[177.514, y], barEnd(y, slope)];
			threads.push({ from: evenly([STROKES[i][0], ...curve(STROKES[i], 24)].map(brain), 40), to: evenly(bar.map(place), 40), closed: false, sharp: new Set(), phase: i * 1.7 });
		}
	}

	/** A soft curve through the points. `round` 0 makes the thread's true corners crisp. */
	function trace(p: Pt[], { closed, sharp }: Thread, round: number, extra: number) {
		const n = p.length, bend = (i: number) => (sharp.has(i) ? 0.5 * round : 0.5);
		c.beginPath();
		if (closed) {
			c.moveTo(...mix(p[0], p[n - 1], bend(0)));
			for (let i = 0; i < n; i++) {
				const q = p[i], k = bend(i);
				c.lineTo(...mix(q, p[(i + n - 1) % n], k));
				c.quadraticCurveTo(q[0], q[1], ...mix(q, p[(i + 1) % n], k));
			}
			c.closePath();
		} else {
			c.moveTo(...p[0]);
			for (let i = 1; i < n - 1; i++) {
				c.quadraticCurveTo(p[i][0], p[i][1], ...mix(p[i], p[i + 1], 0.5));
			}
			const [x, y] = p[n - 1], d = Math.hypot(x - p[0][0], y - p[0][1]) || 1;
			c.lineTo(x + ((x - p[0][0]) / d) * extra, y + ((y - p[0][1]) / d) * extra);
		}
		c.stroke();
	}

	function frame(now: number) {
		raf = 0;
		if (!(s > 0)) return;
		const t = calm ? 99 : (now - start) / 1000;
		const fat = ease((t - CLOSE) / 0.6), solid = clamp((t - SOLID) / 0.4);
		solidMark.style.opacity = String(solid);
		c.clearRect(0, 0, W, H);
		if (solid === 1) return;

		c.lineJoin = 'round';
		if (fat > 0) {
			c.save();
			c.translate(x0, y0);
			c.scale(s, s);
			c.clip(body);
			c.scale(1 / s, 1 / s);
			c.translate(-x0, -y0);
		}
		const teal = c.createLinearGradient(x0 + 299 * s, y0 + 44 * s, x0 + 42 * s, y0 + 348 * s);
		teal.addColorStop(0, LINE);
		teal.addColorStop(1, '#137395');
		c.strokeStyle = fat > 0 ? teal : LINE;
		c.lineWidth = lerp(1.5, gap * 2.2, fat);
		for (const th of threads) {
			const line = th.to.map((q, n): Pt => {
				const f = th.from[n];
				// It comes undone from the forehead backwards.
				const e = ease((t - PULL - 0.75 * clamp((f[0] - left) / (right - left))) / 1.45);
				if (e === 1) return q;
				const stir = (1 - e) * (2.2 + 9 * Math.sin(Math.PI * e)); // uneasy while it waits, loose while it is pulled
				return [
					lerp(f[0], q[0], e) + Math.sin(t * 2.1 + f[1] * 0.021 + th.phase) * stir,
					lerp(f[1], q[1], e) + Math.cos(t * 1.7 + f[0] * 0.019 + th.phase) * stir
				];
			});
			trace(line, th, 1 - ease((t - 2.7) / 0.6), fat * gap * 1.5); // the clip trims the overshoot
		}
		if (fat > 0) c.restore();
		if (t < END + 0.1) kick();
	}
	const kick = () => {
		raf ||= requestAnimationFrame(frame);
	};
	const play = () => {
		start = performance.now();
		kick();
	};
	const ro = new ResizeObserver(() => {
		build();
		kick();
	});
	ro.observe(host);
	play();

	return {
		play,
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
		}
	};
}
