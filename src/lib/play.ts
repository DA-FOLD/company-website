/** Call `step` with the milliseconds since the last frame, for as long as `el` is on screen. Returns a way to stop. */
export function whileSeen(el: Element, step: (ms: number) => void) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
	let raf = 0, last = NaN;
	const tick = (now: number) => {
		step(Number.isNaN(last) ? 0 : Math.min(50, Math.max(0, now - last)));
		last = now;
		raf = requestAnimationFrame(tick);
	};
	const io = new IntersectionObserver(
		([e]) => {
			cancelAnimationFrame(raf);
			last = NaN;
			if (e.isIntersecting) raf = requestAnimationFrame(tick);
		},
		{ threshold: 0.4 }
	);
	io.observe(el);
	return () => {
		io.disconnect();
		cancelAnimationFrame(raf);
	};
}
