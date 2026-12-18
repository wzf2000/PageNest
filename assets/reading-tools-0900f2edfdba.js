(() => {
  const initialize = () => {
    'use strict';
    const article = document.querySelector('.pagenest-reading-grid .pagenest-article');
    const overlays = window.PageNestOverlays;
    if (!article || !overlays) return;
    const t = {
      contents: 'Contents',
      discussion: 'Discussion',
      more: 'Reading and more',
      settings: 'Reading settings',
      share: 'Share article',
      close: 'Close',
      ...window.pagenestReadingToolsL10n,
    };
    const element = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text) node.textContent = text;
      return node;
    };
    const paths = {
      contents: 'M4 5h16M4 12h16M4 19h16',
      discussion: 'M4 4h16v13H9l-5 4V4Z',
      more: 'M5 12h.01M12 12h.01M19 12h.01',
      settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
      share: 'M12 16V3m-5 5 5-5 5 5M5 13v8h14v-8',
      close: 'm6 6 12 12M18 6 6 18',
    };
    function button(label, kind, action) {
      const node = element('button', 'pagenest-reading-tool');
      node.type = 'button';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', paths[kind]);
      svg.append(path);
      node.append(svg, element('span', '', label));
      node.addEventListener('click', action);
      return node;
    }
    let serial = 0;
    function panel(label) {
      const dialog = element('dialog', 'pagenest-reading-dialog');
      const head = element('div', 'pagenest-reading-dialog-head');
      const title = element('h2', '', label);
      title.id = `pagenest-reading-panel-${++serial}`;
      dialog.setAttribute('aria-labelledby', title.id);
      const close = button(t.close, 'close', () => overlays.close(dialog));
      close.dataset.pagenestDialogClose = '';
      head.append(title, close);
      const body = element('div', 'pagenest-reading-dialog-body');
      dialog.append(head, body);
      document.body.append(dialog);
      dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        overlays.close(dialog);
      });
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) overlays.close(dialog);
      });
      return { dialog, body };
    }
    const toolbar = element('nav', 'pagenest-reading-tools');
    toolbar.setAttribute('aria-label', t.more);
    const more = panel(t.more);
    const moreButton = button(t.more, 'more', () => {
      const rail = toolbar.closest('.pagenest-reading-rail');
      const railY = rail?.scrollTop;
      // When a fragment is still aligned, a sliver of the previous paragraph
      // above it shouldn't become the reading anchor during a font change.
      const target = article.querySelector('.pagenest-article-body :is(h1,h2,h3,h4,h5,h6):target');
      const top = target?.getBoundingClientRect().top;
      const aligned =
        target && Math.abs(top - parseFloat(getComputedStyle(target).scrollMarginTop)) < 2;
      overlays.open(more.dialog, {
        trigger: moreButton,
        onClose() {
          // A native dialog can scroll its sticky opener's container on focus.
          if (rail?.contains(toolbar)) rail.scrollTop = railY;
          if (!aligned || !target.matches(':target') || !target.getClientRects().length) return;
          const delta = target.getBoundingClientRect().top - top;
          if (Math.abs(delta) >= 1) scrollBy({ top: delta, behavior: 'instant' });
        },
      });
    });
    const prefs = document.querySelector('[data-pagenest-reader-preferences]');
    if (prefs) {
      const settings = panel(t.settings);
      settings.body.append(prefs);
      prefs.open = true;
      const control = button(t.settings, 'settings', () =>
        overlays.open(settings.dialog, { trigger: control }),
      );
      more.body.append(control);
    }
    const recall = document.querySelector('.pagenest-header-recall');
    if (recall) more.body.append(recall);
    const later = article.querySelector('.pn-reading-article');
    if (later) more.body.append(later);
    const sharing = article.querySelector('.pagenest-social-share');
    if (sharing) {
      const share = panel(t.share);
      share.body.append(sharing);
      const control = button(t.share, 'share', () =>
        overlays.open(share.dialog, { trigger: control }),
      );
      more.body.append(control);
    }
    const toc = document.querySelector('.pagenest-toc');
    if (toc) {
      const contents = panel(t.contents);
      const mobile = matchMedia('(max-width:767px)');
      const control = button(t.contents, 'contents', () => {
        const { dialog } = contents;
        overlays.open(dialog, { trigger: control });
        // Follow the current row once on open, without expanding a collapsed branch,
        // moving focus off Close or scrolling the article behind the sheet.
        const current = toc
          .querySelector('.pagenest-toc-contains-current, a[aria-current="location"]')
          ?.closest('.pagenest-toc-row');
        if (!current) return;
        const row = current.getBoundingClientRect();
        const top = dialog
          .querySelector('.pagenest-reading-dialog-head')
          .getBoundingClientRect().bottom;
        const bottom = dialog.getBoundingClientRect().bottom;
        if (row.top < top || row.bottom > bottom)
          dialog.scrollTop += row.top - top - Math.max(0, (bottom - top - row.height) / 2);
      });
      toolbar.append(control);
      const place = () => {
        control.hidden = !mobile.matches;
        if (mobile.matches) {
          contents.body.append(toc);
          toc.open = true;
        } else overlays.close(contents.dialog);
      };
      document.addEventListener('pagenest-toc-placed', place);
      mobile.addEventListener('change', () =>
        document.dispatchEvent(new Event('pagenest-toc-place-request')),
      );
      place();
      contents.body.addEventListener(
        'click',
        (e) => {
          if (
            !e.defaultPrevented &&
            e.button === 0 &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.shiftKey &&
            !e.altKey &&
            e.target.closest('a[href]')
          )
            overlays.close(contents.dialog);
        },
        true,
      );
    }
    function attachComments() {
      const opener = document.querySelector('.pagenest-paragraph-open');
      if (!opener || toolbar.contains(opener)) return;
      opener.classList.add('pagenest-reading-tool');
      const label = opener.querySelector('span');
      if (label) label.textContent = t.discussion;
      toolbar.insertBefore(opener, moreButton);
    }
    toolbar.append(moreButton);
    const desktopActions = article
      .closest('.pagenest-reading-grid')
      .querySelector('[data-pagenest-reading-actions]');
    const articleFooter = article.querySelector('.pagenest-article-footer');
    const desktop = matchMedia('(min-width:1024px)');
    const placeToolbar = () => {
      (desktop.matches && desktopActions ? desktopActions : articleFooter)?.append(toolbar);
    };
    placeToolbar();
    desktop.addEventListener('change', placeToolbar);
    attachComments();
    document.addEventListener('pagenest-pc-ready', attachComments);
    document.body.classList.add('pagenest-has-reading-tools');
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
