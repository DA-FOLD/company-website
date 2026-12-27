<script lang="ts">
	/** Two small drawings in the hand of the drafted mark. Illustrations of the idea, not of anyone's project. */
	let { kind }: { kind: 'join' | 'stuck' } = $props();
</script>

{#if kind === 'join'}
	<svg viewBox="0 0 480 190" role="img" aria-label="Orders, stock and invoices, each on its own line, joining into one.">
		<g class="rule"><path d="M0 35H480M0 95H480M0 155H480M210 5V185M330 5V185" /></g>
		<g class="line">
			<path d="M96 35H210C275 35 265 89 330 89H470" />
			<path d="M96 95H470" />
			<path d="M96 155H210C275 155 265 101 330 101H470" />
		</g>
		<g class="point">
			<circle cx="96" cy="35" r="5" /><circle cx="96" cy="95" r="5" /><circle cx="96" cy="155" r="5" />
			<circle cx="330" cy="95" r="10" />
		</g>
		<g class="word"><text x="0" y="28">Orders</text><text x="0" y="88">Stock</text><text x="0" y="148">Invoices</text></g>
	</svg>
{:else}
	<svg viewBox="0 0 480 190" role="img" aria-label="A process drawn as one line, with the place it gets stuck marked.">
		<g class="rule"><path d="M0 95H480M60 5V185M150 5V185M290 5V185M420 5V185" /></g>
		<g class="line">
			<path
				d="M0 95H214C262 95 330 60 318 38C306 16 262 40 270 84C278 128 330 152 334 122C338 92 236 72 238 112C240 146 318 95 366 95H480"
			/>
		</g>
		<g class="point"><circle cx="60" cy="95" r="5" /><circle cx="150" cy="95" r="5" /><circle cx="420" cy="95" r="5" /></g>
		<circle class="stuck" cx="290" cy="93" r="9" />
		<text class="stuck-word" x="290" y="182" text-anchor="middle">stuck here</text>
	</svg>
{/if}

<style>
	svg {
		width: 100%;
		max-width: 480px;
		height: auto;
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
	.point {
		fill: var(--paper);
		stroke: var(--fold-teal);
		stroke-width: 2;
	}
	text {
		font: 500 18px var(--font-body);
		fill: var(--ink-muted);
	}
	.stuck {
		fill: var(--fold-pink-deep);
		stroke: var(--paper);
		stroke-width: 3;
	}
	.stuck-word {
		fill: var(--fold-pink-deep);
	}
</style>
