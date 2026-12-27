<script lang="ts">
	import { BODY, SHADE, clamp, ease, type Pt } from './logo';

	/** The mark as a technical drawing. `progress` runs 0 to 4: ruled, outlined, filled, finished. */
	let { progress = 4 }: { progress?: number } = $props();

	// edge to extend, then how far past each end
	const EDGES: [Pt, Pt, number, number][] = [
		[[0, 76.25], [177.5, 0], 900, 60],
		[[177.5, 0], [347, 68], 60, 40],
		[[126.26, 166.25], [285, 97.5], 900, 110],
		[[177.5, 202.5], [330, 140.6], 900, 50],
		[[177.5, 248.75], [314.4, 195], 900, 70],
		[[177.5, 311.25], [297, 261.25], 900, 80],
		[[0, 76], [0, 282], 100, 230],
		[[44.4, 108], [44.4, 275], 40, 60],
		[[126.26, 166], [126.26, 366], 40, 150],
		[[177.5, 0], [177.5, 467], 30, 60],
		[[347, 68], [347, 110], 60, 60]
	];
	const guides = EDGES.map(([p, q, a, b]) => {
		const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
		return `M${p[0] - u[0] * a} ${p[1] - u[1] * a}L${q[0] + u[0] * b} ${q[1] + u[1] * b}`;
	});
	const corners: Pt[] = [
		[177.5, 0], [0, 76.25], [347, 68], [285, 97.5], [126.26, 166.25], [177.5, 202.5], [177.5, 248.75], [314.4, 195],
		[177.5, 311.25], [126.26, 366.25], [177.26, 466.9], [44.4, 108.75], [44.4, 275], [0, 282.5], [177.5, 54.4]
	];
	const outline = BODY.match(/M[^M]+/g)!;
	const span = (a: number, b: number) => clamp((progress - a) / (b - a));
</script>

<svg viewBox="-12 -12 371 491" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
	<defs>
		<linearGradient id="draft-a" x1="299.138" y1="44.375" x2="42.1382" y2="348.375" gradientUnits="userSpaceOnUse">
			<stop stop-color="#34A7AC" /><stop offset="1" stop-color="#137395" />
		</linearGradient>
		<linearGradient id="draft-b" x1="200.639" y1="43.75" x2="312.639" y2="85.75" gradientUnits="userSpaceOnUse">
			<stop stop-color="#137395" stop-opacity="0" /><stop offset="1" stop-color="#06242F" />
		</linearGradient>
		<mask id="draft-m" maskUnits="userSpaceOnUse" x="-2" y="-6" width="352" height="480">
			{#each { length: 6 } as _, i (i)}
				<rect x={-2 + i * 58.5} y={-4 + 480 * (1 - ease(span(2 + i * 0.08, 2.6 + i * 0.08)))} width="62" height="476" fill="#fff" />
			{/each}
		</mask>
	</defs>
	<g stroke="#137395" vector-effect="non-scaling-stroke" opacity={0.42 - 0.24 * span(3, 3.8)}>
		{#each guides as d, i (i)}
			<path {d} pathLength="1" stroke-dasharray="1 1" stroke-dashoffset={1.01 * (1 - ease(span(i * 0.05, 0.45 + i * 0.05)))} />
		{/each}
	</g>
	<g mask="url(#draft-m)">
		<path d={BODY} fill="url(#draft-a)" />
		<path d={SHADE} fill="url(#draft-b)" fill-opacity={0.69 * span(3.1, 3.7)} style="mix-blend-mode:multiply" />
	</g>
	<g stroke="#137395" stroke-width="2.5" opacity={1 - span(3, 3.5)}>
		{#each outline as d, i (i)}
			<path {d} pathLength="1" stroke-dasharray="1 1" stroke-dashoffset={1.01 * (1 - span(1, 1.9))} />
		{/each}
	</g>
	<g fill="#F4F2EC" stroke="#137395" stroke-width="1.5">
		{#each corners as [cx, cy], i (i)}
			<circle {cx} {cy} r={4.2 * ease(span(0.35 + i * 0.035, 0.5 + i * 0.035)) * (1 - span(3.2, 3.8))} />
		{/each}
	</g>
</svg>

<style>
	svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
</style>
