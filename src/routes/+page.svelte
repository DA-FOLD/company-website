<script lang="ts">
	import { tick } from 'svelte';
	import LogoMark from '#lib/LogoMark.svelte';
	import Arrow from '#lib/Arrow.svelte';
	import DraftMark from '#lib/DraftMark.svelte';
	import JoinDrawing from '#lib/JoinDrawing.svelte';
	import StuckDrawing from '#lib/StuckDrawing.svelte';
	import ExampleMap from '#lib/ExampleMap.svelte';
	import FoldMark from '#lib/FoldMark.svelte';
	import { createUntangle } from '#lib/untangle.js';
	import { createStrands } from '#lib/strands.js';
	import { clamp } from '#lib/logo.js';

	let scrolled = $state(false);
	let held = $state(false); // the two drawings of what we do

	/* ---------- cover: lines flow in, draw a brain, get scrambled and pull straight into the mark ---------- */
	let cover: HTMLElement;
	let coverCopy: HTMLElement;
	let coverSpot: HTMLElement;
	let coverCanvas: HTMLCanvasElement;
	let cta: HTMLElement;
	let asked = $state(false); // the cover's button has left the screen
	let onInk = $state(true); // the bar takes the colour of the sheet beneath it
	let drawn = $state(false);
	let untangle: ReturnType<typeof createUntangle> | undefined;

	$effect(() => {
		untangle = createUntangle({ host: cover, canvas: coverCanvas, spot: coverSpot, copy: coverCopy });
		return untangle.destroy;
	});
	$effect(() => createStrands([...document.querySelectorAll<HTMLElement>('.panel')]));

	const steps = [
		{
			title: 'Listen',
			text: 'A conversation about where the work gets stuck: the spreadsheet everyone is afraid to touch, the report that takes a day to build, the system that does not talk to the other one.'
		},
		{
			title: 'Map',
			text: 'We trace the process end to end with the people who do it, then show you what to fix first, and why.'
		},
		{
			title: 'Build',
			text: 'In small, working pieces you can use and react to early, so the software bends to how your business runs, not the other way round.'
		},
		{
			title: 'Hand over',
			text: 'Documented and explained, so your team owns what we make and is never locked in.'
		}
	];

	/* ---------- how we work: the mark is drafted as the steps go by ---------- */
	let stepList: HTMLElement;
	let progress = $state(4); // finished without JavaScript or with reduced motion
	let reached = $state(5); // past the last step: none is marked as being read

	let who: HTMLElement;
	let contact: HTMLElement;

	/** Follow `target` with a little inertia whenever the page moves. */
	function follow(target: () => number, set: (v: number) => void) {
		let raf = 0, now = NaN;
		const tick = () => {
			raf = 0;
			const to = target();
			now = Number.isNaN(now) ? to : now + (to - now) * 0.16;
			if (Math.abs(to - now) < 0.002) now = to;
			set(now);
			if (now !== to) raf = requestAnimationFrame(tick);
		};
		const kick = () => (raf ||= requestAnimationFrame(tick));
		kick();
		addEventListener('scroll', kick, { passive: true });
		addEventListener('resize', kick);
		return () => {
			cancelAnimationFrame(raf);
			removeEventListener('scroll', kick);
			removeEventListener('resize', kick);
		};
	}

	function drafted() {
		const line = innerHeight * 0.62;
		const tops = [...stepList.children].map((li) => li.getBoundingClientRect().top);
		if (innerWidth <= 960) tops[0] -= innerHeight * 0.35; // stacked: ruled before the first step is read
		else {
			// The bar's links land here: the first step is still the one being read, and the next two make up for it.
			const lands = tops[1] - document.getElementById('how-we-work')!.getBoundingClientRect().top + 72;
			const late = Math.max(0, line + 56 - lands);
			tops[1] += late;
			tops[2] += late / 2;
		}
		tops.push(stepList.getBoundingClientRect().bottom - innerHeight * 0.2); // finished while the drawing is still pinned
		const i = tops.findLastIndex((y) => y <= line);
		if (i < 0) return 0;
		return i >= steps.length ? 4 : i + clamp((line - tops[i]) / (tops[i + 1] - tops[i]));
	}

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return follow(drafted, (v) => {
			progress = v;
			reached = Math.min(steps.length, Math.floor(v) + 1);
		});
	});

	// Only what the rest of the page already promises.
	const questions = [
		{
			ask: 'Will it disrupt the work?',
			answer: 'We build in small, working pieces that your team can use and react to early. The software bends to how you run, not the other way round.'
		},
		{
			ask: 'Will we be locked in?',
			answer: 'No. What we make is documented and explained, so your team owns it.'
		},
		{
			ask: 'What if we don’t need software?',
			answer: 'Then we will say so, and tell you what we would do instead.'
		}
	];

	type Status = 'idle' | 'sending' | 'sent' | 'error';
	let status: Status = $state('idle');
	let serverMessage = $state('');
	let thanks = $state<HTMLElement>();

	let form = $state({ name: '', email: '', projectType: '', details: '', website: '' });
	let checked = $state(false); // an address was typed and left: only then can it be wrong before sending
	let submitted = $state(false);

	const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

	let errors = $derived({
		name: form.name.trim() ? '' : 'Tell us who to reply to.',
		email: !form.email.trim()
			? 'We need an email address to reply.'
			: EMAIL_RE.test(form.email.trim())
				? ''
				: 'That email address looks incomplete. Check it and try again.',
		projectType: form.projectType.trim() ? '' : 'A few words is enough, for example “stock and invoicing”.'
	});

	const show = (k: keyof typeof errors) => (submitted || (k === 'email' && checked && form.email.trim())) && errors[k];

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		submitted = true;
		if (Object.values(errors).some(Boolean)) {
			const first = (Object.keys(errors) as (keyof typeof errors)[]).find((k) => errors[k]);
			document.getElementById(`f-${first}`)?.focus();
			return;
		}
		status = 'sending';
		serverMessage = '';
		try {
			const res = await fetch('/api/send-message', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: form.name.trim(),
					email: form.email.trim(),
					projectType: form.projectType.trim(),
					details: form.details.trim(),
					website: form.website
				})
			});
			const data = await res.json().catch(() => ({}));
			if (res.ok && data.success) {
				status = 'sent';
				// The form is gone, so the page got shorter: bring the answer to the reader.
				await tick();
				thanks?.focus({ preventScroll: true });
				thanks?.scrollIntoView({ block: 'center' });
			} else {
				status = 'error';
				serverMessage = data.message ?? '';
			}
		} catch {
			status = 'error';
		}
	}

	function reset() {
		form = { name: '', email: '', projectType: '', details: '', website: '' };
		checked = false;
		submitted = false;
		status = 'idle';
	}
</script>

<svelte:head>
	<title>DA FØLD | Software engineering & consulting</title>
	<meta
		name="description"
		content="DA FØLD is a software engineering and consulting studio for mid-sized companies. We find where your operations get tangled and build software that puts them straight."
	/>
	<meta property="og:title" content="DA FØLD | Software engineering & consulting" />
	<meta
		property="og:description"
		content="Custom software and honest consulting for mid-sized companies."
	/>
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://dafold.com/" />
	<meta property="og:image" content="https://dafold.com/share.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="The DA FØLD logo beside the words: Your operations, unfolded." />
	<meta name="twitter:card" content="summary_large_image" />
	<link rel="canonical" href="https://dafold.com/" />
	<!-- "Da Fold" is how people type it -->
	{@html `<script type="application/ld+json">${JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'Organization',
		name: 'DA FØLD',
		alternateName: ['Da Fold', 'Dafold'],
		url: 'https://dafold.com/',
		logo: 'https://dafold.com/logo.png',
		description: 'Custom software engineering and consulting for mid-sized companies.'
	})}</${'script'}>`}
</svelte:head>

<svelte:window
	onscroll={() => {
		scrolled = window.scrollY > 8;
		asked = cta.getBoundingClientRect().bottom < 72;
		const w = who.getBoundingClientRect();
		onInk =
			window.scrollY < cover.offsetHeight - 36 ||
			(w.top <= 73 && w.bottom > 73) ||
			contact.getBoundingClientRect().top <= 73;
	}}
/>

<a class="skip" href="#main">Skip to content</a>

<header class="bar" class:scrolled class:on-ink={onInk}>
	<a class="brand" href="#top" aria-label="DA FØLD, back to top">
		<LogoMark id="nav-mark" class="brand-mark" />
		<span class="brand-word">DA FØLD</span>
	</a>
	<nav aria-label="Sections">
		<ul>
			<li><a href="#what-we-do">What we do</a></li>
			<li><a href="#how-we-work">How we work</a></li>
			<li><a href="#who">Who we are</a></li>
		</ul>
	</nav>
	<a class="btn btn-small" class:asked class:btn-on-ink={onInk} href="#contact">Start a conversation</a>
</header>

<main id="main" class="sheet">
	<!-- Panel 1: cover -->
	<section id="top" class="panel cover" aria-labelledby="cover-title" bind:this={cover}>
		<canvas class="threads" aria-hidden="true" bind:this={coverCanvas}></canvas>
		<div class="cover-copy" bind:this={coverCopy}>
			<h1 id="cover-title">Your operations, <em>unfolded.</em></h1>
			<p class="in-short">Custom software and consulting for mid-sized companies.</p>
			<p class="lede">
				DA FØLD is a software engineering and consulting studio for mid-sized companies that have
				outgrown their spreadsheets. We find where time and data get lost, connect the systems you
				already pay for, and automate the steps your team repeats by hand.
			</p>
			<div class="actions">
				<a class="btn btn-on-ink" href="#contact" bind:this={cta}>Start a conversation <Arrow /></a>
				<a class="text-link on-ink" href="#how-we-work">See how we work</a>
			</div>
		</div>
		<button type="button" class="cover-mark" bind:this={coverSpot} onclick={() => (drawn = untangle?.toggle() ?? false)} aria-pressed={drawn} aria-label="Show the logo as lines">
			<span class="solid"><LogoMark id="cover-mark" /></span>
		</button>
	</section>

	<!-- Panel 2 -->
	<section id="what-we-do" class="panel fold" aria-labelledby="what-title">
		<div class="grid">
			<h2 id="what-title" class="wide-title">Two ways we help.</h2>
			<div class="offers">
				<div class="offer">
					<div class="moving">
						<JoinDrawing paused={held} />
						<button type="button" class="hold" aria-label={held ? 'Play the two drawings' : 'Pause the two drawings'} onclick={() => (held = !held)}>
							<svg viewBox="0 0 12 12" aria-hidden="true"><path d={held ? 'M2 0L12 6L2 12Z' : 'M1 0H4V12H1ZM8 0H11V12H8Z'} /></svg>
							{held ? 'Play' : 'Pause'}
						</button>
					</div>
					<h3>Custom software engineering</h3>
					<p>
						We design and build software around how your business actually runs: internal tools,
						connections between the systems you already pay for, and automation for the steps people
						repeat by hand every day.
					</p>
				</div>
				<div class="offer">
					<StuckDrawing paused={held} />
					<h3>Consulting</h3>
					<p>
						Not sure you need new software? Start here. We trace where time and information get lost,
						write it down, and tell you plainly what is worth fixing first. You keep the map, whether or
						not we build anything. Sometimes the answer is not new software, and we will say so.
					</p>
					<p class="see"><a class="text-link" href="#map">See an example map</a></p>
				</div>
			</div>
		</div>
	</section>

	<!-- Panel 3 -->
	<section id="how-we-work" class="panel" aria-labelledby="how-title">
		<div class="grid">
			<div class="drafting">
				<h2 id="how-title">How a project unfolds.</h2>
				<div class="drawing"><DraftMark {progress} /></div>
			</div>
			<ol class="steps" bind:this={stepList}>
				{#each steps as step, i (step.title)}
					<li class:reached={i < reached} class:now={i === reached - 1}>
						<span class="step-n" aria-hidden="true">{i + 1}</span>
						<div>
							<h3>{step.title}</h3>
							<p>{step.text}</p>
						</div>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- Panel 4: what the second step leaves behind -->
	<section id="map" class="panel" aria-labelledby="map-title">
		<div class="grid">
			<h2 id="map-title" class="wide-title">The map you keep.</h2>
			<p class="map-lede">
				This is the kind of thing you have in your hands after the second step: how the work really runs,
				where it gets stuck, and what we would do about it, in order.
			</p>
			<div class="map-place"><ExampleMap /></div>
		</div>
	</section>

	<!-- Panel 5 -->
	<section id="who" bind:this={who} class="panel fold back" aria-labelledby="who-title">
		<div class="grid">
			<h2 id="who-title" class="who-title">Small, on purpose.</h2>
			<div class="who-copy">
				<p class="statement">
					You work directly with the engineers who write the code. There are no account managers in between.
				</p>
				<p>
					DA FØLD is a young studio, founded by software engineers. We take on a small number of projects at
					a time, so each one has the founders' full attention.
				</p>
			</div>
		</div>
	</section>

	<!-- Panel 6 -->
	<section id="questions" class="panel" aria-labelledby="questions-title">
		<div class="grid">
			<h2 id="questions-title" class="panel-title">Fair questions.</h2>
			<div class="questions">
				{#each questions as q (q.ask)}
					<div>
						<h3>{q.ask}</h3>
						<p>{q.answer}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- Panel 7: the back of the sheet -->
	<section id="contact" bind:this={contact} class="panel fold back" aria-labelledby="contact-title">
		<div class="grid">
			<div class="contact-intro">
				<h2 id="contact-title" class="panel-title">Tell us where it’s tangled.</h2>
				<p>
					Tell us what is slowing the work down. One of the founders will read it and reply personally to
					arrange a first conversation. It costs nothing and commits you to nothing.
				</p>
			</div>

			<div class="contact-form">
				{#if status === 'sent'}
					<div class="sent">
						<h3 tabindex="-1" bind:this={thanks}>Thank you. Your message is with us.</h3>
						<p>
							One of the founders will read it and reply to {form.email.trim()} to arrange a conversation.
						</p>
						<button type="button" class="text-link on-ink" onclick={reset}>Send another message</button>
					</div>
				{:else}
					<form method="post" onsubmit={submit} novalidate>
						<div class="row">
							<div class="field" class:invalid={show('name')}>
								<label for="f-name">Your name</label>
								<input
									id="f-name"
									name="name"
									autocomplete="name"
									bind:value={form.name}
									aria-invalid={show('name') ? 'true' : undefined}
									aria-describedby={show('name') ? 'e-name' : undefined}
								/>
								{#if show('name')}<p class="err" id="e-name">{errors.name}</p>{/if}
							</div>
							<div class="field" class:invalid={show('email')}>
								<label for="f-email">Work email</label>
								<input
									id="f-email"
									name="email"
									type="email"
									autocomplete="email"
									bind:value={form.email}
									onblur={() => (checked = !!form.email.trim())}
									aria-invalid={show('email') ? 'true' : undefined}
									aria-describedby={show('email') ? 'e-email' : undefined}
								/>
								{#if show('email')}<p class="err" id="e-email">{errors.email}</p>{/if}
							</div>
						</div>
						<div class="field" class:invalid={show('projectType')}>
							<label for="f-projectType">What needs untangling?</label>
							<input
								id="f-projectType"
								name="projectType"
								placeholder="e.g. stock, invoicing, reporting"
								bind:value={form.projectType}
								aria-invalid={show('projectType') ? 'true' : undefined}
								aria-describedby={show('projectType') ? 'e-projectType' : undefined}
							/>
							{#if show('projectType')}<p class="err" id="e-projectType">{errors.projectType}</p>{/if}
						</div>
						<div class="field">
							<label for="f-details">Tell us more (optional)</label>
							<textarea id="f-details" name="details" rows="3" bind:value={form.details}></textarea>
						</div>
						<!-- Left empty by people, filled in by bots -->
						<div class="trap" aria-hidden="true">
							<label for="f-website">Leave this empty</label>
							<input id="f-website" name="website" tabindex="-1" autocomplete="off" bind:value={form.website} />
						</div>

						{#if status === 'error'}
							<p class="form-error" role="alert">
								{serverMessage || 'The message could not be sent.'} Please try again in a moment. Nothing
								you typed has been lost.
							</p>
						{/if}

						<button class="btn btn-on-ink" type="submit" disabled={status === 'sending'}>
							{status === 'sending' ? 'Sending…' : 'Start a conversation'}
							{#if status !== 'sending'}<Arrow />{/if}
						</button>
					</form>
				{/if}
			</div>
		</div>
	</section>
</main>

<footer class="foot">
	<div class="foot-mark"><FoldMark /></div>
	<div class="foot-copy">
		<p class="sign-off">Your operations, <em>unfolded.</em></p>
		<ul>
			<li><a href="#what-we-do">What we do</a></li>
			<li><a href="#how-we-work">How we work</a></li>
			<li><a href="#who">Who we are</a></li>
			<li><a href="#contact">Start a conversation</a></li>
		</ul>
	</div>
	<div class="foot-line">
		<p>DA FØLD · Software engineering &amp; consulting</p>
		<p>© {new Date().getFullYear()} DA FØLD</p>
	</div>
</footer>

<style>
	/* ---------- bar ---------- */
	.skip {
		position: absolute;
		left: 16px;
		top: -100px;
		z-index: 100;
		background: var(--fold-ink);
		color: var(--paper);
		padding: 10px 14px;
	}
	.skip:focus {
		top: 12px;
	}

	.bar {
		position: sticky;
		top: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		gap: var(--space-lg);
		height: 72px;
		padding: 0 max(clamp(16px, 4vw, 48px), (100% - 1376px) / 2);
		background: var(--paper);
		border-bottom: 1px solid transparent; /* it changes sheet at once: a fade passes through grey */
	}
	.bar.scrolled {
		border-bottom-color: var(--crease);
	}
	.bar.on-ink {
		background: var(--fold-ink);
		color: var(--paper);
	}
	.bar.on-ink nav a {
		color: var(--ink-text-muted);
	}
	.bar.on-ink nav a:hover {
		color: var(--paper);
	}
	.bar.on-ink.scrolled {
		border-bottom-color: var(--ink-foot-line);
	}
	.bar.on-ink :focus-visible {
		outline-color: var(--fold-teal-light);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		text-decoration: none;
	}
	.brand :global(.brand-mark) {
		width: 22px;
		height: auto;
	}
	.brand-word {
		font-weight: 600;
		letter-spacing: 0.14em;
		font-size: 0.95rem;
	}
	.bar nav {
		margin-left: auto;
	}
	.bar ul {
		display: flex;
		gap: var(--space-lg);
		list-style: none;
	}
	.bar nav a {
		text-decoration: none;
		font-size: 0.95rem;
		color: var(--ink-muted);
	}
	.bar nav a:hover {
		color: var(--fold-ink);
		text-decoration: underline;
	}

	/* ---------- buttons & links ---------- */
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		background: var(--fold-teal);
		color: var(--paper);
		border: 0;
		border-radius: 0;
		padding: 17px 26px;
		font: 500 0.9375rem/1 var(--font-body);
		letter-spacing: 0.02em;
		text-decoration: none;
		cursor: pointer;
		transition: background-color 0.25s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.btn :global(.arrow) {
		transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.btn:hover {
		background: var(--fold-ink);
	}
	.btn:hover :global(.arrow) {
		transform: translateX(4px);
	}
	.btn-small {
		padding: 12px 18px;
		font-size: 0.875rem;
		white-space: nowrap;
	}
	.btn-on-ink {
		background: var(--fold-teal-light);
		color: var(--fold-ink);
	}
	.btn-on-ink:hover {
		background: var(--paper);
	}
	.btn:disabled {
		cursor: progress;
		opacity: 0.75;
	}
	.btn-on-ink:focus-visible {
		outline-color: var(--fold-teal-light);
	}
	.text-link {
		color: var(--fold-teal);
		font: inherit;
		font-weight: 500;
		background: none;
		border: 0;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.3em;
	}
	.text-link:hover {
		color: var(--fold-ink);
	}
	.text-link.on-ink {
		color: var(--fold-teal-light);
	}
	.text-link.on-ink:hover {
		color: var(--paper);
	}

	/* ---------- the sheet ---------- */
	.panel {
		position: relative;
		padding: var(--space-panel) clamp(16px, 6vw, 96px);
		background: var(--paper);
		border-top: 1px solid var(--crease);
		overflow: clip;
	}
	/* printer's fold marks at both ends of every crease */
	.panel::after {
		content: '';
		position: absolute;
		top: -1px;
		left: 0;
		right: 0;
		height: 14px;
		background:
			linear-gradient(var(--ink-muted), var(--ink-muted)) left 0 top 0 / 1px 14px no-repeat,
			linear-gradient(var(--ink-muted), var(--ink-muted)) right 0 top 0 / 1px 14px no-repeat;
		opacity: 0.5;
		pointer-events: none;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: clamp(16px, 2.5vw, 40px);
		row-gap: var(--space-xl);
		max-width: 1280px;
		margin: 0 auto;
	}
	.panel-title {
		grid-column: 1 / span 4;
	}
	.panel-title,
	.drafting h2 {
		font-size: clamp(2.25rem, 2.5vw + 1.25rem, 3.5rem);
		line-height: 1.04;
		letter-spacing: -0.01em;
	}

	/* ---------- cover: the back of the sheet, where the tangle is ---------- */
	.cover::after {
		display: none;
	}
	.cover {
		border-top: 0;
		background: var(--fold-ink);
		color: var(--paper);
		min-height: clamp(600px, 100svh - 72px, 940px);
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: clamp(16px, 2.5vw, 40px);
		padding: 12px max(clamp(16px, 6vw, 96px), (100% - 1280px) / 2) 124px;
	}
	.threads {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.cover-copy {
		grid-column: 1 / span 7;
		align-self: center;
		justify-self: start;
		position: relative;
		z-index: 1;
	}
	h1 {
		font-size: clamp(3rem, 5.4vw + 1rem, 6.75rem);
		line-height: 0.96;
		letter-spacing: -0.02em;
		max-width: 14ch;
	}
	h1 em {
		font-style: italic;
		color: var(--fold-green);
	}
	.in-short {
		display: none;
	}
	.lede {
		margin-top: var(--space-lg);
		max-width: 50ch;
		font-size: clamp(1.0625rem, 0.3vw + 1rem, 1.25rem);
		color: var(--ink-text-muted);
	}
	.actions {
		margin-top: var(--space-lg);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-md) var(--space-lg);
	}
	.cover :focus-visible {
		outline-color: var(--fold-teal-light);
	}
	.cover-mark {
		grid-column: 8 / -1;
		min-height: 0;
		position: relative;
		background: none;
		border: 0;
		cursor: pointer;
	}
	/* The canvas controls this opacity. If scripts never run, the mark simply appears. */
	.solid {
		position: absolute;
		inset: 0;
		display: block;
		opacity: 0;
		animation: appear 0.6s 6s both;
	}
	.solid :global(svg) {
		width: 100%;
		height: 100%;
	}
	@media (scripting: none) {
		.solid {
			opacity: 1;
			animation: none;
		}
	}
	@keyframes appear {
		to {
			opacity: 1;
		}
	}
	/* ---------- what we do ---------- */
	/* an open sheet: two pages either side of the crease */
	.wide-title {
		grid-column: 1 / -1;
		font-size: clamp(2.5rem, 5vw, 4.5rem);
		line-height: 1;
		letter-spacing: -0.015em;
	}
	.moving {
		position: relative;
		max-width: 480px;
	}
	.hold {
		position: absolute;
		right: -10px;
		bottom: -6px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 10px;
		background: none;
		border: 0;
		font: 500 0.875rem/1 var(--font-body);
		color: var(--ink-muted);
		cursor: pointer;
	}
	.hold svg {
		width: 11px;
		fill: currentColor;
	}
	.hold:hover {
		color: var(--fold-ink);
	}
	@media (prefers-reduced-motion: reduce), (scripting: none) {
		.hold {
			display: none;
		}
	}
	#what-we-do {
		padding-bottom: calc(var(--space-panel) * 0.67);
	}
	.offers {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.offer {
		padding-right: clamp(24px, 5vw, 80px);
	}
	.offer + .offer {
		padding: 0 0 0 clamp(24px, 5vw, 80px);
		border-left: 1px solid var(--crease);
	}
	.offer > :global(:first-child) {
		margin-bottom: var(--space-lg);
	}
	.offers h3 {
		font-size: clamp(1.75rem, 2.6vw, 2.5rem);
	}
	.offers p {
		font-size: 1.125rem;
	}
	.offer h3,
	.questions h3,
	.steps h3 {
		font-size: clamp(1.625rem, 1vw + 1.25rem, 2.125rem);
		line-height: 1.15;
		margin-bottom: var(--space-sm);
	}
	.offer p,
	.questions p,
	.steps p,
	.who-copy p,
	.contact-intro p {
		max-width: 62ch;
		color: var(--ink-muted);
	}

	/* ---------- how we work ---------- */
	.drafting {
		grid-column: 1 / span 4;
	}
	.drawing {
		margin-top: var(--space-lg);
		height: min(56vh, 480px);
	}
	@media (min-width: 961px) {
		.drafting {
			position: sticky;
			top: 104px;
			align-self: start;
		}
		.steps li {
			min-height: 23vh;
		}
		.steps li:last-child {
			min-height: 24vh;
		}
	}
	.steps {
		grid-column: 6 / span 7;
		list-style: none;
		display: grid;
		gap: var(--space-lg);
	}
	.steps li {
		display: grid;
		grid-template-columns: 4.5rem 1fr;
		gap: var(--space-md);
		padding-top: var(--space-lg);
		border-top: 1px solid var(--crease);
	}
	.steps li:first-child {
		border-top: 0;
		padding-top: 0;
	}
	.step-n {
		font-family: var(--font-display);
		font-size: 3.5rem;
		line-height: 0.9;
		color: var(--ink-muted);
		transition: color 0.4s ease;
		font-variant-numeric: lining-nums;
	}

	.reached .step-n {
		color: var(--fold-teal);
	}
	/* the step being read */
	.steps .now .step-n {
		color: var(--fold-green-deep);
	}

	/* ---------- the example map ---------- */
	#map {
		padding-bottom: max(156px, var(--space-panel) * 1.5); /* the strands come in under the sheet */
	}
	#map .grid {
		row-gap: var(--space-lg);
	}
	.map-lede {
		grid-column: 1 / -1;
		max-width: 62ch;
		font-size: 1.125rem;
		color: var(--ink-muted);
	}
	.map-place {
		grid-column: 1 / -1;
		margin-top: var(--space-md);
	}
	.offer .see {
		margin-top: var(--space-md);
	}

	/* ---------- who ---------- */
	.who-title {
		grid-column: 1 / span 6;
		font-size: clamp(3rem, 6.4vw, 6rem);
		line-height: 0.98;
		letter-spacing: -0.02em;
		max-width: 8ch;
	}
	.who-copy {
		grid-column: 7 / span 6;
		align-self: end;
	}
	.who-copy p {
		color: var(--ink-text-muted);
	}
	.who-copy .statement {
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 2.7vw, 2.5rem);
		line-height: 1.14;
		color: var(--paper);
		margin-bottom: var(--space-lg);
	}

	/* ---------- questions: a ledger ---------- */
	.questions {
		grid-column: 1 / -1;
	}
	.questions > div {
		display: grid;
		grid-template-columns: 5fr 7fr;
		gap: var(--space-sm) clamp(16px, 2.5vw, 40px);
		border-top: 1px solid var(--crease);
		padding: var(--space-lg) 0;
	}
	.questions > div:last-child {
		border-bottom: 1px solid var(--crease);
	}
	.questions p {
		font-size: 1.125rem;
	}

	/* ---------- back of the sheet ---------- */
	.back {
		background: var(--fold-ink);
		color: var(--paper);
		border-top-color: var(--fold-ink);
	}
	.back::after {
		background:
			linear-gradient(var(--fold-teal-light), var(--fold-teal-light)) left 0 top 0 / 1px 14px no-repeat,
			linear-gradient(var(--fold-teal-light), var(--fold-teal-light)) right 0 top 0 / 1px 14px no-repeat;
	}
	.contact-intro {
		grid-column: 1 / span 5;
	}
	.contact-intro h2 {
		font-size: clamp(2.5rem, 5vw, 4.5rem);
		line-height: 1;
	}
	.contact-intro p {
		margin-top: var(--space-md);
		color: var(--ink-text-muted);
	}
	.contact-form {
		grid-column: 7 / span 6;
	}
	form {
		display: grid;
		gap: var(--space-lg);
	}
	.row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-lg);
	}
	.field label {
		display: block;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: 0.02em;
		color: var(--ink-text-muted);
		margin-bottom: 6px;
	}
	.field input,
	.field textarea {
		width: 100%;
		background: transparent;
		border: 0;
		border-bottom: 1px solid var(--ink-line-hover);
		border-radius: 0;
		padding: 10px 0;
		color: var(--paper);
		font: inherit;
		caret-color: var(--fold-teal-light);
		resize: vertical;
		transition: border-color 0.2s ease;
	}
	.field input::placeholder {
		color: var(--ink-placeholder);
	}
	.field input:hover,
	.field textarea:hover {
		border-bottom-color: var(--ink-text-muted);
	}
	.field input:focus,
	.field textarea:focus {
		outline: none;
		border-bottom: 2px solid var(--fold-teal-light);
		padding-bottom: 9px;
	}
	.field.invalid input {
		border-bottom-color: var(--ink-error);
	}
	.err,
	.form-error {
		margin-top: 8px;
		font-size: 0.9rem;
		color: var(--ink-error);
	}
	.trap {
		position: absolute;
		left: -9999px;
	}
	.sent h3:focus {
		outline: none;
	}
	form .btn {
		justify-self: start;
	}
	.sent h3 {
		font-size: clamp(1.75rem, 1.5vw + 1.25rem, 2.5rem);
		line-height: 1.15;
		margin-bottom: var(--space-md);
	}
	.sent p {
		color: var(--ink-text-muted);
		margin-bottom: var(--space-lg);
	}
	.back ::selection {
		background: var(--fold-teal-light);
		color: var(--fold-ink);
	}

	/* ---------- footer: the cover again, mirrored ---------- */
	.foot {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		grid-template-rows: 1fr auto;
		column-gap: clamp(24px, 6vw, 96px);
		min-height: min(84svh, 760px);
		padding: var(--space-xl) max(clamp(16px, 6vw, 96px), (100% - 1280px) / 2) var(--space-lg);
		background: var(--fold-ink);
		color: var(--ink-foot-text);
		font-size: 0.875rem;
		border-top: 1px solid var(--ink-foot-line);
		margin-top: -1px; /* no sliver of paper between the two */
		position: relative;
		overflow: clip;
	}
	.foot-mark {
		height: min(54svh, 500px);
		align-self: center;
	}
	.foot-copy {
		align-self: center;
	}
	.sign-off {
		font-family: var(--font-display);
		font-size: clamp(2.5rem, 4vw + 0.75rem, 5rem);
		line-height: 1;
		letter-spacing: -0.015em;
		color: var(--paper);
	}
	.sign-off em {
		color: var(--fold-green);
		display: block;
	}
	.foot ul {
		list-style: none;
		margin-top: var(--space-lg);
		font-size: 1.0625rem;
	}
	.foot li a {
		display: inline-block;
		padding: 9px 0;
		color: var(--ink-text-muted);
		text-decoration: none;
	}
	.foot li a:hover {
		color: var(--paper);
		text-decoration: underline;
	}
	.foot :focus-visible {
		outline-color: var(--fold-teal-light);
	}
	.foot-line {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--space-sm) var(--space-lg);
		margin-top: var(--space-lg);
	}

	/* ---------- the unfold (desktop, motion allowed, supporting browsers) ---------- */
	.fold::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(to bottom, rgb(6 36 47 / 0.16), rgb(6 36 47 / 0) 50%);
		mix-blend-mode: multiply;
		opacity: 0;
		z-index: 2;
	}
	@media (min-width: 960px) and (prefers-reduced-motion: no-preference) {
		@supports (animation-timeline: view()) {
			.fold {
				transform-origin: 50% 0;
				animation: unfold linear both;
				animation-timeline: view();
				animation-range: entry 0% entry 55%;
			}
			.fold::before {
				animation: crease-shade linear both;
				animation-timeline: view();
				animation-range: entry 0% entry 55%;
			}
		}
	}
	@keyframes unfold {
		from {
			transform: perspective(1800px) rotateX(-35deg);
		}
		to {
			transform: perspective(1800px) rotateX(0deg);
		}
	}
	@keyframes crease-shade {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	/* ---------- responsive ---------- */
	@media (max-width: 960px) {
		.panel-title,
		.who-title,
		.steps,
		.who-copy,
		.contact-intro,
		.contact-form,
		.drafting,
		.cover-copy,
		.cover-mark {
			grid-column: 1 / -1;
		}
		.grid {
			row-gap: var(--space-lg);
		}
		.offers,
		.questions > div {
			grid-template-columns: 1fr;
		}
		.offers {
			gap: var(--space-lg);
		}
		.offer {
			padding: 0;
		}
		.offer + .offer {
			padding: var(--space-lg) 0 0;
			border-left: 0;
			border-top: 1px solid var(--crease);
		}
		.cover {
			height: auto;
			max-height: none;
			row-gap: var(--space-lg);
			padding-top: var(--space-lg);
		}
		.cover-mark {
			height: min(96vw, 440px);
		}
		/* the drawing stays under the bar while the steps pass beneath it */
		.drafting {
			display: contents;
		}
		.drafting h2,
		.drawing {
			grid-column: 1 / -1;
		}
		.drawing {
			margin: 0 calc(-1 * clamp(16px, 6vw, 96px));
			padding: 20px 0;
			height: clamp(150px, 30svh, 260px);
			background: var(--paper);
			border-bottom: 1px solid var(--crease);
			overflow: clip;
			z-index: 1;
		}
	}
	@media (max-width: 960px) and (prefers-reduced-motion: no-preference) {
		.drawing {
			position: sticky;
			top: 72px;
		}
		.steps li {
			min-height: 26svh;
		}
	}
	@media (max-width: 760px) {
		/* Headline, button, drawing, then the words: the drawing has to be on the first screen. */
		.cover {
			min-height: 0;
			row-gap: 0;
			padding: 16px max(16px, 6vw) var(--space-xl);
		}
		.cover-copy,
		.actions {
			display: contents;
		}
		.cover-copy > *,
		.actions > * {
			grid-column: 1 / -1;
			justify-self: start;
		}
		.cover h1 {
			order: 1;
			font-size: clamp(2.75rem, 12.4vw, 3.5rem);
		}
		.in-short {
			display: block;
			order: 1;
			margin-top: 12px;
			text-wrap: balance;
			color: var(--ink-text-muted);
		}
		.cover .btn {
			order: 2;
			margin-top: 20px;
		}
		.cover-mark {
			order: 3;
			margin-top: 16px;
			height: clamp(248px, 100svh - 402px, 400px);
		}
		.solid {
			bottom: auto;
			height: calc((100% - 24px) * 0.9); /* the lines turn underneath */
		}
		.cover .lede {
			order: 4;
			margin-top: 16px;
		}
		.cover .actions > :last-child {
			order: 5;
			margin-top: var(--space-md);
		}
		.bar nav {
			display: none;
		}
		.bar {
			gap: var(--space-md);
		}
		.brand {
			min-height: 44px;
		}
		/* the cover already has this button: the bar takes over once it is gone */
		.bar .btn-small {
			margin-left: auto;
			min-height: 44px;
			visibility: hidden;
			opacity: 0;
			transition:
				opacity 0.25s ease,
				visibility 0.25s;
		}
		.bar .btn-small.asked {
			visibility: visible;
			opacity: 1;
		}
		.cover .text-link {
			padding: 9px 0;
		}
		.row {
			grid-template-columns: 1fr;
		}
		.steps li {
			grid-template-columns: 3rem 1fr;
		}
		.step-n {
			font-size: 2.5rem;
		}
		.foot {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: none;
			row-gap: var(--space-lg);
		}
		.foot-mark {
			height: min(92vw, 400px);
		}
	}
	@media (max-width: 345px) {
		.brand-word {
			display: none;
		}
	}
</style>
