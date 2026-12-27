<script lang="ts">
	import { clamp, ease } from './logo';
	import { calm, play, whenSeen } from './play';

	/**
	 * One piece of work followed through a process, with a mark at every equal moment. The marks stand wide apart
	 * where work flows and crowd together where it sticks. An illustration of the idea, not of anyone's project.
	 */
	const PATH = 'M0 95H214C262 95 330 60 318 38C306 16 262 40 270 84C278 128 330 152 334 122C338 92 236 72 238 112C240 146 318 95 366 95H480';
	const MOMENTS = 24;
	const RUN = 2700; // ms
	const FOUND = 13;

	/** Share of the way covered after a share of the time. */
	const covered = (t: number) =>
		t < 0.35 ? 0.597 * (t / 0.35) : t < 0.75 ? 0.597 + 0.106 * ((t - 0.35) / 0.4) : 0.703 + 0.297 * ((t - 0.75) / 0.25);

	let box: HTMLElement;
	let line: SVGPathElement;
	let moment = $state(MOMENTS);
	let ready = $state(false);
	let marks = $state.raw<string[]>([]);
	let spot = $state.raw({ x: 480, y: 95 });
	let stop = () => {};

	const word = $derived(
		moment >= MOMENTS ? 'finished' : moment > 18 ? 'moving again' : moment > 8.4 ? 'stuck' : 'moving'
	);
	const found = $derived(ease(clamp((moment - FOUND) / 2)));

	function to(v: number) {
		moment = v;
		spot = line.getPointAtLength(covered(v / MOMENTS) * line.getTotalLength());
	}

	$effect(() => {
		const L = line.getTotalLength();
		marks = Array.from({ length: MOMENTS - 1 }, (_, i) => {
			const d = covered((i + 1) / MOMENTS) * L, p = line.getPointAtLength(d), a = line.getPointAtLength(d - 1), b = line.getPointAtLength(d + 1);
			const n = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = (-(b.y - a.y) / n) * 7, v = ((b.x - a.x) / n) * 7;
			return `M${p.x - u} ${p.y - v}L${p.x + u} ${p.y + v}`;
		});
		ready = true;
		if (calm()) return;
		to(0);
		const unwatch = whenSeen(box, () => {
			// Beside the other drawing it waits its turn, so only one of them moves at a time.
			const wait = innerWidth > 960 ? 2100 : 0;
			stop = play(-wait, RUN, (ms) => to((Math.max(0, ms) / RUN) * MOMENTS));
		});
		return () => {
			unwatch();
			stop();
		};
	});

	function key(e: KeyboardEvent) {
		const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
		if (!by) return;
		e.preventDefault();
		stop();
		to(Math.min(MOMENTS, Math.max(0, Math.round(moment) + by)));
	}
</script>

<div class="stuck" bind:this={box}>
	<svg viewBox="0 0 480 190" role="img" aria-label="A process drawn as one line, with the place it gets stuck marked.">
		<g class="rule"><path d="M0 95H480M60 25V150M150 25V150M420 25V150" /></g>
		<path class="line" d={PATH} bind:this={line} />
		<g class="marks">
			{#each marks as d, i (i)}
				{#if i + 1 <= moment}<path {d} />{/if}
			{/each}
		</g>
		<circle class="found" cx="290" cy="93" r={9 * found} />
		<text x="290" y="16" text-anchor="middle" opacity={found}>stuck here</text>
		{#if ready && moment < MOMENTS}<circle class="work" cx={spot.x} cy={spot.y} r="6.5" />{/if}
	</svg>
	<input
		type="range"
		min="0"
		max={MOMENTS}
		step="0.05"
		value={moment}
		hidden={!ready}
		aria-label="Follow the work through the process"
		aria-valuetext={word}
		onpointerdown={() => stop()}
		oninput={(e) => {
			stop();
			to(+e.currentTarget.value);
		}}
		onkeydown={key}
	/>
</div>

<style>
	.stuck {
		position: relative;
		max-width: 480px;
		aspect-ratio: 480 / 190;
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
	.line {
		stroke: var(--fold-teal);
		stroke-width: 2.5;
	}
	.marks {
		stroke: var(--fold-ink);
		stroke-width: 1.75;
	}
	.found {
		fill: var(--fold-pink-deep);
		stroke: var(--paper);
		stroke-width: 3;
	}
	.work {
		fill: var(--fold-ink);
		stroke: var(--paper);
		stroke-width: 2;
	}
	text {
		font: 500 18px var(--font-body);
		fill: var(--fold-pink-deep);
	}
	input {
		position: absolute;
		left: 0;
		bottom: -14px;
		width: 100%;
		height: 44px;
		margin: 0;
		appearance: none;
		background: linear-gradient(var(--fold-teal), var(--fold-teal)) center / 100% 1px no-repeat;
		cursor: grab;
		touch-action: pan-y;
	}
	input[hidden] {
		display: none;
	}
	input:active {
		cursor: grabbing;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 18px;
		height: 18px;
		background: var(--fold-teal);
		border: 0;
		border-radius: 0;
	}
	input::-moz-range-thumb {
		width: 18px;
		height: 18px;
		background: var(--fold-teal);
		border: 0;
		border-radius: 0;
	}
	input:hover::-webkit-slider-thumb {
		background: var(--fold-ink);
	}
	input:hover::-moz-range-thumb {
		background: var(--fold-ink);
	}
</style>
