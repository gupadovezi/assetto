// Motion enhances content that is already visible and usable.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

for (const surface of document.querySelectorAll('#home-page [data-light]')) {
  let frame;
  let pointer;
  function reset() {
    cancelAnimationFrame(frame);
    frame = undefined;
    for (const property of ['--px', '--py', '--tilt-x', '--tilt-y']) {
      surface.style.removeProperty(property);
    }
  }
  surface.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches || !finePointer.matches) return;
    pointer = event;
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const { left, top, width, height } = surface.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (pointer.clientX - left) / width));
      const y = Math.min(1, Math.max(0, (pointer.clientY - top) / height));
      surface.style.setProperty('--px', x * 100 + '%');
      surface.style.setProperty('--py', y * 100 + '%');
      if (surface.hasAttribute('data-tilt')) {
        surface.style.setProperty('--tilt-x', (.5 - y) * 5 + 'deg');
        surface.style.setProperty('--tilt-y', (x - .5) * 6 + 'deg');
      }
    });
  }, { passive: true });
  surface.addEventListener('pointerleave', reset);
  reducedMotion.addEventListener('change', reset);
}

if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .2 });
  document.querySelectorAll('#home-page [data-reveal]').forEach(item => reveal.observe(item));
}
