// Generates the animated logo SVGs from the geometry in ../dafold-logo.svg.
// Run: node brand/animated/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('./', import.meta.url);
const master = readFileSync(new URL('../dafold-logo.svg', dir), 'utf8');
const [BODY, SHADE] = [...master.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
const r = (n) => +n.toFixed(2);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- geometry: the ribbon's seven panels and the creases between them ---------- */
const outer = [[177.264, 466.875], [74.895, 400.399], [-1.189, 326.983], [0.014, 282.5]];
const inner = [[126.264, 366.25], [76.95, 337.527], [45.995, 308.306], [44.389, 275]];
const split = (p, t) => {
	const a = lerp(p[0], p[1], t), b = lerp(p[1], p[2], t), c = lerp(p[2], p[3], t);
	const d = lerp(a, b, t), e = lerp(b, c, t), f = lerp(d, e, t);
	return { left: [p[0], a, d, f], right: [f, e, c, p[3]] };
};
let lo = 0, hi = 1;
for (let i = 0; i < 40; i++) {
	const m = (lo + hi) / 2;
	split(outer, m).left[3][0] > 126.264 ? (lo = m) : (hi = m);
}
const cut = split(outer, lo);
const P = (p) => p.map(r).join(' ');
const C = (b) => `C${b.slice(1).map(P).join(' ')}`;
const PIECES = {
	stem: `M126.26 366.25V166.25L177.51 202.5V311.25L177.26 466.88${C(cut.left)}Z`,
	arm: 'M126.26 166.25L285.01 97.5L346.89 68.13V109.38C347.68 125 343.41 135.65 330.01 140.63L177.51 202.5Z',
	turn: 'M285.01 97.5L346.89 68.13L177.51 0V54.38Z',
	roof: 'M177.51 0V54.38L44.39 108.75L0.01 76.25Z',
	side: 'M0.01 76.25L44.39 108.75V275L0.01 282.5Z',
	hull: `M44.39 275L0.01 282.5${C([...cut.right].reverse())}L126.26 366.25${C(inner)}Z`,
	bar: 'M177.51 248.75L314.39 195V240.35C314.53 250.23 309.04 255.74 296.89 261.25L177.51 311.25Z'
};

/* ---------- shared file scaffold ---------- */
const VIEW = '-40 -40 427 547';
function svg(id, css, body, defs = '') {
	const x = (s) => s.replaceAll('~', `${id}-`);
	return x(`<svg class="~svg" viewBox="${VIEW}" width="427" height="547" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DA FØLD">
<style>
${css.trim()}
@media (prefers-reduced-motion:reduce){.~svg *{animation:none!important}}
</style>
<defs>
<linearGradient id="~a" x1="299.138" y1="44.375" x2="42.138" y2="348.375" gradientUnits="userSpaceOnUse"><stop stop-color="#34A7AC"/><stop offset="1" stop-color="#137395"/></linearGradient>
<linearGradient id="~b" x1="200.639" y1="43.75" x2="312.639" y2="85.75" gradientUnits="userSpaceOnUse"><stop stop-color="#137395" stop-opacity="0"/><stop offset="1" stop-color="#06242F"/></linearGradient>
${defs}</defs>
${body}
</svg>
`);
}
const shade = `<path d="${SHADE}" fill="url(#~b)" fill-opacity=".69" style="mix-blend-mode:multiply"/>`;
const mark = (cls = '') => `<g class="${cls}"><path d="${BODY}" fill="url(#~a)"/>${shade}</g>`;
// `parts` are the moving pieces, `mark` is the untouched master that takes over at the end.
const handover = (end) => `
.~parts{opacity:0;animation:~parts ${r(end + 0.3)}s step-end both}
.~mark{animation:~mark .25s linear ${end}s both}
@keyframes ~parts{from{opacity:1}to{opacity:0}}
@keyframes ~mark{from{opacity:0}to{opacity:1}}`;
// Masks rather than clips: the hairline stroke makes neighbours overlap, so no gaps show at the creases.
const pieceDefs = Object.entries(PIECES).map(([k, d]) => `<mask id="~c-${k}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="352" height="472"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="1"/></mask>`).join('\n') + `\n<clipPath id="~all"><path d="${BODY}"/></clipPath>\n`;

const out = {};

/* ---------- 1. Unfold: a rolled-up strip that opens towards you, in real 3D, baked to SMIL ---------- */
{
	const FPS = 30, END = 2.7, F = Math.round(END * FPS), CAM = 950, MID = [173.5, 233.5];
	// The short bar is rolled up in three so that it hides inside the packet.
	const X1 = 228, X2 = 278, top = (x) => r(248.75 - (x - 177.51) * 0.3927), low = (x) => r(311.25 - (x - 177.51) * 0.4188);
	const SHAPE = {
		...PIECES,
		bar1: `M177.51 248.75L${X1} ${top(X1)}V${low(X1)}L177.51 311.25Z`,
		bar2: `M${X1} ${top(X1)}L${X2} ${top(X2)}V${low(X2)}L${X1} ${low(X1)}Z`,
		bar3: `M${X2} ${top(X2)}L314.39 195V240.35C314.53 250.23 309.04 255.74 296.89 261.25L${X2} ${low(X2)}Z`
	};
	// Panels in paint order. Each hangs off its parent by a hinge; `t` is when it starts to open, `dur` how long until it lands.
	// The cascade speeds up, and a child never starts before its parent is past edge-on, so nothing appears from nowhere.
	const panels = [
		{ k: 'stem' },
		{ k: 'bar1', up: 'stem', hinge: [[177.51, 248.75], [177.51, 311.25]], t: 1.4, dur: 0.32 },
		{ k: 'bar2', up: 'bar1', hinge: [[X1, top(X1)], [X1, low(X1)]], t: 1.6, dur: 0.26 },
		{ k: 'bar3', up: 'bar2', hinge: [[X2, top(X2)], [X2, low(X2)]], t: 1.76, dur: 0.26 },
		{ k: 'arm', up: 'stem', hinge: [[126.26, 166.25], [177.51, 202.5]], t: 0.3, dur: 0.62 },
		{ k: 'turn', up: 'arm', hinge: [[285.01, 97.5], [346.89, 68.13]], t: 0.72, dur: 0.52 },
		{ k: 'roof', up: 'turn', hinge: [[177.51, 0], [177.51, 54.38]], t: 1.06, dur: 0.46 },
		{ k: 'side', up: 'roof', hinge: [[0.01, 76.25], [44.39, 108.75]], t: 1.35, dur: 0.42 },
		{ k: 'hull', up: 'side', hinge: [[0.01, 282.5], [44.39, 275]], t: 1.62, dur: 0.4 }
	];
	const LAND = 2.02;
	const by = Object.fromEntries(panels.map((q) => [q.k, q]));
	const smooth = (x) => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
	// Peels slowly, falls fast, bends a few degrees past flat, then settles.
	const angle = (q, t) => {
		if (!q.hinge) return 0;
		const u = (t - q.t) / q.dur;
		if (u <= 0) return 180;
		if (u < 1) return 180 * (1 - (0.35 * u ** 2 + 0.65 * u ** 2 * (3 - 2 * u)));
		const v = (t - q.t - q.dur) / 0.16;
		return -9 * Math.sin(v * Math.PI) * Math.exp(-1.5 * v);
	};
	const spin = (pt, q, deg) => { // Rodrigues about the hinge, lifting towards the viewer
		if (!q.hinge) return pt;
		const [h, e] = q.hinge, L = Math.hypot(e[0] - h[0], e[1] - h[1]);
		const probe = PROBE[q.k], u = [(e[0] - h[0]) / L, (e[1] - h[1]) / L];
		const side = Math.sign(u[0] * (probe[1] - h[1]) - u[1] * (probe[0] - h[0]));
		const a = (deg * Math.PI / 180) * side, c = Math.cos(a), n = Math.sin(a);
		const [x, y, z] = [pt[0] - h[0], pt[1] - h[1], pt[2]], d = x * u[0] + y * u[1];
		return [h[0] + x * c + u[1] * z * n + u[0] * d * (1 - c), h[1] + y * c - u[0] * z * n + u[1] * d * (1 - c), z * c + (u[0] * y - u[1] * x) * n];
	};
	const PROBE = { bar1: [200, 270], bar2: [250, 250], bar3: [300, 230], arm: [250, 135], turn: [230, 50], roof: [90, 65], side: [22, 180], hull: [80, 370] };
	const place = (pt, q, t) => { let p = [...pt, 0]; for (; q; q = by[q.up]) p = spin(p, q, angle(q, t)); return p; };
	const cmds = (d) => {
		const o = []; let last;
		for (const [, c, a] of d.matchAll(/([MLVCZ])([^MLVCZ]*)/g)) {
			const n = (a.match(/-?[\d.]+/g) || []).map(Number), pts = [];
			if (c === 'V') pts.push([last[0], n[0]]);
			else for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
			if (pts.length) last = pts.at(-1);
			o.push([c === 'V' ? 'L' : c, pts]);
		}
		return o;
	};
	const zoom = (t) => 0.94 + 0.06 * smooth(t / 1.2) + 0.022 * (t > LAND ? Math.sin(((t - LAND) / 0.34) * Math.PI) * Math.exp(-2.4 * (t - LAND) / 0.34) : 0);
	const f1 = (n) => +n.toFixed(1);
	const project = (p, t) => { const m = zoom(t) * CAM / (CAM - p[2]); return `${f1(MID[0] + (p[0] - MID[0]) * m)} ${f1(MID[1] + (p[1] - MID[1]) * m)}`; };
	const cast = (p, t) => project([p[0] + 0.32 * p[2], p[1] + 0.4 * p[2], 0], t);
	const draw = (c, q, t, how) => c.map(([m, pts]) => m + pts.map((pt) => how(place(pt, q, t), t)).join(' ')).join('');
	const frames = Array.from({ length: F + 1 }, (_, f) => (f / F) * END);
	const track = (name, vals) => `<animate attributeName="${name}" dur="${END}s" fill="freeze" values="${vals.join(';')}"/>`;
	const LIGHT = [-0.36, -0.48, 0.8];
	const lit = (q, t) => {
		const [o, a, b] = [[0, 0], [1, 0], [0, 1]].map((v) => place(v, q, t));
		const A = a.map((v, i) => v - o[i]), B = b.map((v, i) => v - o[i]);
		const n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
		const dot = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
		if (n[2] < 0) return ['#06242f', r(0.62 - 0.3 * Math.max(0, -dot))]; // the back of the sheet
		return dot > LIGHT[2] ? ['#c9f0f0', r(Math.min(0.28, (dot - LIGHT[2]) * 1.4))] : ['#06242f', r(Math.min(0.7, (LIGHT[2] - dot) * 0.95))];
	};
	let defs = '', body = '';
	for (const q of panels) {
		const c = cmds(SHAPE[q.k]), d = track('d', frames.map((t) => draw(c, q, t, project)));
		const L = frames.map((t) => lit(q, t)), up = by[q.up];
		let g = '';
		if (up) {
			defs += `<clipPath id="~u-${q.k}"><path d="${SHAPE[q.up]}"/></clipPath>\n`;
			g += `<g clip-path="url(#~u-${q.k})"><path d="" fill="#06242F" fill-opacity="0">${track('d', frames.map((t) => draw(c, q, t, cast)))}${track('fill-opacity', frames.map((t) => r(0.34 * smooth(Math.abs(angle(q, t)) / 40) * (1 - smooth(Math.abs(angle(up, t)) / 25)))))}</path></g>`;
		}
		g += `<path d="${SHAPE[q.k]}" fill="url(#~a)" stroke="url(#~a)" stroke-width=".8">${d}</path>`;
		if (q.k === 'turn') g += `<path d="${SHADE}" fill="url(#~b)" fill-opacity="0" style="mix-blend-mode:multiply">${track('d', frames.map((t) => draw(cmds(SHADE), q, t, project)))}${track('fill-opacity', frames.map((t) => r(0.69 * (1 - smooth(Math.abs(angle(q, t)) / 70)))))}</path>`;
		g += `<path d="${SHAPE[q.k]}" fill-opacity="0">${d}${track('fill', L.map((l) => l[0]))}${track('fill-opacity', L.map((l) => l[1]))}</path>`;
		// Panels still rolled inside their parent are edge-on when it passes 90 degrees: bring them in exactly then.
		const show = up?.hinge ? frames.find((t) => angle(up, t) < 90) : 0;
		body += show ? `<g opacity="0"><set attributeName="opacity" to="1" begin="${r(show)}s" fill="freeze"/>${g}</g>\n` : `<g>${g}</g>\n`;
	}
	const css = `
.~still{display:none}
@media (prefers-reduced-motion:reduce){.~live{display:none}.~still{display:block}}`;
	const fade = (from, to, begin, dur) => `<animate attributeName="opacity" from="${from}" to="${to}" begin="${begin}s" dur="${dur}s" fill="freeze"/>`;
	defs += `<clipPath id="~all"><path d="${BODY}"/></clipPath>
<linearGradient id="~g"><stop stop-color="#DDF6F6" stop-opacity="0"/><stop offset=".5" stop-color="#DDF6F6" stop-opacity=".5"/><stop offset="1" stop-color="#DDF6F6" stop-opacity="0"/></linearGradient>\n`;
	out.unfold = svg('unfold', css, `<g class="~live"><g opacity="0">${fade(0, 1, 0, 0.22)}<set attributeName="opacity" to="0" begin="${END + 0.3}s" fill="freeze"/>
${body}</g>
<g opacity="0">${fade(0, 1, END - 0.25, 0.4)}${mark('')}</g>
<g clip-path="url(#~all)"><g transform="translate(-260 0)"><animateTransform attributeName="transform" type="translate" from="-260 0" to="480 0" begin="${LAND + 0.08}s" dur=".85s" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .3 1" fill="freeze"/><rect y="-140" width="130" height="760" transform="skewX(-22)" fill="url(#~g)"/></g></g></g>
${mark('~still')}`, defs);
}

/* ---------- 2. Accordion: pleats that open left to right ---------- */
{
	const xs = [0, 44.38, 88.76, 133.14, 177.51, 219.9, 262.3, 304.6, 347.2];
	const n = xs.length - 1, D = 2.1, F = 36, last = D - 0.05;
	const ease = (t) => (t = Math.min(1, Math.max(0, t)), t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
	const frames = [];
	for (let f = 0; f <= F; f++) {
		const u = f / F;
		const ang = xs.slice(0, n).map((_, i) => (86 - 86 * ease((u - i * 0.045) / 0.68)) * (Math.PI / 180));
		const w = ang.map((a, i) => (xs[i + 1] - xs[i]) * Math.cos(a));
		let x = 173.6 - w.reduce((a, b) => a + b) / 2, y = 0;
		frames.push(ang.map((a, i) => {
			const c = Math.cos(a), k = (i % 2 ? -1 : 1) * 0.42 * Math.sin(a);
			const m = [r(c), r(k), 0, 1, r(x - xs[i] * c), r(y - xs[i] * k)];
			x += w[i]; y += (xs[i + 1] - xs[i]) * k;
			return { m, s: r(Math.sin(a) * (i % 2 ? 0.7 : 0.18)) };
		}));
	}
	let css = handover(last), body = '', defs = '';
	for (let i = 0; i < n; i++) {
		const kf = (g) => frames.map((fr, f) => `${r((f / F) * 100)}%{${g(fr[i])}}`).join('');
		css += `
.~p${i}{animation:~p${i} ${D}s linear both}.~s${i}{opacity:0;animation:~s${i} ${D}s linear both}
@keyframes ~p${i}{${kf((o) => `transform:matrix(${o.m})`)}}
@keyframes ~s${i}{${kf((o) => `opacity:${o.s}`)}}`;
		defs += `<clipPath id="~k${i}"><rect x="${r(xs[i] - 0.4)}" y="-2" width="${r(xs[i + 1] - xs[i] + 0.8)}" height="472"/></clipPath>\n`;
		body += `<g class="~p${i}"><g clip-path="url(#~k${i})"><path d="${BODY}" fill="url(#~a)"/>${i > 3 ? shade : ''}<path class="~s${i}" d="${BODY}" fill="#06242F"/></g></g>`;
	}
	out.accordion = svg('accordion', css, `<g class="~parts">${body}</g>\n${mark('~mark')}`, defs);
}

/* ---------- 3. Facets: small triangles turning over, spreading out from the crease ---------- */
{
	const W = 177.51 / 3, H = 0.8 * W, from = [316, 82];
	const poly = [];
	const bez = (b, k = 24) => { for (let i = 1; i <= k; i++) poly.push(split(b, i / k).left[3]); };
	poly.push([347, 68], [347, 125], [330, 141], [177.5, 202.5], [177.5, 249], [314, 195], [314, 252], [177.5, 311], [177.26, 466.9]);
	bez(outer);
	poly.push([0, 76], [177.5, 0], [347, 68], [285, 97.5], [177.5, 54.4], [44.4, 108.75], [44.4, 275]);
	bez([...inner].reverse());
	poly.push([126.3, 166.25], [285, 97.5]);
	const inside = ([x, y]) => {
		let c = false;
		for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
			const [a, b] = poly[i], [d, e] = poly[j];
			if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
		}
		return c;
	};
	const v = (i, j) => [i * W, j * H + (i % 2 ? H / 2 : 0)];
	const tris = [];
	for (let i = 0; i < 6; i++) for (let j = -2; j < 12; j++) {
		const [a, b, c, d] = [v(i, j), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1)];
		tris.push(...(i % 2 ? [[a, b, d], [a, c, d]] : [[a, b, c], [b, c, d]]));
	}
	const dist = (p) => Math.hypot(p[0] - from[0], p[1] - from[1]);
	const mid = (p, q) => lerp(p, q, 0.5);
	let css = handover(2.25) + `
.~f{animation:~flip .7s cubic-bezier(.4,0,.2,1) both}.~d{opacity:0;animation:~dim .7s linear both}
@keyframes ~dim{0%{opacity:.75}55%{opacity:.5}100%{opacity:0}}
@keyframes ~flip{0%{transform:var(--o) scaleY(-1) var(--c);opacity:0}18%{opacity:1}100%{transform:var(--o) scaleY(1) var(--c);opacity:1}}`;
	let defs = '', body = '', n = 0;
	for (const t of tris) {
		let hit = false;
		for (let a = 0; a <= 12 && !hit; a++) for (let b = 0; a + b <= 12; b++) {
			const c = 12 - a - b;
			if (inside([0, 1].map((k) => (t[0][k] * a + t[1][k] * b + t[2][k] * c) / 12))) { hit = true; break; }
		}
		if (!hit) continue;
		const g = lerp(mid(t[0], t[1]), t[2], 1 / 3);
		const [p, q] = [[t[0], t[1]], [t[1], t[2]], [t[0], t[2]]].sort((a, b) => dist(mid(...a)) - dist(mid(...b)))[0];
		const a = r((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI);
		const grown = t.map((pt) => lerp(g, pt, 1.03));
		const delay = r((dist(g) / 420) * 1.5);
		defs += `<clipPath id="~t${n}"><path d="M${grown.map(P).join('L')}Z"/></clipPath>\n`;
		body += `<g class="~f" style="--o:translate(${r(p[0])}px,${r(p[1])}px) rotate(${a}deg);--c:rotate(${-a}deg) translate(${r(-p[0])}px,${r(-p[1])}px);animation-delay:${delay}s"><g clip-path="url(#~t${n})"><use href="#~m"/><use href="#~i" class="~d" style="animation-delay:${delay}s"/></g></g>\n`;
		n++;
	}
	defs += `<g id="~m"><path d="${BODY}" fill="url(#~a)"/>${shade}</g><path id="~i" d="${BODY}" fill="#06242F"/>\n`;
	out.facets = svg('facets', css, `<g class="~parts">${body}</g>\n${mark('~mark')}`, defs);
}

/* ---------- the ribbon's centreline, used by Ribbon (and, straightened, by Orbit) ---------- */
// Every panel gets its own run of path, clipped to the panel, so the stroke can't bleed across a fold.
const mids = { tip: [152, 480], elbow: [151.9, 184.4], fold: [326, 88], apex: [177.5, 27.2], shoulder: [22.2, 92.5], bend: [22.2, 279] };
const hullMid = outer.map((p, i) => lerp(p, inner[i], 0.5)).reverse();
const EXT = 34;
const RUN = [];
let run = 0;
for (const [k, a, b] of [['stem', 'tip', 'elbow'], ['arm', 'elbow', 'fold'], ['turn', 'fold', 'apex'], ['roof', 'apex', 'shoulder'], ['side', 'shoulder', 'bend']]) {
	const [p, q] = [mids[a], mids[b]], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
	const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], pre = k === 'stem' ? 0 : EXT;
	RUN.push({ k, s0: run - pre, d: `M${P([p[0] - u[0] * pre, p[1] - u[1] * pre])}L${P([q[0] + u[0] * EXT, q[1] + u[1] * EXT])}` });
	if (k === 'stem') RUN.push({ k: 'bar', s0: run + 145, d: 'M137 296L330 219' });
	run += L;
}
{
	const e = hullMid[3], f = hullMid[2], L = Math.hypot(e[0] - f[0], e[1] - f[1]);
	RUN.push({ k: 'hull', s0: run - EXT, d: `M22.2 ${279 - EXT}V279${C(hullMid)}L${P([e[0] + ((e[0] - f[0]) / L) * 60, e[1] + ((e[1] - f[1]) / L) * 60])}` });
	run += 205;
}

/* ---------- 4. Ribbon: pulled through its own path in one go ---------- */
{
	const T = r(run + 60);
	const css = handover(2.45) + `
.~r{stroke:url(#~a);stroke-width:118;stroke-dasharray:${T};animation:~r 2.4s cubic-bezier(.55,.05,.25,1) both}
@keyframes ~r{from{stroke-dashoffset:calc(${T}px + var(--s))}to{stroke-dashoffset:var(--s)}}`;
	const body = RUN.map(({ k, s0, d }) => `<g mask="url(#~c-${k})"><path class="~r" style="--s:${r(s0)}px" d="${d}"/>${k === 'turn' ? `<path class="~r" style="--s:${r(s0)}px;stroke:url(#~b);stroke-opacity:.69;mix-blend-mode:multiply" d="${d}"/>` : ''}</g>`).join('\n');
	out.ribbon = svg('ribbon', css, `<g class="~parts" clip-path="url(#~all)">${body}</g>\n${mark('~mark')}`, pieceDefs);
}

/* ---------- 5. Strands: loose threads that run together into one ribbon ---------- */
{
	const N = 7;
	const joints = [[[126.26, 380], [177.5, 480]], [[126.26, 166.25], [177.51, 202.5]], [[285, 97.5], [347, 133.6]], [[285, 97.5], [347, 68]], [[177.5, 54.4], [177.5, 0]], [[44.4, 108.75], [0, 76.25]], [[44.39, 275], [0, 282.5]]];
	let css = handover(3.05) + `
.~t{stroke:url(#~a);stroke-width:13;stroke-linejoin:round;stroke-dasharray:1 1;animation:~run 1.9s cubic-bezier(.5,0,.2,1) both,~fat .8s cubic-bezier(.6,0,.2,1) 1.95s both}
.~sh{animation:~sh .5s ease-out 2.55s both}
@keyframes ~run{from{stroke-dashoffset:1.01}to{stroke-dashoffset:0}}
@keyframes ~fat{from{stroke-width:2}to{stroke-width:13}}
@keyframes ~sh{from{opacity:0}to{opacity:1}}`;
	let body = '';
	for (let i = 0; i < N; i++) {
		const t = (i + 0.5) / N, dl = r(((i * 3) % N) * 0.07);
		const j = joints.map(([a, b]) => lerp(a, b, t));
		// j[2] is the free end of the arm: run parallel to its edges, then round the corner up to the fold, as the master does
		const into = lerp(j[2], j[1], (22 * t) / Math.hypot(j[2][0] - j[1][0], j[2][1] - j[1][1]));
		const arm = `M${P(j[0])}L${P(j[1])}L${P(into)}Q${P(j[2])} ${P([j[2][0], j[2][1] - 24 * t])}L${j.slice(3).map(P).join('L')}`;
		const h = inner.map((p, k) => lerp(p, outer[k], t)).reverse();
		const y = 248.75 + 62.5 * t, st = `style="animation-delay:${dl}s,${r(1.95 + dl / 3)}s"`;
		body += `<path class="~t" pathLength="1" ${st} d="${arm}${C(h)}"/><path class="~t" pathLength="1" style="animation-delay:${r(dl + 0.45)}s,${r(1.95 + dl / 3)}s" d="M172 ${r(y + 2)}L322 ${r(y - 58)}"/>\n`;
	}
	out.strands = svg('strands', css, `<g class="~parts"><g clip-path="url(#~all)">${body}<g class="~sh">${shade}</g></g></g>\n${mark('~mark')}`, `<clipPath id="~all"><path d="${BODY}" clip-rule="nonzero"/></clipPath>\n`);
}

/* ---------- 6. Pour: filled from the point of the shield up ---------- */
{
	const wave = (a) => { let d = `M-420 0`; for (let i = 0; i < 6; i++) d += `q52.5 ${-a} 105 0t105 0`; return d + 'V620H-420Z'; };
	const css = `
.~track{opacity:0;animation:~track 3.2s linear both}
.~rise{transform:translateY(-60px);animation:~rise 2.9s cubic-bezier(.4,.05,.35,1) both}
.~rise.~back{animation-duration:2.65s}
.~w{animation:~w 1.5s linear infinite}.~back .~w{animation-duration:2.1s;animation-direction:reverse}
.~wash{opacity:0;animation:~wash 3.2s linear both}
@keyframes ~track{0%,80%{opacity:.14}100%{opacity:0}}
@keyframes ~wash{0%,90%{opacity:.5}100%{opacity:0}}
@keyframes ~rise{from{transform:translateY(490px)}to{transform:translateY(-60px)}}
@keyframes ~w{to{transform:translateX(210px)}}`;
	out.pour = svg('pour', css, `<path class="~track" d="${BODY}" fill="#137395"/>
<g clip-path="url(#~all)"><g class="~wash"><g class="~rise ~back"><path class="~w" d="${wave(44)}" fill="#34A7AC"/></g></g></g>
<g mask="url(#~m)">${mark('')}</g>`, `<clipPath id="~all"><path d="${BODY}"/></clipPath>
<mask id="~m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="427" height="547"><g class="~rise"><path class="~w" d="${wave(34)}" fill="#fff"/></g></mask>\n`);
}

/* ---------- 7. Silk (loop): the mark as cloth in slow air. SMIL, because Safari can't animate d in CSS ---------- */
{
	const LAM = 250, N = 16, DUR = 5;
	const sample = (d) => { // absolute M L H V C Z only, which is all the master uses
		const subs = []; let cur, p;
		const line = (q) => { const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 24)); for (let i = 1; i <= k; i++) cur.push(lerp(p, q, i / k)); p = q; };
		for (const [, c, a] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
			const n = (a.match(/-?[\d.]+/g) || []).map(Number);
			if (c === 'M') { p = n; subs.push((cur = [p])); }
			if (c === 'L') line(n);
			if (c === 'H') line([n[0], p[1]]);
			if (c === 'V') line([p[0], n[0]]);
			if (c === 'C') { const b = [p, n.slice(0, 2), n.slice(2, 4), n.slice(4)]; for (let i = 1; i <= 8; i++) cur.push(split(b, i / 8).left[3]); p = b[3]; }
			if (c === 'Z') line(cur[0]);
		}
		return subs;
	};
	const bend = ([x, y], ph) => {
		const A = 3 + 15 * (x / 347), a = 2 * Math.PI * (x / LAM - ph + y / 1400);
		return [x + 0.28 * A * Math.cos(a), y + A * Math.sin(a)].map((n) => +n.toFixed(1)).join(' ');
	};
	const anim = (d) => { const s = sample(d); return `<animate attributeName="d" dur="${DUR}s" repeatCount="indefinite" values="${Array.from({ length: N + 1 }, (_, f) => s.map((q) => `M${q.map((p) => bend(p, f / N)).join('L')}Z`).join('')).join(';')}"/>`; };
	const css = `
.~still{display:none}
@media (prefers-reduced-motion:reduce){.~live{display:none}.~still{display:block}}`;
	const b = anim(BODY);
	out.silk = svg('silk', css, `<g class="~live"><path d="${BODY}" fill="url(#~a)">${b}</path><path d="${SHADE}" fill="url(#~b)" fill-opacity=".69" style="mix-blend-mode:multiply">${anim(SHADE)}</path><path d="${BODY}" fill="url(#~l)">${b}</path></g>\n${mark('~still')}`,
		`<linearGradient id="~l" x1="0" y1="0" x2="${LAM}" y2="0" gradientUnits="userSpaceOnUse" spreadMethod="repeat"><stop stop-color="#06242F" stop-opacity="0"/><stop offset=".25" stop-color="#06242F" stop-opacity=".34"/><stop offset=".5" stop-color="#06242F" stop-opacity="0"/><stop offset=".75" stop-color="#BFE9EA" stop-opacity=".34"/><stop offset="1" stop-color="#BFE9EA" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="${LAM} 0" dur="${DUR}s" repeatCount="indefinite"/></linearGradient>\n`);
}

/* ---------- 8. Orbit (loop): a current that never stops, for loading states ---------- */
{
	// Each panel gets one gradient laid along its own axis; all of them share a clock, so the light turns the corners.
	const legs = [['stem', mids.tip, mids.elbow], ['arm', mids.elbow, mids.fold], ['turn', mids.fold, mids.apex], ['roof', mids.apex, mids.shoulder], ['side', mids.shoulder, mids.bend], ['hull', mids.bend, [152, 416]]];
	const len = ([, p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]);
	const T = legs.reduce((a, l) => a + len(l), 0) - 64; // the hull rejoins the stem 64 units above the tip
	const grads = [];
	let s0 = 0;
	for (const l of legs) { grads.push([l[0], l[1], lerp([0, 0], [l[2][0] - l[1][0], l[2][1] - l[1][1]], 1 / len(l)), s0]); s0 += len(l); }
	grads.push(['bar', [152, 292], [0.929, -0.371], 188]);
	const defs = grads.map(([k, p, u, g]) => {
		const o = [p[0] - u[0] * g, p[1] - u[1] * g], e = [o[0] + u[0] * T, o[1] + u[1] * T];
		return `<linearGradient id="~g-${k}" x1="${r(o[0])}" y1="${r(o[1])}" x2="${r(e[0])}" y2="${r(e[1])}" gradientUnits="userSpaceOnUse" spreadMethod="repeat"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".25"/><stop offset=".62" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="${r(u[0] * T)} ${r(u[1] * T)}" dur="2.4s" repeatCount="indefinite"/></linearGradient>`;
	}).join('\n');
	const css = `
.~still{display:none}
@media (prefers-reduced-motion:reduce){.~live{display:none}.~still{display:block}}`;
	const lit = grads.map(([k]) => `<path d="${PIECES[k]}" fill="url(#~g-${k})"/>`).join('');
	out.orbit = svg('orbit', css, `<g class="~live"><g opacity=".2">${mark('')}</g><g mask="url(#~m)">${mark('')}</g></g>\n${mark('~still')}`, `${defs}\n<mask id="~m" maskUnits="userSpaceOnUse" x="-2" y="-2" width="352" height="472">${lit}</mask>\n`);
}

/* ---------- 9. Draft: ruled, inked, then cut from the sheet ---------- */
{
	const guides = [[[177.5, 0], [0, 76.25]], [[177.5, 0], [347, 68]], [[126.26, 166.25], [285, 97.5]], [[177.5, 202.5], [330, 140.6]], [[177.5, 248.75], [314.4, 195]], [[177.5, 311.25], [297, 261.25]], [[0, 76], [0, 282]], [[44.4, 108], [44.4, 275]], [[126.26, 166], [126.26, 366]], [[177.5, 0], [177.5, 467]], [[347, 68], [347, 110]]];
	const dots = [[177.5, 0], [0, 76.25], [347, 68], [285, 97.5], [126.26, 166.25], [177.5, 202.5], [177.5, 248.75], [314.4, 195], [177.5, 311.25], [126.26, 366.25], [177.26, 466.9], [44.4, 108.75], [44.4, 275], [0, 282.5], [177.5, 54.4]];
	let css = `
.~g{opacity:0;stroke:#34A7AC;stroke-width:1;animation:~g 3s linear both}
.~g path{stroke-dasharray:1 1;animation:~ln .9s cubic-bezier(.3,0,.1,1) both}
.~n{opacity:0;fill:#137395;animation:~n 1.9s both}
.~ink{opacity:0;stroke:#137395;stroke-width:2.5;stroke-dasharray:1 1;animation:~ln 1.3s cubic-bezier(.6,0,.2,1) .8s both,~ik 2.7s linear both}
.~mk{animation:~mk .9s cubic-bezier(.5,0,.1,1) var(--d) both}
.~sh{animation:~sh .5s 2.6s both}
@keyframes ~g{0%,60%{opacity:.7}100%{opacity:0}}
@keyframes ~ln{from{stroke-dashoffset:1.01}to{stroke-dashoffset:0}}
@keyframes ~n{0%{opacity:0;transform:scale(0)}25%,70%{opacity:1;transform:none}100%{opacity:0;transform:scale(0)}}
@keyframes ~ik{0%,90%{opacity:1}100%{opacity:0}}
@keyframes ~sh{from{opacity:0}to{opacity:1}}
@keyframes ~mk{from{transform:translateY(520px)}to{transform:none}}`;
	const g = guides.map(([p, q], i) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; return `<path pathLength="1" style="animation-delay:${r(i * 0.05)}s" d="M${P([p[0] - u[0] * 36, p[1] - u[1] * 36])}L${P([q[0] + u[0] * 36, q[1] + u[1] * 36])}"/>`; }).join('');
	const n = dots.map(([x, y], i) => `<circle class="~n" cx="${x}" cy="${y}" r="4" style="transform-origin:${x}px ${y}px;animation-delay:${r(0.4 + i * 0.04)}s"/>`).join('');
	const ink = BODY.match(/M[^M]+/g).map((d) => `<path class="~ink" pathLength="1" d="${d}"/>`).join('');
	out.draft = svg('draft', css, `<g class="~g">${g}</g>\n<g mask="url(#~m)"><path d="${BODY}" fill="url(#~a)"/><g class="~sh">${shade}</g></g>\n${ink}\n${n}`,
		`<mask id="~m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="427" height="547">${[0, 1, 2, 3, 4, 5].map((i) => `<rect class="~mk" style="--d:${r(1.7 + i * 0.07)}s" x="${r(-2 + i * 58.5)}" y="-4" width="62" height="476" fill="#fff"/>`).join('')}</mask>\n`);
}

for (const [k, s] of Object.entries(out)) {
	writeFileSync(new URL(`dafold-${k}.svg`, dir), s);
	console.log(k, (s.length / 1024).toFixed(1) + ' KB');
}
