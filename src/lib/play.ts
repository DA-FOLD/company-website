/** Run `fn` once, when nearly all of `el` is on screen. */
export function whenSeen(el: Element, fn: () => void) {
	const io = new IntersectionObserver(
		([e]) => {
			if (!e.isIntersecting) return;
			io.disconnect();
			fn();
		},
		{ threshold: 0.8, rootMargin: '0px 0px -12% 0px' }
	);
	io.observe(el);
	return () => io.disconnect();
}

/** Call `set` with the milliseconds gone, from `from` to `to`. Returns a way to stop. */
export function play(from: number, to: number, set: (ms: number) => void) {
	let raf = 0, start = NaN;
	const tick = (now: number) => {
		if (Number.isNaN(start)) start = now;
		const ms = Math.min(to, from + Math.max(0, now - start));
		set(ms);
		if (ms < to) raf = requestAnimationFrame(tick);
	};
	raf = requestAnimationFrame(tick);
	return () => cancelAnimationFrame(raf);
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
