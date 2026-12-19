(() => {
  'use strict';
  const label = document.currentScript?.dataset.pagenestWrapCode || 'Wrap lines';
  const body = document.querySelector(
    '.pagenest-reading-grid article.pagenest-article.type-post.status-publish:not(.post-password-required,.post-password-protected,.pagenest-page,.pagenest-tool-page) > .pagenest-article-body',
  );
  if (!body || !window.ResizeObserver) return;

  // WebKit can lay out lines at a different pitch from computed line-height.
  // Measure source line starts in the rendered tokens, then take differences.
  function alignNumbers(code) {
    const rows = code.querySelector(':scope > .line-numbers-rows');
    if (!rows) return;
    if (code.parentElement.dataset.pagenestCode !== 'wrap') {
      rows.style.removeProperty('grid-template-rows');
      return;
    }
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const tops = [];
    const record = (text, offset) => {
      range.setStart(text, offset);
      range.setEnd(text, offset + 1);
      const rects = range.getClientRects();
      // At a newline WebKit can prepend the previous line's zero-width caret.
      if (rects.length) tops.push(rects[rects.length - 1].top);
    };
    let atStart = true;
    let indent = null;
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      if (rows.contains(text)) continue;
      for (let offset = 0; offset < text.length;) {
        const newline = text.data.indexOf('\n', offset);
        // Indentation may wrap alone before a long token. Align to the first
        // visible glyph, retaining the whitespace position for blank lines.
        if (atStart) {
          const start = text.data.slice(offset, newline < 0 ? text.length : newline).search(/\S/);
          if (start < 0) indent ??= [text, offset];
          else {
            record(text, offset + start);
            atStart = false;
            indent = null;
          }
        }
        if (newline < 0) break;
        if (indent) record(...indent);
        indent = null;
        atStart = true;
        offset = newline + 1;
      }
    }
    if (indent) record(...indent);
    if (!tops.length || tops.length !== rows.childElementCount) return;
    const end = tops[0] + code.getBoundingClientRect().height;
    rows.style.gridTemplateRows = tops.map((top, i) => (tops[i + 1] ?? end) - top + 'px').join(' ');
  }

  // Batch resize and delayed highlighting notifications outside the resize
  // callback. Inserting a toolbar can itself change the measured block.
  const controls = new WeakMap();
  const pending = new Set();
  const refresh = (entries) => {
    if (!pending.size)
      requestAnimationFrame(() => {
        for (const update of pending) update();
        pending.clear();
      });
    for (const { target } of entries) pending.add(controls.get(target));
  };
  const sizes = new ResizeObserver(refresh);
  const highlights = new MutationObserver(refresh);
  for (const code of body.querySelectorAll('pre > code')) {
    const pre = code.parentElement;
    if (
      pre.hasAttribute('data-pagenest-code') ||
      pre.closest(
        '.mbb-document,.mbb-code-display,.wp-block-mbb-code,.wp-block-mbb-code-tabs,.wp-block-mbb-code-compare,.wp-block-mbb-math,[data-mbb-teaching],.pagenest-tool-host,.editor-styles-wrapper,[contenteditable]',
      ) ||
      code.matches('.mbb-tex,[data-mbb-code-lines],[contenteditable]') ||
      pre.querySelector(':scope > code ~ code')
    )
      continue;
    pre.dataset.pagenestCode = 'scroll';
    // WebKit doesn't consistently pan a focused pre with the arrow keys.
    pre.addEventListener('keydown', (event) => {
      if (
        event.target !== pre ||
        event.defaultPrevented ||
        event.isComposing ||
        event.shiftKey ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
        pre.dataset.pagenestCode !== 'scroll' ||
        window.getSelection()?.isCollapsed === false
      )
        return;
      const previous = pre.scrollLeft;
      pre.scrollLeft += event.key === 'ArrowRight' ? 40 : -40;
      if (pre.scrollLeft !== previous) event.preventDefault();
    });
    let action,
      left = 0,
      ownsTabIndex = false;
    const update = () => {
      if (!pre.clientWidth) return;
      const wrapped = pre.dataset.pagenestCode === 'wrap';
      const scrollable = !wrapped && pre.scrollWidth > pre.clientWidth + 1;
      if (scrollable && !pre.hasAttribute('tabindex')) {
        pre.tabIndex = 0;
        ownsTabIndex = true;
      } else if (!scrollable && ownsTabIndex && pre.tabIndex === 0) {
        pre.removeAttribute('tabindex');
        ownsTabIndex = false;
      }
      if (!scrollable && !wrapped) {
        action?.remove();
        return;
      }
      if (!action) {
        action = document.createElement('button');
        action.type = 'button';
        action.className = 'pagenest-code-wrap';
        action.dataset.pagenestGenerated = '';
        action.textContent = label;
        action.setAttribute('aria-pressed', 'false');
        action.addEventListener('click', () => {
          const enable = pre.dataset.pagenestCode !== 'wrap';
          if (enable) left = pre.scrollLeft;
          pre.dataset.pagenestCode = enable ? 'wrap' : 'scroll';
          action.setAttribute('aria-pressed', String(enable));
          pre.scrollLeft = enable ? 0 : left;
          if (!enable) alignNumbers(code);
          update();
        });
      }
      // Prism can arrive late and wrap the pre. Keep one switch, outside
      // the copied text, and leave the plugin's copy action and label intact.
      const bar = pre.parentElement.matches('.code-toolbar')
        ? pre.parentElement.querySelector(':scope > .toolbar')
        : null;
      if (bar && !bar.contains(action)) {
        const focused = document.activeElement === action;
        bar.insertBefore(action, bar.querySelector('button')?.closest('.toolbar-item') || null);
        if (focused) action.focus({ preventScroll: true });
      } else if (!bar && !action.isConnected) pre.before(action);
      if (wrapped) alignNumbers(code);
    };
    controls.set(pre, update);
    sizes.observe(pre);
    controls.set(code, update);
    highlights.observe(code, { childList: true });
  }
})();
