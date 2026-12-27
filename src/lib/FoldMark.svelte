<script lang="ts">
	import LogoMark from './LogoMark.svelte';

	/** The mark folding into a box and opening again, for as long as it is on screen. Pressing it holds it still. */
	let box: HTMLElement;
	let canvas: HTMLCanvasElement;
	let held = $state(false);
	let near = $state(false);
	let seen = $state(false);
	let fold = $state.raw<{ run(on: boolean): void; destroy(): void } | null>(null);

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const approaching = new IntersectionObserver(([e]) => (near ||= e.isIntersecting), { rootMargin: '100%' });
		const visible = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.25 });
		approaching.observe(box);
		visible.observe(box);
		return () => {
			approaching.disconnect();
			visible.disconnect();
		};
	});
	$effect(() => {
		if (!near) return;
		let gone = false, made: typeof fold = null;
		import('./fold').then(({ createFold }) => {
			if (!gone) fold = made = createFold({ canvas, flat: box.querySelector('svg')! });
		});
		return () => {
			gone = true;
			made?.destroy();
		};
	});
	$effect(() => fold?.run(seen && !held));
</script>

<button
	type="button"
	class="fold-mark"
	bind:this={box}
	onclick={() => (held = !held)}
	disabled={!fold}
	aria-pressed={held}
	aria-label="Hold the logo animation still"
	title={!fold ? undefined : held ? 'Play' : 'Pause'}
>
	<span><LogoMark id="foot-large" /></span>
	<canvas bind:this={canvas}></canvas>
</button>

<style>
	.fold-mark {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
	}
	.fold-mark:disabled {
		cursor: default;
	}
	span,
	span :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	span {
		padding: 5% 0;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
