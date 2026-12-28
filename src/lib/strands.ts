import { clamp, lerp, type Pt } from './logo';

/**
 * Seven strands sweep in from the side of the page, curl through an empty part of it and run out again as the reader
 * scrolls on. The cover and the footer have their own animations, so the strands leave those alone.
 *
 * Each sweep has one centre line, routed through the real positions of the text, and each strand is a true offset of
 * it. Every panel holds its own piece, behind its words, so the pieces fold with the paper and take its ink.
 */
type Box = { left: number; right: number; top: number; bottom: number };
/** A corner of the route. `r` is how generously it is rounded, `gap` the space between strands around it. */
type Way = { x: number; y: number; r: number; gap: number };
/** The middle of a bundle, sampled evenly, and the space between its strands at each sample. */
type Line = { xs: number[]; ys: number[]; gaps: number[] };
type Piece = { path: SVGPathElement; sweep: number; k: number; first: number; long: number[]; shown: string };
/** One bundle: how many samples long, and the scroll positions between which it runs in, and out. */
type Sweep = { total: number; least: number; in: Pt; out: Pt; head: number; tail: number };

const COUNT = 7;
const MID = (COUNT - 1) / 2;
const STEP = 6; // px between samples
const PINK = 4; // one strand is pink, from end to end, in every sweep
const NS = 'http://www.w3.org/2000/svg';

/** Straight lines with rounded corners, sampled evenly. */
function route(ways: Way[]) {
	const pts: Pt[] = [], gaps: number[] = [];
	const n = ways.length, cut = ways.map(() => 0);
	const len = (i: number) => Math.hypot(ways[i + 1].x - ways[i].x, ways[i + 1].y - ways[i].y);
	const dir = (i: number): Pt => [(ways[i + 1].x - ways[i].x) / len(i), (ways[i + 1].y - ways[i].y) / len(i)];
	for (let i = 1; i < n - 1; i++) {
		const a = dir(i - 1), b = dir(i), turn = Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + 1) / 2) * 2 - 1);
		cut[i] = ways[i].r * Math.tan(turn / 2);
	}
	// neighbours share the line between them
	for (let pass = 0; pass < 3; pass++)
		for (let i = 0; i < n - 1; i++) {
			const over = (cut[i] + cut[i + 1]) / (len(i) * 0.98);
			if (over > 1) (cut[i] /= over), (cut[i + 1] /= over);
		}
	const add = (p: Pt, gap: number) => (pts.push(p), gaps.push(gap));
	add([ways[0].x, ways[0].y], ways[0].gap);
	for (let i = 1; i < n; i++) {
		const w = ways[i], d = dir(i - 1), from = pts[pts.length - 1], g = gaps[gaps.length - 1];
		const to: Pt = [w.x - d[0] * cut[i], w.y - d[1] * cut[i]];
		const L = Math.hypot(to[0] - from[0], to[1] - from[1]), k = Math.max(1, Math.round(L / STEP));
		for (let j = 1; j <= k; j++) add([lerp(from[0], to[0], j / k), lerp(from[1], to[1], j / k)], lerp(g, w.gap, j / k));
		if (i === n - 1 || !cut[i]) continue;
		const e = dir(i), side = Math.sign(d[0] * e[1] - d[1] * e[0]) || 1;
		const angle = Math.acos(clamp((d[0] * e[0] + d[1] * e[1] + 1) / 2) * 2 - 1), r = cut[i] / Math.tan(angle / 2);
		const c: Pt = [to[0] - d[1] * side * r, to[1] + d[0] * side * r];
		const m = Math.max(2, Math.round((r * angle) / STEP));
		for (let j = 1; j <= m; j++) {
			const t = (side * angle * j) / m, x = to[0] - c[0], y = to[1] - c[1];
			add([c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)], w.gap);
		}
	}
	return { pts, gaps };
}

/** Moving average that leaves both ends where they are. */
function soften(v: number[], reach: number | number[]) {
	const sum = [0];
	for (const x of v) sum.push(sum[sum.length - 1] + x);
	return v.map((_, i) => {
		const k = Math.min(typeof reach === 'number' ? reach : reach[i], i, v.length - 1 - i);
		return (sum[i + k + 1] - sum[i - k]) / (2 * k + 1);
	});
}

function heading(xs: number[], ys: number[]) {
	return xs.map((_, i): Pt => {
		const a = Math.max(0, i - 1), b = Math.min(xs.length - 1, i + 1), dx = xs[b] - xs[a], dy = ys[b] - ys[a], L = Math.hypot(dx, dy) || 1;
		return [dx / L, dy / L];
	});
}

export function createStrands(panels: HTMLElement[]) {
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const layers = panels.map((panel) => {
		const box = document.createElement('div'), svg = document.createElementNS(NS, 'svg');
		box.className = 'strands';
		box.ariaHidden = 'true';
		box.append(svg);
		panel.prepend(box);
		return { panel, box, svg, pieces: [] as Piece[] };
	});
	let sweeps: Sweep[] = [];
	let raf = 0, last = 0;

	/** Where things are on the page when every panel lies flat and nothing is pinned. */
	function flat<T>(read: () => T): T {
		const held = [...panels, ...document.querySelectorAll<HTMLElement>('.drafting, .drawing')];
		const was = held.map((el) => [el.style.animation, el.style.position]);
		held.forEach((el, i) => (i < panels.length ? (el.style.animation = 'none') : (el.style.position = 'static')));
		const got = read();
		held.forEach((el, i) => ([el.style.animation, el.style.position] = was[i]));
		return got;
	}
	const box = (el: Element | Range): Box => {
		const b = el.getBoundingClientRect();
		return { left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY };
	};
	/** The words themselves rather than the block they sit in. */
	const words = (el: Element) => {
		const r = document.createRange();
		r.selectNodeContents(el);
		return box(r);
	};

	function measure() {
		const get = (s: string) => document.querySelector(s)!;
		const steps = [...document.querySelectorAll('.steps li')];
		return {
			sheets: panels.map(box),
			whatTitle: words(get('#what-title')),
			stuck: box(get('.stuck')),
			offers: box(get('.offers')),
			steps: steps.map((li) => ({ all: box(li), text: words(li.lastElementChild!) })),
			whoTitle: words(get('#who-title')),
			whoCopy: box(get('.who-copy')),
			askTitle: words(get('#questions-title')),
			asks: box(get('.questions')),
			intro: words(get('.contact-intro')),
			form: box(get('.contact-form')),
			copy: panels.flatMap((panel, i) =>
				[...panel.querySelectorAll('h1, h2, h3, p, .foot li, .text-link')]
					.filter((el) => !el.closest('.trap'))
					.map((el) => ({ sheet: i, loud: /^H[12]$/.test(el.tagName) || el.className.includes('sign-off'), at: words(el) }))
			)
		};
	}
	type Page = ReturnType<typeof measure>;

	/** In from one side on a wave, round a half circle, and back out along the same wave. */
	function hook(side: number, nose: number, top: number, bottom: number, most: number): Line {
		const W = document.documentElement.clientWidth, room = side > 0 ? W - nose : nose;
		const swell = Math.min((bottom - top) * 0.12, room * 0.09);
		const gap = Math.min(most, (bottom - top - swell * 2) / 16), half = (bottom - top) / 2 - swell - MID * gap;
		const mid = (top + bottom) / 2 - swell, step = Math.max(2, half / 14);
		const cx = nose + side * (MID * gap + half), long = Math.max(0, (side > 0 ? W - cx : cx) + 160);
		const xs: number[] = [], ys: number[] = [], legs = Math.ceil(long / step), turn = Math.round((half * Math.PI) / step);
		const leg = (i: number, way: number) => {
			const x = (long * i) / legs;
			xs.push(cx + side * x);
			ys.push(mid + way * half + swell * (1 - Math.cos((x / room) * Math.PI * 1.5)));
		};
		for (let i = legs; i > 0; i--) leg(i, -1);
		for (let i = 0; i <= turn; i++) {
			const t = (i / turn) * Math.PI;
			xs.push(cx - side * half * Math.sin(t));
			ys.push(mid - half * Math.cos(t));
		}
		for (let i = 1; i <= legs; i++) leg(i, 1);
		return { xs, ys, gaps: xs.map(() => gap) };
	}

	/** Down from under the sheet above, round a quarter turn, and away to the right on a wave. */
	function tuck(nose: number, crease: number, floor: number, most: number): Line {
		const W = document.documentElement.clientWidth, h = floor - crease, gap = Math.min(most, h / 13);
		const r = h - MID * gap, y = floor - MID * gap, cx = nose + MID * gap + r, step = Math.max(2, r / 24);
		const xs: number[] = [], ys: number[] = [], long = Math.max(0, W + 160 - cx), legs = Math.ceil(long / step);
		const turn = Math.round((r * Math.PI) / 2 / step), over = Math.ceil(30 / step);
		for (let i = legs; i > 0; i--) {
			const x = (long * i) / legs;
			xs.push(cx + x);
			ys.push(y - h * 0.07 * (1 - Math.cos((x / Math.max(W - cx, 200)) * Math.PI * 1.4)));
		}
		for (let i = 0; i <= turn; i++) {
			const t = ((i / turn) * Math.PI) / 2;
			xs.push(cx - r * Math.sin(t));
			ys.push(crease + r * Math.cos(t));
		}
		for (let i = 1; i <= over; i++) xs.push(cx - r), ys.push(crease - i * step);
		return { xs: xs.toReversed(), ys: ys.toReversed(), gaps: xs.map(() => gap) };
	}

	/** A longer sweep through the given corners, eased so no curve starts with a jolt. */
	function ribbon(ways: Way[]): Line {
		const W = document.documentElement.clientWidth, { pts, gaps } = route(ways);
		let xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), wide = gaps;
		const ease = Math.round(4 + clamp(W / 1440) * 9);
		for (let i = 0; i < 3; i++) (xs = soften(xs, ease)), (ys = soften(ys, ease));
		// The inside of a bend needs room: never wider than the curve allows.
		const way = heading(xs, ys);
		wide = wide.map((g, i) => {
			const a = way[Math.max(0, i - 3)], b = way[Math.min(way.length - 1, i + 3)];
			const bend = Math.abs(Math.asin(Math.max(-1, Math.min(1, a[0] * b[1] - a[1] * b[0])))) / (6 * STEP);
			return Math.min(g, 1 / (bend * MID * 1.2 + 1e-6));
		});
		for (let i = 0; i < 3; i++) wide = soften(wide, W > 960 ? 40 : 10);
		return { xs, ys, gaps: wide };
	}

	function wide(p: Page, W: number): Line[] {
		const [, what, how, , ask, contact] = p.sheets;
		const full = Math.min(30, W * 0.0185);
		const middle = (p.whoTitle.right + p.whoCopy.left) / 2;
		const open = Math.min(full * 1.4, (p.whoCopy.left - p.whoTitle.right) / 8.5);
		const under = (p.steps[3].text.bottom + how.bottom) / 2 + 10, over = (ask.top + p.asks.top) / 2;
		return [
			tuck(p.whatTitle.right + 80, what.top, p.stuck.top - 48, 24),
			ribbon([
				{ x: W + 160, y: under - 50, r: 0, gap: full * 0.6 },
				{ x: W * 0.8, y: under - 10, r: 500, gap: full * 0.7 },
				{ x: middle, y: under + 20, r: 330, gap: open },
				{ x: middle, y: over, r: 330, gap: open },
				{ x: W * 0.8, y: over, r: 500, gap: full * 0.7 },
				{ x: W + 160, y: over - 40, r: 0, gap: full * 0.6 }
			]),
			hook(-1, p.form.left - 60, p.intro.bottom + 44, contact.bottom - 34, 30)
		];
	}

	/** One column: the room is beside the headings, and under the last step. */
	function narrow(p: Page, W: number): Line[] {
		const [, what, how] = p.sheets;
		const under = (p.steps[3].text.bottom + how.bottom) / 2, room = W - p.whoTitle.right;
		const open = Math.min(22, room / 9), bay = p.whoTitle.right + room * 0.5, r = clamp(W / 800) * 90 + 50;
		return [
			tuck(p.whatTitle.right + 16, what.top, p.offers.top - 20, 18),
			ribbon([
				{ x: W + 120, y: under - 14, r: 0, gap: open * 0.7 },
				{ x: bay, y: under, r, gap: open },
				{ x: bay, y: p.whoTitle.bottom - 14, r, gap: open },
				{ x: W + 120, y: p.whoTitle.bottom - 4, r: 0, gap: open * 0.7 }
			])
		];
	}

	function build() {
		const W = document.documentElement.clientWidth, H = innerHeight;
		const p = flat(measure);
		layers.forEach((layer) => {
			layer.svg.replaceChildren();
			layer.box.querySelectorAll('i').forEach((el) => el.remove());
			layer.pieces = [];
		});
		const old = sweeps;
		sweeps = (W > 960 ? wide : narrow)(p, W).map((line, s) => {
			const { total, long, top, bottom } = lay(p, line, s);
			// It is drawn slowly while its place comes up the window, and leaves as that place nears the bar.
			const middle = (top + bottom) / 2, tall = bottom - top > H * 0.6;
			const start = (tall ? top + 60 : middle) - H * 0.96, end = Math.max(start + H * 0.6, bottom - H * 0.62);
			const away = Math.max(end + H * 0.06, (tall ? top + (bottom - top) * 0.4 : middle) - H * 0.28);
			return { total, least: Math.max(1300, long / 1.05), in: [start, end], out: [away, Math.max(away + H * 0.38, bottom - H * 0.12)], head: old[s]?.head ?? NaN, tail: old[s]?.tail ?? NaN };
		});
		draw();
	}

	/** Work out one sweep and hand every panel its piece. */
	function lay(p: Page, { xs, ys, gaps }: Line, sweep: number) {
		const n = xs.length, way = heading(xs, ys);
		const strands = Array.from({ length: COUNT }, (_, k) =>
			xs.map((x, i): Pt => {
				const off = (k - MID) * gaps[i];
				return [x - way[i][1] * off, ys[i] + way[i][0] * off];
			})
		);

		layers.forEach((layer, i) => {
			if (!i) return; // the cover keeps its own lines
			const sheet = p.sheets[i], t = sheet.top;
			strands.forEach((line, k) => {
				const inside = (q: Pt) => q[1] > t - 12 && q[1] < sheet.bottom + 12;
				const first = line.findIndex(inside), end = line.findLastIndex(inside);
				if (end - first < 1) return;
				const own = line.slice(first, end + 1), long = [0];
				for (let j = 1; j < own.length; j++) long.push(long[j - 1] + Math.hypot(own[j][0] - own[j - 1][0], own[j][1] - own[j - 1][1]));
				const path = document.createElementNS(NS, 'path');
				path.setAttribute('d', 'M' + own.map((q) => `${q[0].toFixed(1)} ${(q[1] - t).toFixed(1)}`).join('L'));
				if (k === PINK) path.classList.add('one');
				layer.svg.append(path);
				layer.pieces.push({ path, sweep, k, first, long, shown: '' });
			});
			// Where the strands pass behind words, a soft veil of the sheet's own colour quiets them.
			for (const { sheet: on, loud, at } of p.copy) {
				if (on !== i || at.right - at.left < 1) continue;
				if (!strands.some((line) => line.some(([x, y]) => x > at.left - 6 && x < at.right + 6 && y > at.top && y < at.bottom))) continue;
				const veil = document.createElement('i');
				if (loud) veil.className = 'loud';
				const inset = Math.min(20, (at.right - at.left) / 4); // the margins beside the words stay crisp
				veil.style.cssText = `left:${at.left + inset}px;top:${at.top - t}px;width:${at.right - at.left - inset * 2}px;height:${at.bottom - at.top}px`;
				layer.box.append(veil);
			}
		});
		return { total: n - 1, long: xs.slice(1).reduce((sum, x, i) => sum + Math.hypot(x - xs[i], ys[i + 1] - ys[i]), 0), top: Math.min(...ys), bottom: Math.max(...ys) };
	}

	const LAG = 9; // samples between one tip and the next, so they do not all arrive at once
	function target(w: Sweep): Pt {
		const far = w.total + LAG * COUNT, part = ([a, b]: Pt) => (scrollY - a) / (b - a);
		return still ? [far, 0] : [far * clamp(part(w.in)), far * clamp(part(w.out))];
	}

	function draw() {
		for (const w of sweeps) if (Number.isNaN(w.head)) [w.head, w.tail] = target(w);
		for (const { pieces } of layers)
			for (const piece of pieces) {
				const { long, path, first, k } = piece, w = sweeps[piece.sweep], end = long.length - 1;
				const along = (v: number) => {
					const at = Math.min(end, Math.max(0, v - LAG * k - first)), j = Math.min(end - 1, Math.floor(at));
					return lerp(long[j], long[j + 1], at - j);
				};
				const a = along(w.tail), b = along(w.head), shown = `${a.toFixed(1)} ${b.toFixed(1)}`;
				if (shown === piece.shown) continue;
				piece.shown = shown;
				path.style.strokeDasharray = `${b - a} ${long[end] + 9}`;
				path.style.strokeDashoffset = String(-a);
				path.style.visibility = b - a > 0.5 ? 'visible' : 'hidden';
			}
	}

	function frame(now: number) {
		raf = 0;
		const dt = Math.min(50, now - last), ease = 1 - Math.exp(-dt / 220);
		const near = (v: number, to: number, most: number) =>
			Math.abs(to - v) < 0.05 ? to : v + Math.max(-most, Math.min(most, (to - v) * ease));
		last = now;
		let moving = false;
		for (const w of sweeps) {
			const [head, leave] = target(w);
			const whole = w.head > w.total + LAG * COUNT - 1; // it never leaves half drawn
			const tail = whole ? leave : Math.min(leave, w.tail);
			const most = ((w.total + LAG * COUNT) * dt) / w.least; // however hard the page is flicked
			w.head = near(w.head, head, most);
			w.tail = near(w.tail, tail, most);
			moving ||= w.head !== head || w.tail !== leave;
		}
		draw();
		if (moving) raf = requestAnimationFrame(frame);
	}
	const kick = () => {
		if (raf || still) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	let due = 0;
	const again = () => {
		due ||= requestAnimationFrame(() => {
			due = 0;
			build();
			kick();
		});
	};
	const ro = new ResizeObserver(again);
	panels.forEach((el) => ro.observe(el));
	document.fonts?.ready.then(again);
	addEventListener('scroll', kick, { passive: true });

	return () => {
		ro.disconnect();
		cancelAnimationFrame(raf);
		cancelAnimationFrame(due);
		removeEventListener('scroll', kick);
		layers.forEach((l) => l.box.remove());
	};
}
