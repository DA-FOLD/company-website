import { clamp, lerp, mix, type Pt } from './logo';

/**
 * The mark as one ribbon of six panels, which is as many as a box has sides: it folds up into a small box,
 * turns once and opens again, over and over. The short bar of the F tucks inside.
 * Drawn with WebGL because the panels pass in front of and behind each other. While the mark lies flat,
 * the real SVG in `flat` is shown instead.
 */
type V3 = [number, number, number];
/** A panel is a strip between two rails, from the crease it hangs on to its far end. */
type Rails = { l: Pt[]; r: Pt[] };
type Panel = {
	up: number;
	/** Point of the parent's rails that the crease runs between: along the ribbon, or down the side for the bar. */
	at: 'end' | [number, number];
	flat: Rails; // x: along the crease as a fraction of its length, y: away from it
	box: Rails;
	uv: Rails;
	fold: number; // degrees when the box is closed
	close: number; // when it starts to move, in seconds after folding or opening begins
	open: number;
};

const K = 16; // steps along a panel
const SIDE = 138; // of the box, in the units of the mark
const CAMERA = 950;
const MID: Pt = [173.5, 233.5];

// Seconds.
const REST = 2.8; // flat
const FOLDED = 4.75;
const OPEN = 5.75;
const LOOP = 8.3;

const line = (a: Pt, b: Pt, n = K): Pt[] => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
const bezier = (a: Pt, b: Pt, c: Pt, d: Pt, n = K): Pt[] =>
	Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		const p = mix(a, b, t), q = mix(b, c, t), w = mix(c, d, t);
		return mix(mix(p, q, t), mix(q, w, t), t);
	});

// The outer edge of the hull, cut where the stem crosses it.
const RIM = bezier([177.264, 466.875], [74.895, 400.399], [-1.189, 326.983], [0.014, 282.5], 400);
const CUT = RIM.findIndex((p) => p[0] < 126.264);
const some = (p: Pt[], n: number) => Array.from({ length: n + 1 }, (_, i) => p[Math.round((i * (p.length - 1)) / n)]);

const FLAT: Rails[] = [
	// stem: round the pointed foot first, then up
	{
		l: [...some(RIM.slice(0, CUT + 1), 6), ...line([126.264, RIM[CUT][1]], [126.264, 166.25], 9)],
		r: [...Array(6).fill([177.264, 466.875]), [177.264, 466.875], ...line([177.514, 311.25], [177.514, 248.75], 4), ...line([177.514, 248.75], [177.514, 202.5], 5).slice(1)] as Pt[]
	},
	// arm, turn, roof, side, hull
	{ l: line([126.264, 166.25], [285.014, 97.5]), r: [...line([177.514, 202.5], [330.014, 140.625], 6), ...bezier([330.014, 140.625], [343.406, 135.646], [347.684, 124.997], [346.889, 109.375], 9).slice(1), [346.889, 68.125]] },
	{ l: line([285.014, 97.5], [177.514, 54.375]), r: line([346.889, 68.125], [177.514, 0]) },
	{ l: line([177.514, 54.375], [44.389, 108.75]), r: line([177.514, 0], [0.014, 76.25]) },
	{ l: line([44.389, 108.75], [44.389, 275]), r: line([0.014, 76.25], [0.014, 282.5]) },
	{ l: bezier([44.389, 275], [45.995, 308.306], [76.95, 337.527], [126.264, 366.25]), r: some(RIM.slice(CUT).reverse(), K) },
	// bar
	{ l: line([177.514, 248.75], [314.389, 195]), r: [...line([177.514, 311.25], [296.889, 261.25], 7), ...bezier([296.889, 261.25], [309.043, 255.743], [314.527, 250.234], [314.389, 240.352], 9).slice(1)] }
];
const BAR_AT: [number, number] = [11, 7]; // the bar's crease on the right rail of the stem

/** One side of the box. The ribbon goes straight on, or turns off to the left or right, to reach all six. */
function side(way: 'on' | 'left' | 'right', w = 1, h = SIDE): Rails {
	const a: Pt = [0, 0], b: Pt = [w, 0], c: Pt = [w, h], d: Pt = [0, h], n = K / 2;
	if (way === 'left') return { l: Array(K + 1).fill(a), r: [...line(b, c, n), ...line(c, d, n).slice(1)] };
	if (way === 'right') return { l: [...line(a, d, n), ...line(d, c, n).slice(1)], r: Array(K + 1).fill(b) };
	return { l: line(a, d), r: line(b, c) };
}

/** Coordinates relative to a crease from a to b. */
function hung(rails: Rails, a: Pt, b: Pt): Rails {
	const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
	const to = (p: Pt): Pt => [((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / L, (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]];
	return { l: rails.l.map(to), r: rails.r.map(to) };
}

const WAYS = ['on', 'on', 'right', 'left', 'on', 'on'] as const;
const PANELS: Panel[] = FLAT.map((uv, i) => ({
	uv,
	up: i === 6 ? 0 : i - 1,
	at: i === 6 ? BAR_AT : 'end',
	flat: hung(uv, uv.l[0], uv.r[0]),
	box: i === 6 ? side('on', 1, SIDE * 0.6) : side(WAYS[i]),
	fold: i === 6 ? -168 : -90,
	close: [0.7, 0.7, 0.55, 0.4, 0.25, 0.1, 0][i],
	open: [0.1, 0.1, 0.32, 0.54, 0.76, 0.96, 1.15][i]
}));

const smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
/** 1 folded, 0 flat, a touch below 0 as a panel lands and settles. */
function folded(q: Panel, t: number): number {
	if (t < REST) return 0;
	if (t < OPEN) return smooth((t - REST - q.close) / 1.15);
	const u = (t - OPEN - q.open) / 0.85;
	if (u < 1) return 1 - smooth(u);
	const v = (t - OPEN - q.open - 0.85) / 0.22;
	return -0.06 * Math.sin(Math.min(v, 3) * Math.PI) * Math.exp(-1.3 * v);
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: V3, b: V3, k: number, c?: V3, j = 0): V3 => [a[0] + b[0] * k + (c ? c[0] * j : 0), a[1] + b[1] * k + (c ? c[1] * j : 0), a[2] + b[2] * k + (c ? c[2] * j : 0)];

type Placed = { l: V3[]; r: V3[]; n: V3 };
/** Every panel in space at time t, before the whole thing is turned. */
export function pose(t: number): { panels: Placed[]; shut: number } {
	const out: Placed[] = [];
	let sum = 0;
	PANELS.forEach((q, i) => {
		const f = folded(q, t), m = clamp(f), up = out[q.up];
		if (i < 6) sum += m / 6;
		const p = (a: Pt[], b: Pt[]) => a.map((v, k) => mix(v, b[k], m));
		if (!up) {
			// The stem: nothing holds it, so it just changes shape in its own plane.
			const at = (v: Pt): V3 => [v[0], v[1], 0];
			const [cx, cy] = [151.9, 300];
			const sq: Rails = { l: line([cx - SIDE / 2, cy + SIDE / 2], [cx - SIDE / 2, cy - SIDE / 2]), r: line([cx + SIDE / 2, cy + SIDE / 2], [cx + SIDE / 2, cy - SIDE / 2]) };
			out.push({ l: p(q.uv.l, sq.l).map(at), r: p(q.uv.r, sq.r).map(at), n: [0, 0, 1] });
			return;
		}
		const a = q.at === 'end' ? up.l[K] : up.r[q.at[0]], b = q.at === 'end' ? up.r[K] : up.r[q.at[1]];
		const U: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...U) || 1;
		const away = cross([U[0] / L, U[1] / L, U[2] / L], up.n), turn = (f * q.fold * Math.PI) / 180;
		const V = add([0, 0, 0], away, Math.cos(turn), up.n, Math.sin(turn));
		const n = add([0, 0, 0], up.n, Math.cos(turn), away, -Math.sin(turn));
		const at = (v: Pt) => add(a, U, v[0], V, v[1]);
		out.push({ l: p(q.flat.l, q.box.l).map(at), r: p(q.flat.r, q.box.r).map(at), n });
	});
	return { panels: out, shut: sum };
}

const VERTEX = `attribute vec3 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p,1.);}`;
// The two gradients of the mark, then the light on the panel.
const FRAGMENT = `precision mediump float;varying vec2 v;uniform vec4 tint;uniform float crease;
void main(){vec2 a=vec2(299.138,44.375),d=vec2(-257.,303.975);
vec3 light=vec3(.204,.655,.675),deep=vec3(.075,.451,.584),ink=vec3(.024,.141,.184);
vec3 c=mix(light,deep,clamp(dot(v-a,d)/dot(d,d),0.,1.));
vec2 e=vec2(112.,42.);float s=clamp(dot(v-vec2(200.639,43.75),e)/dot(e,e),0.,1.);
c=mix(c,c*mix(deep,ink,s),s*.69*crease);
gl_FragColor=vec4(mix(c,tint.rgb,tint.a),1.);}`;

const LIGHT: V3 = [-0.42, -0.62, 0.66];

export function createFold({ canvas, flat }: { canvas: HTMLCanvasElement; flat: SVGElement | HTMLElement }) {
	const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
	if (!gl) return null; // the still mark stays
	const program = gl.createProgram()!;
	for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
		const sh = gl.createShader(kind)!;
		gl.shaderSource(sh, source);
		gl.compileShader(sh);
		gl.attachShader(program, sh);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
	gl.useProgram(program);
	const tint = gl.getUniformLocation(program, 'tint'), crease = gl.getUniformLocation(program, 'crease');
	const data = new Float32Array(PANELS.length * (K + 1) * 2 * 5);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
	for (const [name, size, offset] of [['p', 3, 0], ['uv', 2, 12]] as const) {
		const at = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(at);
		gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, offset);
	}
	gl.enable(gl.DEPTH_TEST);
	gl.depthFunc(gl.LEQUAL);

	let W = 0, H = 0, x0 = 0, y0 = 0, s = 0;
	let t = FOLDED, last = 0, raf = 0, running = false; // it arrives as a box

	function measure() {
		const a = canvas.getBoundingClientRect(), b = flat.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
		W = a.width;
		H = a.height;
		s = Math.min(b.width / 347, b.height / 467);
		x0 = (b.left + b.right) / 2 - a.left - 173.5 * s;
		y0 = (b.top + b.bottom) / 2 - a.top - 233.5 * s;
		canvas.width = Math.round(W * d);
		canvas.height = Math.round(H * d);
		gl!.viewport(0, 0, canvas.width, canvas.height);
	}

	function draw() {
		if (!(s > 0)) return;
		const still = t < REST || t > LOOP - 0.02;
		flat.style.opacity = still ? '1' : '0';
		canvas.style.opacity = still ? '0' : '1';
		if (still) return;
		const { panels, shut } = pose(t);
		// Turn once around while folded, seen a little from above.
		const yaw = 2 * Math.PI * smooth((t - REST - 0.35) / (LOOP - REST - 1.55)), pitch = 0.5 * smooth(shut);
		const centre: V3 = [0, 0, 0];
		panels.slice(0, 6).forEach((q) => [q.l[0], q.l[K], q.r[0], q.r[K], q.l[K / 2], q.r[K / 2]].forEach((p) => p.forEach((v, k) => (centre[k] += v / 36))));
		// The box itself is measured from its corners, so it turns about its own middle.
		const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9];
		panels.slice(0, 6).forEach((q) => [...q.l, ...q.r].forEach((p) => p.forEach((v, k) => ((lo[k] = Math.min(lo[k], v)), (hi[k] = Math.max(hi[k], v))))));
		centre.forEach((v, k) => (centre[k] = lerp(v, (lo[k] + hi[k]) / 2, shut)));
		const home: V3 = [lerp(centre[0], MID[0], shut), lerp(centre[1], MID[1], shut), lerp(centre[2], 0, shut)];
		const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
		const spin = ([x, y, z]: V3): V3 => {
			const X = x * cy + z * sy, Z = z * cy - x * sy;
			return [X, y * cp + Z * sp, Z * cp - y * sp];
		};
		let o = 0;
		const put = (p: V3, uv: Pt) => {
			const q = spin([p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]]).map((v, k) => v + home[k]) as V3;
			const m = CAMERA / (CAMERA - q[2]);
			data[o++] = ((x0 + (MID[0] + (q[0] - MID[0]) * m) * s) / W) * 2 - 1;
			data[o++] = 1 - ((y0 + (MID[1] + (q[1] - MID[1]) * m) * s) / H) * 2;
			data[o++] = -q[2] / 800;
			data[o++] = uv[0];
			data[o++] = uv[1];
		};
		panels.forEach((q, i) => {
			for (let k = 0; k <= K; k++) {
				put(q.l[k], PANELS[i].uv.l[k]);
				put(q.r[k], PANELS[i].uv.r[k]);
			}
		});
		gl!.clearColor(0, 0, 0, 0);
		gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
		gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, data);
		panels.forEach((q, i) => {
			const n = spin(q.n);
			const dot = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2], flatDot = LIGHT[2];
			// flat on, the panel keeps the exact colours of the mark
			if (n[2] < 0) gl!.uniform4f(tint, 0.024, 0.141, 0.184, 0.66 - 0.25 * Math.max(0, -dot));
			else if (dot > flatDot) gl!.uniform4f(tint, 0.79, 0.94, 0.94, Math.min(0.3, (dot - flatDot) * 0.9));
			else gl!.uniform4f(tint, 0.024, 0.141, 0.184, Math.min(0.62, (flatDot - dot) * 0.62));
			gl!.uniform1f(crease, i === 2 ? 1 - smooth(clamp(folded(PANELS[2], t)) * 1.6) : 0);
			gl!.drawArrays(gl!.TRIANGLE_STRIP, i * (K + 1) * 2, (K + 1) * 2);
		});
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
			gl.getExtension('WEBGL_lose_context')?.loseContext();
		}
	};
}
