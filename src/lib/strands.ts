import { BODY, clamp, ease, lerp, mix, type Pt } from './logo';

/**
 * Seven tangled threads that pull tight into the mark, drawn on a canvas that covers `host`.
 * Once they have closed up, the real SVG in `spot` takes over and the canvas only keeps the threads that lead to it.
 */
type Options = {
	host: HTMLElement;
	canvas: HTMLCanvasElement;
	/** Box the mark sits in; its first child is the solid SVG. */
	spot: HTMLElement;
	/** Where the tangle may spread, in host pixels. */
	area: (mark: { x: number; y: number; s: number }, W: number, rel: (el: HTMLElement) => Box) => Box;
	onsolid?: () => void;
};
type Box = { left: number; top: number; right: number; bottom: number };
type Thread = { to: Pt[]; from: Pt[]; tip: number; phase: number };

const THREADS = 7;
const POINTS = 260;
const LIGHT = '#34A7AC';
const PULL = 0.5; // seconds the tangle is left alone before it is pulled
const CLOSE = 3; // the threads start to thicken
const SOLID = 3.45; // the SVG fades in
const END = 4;

// Each pair is the inner and outer edge of the ribbon at a turn; a thread runs at a fixed fraction between them.
const TURNS: [Pt, Pt][] = [
	[[126.26, 166.25], [177.51, 202.5]],
	[[285, 97.5], [347, 133.6]],
	[[285, 97.5], [347, 68]],
	[[177.5, 54.4], [177.5, 0]],
	[[44.4, 108.75], [0, 76.25]],
	[[44.39, 275], [0, 282.5]]
];
const HULL_IN: Pt[] = [[44.389, 275], [45.995, 308.306], [76.95, 337.527], [126.264, 366.25]];
const HULL_OUT: Pt[] = [[0.014, 282.5], [-1.189, 326.983], [74.895, 400.399], [177.264, 466.875]];

const bezier = (b: Pt[], t: number): Pt => {
	const u = 1 - t;
	const at = (k: 0 | 1) => u ** 3 * b[0][k] + 3 * u * u * t * b[1][k] + 3 * u * t * t * b[2][k] + t ** 3 * b[3][k];
	return [at(0), at(1)];
};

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

export function createStrands({ host, canvas, spot, area, onsolid }: Options) {
	const c = canvas.getContext('2d')!;
	const body = new Path2D(BODY);
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const solidMark = spot.firstElementChild as HTMLElement;
	solidMark.style.animation = 'none'; // drop the no-script fallback, we are in charge now
	let W = 0, H = 0, x0 = 0, y0 = 0, s = 0;
	let threads: Thread[] = [], bars: [Pt, Pt][] = [];
	let start = 0, raf = 0, loose = 0, told = false;
	let pointer = false, hold: Pt = [0, 0];

	// Offsets rather than client rects: the panels are rotated in 3D while they scroll in.
	const rel = (el: HTMLElement): Box => {
		let left = 0, top = 0;
		for (let e: HTMLElement | null = el; e && e !== host; e = e.offsetParent as HTMLElement | null) {
			left += e.offsetLeft;
			top += e.offsetTop;
		}
		return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
	};

	function build() {
		W = host.clientWidth;
		H = host.clientHeight;
		const b = rel(spot);
		s = Math.min((b.right - b.left) / 347, (b.bottom - b.top) / 467);
		if (!(s > 0)) return;
		x0 = (b.left + b.right - 347 * s) / 2;
		y0 = (b.top + b.bottom - 467 * s) / 2;
		const d = Math.min(2, devicePixelRatio || 1);
		canvas.width = W * d;
		canvas.height = H * d;
		c.setTransform(d, 0, 0, d, 0, 0);

		const S = (p: Pt): Pt => [x0 + p[0] * s, y0 + p[1] * s];
		const gap = (51.25 * s) / THREADS;
		const A = area({ x: x0, y: y0, s }, W, rel);
		const cx = (A.left + A.right) / 2, cy = (A.top + A.bottom) / 2, Rx = (A.right - A.left) / 2, Ry = (A.bottom - A.top) / 2;
		threads = [];
		bars = [];
		for (let i = 0; i < THREADS; i++) {
			const t = (i + 0.5) / THREADS;
			const j = TURNS.map(([a, z]) => mix(a, z, t));
			// in from the left edge, round the corner and up the stem
			const x = x0 + 126.26 * s + gap / 2 + i * gap, y = y0 + 467 * s + 20 + i * gap, r = 26 + i * gap;
			const p: Pt[] = [[-20, y], [x - r, y]];
			for (let a = 1; a <= 12; a++) {
				const q = ((a / 12) * Math.PI) / 2;
				p.push([x - r + r * Math.sin(q), y - r + r * Math.cos(q)]);
			}
			// along the arm, then round its free end up to the fold
			const L = Math.hypot(j[1][0] - j[0][0], j[1][1] - j[0][1]);
			const into = mix(j[1], j[0], (22 * t) / L), up: Pt = [j[1][0], j[1][1] - 24 * t];
			p.push(S(j[0]));
			for (let a = 0; a <= 6; a++) p.push(S(mix(mix(into, j[1], a / 6), mix(j[1], up, a / 6), a / 6)));
			for (let k = 2; k < 6; k++) p.push(S(j[k]));
			const hull = HULL_IN.map((h, k) => mix(h, HULL_OUT[k], t));
			for (let a = 1; a <= 16; a++) p.push(S(bezier(hull, a / 16)));
			const to = evenly(p, POINTS);
			const tipY = S([0, 372 + 96 * t])[1];
			const tip = to.findIndex((q) => q[1] < tipY && Math.abs(q[0] - x) < 1.5);
			// the tangle: one long looping scribble per thread
			const f = [1.7, 2.3, 2.9, 1.9, 3.1, 2.6, 2.1][i], g = [2.6, 1.8, 2.2, 3.3, 1.7, 2.9, 2.4][i], h = i * 2.4 + 0.6;
			const from = to.map((_, n): Pt => {
				const u = n / (POINTS - 1), q = u * Math.PI * 2;
				const bx = cx + Rx * (0.72 * Math.sin(f * q + h) + 0.28 * Math.sin(5.3 * q + h * 2));
				const by = cy + Ry * (0.7 * Math.cos(g * q + h * 1.7) + 0.3 * Math.sin(4.1 * q - h));
				return [
					lerp(-20 + u * W * 1.6, bx, ease(u / 0.2)),
					lerp(y + Math.sin(u * 40 + h) * 9 * Math.min(1, u * 8), by, ease((u - 0.1) / 0.13))
				];
			});
			threads.push({ to, from, tip, phase: h });
			const e = 248.75 + 62.5 * t;
			bars.push([S([179, e - 0.8]), S([322, e - 56.8])]);
		}
	}

	function trace(p: Pt[], a: number, b: number) {
		if (b - a < 2) return;
		c.beginPath();
		c.moveTo(...p[a]);
		for (let n = a + 1; n < b - 1; n++) c.quadraticCurveTo(p[n][0], p[n][1], (p[n][0] + p[n + 1][0]) / 2, (p[n][1] + p[n + 1][1]) / 2);
		c.lineTo(...p[b - 1]);
		c.stroke();
	}

	function frame(now: number) {
		raf = 0;
		if (!(s > 0)) return;
		const t = calm ? 99 : (now - start) / 1000;
		const want = pointer && t > END ? 1 : 0;
		loose += (want - loose) * 0.09;
		if (Math.abs(want - loose) < 0.004) loose = want;

		const gap = (51.25 * s) / THREADS;
		const fat = ease((t - CLOSE) / 0.65) * (1 - loose);
		const solid = clamp((t - SOLID) / 0.45) * (1 - clamp(loose * 4));
		solidMark.style.opacity = String(solid);
		if (t >= END && !told) {
			told = true;
			onsolid?.();
		}

		c.clearRect(0, 0, W, H);
		c.lineJoin = 'round';
		const teal = c.createLinearGradient(x0 + 299 * s, y0 + 44 * s, x0 + 42 * s, y0 + 348 * s);
		teal.addColorStop(0, LIGHT);
		teal.addColorStop(1, '#137395');

		const near = (x: number, y: number) => Math.exp(-((Math.hypot(x - hold[0], y - hold[1]) / 150) ** 2)) * loose;
		const lines = threads.map((th, i) =>
			th.to.map((q, n): Pt => {
				const u = n / (POINTS - 1);
				const e = ease((t - PULL - i * 0.05 - u * 0.85) / 1.35);
				let [x, y] = q;
				if (e < 1) {
					const b = (1 - e) * 5, f = th.from[n];
					x = lerp(f[0], x, e) + Math.sin(t * 1.3 + u * 9 + th.phase) * b;
					y = lerp(f[1], y, e) + Math.cos(t * 1.1 + u * 7 + th.phase) * b;
				}
				if (loose && n >= th.tip) {
					const w = near(x, y), dx = x - hold[0], dy = y - hold[1], d = Math.hypot(dx, dy) || 1, k = (i - 3) * 9 * w;
					x += (dx / d) * w * 34 + Math.sin(u * 46 + th.phase + now / 900) * (10 * w + 2 * loose) + k;
					y += (dy / d) * w * 34 + Math.cos(u * 39 + th.phase + now / 1100) * (10 * w + 2 * loose) + k * 0.6;
				}
				return [x, y];
			})
		);

		c.strokeStyle = LIGHT;
		c.lineWidth = 1.5;
		c.globalAlpha = 0.85;
		lines.forEach((p, i) => trace(p, 0, t > CLOSE ? threads[i].tip + 2 : POINTS));
		c.globalAlpha = 1;

		if (solid < 1 && t > PULL) {
			c.save();
			if (!loose) {
				c.translate(x0, y0);
				c.scale(s, s);
				c.clip(body);
				c.scale(1 / s, 1 / s);
				c.translate(-x0, -y0);
			}
			c.strokeStyle = fat > 0.02 ? teal : LIGHT;
			c.lineWidth = lerp(1.5, gap * 1.75, fat);
			if (t > CLOSE) lines.forEach((p, i) => trace(p, Math.max(0, threads[i].tip - 1), POINTS));
			bars.forEach(([a, b], i) => {
				const e = ease((t - 1.9 - ((i * 3) % 7) * 0.06) / 0.8);
				if (!e) return;
				const z = mix(a, b, e * (loose ? 0.95 : 1)), m = mix(a, z, 0.5), w = near(...m) * (i - 3) * 12;
				c.beginPath();
				c.moveTo(...a);
				c.quadraticCurveTo(m[0], m[1] + w, z[0], z[1] + w * 0.5);
				c.stroke();
			});
			c.restore();
		}
		if (t < END + 0.1 || want || loose) kick();
	}

	const kick = () => {
		raf ||= requestAnimationFrame(frame);
	};
	const move = (e: PointerEvent) => {
		if (e.pointerType === 'touch') return;
		const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
		pointer = x > x0 && x < x0 + 347 * s && y > y0 && y < y0 + 467 * s;
		if (pointer) hold = [x, y];
		if (pointer || loose) kick();
	};
	const leave = () => {
		pointer = false;
		if (loose) kick();
	};
	if (!calm) {
		host.addEventListener('pointermove', move);
		host.addEventListener('pointerleave', leave);
	}
	const ro = new ResizeObserver(() => {
		build();
		kick();
	});
	ro.observe(host);

	const play = () => {
		told = false;
		start = performance.now();
		kick();
	};
	play();

	return {
		play,
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			host.removeEventListener('pointermove', move);
			host.removeEventListener('pointerleave', leave);
		}
	};
}
