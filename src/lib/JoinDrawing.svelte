<script lang="ts">
	import { clamp, ease, lerp } from './logo';
	import { whileSeen } from './play';

	/**
	 * Three systems drawn into one line. Something is entered in one of them and the others know, over and over,
	 * each taking its turn. Pressing a name sends the news from there. An illustration, not anyone's project.
	 */
	let { paused = false }: { paused?: boolean } = $props();

	const NAMES = ['Orders', 'Stock', 'Invoices'];
	const ROWS = [35, 95, 155];
	const JOINED = [89, 95, 101];
	const BEND = 900; // ms, the first time only
	const TURN = 2600; // one round of news

	let box: HTMLElement;
	let bent = $state(BEND);
	let ms = $state(TURN); // into this round; finished without JavaScript or with reduced motion
	let from = $state(0);
	let ready = $state(false);

	const span = (a: number, b: number) => clamp((ms - a) / (b - a));
	const bend = $derived(1 - (1 - clamp(bent / 700)) ** 3);
	const node = $derived(ease(clamp((bent - 500) / 300)) * (1 + 0.35 * Math.sin(Math.PI * span(680, 960))));
	const going = $derived(span(0, 720));
	const back = $derived(span(820, 1540));

	const wire = (i: number, b = 1, end = 'H470') => {
		const y = lerp(ROWS[i], JOINED[i], b);
		return `M96 ${ROWS[i]}H210C275 ${ROWS[i]} 265 ${y} 330 ${y}${end}`;
	};
	const DASH = 9;
	const at = (p: number) => DASH - ease(p) * (100 + DASH);

	$effect(() => {
		ready = true;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		bent = ms = 0;
		return whileSeen(box, (by) => {
			if (paused && ms >= TURN - 60) return; // a round that has begun is finished first
			if (bent < BEND) bent += by;
			else if ((ms += by) >= TURN) {
				if (paused) return void (ms = TURN);
				ms = 0;
				from = (from + 1) % 3;
			}
		});
	});

	function send(i: number) {
		bent = BEND;
		from = i;
		ms = 0;
	}
</script>

<div class="join" bind:this={box}>
	<svg viewBox="0 0 480 190" aria-hidden="true">
		<g class="rule"><path d="M0 35H480M0 95H480M0 155H480M210 5V185M330 5V185" /></g>
		<g class="line">
			{#each ROWS as _, i (i)}<path d={wire(i, bend)} />{/each}
		</g>
		<g class="news">
			{#if going > 0 && going < 1}
				<path d={wire(from, 1, '')} pathLength="100" stroke-dasharray="{DASH} 300" stroke-dashoffset={at(going)} />
			{/if}
			{#if back > 0 && back < 1}
				{#each ROWS as _, i (i)}
					{#if i !== from}
						<path d={wire(i, 1, '')} pathLength="100" stroke-dasharray="{DASH} 300" stroke-dashoffset={at(1 - back)} />
					{/if}
				{/each}
				<path d="M330 95H470" pathLength="100" stroke-dasharray="{DASH} 300" stroke-dashoffset={at(back)} />
			{/if}
		</g>
		<g class="point">
			{#each ROWS as y, i (i)}
				<circle cx="96" cy={y} r="6" class:knows={bent >= BEND && (i === from || ms >= 1500)} />
			{/each}
			<circle cx="330" cy="95" r={10 * node} />
		</g>
		<text x="405" y="72" text-anchor="middle" opacity={clamp((bent - 600) / 300)}>enter it once</text>
	</svg>
	{#each NAMES as name, i (name)}
		<button
			type="button"
			disabled={!ready}
			style:top="{(ROWS[i] / 190) * 100}%"
			aria-label="{name}: send a change from here to the others"
			onclick={() => send(i)}><span>{name}</span></button
		>
	{/each}
</div>

<style>
	.join {
		position: relative;
		max-width: 480px;
		aspect-ratio: 480 / 190;
		container-type: inline-size;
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
	.news {
		stroke: var(--fold-ink);
		stroke-width: 6;
	}
	.point {
		fill: var(--paper);
		stroke: var(--fold-teal);
		stroke-width: 2;
	}
	.point circle {
		transition: fill 0.2s ease;
	}
	.point .knows {
		fill: var(--fold-teal);
	}
	text {
		font: 500 18px var(--font-body);
		fill: var(--ink-muted);
	}
	button {
		position: absolute;
		left: 0;
		width: 19%;
		height: 31%;
		transform: translateY(-50%);
		padding: 0;
		background: none;
		border: 0;
		font: 500 max(13px, 3.6cqw) / 1 var(--font-body);
		color: var(--ink-muted);
		text-align: left;
		cursor: pointer;
	}
	button span {
		padding: 3px 0;
		background: var(--paper);
		text-decoration: underline dotted var(--fold-teal) 1.5px;
		text-underline-offset: 0.35em;
	}
	button:hover span,
	button:focus-visible span {
		color: var(--fold-teal);
		text-decoration-style: solid;
	}
	button:disabled {
		cursor: default;
	}
	button:disabled span {
		color: var(--ink-muted);
		text-decoration: none;
	}
</style>
