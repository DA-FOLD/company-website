import { THREADS } from './brain';
import { BODY, clamp, ease, lerp, mix, type Pt } from './logo';

/**
 * Seven threads flow in, climb through the stem of a brain and draw it. The brain gets scrambled,
 * the threads go everywhere, and then they pull straight into the mark. The lines that led in follow them inside
 * and the real SVG in `spot` takes over. toggle() switches between that solid mark and the drawn one.
 * On wide screens they come from the left, under the words. On phones they fall down the right margin.
 */
type Options = { host: HTMLElement; canvas: HTMLCanvasElement; spot: HTMLElement; copy: HTMLElement };
type Thread = {
	/** From the edge of the page to the rim of the mark. This part never moves again. */
	tail: Pt[];
	/** The bit between the rim and the start of the ribbon, which ends up behind the mark. */
	behind: [Pt, Pt];
	brain: Pt[];
	to: Pt[];
	/** What is left of the hull where a thread stops short of the stem. */
	rest: Pt[];
	sharp: Set<number>;
	/** The short bar of the F, which starts out as the cerebellum. */
	lobe: Pt[];
	bar: Pt[];
	phase: number;
	/** How far up `brain` the straight stem reaches, as a fraction. */
	rise: number;
};

const LINE = '#34A7AC';
const COUNT = 7;
const ACCENT = 4; // this thread wears --strand-tangled in the tangle and --strand-accent where it runs straight, never on the solid mark
const TAIL = 120; // points
// Seconds. The whole thing stays under five, so it needs no pause button.
const DRAW = 0.65; // the lines reach the brain
const DRAWN = 1.75;
const SCRAMBLE = 2;
const PULL = 2.75;
const SETTLE = 3.85; // straight: from here on `lines` decides how the mark looks
const TURN = 1.1; // from lines to solid, or back

const HULL_IN: [Pt, Pt, Pt, Pt] = [[44.389, 275], [45.995, 308.306], [76.95, 337.527], [126.264, 366.25]];
const HULL_OUT: [Pt, Pt, Pt, Pt] = [[0.014, 282.5], [-1.189, 326.983], [74.895, 400.399], [177.264, 466.875]];
const STOP = 121; // the stem begins at 126.264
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
const CORNERS = [1, 11, 12, 13];

/** Even spacing, but with a point exactly on every true corner. */
function cornered(p: Pt[], n: number) {
	const line = evenly(p, n);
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
function ribbon(t: number): { line: Pt[]; rest: Pt[] } {
	const start = mix(HULL_IN[3], HULL_OUT[3], t);
	const end = (p: Pt) => mix(FOLD, p, t); // the arm's free end shrinks towards the inner corner of the fold
	const line = [
		start,
		mix([126.264, 166.25], [177.514, 202.5], t),
		end([330.014, 140.625]),
		...curve([end([330.014, 140.625]), end([343.406, 135.646]), end([347.684, 124.997]), end([346.889, 109.375])], 8),
		end([346.889, 68.125]),
		mix([177.514, 54.375], [177.514, 0], t),
		mix([44.389, 108.75], [0.014, 76.25], t),
		mix(HULL_IN[0], HULL_OUT[0], t),
		...curve(HULL_IN.map((p, k) => mix(p, HULL_OUT[k], t)), 60)
	];
	// The threads keep the curve but stop at the stem, so the lines that lead in run straight through.
	// Only the inner edge meets its corner; the outer one closes the silhouette later.
	if (t < 0.05) return { line, rest: [] };
	const at = line.findIndex((p, i) => i > 15 && p[0] > STOP), a = line[at - 1], b = line[at];
	const stop = mix(a, b, (STOP - a[0]) / (b[0] - a[0]));
	return { line: [...line.slice(0, at), stop], rest: [stop, ...line.slice(at)] };
}

const brains = THREADS.map((row) => {
	const n = row.split(' ').map(Number);
	return Array.from({ length: n.length / 2 }, (_, i): Pt => [n[2 * i], n[2 * i + 1]]);
});
// extent of the drawing, and the middle of its stem
const LOBE_TOP: Pt[] = [[302, 311], [336, 301], [398, 296], [436, 264]];
const LOBE_LOW: Pt[] = [[303, 365], [334, 363], [372, 354], [398, 324]];
const BRAIN = { left: 22, right: 446, top: 18, bottom: 340, stem: 268 };

/** Between two #rrggbb colours. */
function tint(a: string, b: string, t: number) {
	const at = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
	return `rgb(${[1, 3, 5].map((i) => Math.round(lerp(at(a, i), at(b, i), t))).join(' ')})`;
}

function corner(centre: Pt, r: number, from: number, to: number): Pt[] {
	return Array.from({ length: 13 }, (_, i): Pt => {
		const a = lerp(from, to, i / 12);
		return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a)];
	});
}

export function createUntangle({ host, canvas, spot, copy }: Options) {
	const c = canvas.getContext('2d')!;
	const body = new Path2D(BODY);
	const solidMark = spot.firstElementChild as HTMLElement;
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const phone = matchMedia('(max-width: 760px)');
	solidMark.style.animation = 'none'; // drop the no-script fallback, we are in charge now
	let W = 0, H = 0, x0 = 0, y0 = 0, s = 0, gap = 0;
	let tangle = { x: 0, y: 0, rx: 0, ry: 0 };
	let threads: Thread[] = [];
	let start = Infinity, raf = 0, last = 0;
	const colour = (name: string) => {
		const own = getComputedStyle(host).getPropertyValue(name).trim();
		return /^#[0-9a-f]{6}$/i.test(own) ? own : LINE;
	};
	const accent = colour('--strand-accent'), tangled = colour('--strand-tangled');
	let lines = calm ? 0 : 1, want = 0; // 1 is the drawn mark with its lines, 0 the solid one

	const rel = (el: HTMLElement) => {
		const a = host.getBoundingClientRect(), b = el.getBoundingClientRect();
		return { left: b.left - a.left, right: b.right - a.left, top: b.top - a.top, bottom: b.bottom - a.top };
	};

	function build() {
		W = host.clientWidth;
		H = host.clientHeight;
		const b = rel(solidMark), text = rel(copy);
		s = Math.min((b.right - b.left) / 347, (b.bottom - b.top) / 467);
		if (!(s > 0)) return;
		x0 = (b.left + b.right - 347 * s) / 2;
		y0 = (b.top + b.bottom - 467 * s) / 2;
		const d = Math.min(2, devicePixelRatio || 1);
		canvas.width = W * d;
		canvas.height = H * d;
		c.setTransform(d, 0, 0, d, 0, 0);
		const place = (p: Pt): Pt => [x0 + p[0] * s, y0 + p[1] * s];

		// The outermost threads sit just inside the edges, so the last line drawing already is the outline of the mark.
		const edge = 0.75 / (51.25 * s);
		gap = (51.25 * s * (1 - 2 * edge)) / (COUNT - 1);
		const small = phone.matches;
		const beside = !small && text.right < b.left;
		const margin = W - Math.max(16, W * 0.06); // the outermost falling line on phones

		// The brain stands on the stem of the mark, facing whichever way leaves it larger.
		const stem = x0 + 151.9 * s, foot = y0 + 366.25 * s - 8;
		const left = beside ? text.right + 24 : 16, right = small ? margin - 6 * gap - 12 : W - 16;
		const top = beside ? 16 : b.top;
		const fit = (toLeft: number, toRight: number) => Math.min((stem - left) / toLeft, (right - stem) / toRight);
		const front = BRAIN.stem - BRAIN.left, back = BRAIN.right - BRAIN.stem;
		const flip = fit(back, front) > fit(front, back);
		const k = Math.min(flip ? fit(back, front) : fit(front, back), (foot - top) / (BRAIN.bottom - BRAIN.top));
		const drop = lerp(top - BRAIN.top * k, foot - BRAIN.bottom * k, beside ? 0.8 : 0.5);
		const inBrain = (p: Pt): Pt => [stem + (p[0] - BRAIN.stem) * k * (flip ? -1 : 1), drop + p[1] * k];

		const ground = y0 + 467 * s;
		if (small) tangle = { x: W / 2, y: (b.top + ground) / 2, rx: W / 2 - 10, ry: (ground - b.top) / 2 };
		else {
			const rx = beside ? Math.min(W - stem + 30, stem - text.right - 36) : W / 2 - 20;
			tangle = { x: beside ? stem : W / 2, y: (top + 12 + ground) / 2, rx, ry: (ground - top - 12) / 2 };
		}

		const hull = [HULL_OUT[0], ...curve(HULL_OUT, 60)].map(place);
		threads = [];
		for (let i = 0; i < COUNT; i++) {
			const t = lerp(edge, 1 - edge, i / (COUNT - 1));
			const x = x0 + lerp(126.264, 177.514, t) * s;
			const end: Pt = [x, y0 + lerp(366.25, 466.875, t) * s];
			let path: Pt[];
			if (small) {
				// Down the margin, left under the mark and up. The outermost line takes the leftmost place, so none cross.
				const r = 12 + (COUNT - 1 - i) * gap, fall = margin - i * gap, y = ground + 20 + (COUNT - 1 - i) * gap;
				path = [[fall, -10], ...corner([fall - r, y - r], r, 0, Math.PI / 2), ...corner([x + r, y - r], r, Math.PI / 2, Math.PI), end];
			} else {
				const r = 26 + i * gap, y = ground + 24 + i * gap;
				path = [[-10, y], ...corner([x - r, y - r], r, Math.PI / 2, 0), end];
			}
			const over = hull.findIndex((q) => q[0] >= x), [p0, p1] = [hull[Math.max(0, over - 1)], hull[over < 0 ? 60 : over]];
			const rim: Pt = [x, p1[0] === p0[0] ? p1[1] : lerp(p0[1], p1[1], (x - p0[0]) / (p1[0] - p0[0]))];
			path[path.length - 1] = rim;
			const tail = evenly(path, TAIL);

			const row = brains[flip ? COUNT - 1 - i : i].map(inBrain);
			const brain = evenly([end, ...row], row.length + 40);
			const leaves = brain.findIndex((q) => Math.abs(q[0] - x) > gap * 0.7);
			const edges = ribbon(t);
			const { line: to, sharp } = cornered(edges.line.map(place), brain.length);
			const y = lerp(248.75, 311.25, t), slope = lerp(-53.75 / 136.875, -50 / 119.375, t);
			const lobe = LOBE_TOP.map((p, k) => mix(p, LOBE_LOW[k], i / (COUNT - 1)));
			threads.push({
				tail,
				behind: [rim, end],
				brain,
				to,
				rest: edges.rest.map(place),
				sharp,
				lobe: evenly([lobe[0], ...curve(lobe, 24)].map(inBrain), 30),
				bar: evenly([place([177.514, y]), place(barEnd(y, slope))], 30),
				phase: i * 2.4 + 0.6,
				rise: Math.max(3, leaves) / (brain.length - 1)
			});
		}
	}

	/** One long looping scribble per thread, slowly stirring. */
	function scribble(i: number, u: number, t: number): Pt {
		const f = [1.7, 2.3, 2.9, 1.9, 3.1, 2.6, 2.1][i], g = [2.6, 1.8, 2.2, 3.3, 1.7, 2.9, 2.4][i];
		const h = threads[i].phase, q = u * Math.PI * 2, z = t * 0.55;
		return [
			tangle.x + tangle.rx * (0.72 * Math.sin(f * q + h + z) + 0.28 * Math.sin(5.3 * q + h * 2 - z)),
			tangle.y + tangle.ry * (0.7 * Math.cos(g * q + h * 1.7 + z) + 0.3 * Math.sin(4.1 * q - h + z))
		];
	}

	/** A soft curve through the points, or the stretch between two of them. `round` 0 makes the true corners crisp. */
	function trace(p: Pt[], sharp?: Set<number>, round = 1, a = 0, b = p.length - 1) {
		if (p.length < 2) return;
		c.beginPath();
		c.moveTo(...(a ? mix(p[a], p[a + 1], 0.5) : p[0]));
		for (let i = a + 1; i <= Math.min(b, p.length - 2); i++) {
			const k = sharp?.has(i) ? 0.5 * round : 0.5;
			c.lineTo(...mix(p[i], p[i - 1], k));
			c.quadraticCurveTo(p[i][0], p[i][1], ...mix(p[i], p[i + 1], k));
		}
		c.lineTo(...(b < p.length - 1 ? mix(p[b], p[b + 1], 0.5) : p[p.length - 1]));
		c.stroke();
	}

	/** Trace a thread that is freed up to `front` (a fraction of its `full` points) and still tangled beyond it. */
	function streak(p: Pt[], full: number, front: number, soft: number, sharp?: Set<number>, round = 1) {
		const end = p.length - 1, at = (u: number) => Math.round(clamp(u) * (full - 1));
		const from = Math.min(end, at(front - soft)), to = Math.min(end, at(front));
		const step = Math.max(1, Math.ceil((to - from) / 16));
		const piece = (a: number, b: number, free: number) => {
			if (b <= a) return;
			c.strokeStyle = tint(tangled, accent, free);
			trace(p, sharp, round, a, b);
		};
		piece(0, from, 1);
		for (let a = from; a < to; a += step) piece(a, Math.min(to, a + step), clamp((front - (a + step / 2) / (full - 1)) / soft));
		piece(to, end, 0);
	}

	/** The stretch of a line between two fractions of it. */
	function part(p: Pt[], to: number, from = 0): Pt[] {
		if (to <= from || p.length < 2) return [];
		const at = (f: number) => {
			const n = f * (p.length - 1), k = Math.min(p.length - 2, Math.floor(n));
			return { k, q: mix(p[k], p[k + 1], n - k) };
		};
		if (to >= 1 && from <= 0) return p;
		const a = at(clamp(from)), b = at(clamp(to));
		return [a.q, ...p.slice(a.k + 1, b.k + 1), b.q];
	}

	function frame(now: number) {
		raf = 0;
		if (!(s > 0)) return;
		// a frame can carry a time from just before play() was called
		const t = calm ? 99 : start === Infinity ? -1 : Math.max(0, (now - start) / 1000);
		if (calm) lines = want;
		else if (t > SETTLE) {
			const step = Math.min(now - last, now - start - SETTLE * 1000) / 1000 / TURN;
			lines = want > lines ? Math.min(want, lines + step) : Math.max(want, lines - step);
		}
		last = now;
		const solid = 1 - clamp(lines / 0.25), fat = 1 - ease((lines - 0.12) / 0.38);
		const gone = 1 - ease((lines - 0.4) / 0.6); // how much of the lines has been drawn into the mark
		solidMark.style.opacity = String(solid);
		c.clearRect(0, 0, W, H);
		if (t < 0 || lines === 0) return;
		c.lineJoin = 'round';
		c.strokeStyle = LINE;
		c.lineWidth = phone.matches ? 1.25 : 1.5;

		// One thread comes in straight and in the accent, and takes the colour of the tangle where it leaves the stem. As it
		// is pulled straight the accent runs up it. Only then does it melt into teal, just before the lines close up. When the lines come back it fades out at the stem. It comes and goes with the lines.
		const tamed = clamp((t - SETTLE + 0.05) / 0.65), freed = ease((t - PULL - 0.35) / 0.7);
		const held = tint(accent, LINE, tamed);
		// The fade happens in the last bend, and is over exactly where the stem begins.
		const [, stem] = threads[ACCENT].behind, foot = threads[ACCENT].tail.reduce((y, q) => Math.max(y, q[1]), 0);
		const fade = phone.matches
			? c.createLinearGradient(lerp(stem[0], W, 0.45), 0, stem[0], 0)
			: c.createLinearGradient(stem[0] - (foot - stem[1]) * 0.9, foot, ...stem);
		fade.addColorStop(0, tint(LINE, accent, ease((lines - 0.35) / 0.6)));
		fade.addColorStop(1, held);

		// The lines that lead in. They ripple as they arrive, and leave by flowing into the mark.
		const ripple = (phone.matches ? 2.5 : 7) * (1 - ease(t / 1.7));
		threads.forEach((th, i) => {
			c.strokeStyle = i === ACCENT ? fade : LINE;
			const w = (n: number) => ripple * (1 - ease(n / (TAIL * 0.55))) * Math.sin(n * 0.2 - t * 6);
			const line = part(
				ripple ? th.tail.map(([x, y], n): Pt => (phone.matches ? [x + w(n), y] : [x, y + w(n)])) : th.tail,
				clamp((t - i * 0.02) / DRAW)
			);
			trace(gone ? part(line, 1, gone) : line);
			if (line.length < TAIL || fat) return;
			const [rim, end] = th.behind, long = Math.hypot(end[0] - rim[0], end[1] - rim[1]);
			if (long > 1) trace(part(th.behind, 1, (ease((gone - 0.8) / 0.2) * gap * 0.5) / long)); // clear of the outer edge once that is closed
		});

		c.strokeStyle = LINE;
		if (t > DRAW) {
			c.save();
			if (fat > 0) {
				c.translate(x0, y0);
				c.scale(s, s);
				c.clip(body);
				c.scale(1 / s, 1 / s);
				c.translate(-x0, -y0);
				const teal = c.createLinearGradient(x0 + 299 * s, y0 + 44 * s, x0 + 42 * s, y0 + 348 * s);
				teal.addColorStop(0, LINE);
				teal.addColorStop(1, '#137395');
				c.strokeStyle = teal;
				c.lineWidth = lerp(c.lineWidth, gap * 2.2, fat);
			}
			const crisp = 1 - ease((t - 3.4) / 0.5);
			threads.forEach((th, i) => {
				if (!fat) c.strokeStyle = i === ACCENT ? held : LINE;
				const last = th.to.length - 1;
				const line = th.to.map((q, n): Pt => {
					const u = n / last;
					const tidy = ease((t - PULL - u * 0.25 - i * 0.02) / 0.8);
					if (tidy === 1) return q;
					const mess = ease((t - SCRAMBLE - (1 - u) * 0.15) / 0.6) * ease(u / 0.1);
					const from = mess ? mix(th.brain[n], scribble(i, u, t), mess) : th.brain[n];
					return mix(from, q, tidy);
				});
				const drawn = (t - DRAW - i * 0.02) / (DRAWN - DRAW - 0.12);
				const shown = drawn > 0 ? part(line, 1 - (1 - clamp(drawn)) ** 1.6) : [];
				const turning = i === ACCENT && freed < 1;
				if (turning) streak(shown, line.length, lerp(th.rise, 1.15, freed), lerp(th.rise * 0.6, 0.15, clamp(freed * 4)), th.sharp, crisp);
				else trace(shown, th.sharp, crisp);
				const close = i === COUNT - 1 ? ease((gone - 0.6) / 0.4) : fat;
				if (close) trace(part(th.rest, close));
				if (fat) trace(th.behind);

				const grown = ease((t - 1.15 - i * 0.03) / 0.45);
				if (!grown) return;
				const bar = th.bar.map((q, n): Pt => {
					const u = n / (th.bar.length - 1);
					const tidy = ease((t - PULL - 0.15 - i * 0.03) / 0.8);
					if (tidy === 1) return q;
					const mess = ease((t - SCRAMBLE - i * 0.02) / 0.6);
					const from = mess ? mix(th.lobe[n], scribble(i, 0.35 + u * 0.2, t), mess) : th.lobe[n];
					return mix(from, q, tidy);
				});
				if (fat) {
					const [a, b] = [bar[0], bar[bar.length - 1]]; // the clip trims the overshoot
					bar.push(mix(a, b, 1 + (fat * gap * 1.5) / Math.hypot(b[0] - a[0], b[1] - a[1])));
				}
				if (turning) streak(part(bar, grown), bar.length, lerp(0, 1.4, freed), 0.4);
				else trace(part(bar, grown));
			});
			c.restore();
		}
		if (t <= SETTLE || lines !== want) kick();
	}
	const kick = () => {
		raf ||= requestAnimationFrame(frame);
	};
	const play = () => {
		start = performance.now();
		kick();
	};
	/** Switch between the solid mark and the drawn one. Returns whether it is now drawn. */
	const toggle = () => {
		if (start === Infinity) return false;
		want = 1 - want;
		last = performance.now();
		kick();
		return want === 1;
	};
	const ro = new ResizeObserver(() => {
		build();
		kick();
	});
	ro.observe(host);
	// Starts when there is something to see, so it isn't wasted below the edge of a small screen.
	const io = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			io.disconnect();
			play();
		},
		{ threshold: 0.3 }
	);
	io.observe(spot);

	return {
		toggle,
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			io.disconnect();
		}
	};
}
