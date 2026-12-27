<script lang="ts">
	import LogoMark from './LogoMark.svelte';

	/** The folded packet from brand/animated, opened by hand: `progress` 0 to 1 runs through the whole unfolding. */
	let { progress = 1, wanted = false }: { progress?: number; wanted?: boolean } = $props();

	const LENGTH = 3; // seconds
	let box: HTMLElement;
	let markup = $state('');

	$effect(() => {
		if (wanted && !markup) import('../../brand/animated/dafold-unfold.svg?raw').then((m) => (markup = m.default));
	});
	$effect(() => {
		if (!markup) return;
		const svg = box.querySelector('svg')!;
		svg.pauseAnimations();
		svg.setCurrentTime(0.23 + progress * (LENGTH - 0.23)); // skip the fade-in: the packet is already there
	});
</script>

<div class="unfold" bind:this={box} aria-hidden="true">
	{#if markup}
		{@html markup}
	{:else}
		<div class="flat" class:waiting={wanted}><LogoMark id="foot-large" /></div>
	{/if}
</div>

<style>
	.unfold,
	.unfold :global(svg) {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	/* same frame as the animated file, which has a 40 unit margin */
	.flat {
		width: 100%;
		height: 100%;
		padding: 7.3% 0;
	}
	.waiting {
		visibility: hidden;
	}
</style>
