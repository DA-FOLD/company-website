<script lang="ts">
	import { page } from '$app/state';
	import LogoMark from '#lib/LogoMark.svelte';

	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? 'Page not found' : 'Something went wrong'} | DA FØLD</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main>
	<a class="mark" href="/" aria-label="DA FØLD, home"><LogoMark id="error-mark" /></a>
	<h1>{missing ? 'Nothing on this' : 'Something got'} <em>{missing ? 'side of the sheet.' : 'tangled.'}</em></h1>
	<p>{missing ? 'The page you were looking for is not here.' : 'That is our side, not yours. Please try again in a moment.'}</p>
	<a class="home" href="/">Back to the start</a>
</main>

<style>
	main {
		min-height: 100svh;
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 24px;
		padding: 48px max(24px, 8vw);
		background: var(--fold-ink);
		color: var(--ink-text-muted);
	}
	.mark :global(svg) {
		width: 64px;
		height: auto;
	}
	h1 {
		font-size: clamp(2.75rem, 7vw, 6rem);
		line-height: 1;
		color: var(--paper);
	}
	em {
		display: block;
		color: var(--fold-green);
	}
	.home {
		padding: 17px 26px;
		background: var(--fold-teal-light);
		color: var(--fold-ink);
		font-weight: 500;
		text-decoration: none;
	}
	.home:hover {
		background: var(--paper);
	}
	:focus-visible {
		outline-color: var(--fold-teal-light);
	}
</style>
