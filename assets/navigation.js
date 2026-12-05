(() => {
  'use strict';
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
