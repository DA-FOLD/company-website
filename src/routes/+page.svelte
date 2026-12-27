<script lang="ts">
	import LogoMark from '#lib/LogoMark.svelte';
	import Arrow from '#lib/Arrow.svelte';
	import DraftMark from '#lib/DraftMark.svelte';
	import UnfoldMark from '#lib/UnfoldMark.svelte';
	import { createUntangle } from '#lib/untangle.js';
	import { clamp } from '#lib/logo.js';

	let scrolled = $state(false);

	/* ---------- cover: lines flow in, draw a brain, get scrambled and pull straight into the mark ---------- */
	let cover: HTMLElement;
	let coverCopy: HTMLElement;
	let coverSpot: HTMLElement;
	let coverCanvas: HTMLCanvasElement;
	let onInk = $state(true); // the bar takes the colour of the sheet beneath it
	let drawn = $state(false);
	let untangle: ReturnType<typeof createUntangle> | undefined;

	$effect(() => {
		untangle = createUntangle({ host: cover, canvas: coverCanvas, spot: coverSpot, copy: coverCopy });
		return untangle.destroy;
	});

	const steps = [
		{
			title: 'Listen',
			text: 'A conversation about where the work gets stuck: the spreadsheet everyone is afraid to touch, the report that takes a day to build, the system that does not talk to the other one.'
		},
		{
			title: 'Map',
			text: 'We trace the process end to end with the people who do it, and write down what we find. You keep the map, whether or not we build anything.'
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
	let drafting: HTMLElement;
	let progress = $state(4); // finished without JavaScript or with reduced motion
	let reached = $derived(Math.min(steps.length, Math.floor(progress) + 1));

	/* ---------- footer: the folded mark opens as the page runs out ---------- */
	let contact: HTMLElement;
	let foot: HTMLElement;
	let footMark: HTMLElement;
	let opened = $state(1);
	let footNear = $state(false);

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
		if (innerWidth <= 960) {
			const r = drafting.getBoundingClientRect(); // stacked: drawn while it crosses the screen
			return 4 * clamp((innerHeight * 0.95 - r.top) / (innerHeight * 0.75));
		}
		const tops = [...stepList.children].map((li) => li.getBoundingClientRect().top);
		tops.push(stepList.getBoundingClientRect().bottom);
		const i = tops.findLastIndex((y) => y <= line);
		if (i < 0) return 0;
		return i >= steps.length ? 4 : i + clamp((line - tops[i]) / (tops[i + 1] - tops[i]));
	}

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const stops = [
			follow(drafted, (v) => (progress = v)),
			follow(
				() => {
					const page = foot.getBoundingClientRect(), r = footMark.getBoundingClientRect();
					footNear ||= page.top < innerHeight * 2;
					// begins with half of the mark in view, and lies flat just before the page ends
					const rest = Math.min((page.bottom - r.bottom) * 0.8, innerHeight * 0.22);
					return clamp((innerHeight - r.top - r.height * 0.5) / (r.height * 0.5 + rest));
				},
				(v) => (opened = v)
			)
		];
		return () => stops.forEach((stop) => stop());
	});

	type Status = 'idle' | 'sending' | 'sent' | 'error';
	let status: Status = $state('idle');
	let serverMessage = $state('');

	let form = $state({ name: '', email: '', projectType: '', details: '' });
	let touched = $state({ name: false, email: false, projectType: false, details: false });
	let submitted = $state(false);

	const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

	let errors = $derived({
		name: form.name.trim() ? '' : 'Tell us who to reply to.',
		email: !form.email.trim()
			? 'We need an email address to reply.'
			: EMAIL_RE.test(form.email.trim())
				? ''
				: 'That email address looks incomplete. Check it and try again.',
		projectType: form.projectType.trim() ? '' : 'A few words is enough, for example "stock and invoicing".',
		details: form.details.trim() ? '' : 'Describe what is slowing the work down, even roughly.'
	});

	const show = (k: keyof typeof touched) => (touched[k] || submitted) && errors[k];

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
					details: form.details.trim()
				})
			});
			const data = await res.json().catch(() => ({}));
			if (res.ok && data.success) {
				status = 'sent';
			} else {
				status = 'error';
				serverMessage = data.message ?? '';
			}
		} catch {
			status = 'error';
		}
	}

	function reset() {
		form = { name: '', email: '', projectType: '', details: '' };
		touched = { name: false, email: false, projectType: false, details: false };
		submitted = false;
		status = 'idle';
	}
</script>

<svelte:window
	onscroll={() => {
		scrolled = window.scrollY > 8;
		onInk = window.scrollY < cover.offsetHeight - 36 || contact.getBoundingClientRect().top < 36;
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
	<a class="btn btn-small" class:btn-on-ink={onInk} href="#contact">Book a conversation</a>
</header>

<main id="main" class="sheet">
	<!-- Panel 1: cover -->
	<section id="top" class="panel cover" aria-labelledby="cover-title" bind:this={cover}>
		<canvas class="threads" aria-hidden="true" bind:this={coverCanvas}></canvas>
		<div class="cover-copy" bind:this={coverCopy}>
			<h1 id="cover-title">Your operations, <em>unfolded.</em></h1>
			<p class="lede">
				Most mid-sized companies run on a tangle of spreadsheets, disconnected systems and steps done by
				hand. DA FØLD is a software engineering and consulting studio. We find the folds where time and
				data get lost, and build software that lays the work out flat.
			</p>
			<div class="actions">
				<a class="btn btn-on-ink" href="#contact">Book a conversation <Arrow /></a>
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
			<h2 id="what-title" class="panel-title">Two ways we help.</h2>
			<div class="offers">
				<div class="offer">
					<h3>Custom software engineering</h3>
					<p>
						We design and build software around how your business actually runs: internal tools,
						connections between the systems you already pay for, and automation for the steps people
						repeat by hand every day.
					</p>
				</div>
				<div class="offer">
					<h3>Consulting</h3>
					<p>
						Before anything is built, we look at where time and information get lost and tell you
						plainly what is worth fixing first. Sometimes the answer is not new software, and we will
						say so.
					</p>
				</div>
			</div>
		</div>
	</section>

	<!-- Panel 3 -->
	<section id="how-we-work" class="panel" aria-labelledby="how-title">
		<div class="grid">
			<div class="drafting">
				<h2 id="how-title">How a project unfolds.</h2>
				<div class="drawing" bind:this={drafting}><DraftMark {progress} /></div>
			</div>
			<ol class="steps" bind:this={stepList}>
				{#each steps as step, i (step.title)}
					<li class:reached={i < reached}>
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

	<!-- Panel 4 -->
	<section id="who" class="panel fold" aria-labelledby="who-title">
		<div class="grid">
			<h2 id="who-title" class="panel-title">Small, on purpose.</h2>
			<div class="who-copy">
				<p class="statement">
					You work directly with the engineers who write the code. There are no account managers in
					between.
				</p>
				<p>
					DA FØLD was founded by software engineers with formal training in software engineering
					(BSc). We are a young studio and take on a small number of projects at a time, so each one
					has the founders' full attention.
				</p>
			</div>
		</div>
	</section>

	<!-- Panel 5: the back of the sheet -->
	<section id="contact" bind:this={contact} class="panel fold back" aria-labelledby="contact-title">
		<div class="grid">
			<div class="contact-intro">
				<h2 id="contact-title" class="panel-title">Tell us where it's tangled.</h2>
				<p>
					A first conversation costs nothing and commits you to nothing. Describe the problem in your
					own words, and one of the founders will reply personally.
				</p>
			</div>

			<div class="contact-form" aria-live="polite">
				{#if status === 'sent'}
					<div class="sent">
						<h3>Thank you. Your message is with us.</h3>
						<p>We will reply to {form.email.trim()} as soon as we have read it properly.</p>
						<button type="button" class="text-link on-ink" onclick={reset}>Send another message</button>
					</div>
				{:else}
					<form onsubmit={submit} novalidate>
						<div class="row">
							<div class="field" class:invalid={show('name')}>
								<label for="f-name">Your name</label>
								<input
									id="f-name"
									name="name"
									autocomplete="name"
									bind:value={form.name}
									onblur={() => (touched.name = true)}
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
									onblur={() => (touched.email = true)}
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
								onblur={() => (touched.projectType = true)}
								aria-invalid={show('projectType') ? 'true' : undefined}
								aria-describedby={show('projectType') ? 'e-projectType' : undefined}
							/>
							{#if show('projectType')}<p class="err" id="e-projectType">{errors.projectType}</p>{/if}
						</div>
						<div class="field" class:invalid={show('details')}>
							<label for="f-details">Tell us more</label>
							<textarea
								id="f-details"
								name="details"
								rows="4"
								bind:value={form.details}
								onblur={() => (touched.details = true)}
								aria-invalid={show('details') ? 'true' : undefined}
								aria-describedby={show('details') ? 'e-details' : undefined}
							></textarea>
							{#if show('details')}<p class="err" id="e-details">{errors.details}</p>{/if}
						</div>

						{#if status === 'error'}
							<p class="form-error" role="alert">
								{serverMessage || 'The message could not be sent.'} Please try again in a moment. Nothing
								you typed has been lost.
							</p>
						{/if}

						<button class="btn btn-on-ink" type="submit" disabled={status === 'sending'}>
							{status === 'sending' ? 'Sending…' : 'Send message'}
							{#if status !== 'sending'}<Arrow />{/if}
						</button>
					</form>
				{/if}
			</div>
		</div>
	</section>
</main>

<footer class="foot" bind:this={foot}>
	<div class="foot-mark" bind:this={footMark}><UnfoldMark progress={opened} wanted={footNear} /></div>
	<div class="foot-copy">
		<p class="sign-off">Your operations, <em>unfolded.</em></p>
		<ul>
			<li><a href="#what-we-do">What we do</a></li>
			<li><a href="#how-we-work">How we work</a></li>
			<li><a href="#who">Who we are</a></li>
			<li><a href="#contact">Book a conversation</a></li>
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
		padding: 0 clamp(16px, 4vw, 48px);
		background: var(--paper);
		border-bottom: 1px solid transparent;
		transition:
			border-color 0.3s ease,
			background-color 0.3s ease,
			color 0.3s ease;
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
		height: calc(100svh - 72px);
		min-height: 600px;
		max-height: 940px;
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: clamp(16px, 2.5vw, 40px);
		padding: 12px clamp(16px, 6vw, 96px) 124px;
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
		color: var(--fold-teal-light);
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
	.offers {
		grid-column: 6 / span 7;
		display: grid;
		gap: var(--space-xl);
	}
	.offer + .offer {
		padding-top: var(--space-xl);
		border-top: 1px solid var(--crease);
	}
	.offer h3,
	.steps h3 {
		font-size: clamp(1.625rem, 1vw + 1.25rem, 2.125rem);
		line-height: 1.15;
		margin-bottom: var(--space-sm);
	}
	.offer p,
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
			min-height: 38vh;
		}
		.steps li:last-child {
			min-height: 56vh;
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

	/* ---------- who ---------- */
	.who-copy {
		grid-column: 6 / span 7;
		display: grid;
		gap: var(--space-lg);
	}
	.who-copy .statement {
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 1.5vw + 1.25rem, 2.5rem);
		line-height: 1.15;
		color: var(--fold-ink);
		max-width: 26ch;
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
		border-bottom: 1px solid var(--ink-line);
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
		border-bottom-color: var(--ink-line-hover);
	}
	.field input:focus,
	.field textarea:focus {
		outline: none;
		border-bottom: 2px solid var(--fold-teal-light);
		padding-bottom: 9px;
	}
	.field.invalid input,
	.field.invalid textarea {
		border-bottom-color: var(--ink-error);
	}
	.err,
	.form-error {
		margin-top: 8px;
		font-size: 0.9rem;
		color: var(--ink-error);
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
		min-height: min(100svh, 900px);
		padding: var(--space-xl) clamp(16px, 6vw, 96px) var(--space-lg);
		background: var(--fold-ink);
		color: var(--ink-foot-text);
		font-size: 0.875rem;
		border-top: 1px solid var(--ink-foot-line);
		overflow: clip;
	}
	.foot-mark {
		height: min(68svh, 620px);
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
		color: var(--fold-teal-light);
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
				animation-range: entry 0% entry 85%;
			}
			.fold::before {
				animation: crease-shade linear both;
				animation-timeline: view();
				animation-range: entry 0% entry 85%;
			}
		}
	}
	@keyframes unfold {
		from {
			transform: perspective(1800px) rotateX(-58deg);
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
		.offers,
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
		.cover {
			height: auto;
			max-height: none;
			row-gap: var(--space-lg);
			padding-top: var(--space-lg);
		}
		.cover-mark {
			height: min(96vw, 440px);
		}
		.drawing {
			height: min(100vw, 420px);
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
		.cover .btn {
			order: 2;
			margin-top: 20px;
		}
		.cover-mark {
			order: 3;
			margin-top: 16px;
			height: clamp(264px, 100svh - 338px, 400px);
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
		.bar .btn-small {
			margin-left: auto;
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
			height: min(110vw, 460px);
		}
	}
	@media (max-width: 400px) {
		.brand-word {
			display: none;
		}
	}
</style>
