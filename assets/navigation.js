(() => {
  'use strict';
  const header = document.querySelector('.pagenest-header');
  // Native Tab can leave a link inside the viewport but behind the sticky header.
  // Let the browser choose and scroll to its target before correcting only the overlap.
  document.addEventListener('keydown', (event) => {
    if (!header || event.key !== 'Tab' || event.isComposing || event.defaultPrevented) return;
    requestAnimationFrame(() => {
      const target = document.activeElement;
      if (
        event.defaultPrevented ||
        !target ||
        target === event.target ||
        !target.matches('#pagenest-main :focus-visible') ||
        target.closest('dialog, [role="dialog"], [aria-modal="true"]')
      )
        return;
      const bottom = header.getBoundingClientRect().bottom;
      const rect = target.getBoundingClientRect();
      const gap = 8;
      if (bottom <= 0 || rect.top >= bottom + gap || rect.bottom <= 0) return;
      if (rect.height + bottom + gap > innerHeight) return;
      window.scrollBy({ top: Math.floor(rect.top - bottom - gap), behavior: 'instant' });
    });
  });
  const nav = document.querySelector('#pagenest-nav'),
    toggle = document.querySelector('.pagenest-menu-toggle');
  if (!nav || !toggle) return;
  nav.querySelectorAll('details').forEach((d) =>
    d.addEventListener('toggle', () => {
      if (d.open)
        nav.querySelectorAll('details').forEach((other) => {
          if (other !== d && !other.contains(d) && !d.contains(other)) other.open = false;
        });
    }),
  );
  document.querySelectorAll('.pagenest-author-card img,.pagenest-logo').forEach((img) => {
    const fail = () => (img.hidden = true);
    img.addEventListener('error', fail);
    if (img.complete && !img.naturalWidth) fail();
  });
})();
