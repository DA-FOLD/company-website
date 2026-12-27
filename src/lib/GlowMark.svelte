<script lang="ts">
	import { BODY, SHADE } from './logo';

	/** The solid mark with soft light drifting along the inside of the ribbon. */
	let { id, glow = true, paused = false }: { id: string; glow?: boolean; paused?: boolean } = $props();

	let svg: SVGSVGElement;
	let seen = $state(false);

	// The ribbon's centre line, once round: up the stem, over the fold, down the side and back.
	const ROUTE =
		'M152 420C152 340 151 230 158 192C166 176 296 124 318 96C322 72 214 32 177 27C140 34 40 74 22 98C20 150 20 220 22 279C26 324 84 372 152 420Z';
	const lights = [
		{ r: 205, colour: 'a', begin: 0 },
		{ r: 160, colour: 'b', begin: -5 },
		{ r: 185, colour: 'a', begin: -9.5 }
	];

	$effect(() => {
		const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
		io.observe(svg);
		return () => io.disconnect();
	});
	$effect(() => {
		if (glow && seen && !paused) svg.unpauseAnimations();
		else svg.pauseAnimations();
	});
</script>

<svg bind:this={svg} viewBox="0 0 347 467" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
	<defs>
		<linearGradient id="{id}-a" x1="299.138" y1="44.375" x2="42.1382" y2="348.375" gradientUnits="userSpaceOnUse">
			<stop stop-color="#34A7AC" /><stop offset="1" stop-color="#137395" />
		</linearGradient>
		<linearGradient id="{id}-b" x1="200.639" y1="43.75" x2="312.639" y2="85.75" gradientUnits="userSpaceOnUse">
			<stop stop-color="#137395" stop-opacity="0" /><stop offset="1" stop-color="#06242F" />
		</linearGradient>
		<radialGradient id="{id}-light-a">
			<stop stop-color="#74EBE2" stop-opacity=".5" />
			<stop offset=".25" stop-color="#6BE5DD" stop-opacity=".42" />
			<stop offset=".5" stop-color="#5AD6D3" stop-opacity=".22" />
			<stop offset=".75" stop-color="#46C6C8" stop-opacity=".07" />
			<stop offset="1" stop-color="#46C6C8" stop-opacity="0" />
		</radialGradient>
		<radialGradient id="{id}-light-b">
			<stop stop-color="#A2F7EE" stop-opacity=".42" />
			<stop offset=".3" stop-color="#83EDE5" stop-opacity=".32" />
			<stop offset=".6" stop-color="#5AD6D3" stop-opacity=".12" />
			<stop offset="1" stop-color="#46C6C8" stop-opacity="0" />
		</radialGradient>
		<clipPath id="{id}-clip"><path d={BODY} /></clipPath>
	</defs>
	<path d={BODY} fill="url(#{id}-a)" />
	<g class="glow" class:on={glow} clip-path="url(#{id}-clip)">
		{#each lights as l (l.begin)}
			<circle r={l.r} fill="url(#{id}-light-{l.colour})">
				<animateMotion path={ROUTE} dur="14s" begin="{l.begin}s" repeatCount="indefinite" calcMode="paced" />
			</circle>
		{/each}
	</g>
	<path d={SHADE} fill="url(#{id}-b)" fill-opacity=".69" style="mix-blend-mode:multiply" />
</svg>

<style>
	svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.glow {
		opacity: 0;
		transition: opacity 2s ease;
	}
	.glow.on {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.glow {
			display: none;
		}
	}
</style>
