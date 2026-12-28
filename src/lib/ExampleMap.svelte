<script lang="ts">
	/**
	 * What a client gets from the mapping: one process on one sheet, the stuck point, and what to do about it.
	 * It is made up, and says so on the sheet itself. Lying down on wide screens, standing up on narrow ones.
	 */
	const stops = [
		{ who: 'Sales', what: 'The order arrives by email' },
		{ who: 'Office', what: 'Someone types it into the stock sheet' },
		{ who: 'Warehouse', what: 'Stock is checked by phone', note: 'Waits if nobody picks up' },
		{ who: 'Warehouse', what: 'The goods are packed and sent' },
		{ who: 'Accounts', what: 'The same order is typed in again', note: 'Stuck here: orders pile up, and typing mistakes creep in', stuck: true },
		{ who: 'Customer', what: 'The invoice arrives, late' }
	];
	const advice = [
		{ when: 'Fix this first', what: 'Let the accounts system read the order from the stock sheet. Nobody types it twice, and the invoice can leave with the goods.' },
		{ when: 'Then this', what: 'Show the stock where the order is typed in, so nobody has to phone the warehouse.' },
		{ when: 'Leave this alone', what: 'Orders by email. Customers like it and it works, so there is nothing to build.' }
	];
	const KNOT = 'H732C780 130 848 95 836 73C824 51 780 75 788 119C796 163 848 187 852 157C856 127 754 107 756 147C758 181 836 130 884 130';
</script>

<div class="map-sheet">
	<div class="head">
		<h3>One order, from email to invoice</h3>
		<p class="example">An example we made up, not a client</p>
	</div>

	<svg class="lying" viewBox="0 0 1200 200" aria-hidden="true">
		<path class="detour" d="M208 118C208 62 226 34 290 34H926C990 34 1008 62 1008 112" />
		<path class="detour tip" d="M1000 102L1008 114L1016 102" />
		<path class="line" d="M8 130H376C402 130 424 112 414 100C404 88 388 104 398 122C404 132 420 130 440 130{KNOT}H1008" />
		{#each [8, 208, 408, 608, 1008] as x (x)}<circle class="stop" cx={x} cy="130" r="7" />{/each}
		{#each [648, 672, 692, 709, 724, 738] as x (x)}<circle class="work" cx={x} cy="130" r="5.5" />{/each}
		<circle class="found" cx="808" cy="128" r="10" />
		<text x="608" y="20" text-anchor="middle">Fix this first</text>
	</svg>

	<ol>
		{#each stops as stop, i (i)}
			<li class:stuck={stop.stuck}>
				{#if stop.stuck}
					<svg class="standing" viewBox="0 0 190 200" aria-hidden="true">
						<rect x="86" y="24" width="18" height="152" />
						<path class="line" d="M95 24C95 72 60 140 38 128C16 116 40 72 84 80C128 88 152 140 122 144C92 148 72 46 112 48C146 50 95 128 95 176" />
						<circle class="found" cx="93" cy="100" r="24" />
					</svg>
				{/if}
				<p class="by">{stop.who}</p>
				<p class="what">{stop.what}</p>
				{#if stop.note}<p class="note">{stop.note}</p>{/if}
			</li>
		{/each}
	</ol>

	<dl>
		{#each advice as a, i (a.when)}
			<div>
				<dt class:first={!i}>{a.when}</dt>
				<dd>{a.what}</dd>
			</div>
		{/each}
	</dl>
</div>

<style>
	.map-sheet {
		border: 1px solid var(--ink-muted);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-sm) var(--space-lg);
		padding: var(--space-md) var(--space-lg);
		border-bottom: 1px solid var(--ink-muted);
	}
	h3 {
		font-size: clamp(1.625rem, 1vw + 1.25rem, 2.125rem);
		line-height: 1.15;
	}
	.example {
		font-weight: 500;
	}
	.lying {
		width: calc(100% - 2 * var(--space-lg));
		margin: var(--space-lg) var(--space-lg) 0;
		overflow: visible;
	}
	svg {
		fill: none;
	}
	.line {
		stroke: var(--fold-teal);
		stroke-width: 2.5;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	/* the fault is pink, so the way round it is green */
	.detour {
		stroke: var(--fold-green-deep);
		stroke-width: 2;
		stroke-dasharray: 7 7;
	}
	.tip {
		stroke-dasharray: none;
	}
	.stop {
		fill: var(--paper);
		stroke: var(--fold-teal);
		stroke-width: 2.5;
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
		fill: var(--fold-green-deep);
	}
	ol {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		padding: 0 var(--space-lg) var(--space-lg);
		list-style: none;
	}
	li {
		position: relative;
		padding-right: clamp(12px, 1.8vw, 28px);
		line-height: 1.4;
	}
	.by {
		font-size: 0.875rem;
		color: var(--ink-muted);
	}
	.what {
		font-weight: 500;
	}
	.note {
		margin-top: var(--space-sm);
		font-size: 0.9375rem;
		color: var(--ink-muted);
	}
	.stuck .note {
		color: var(--fold-pink-deep);
	}
	.standing {
		display: none;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		border-top: 1px solid var(--ink-muted);
	}
	dl > div {
		padding: var(--space-lg);
	}
	dl > div + div {
		border-left: 1px solid var(--crease);
	}
	dt {
		margin-bottom: var(--space-sm);
		font: 400 1.625rem/1.15 var(--font-display);
	}
	.first {
		color: var(--fold-green-deep);
	}
	dd {
		max-width: 44ch;
		color: var(--ink-muted);
	}

	@media (max-width: 960px) {
		.head,
		dl > div {
			padding: var(--space-md);
		}
		.lying {
			display: none;
		}
		ol {
			grid-template-columns: 1fr;
			padding: var(--space-lg) var(--space-md) 0;
		}
		li {
			--line: 38px; /* where the process runs, and the dot of each stop on it */
			--dot: 32px;
			padding: 0 0 var(--space-lg) 84px;
		}
		li:not(:last-child)::before {
			content: '';
			position: absolute;
			left: calc(var(--line) - 1px);
			top: var(--dot);
			bottom: calc(-1 * var(--dot));
			width: 2px;
			background: var(--fold-teal);
		}
		li:not(.stuck)::after {
			content: '';
			position: absolute;
			left: calc(var(--line) - 7px);
			top: calc(var(--dot) - 7px);
			width: 14px;
			height: 14px;
			border: 2px solid var(--fold-teal);
			border-radius: 50%;
			background: var(--paper);
		}
		.standing {
			display: block;
			position: absolute;
			left: calc(var(--line) - 32px);
			top: calc(var(--dot) - 34px);
			width: 64px;
			height: 68px;
			max-width: none;
			overflow: visible;
			z-index: 1;
		}
		.standing rect {
			fill: var(--paper);
		}
		.standing .found {
			stroke-width: 9;
		}
		dl {
			grid-template-columns: 1fr;
		}
		dl > div + div {
			border-left: 0;
			border-top: 1px solid var(--crease);
		}
	}
</style>
