<script lang="ts">
	import { clamp, ease, lerp, type Pt } from './logo';
	import { whileSeen } from './play';

	/**
	 * Work running through a process. It crowds together where the line is knotted; then the knot opens and it runs
	 * evenly, over and over. Pressing the drawing opens or ties the knot. An illustration, not anyone's project.
	 */
	let { paused = false }: { paused?: boolean } = $props();

	const PATH = 'M0 95H214C262 95 330 60 318 38C306 16 262 40 270 84C278 128 330 152 334 122C338 92 236 72 238 112C240 146 318 95 366 95H480';
	const POINTS = 240;
	const PIECES = 11;
	const TRIP = 6200; // ms for one piece to run through
	// The story, in ms: stuck, the knot opens, it runs, the knot ties itself again.
	const OPENS = 4600, OPEN = 6000, TIES = 9600, LOOP = 11000;

	/** Share of the line covered after a share of the time: slow through the knot. */
	const crowded = (t: number) =>
		t < 0.24 ? 0.5 * (t / 0.24) : t < 0.8 ? 0.5 + 0.22 * ((t - 0.24) / 0.56) : 0.72 + 0.28 * ((t - 0.8) / 0.2);

	let box: HTMLElement;
	let line: SVGPathElement;
	let knot = $state.raw<Pt[]>([]);
	let story = $state(0);
	let trip = $state(0);

	const open = $derived(
		story < OPEN ? ease(clamp((story - OPENS) / (OPEN - OPENS))) : 1 - ease(clamp((story - TIES) / (LOOP - TIES)))
	);
	const points = $derived(knot.map(([x, y], i): Pt => [lerp(x, (480 * i) / POINTS, open), lerp(y, 95, open)]));
	const drawn = $derived(points.length ? 'M' + points.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') : PATH);
	const work = $derived(
		points.length
			? Array.from({ length: PIECES }, (_, i) => {
					const t = (trip + i / PIECES) % 1, d = lerp(crowded(t), t, open) * POINTS, k = Math.min(POINTS - 1, Math.floor(d));
					return { x: lerp(points[k][0], points[k + 1][0], d - k), y: lerp(points[k][1], points[k + 1][1], d - k), r: 5.5 * clamp(Math.min(t, 1 - t) * 40) };
				})
			: []
	);

	$effect(() => {
		const L = line.getTotalLength();
		knot = Array.from({ length: POINTS + 1 }, (_, i) => {
			const p = line.getPointAtLength((L * i) / POINTS);
			return [p.x, p.y];
		});
		return whileSeen(box, (by) => {
			if (paused) return;
			trip = (trip + by / TRIP) % 1;
			story = (story + by) % LOOP;
		});
	});

	function press() {
		const still = paused || matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (still) story = open > 0.5 ? 0 : OPEN;
		else if (story < OPENS) story = OPENS;
		else if (story >= OPEN && story < TIES) story = TIES;
	}
</script>

<button type="button" class="stuck" bind:this={box} onclick={press} aria-pressed={open > 0.5} aria-label="Open the knot in the process">
	<svg viewBox="0 0 480 190" aria-hidden="true">
		<g class="rule"><path d="M0 95H480M60 5V185M150 5V185M290 5V185M420 5V185" /></g>
		<path class="measure" d={PATH} bind:this={line} />
		<path class="line" d={drawn} />
		<g class="work">
			{#each work as p, i (i)}<circle cx={p.x} cy={p.y} r={p.r} />{/each}
		</g>
		<circle class="found" cx="290" cy="93" r={9.5 * (1 - open)} />
		<text class="stuck-word" x="290" y="182" text-anchor="middle" opacity={clamp(1 - open * 2)}>stuck here</text>
		<text class="runs" x="290" y="182" text-anchor="middle" opacity={clamp(open * 2 - 1)}>running again</text>
	</svg>
</button>

<style>
	.stuck {
		display: block;
		width: 100%;
		max-width: 480px;
		aspect-ratio: 480 / 190;
		padding: 0;
		background: none;
		border: 0;
		cursor: pointer;
	}
	svg {
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
	}
	.rule {
		stroke: var(--fold-teal);
		opacity: 0.2;
	}
	.measure {
		visibility: hidden;
	}
	.line {
		stroke: var(--fold-teal);
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.work {
		fill: var(--fold-ink);
		stroke: var(--paper);
		stroke-width: 1.5;
	}
	.found {
		fill: var(--fold-pink-deep);
		stroke: var(--paper);
		stroke-width: 3;
	}
	text {
		font: 500 18px var(--font-body);
		fill: var(--ink-muted);
	}
	.runs {
		fill: var(--fold-green-deep);
	}
	.stuck-word {
		fill: var(--fold-pink-deep);
	}
</style>
