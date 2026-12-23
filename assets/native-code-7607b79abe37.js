(() => {
  'use strict';
  const strings = document.currentScript?.dataset || {};
  const label = strings.pagenestWrapCode || 'Wrap lines';
  const focusLabel = strings.pagenestFocusCode || 'Focus on code';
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

  function button(name, text, activate) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'pagenest-code-' + name;
    control.dataset.pagenestGenerated = '';
    control.textContent = text;
    control.addEventListener('click', activate);
    return control;
  }

  // Build the reading view only on request. Keep real newlines for selection,
  // never duplicate author IDs, active markup or Prism's toolbar and listeners.
  function renderLines(source, view) {
    const numbered = source.querySelector(':scope > .line-numbers-rows');
    let number = Number.parseInt(source.parentElement.dataset.start, 10) || 1;
    const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
    const rows = document.createDocumentFragment();
    let row;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement.closest('.line-numbers-rows,.line-numbers-sizer')) continue;
      const token = node.parentElement.closest('.token');
      const parts = node.data.split('\n');
      for (const [i, part] of parts.entries()) {
        const end = i < parts.length - 1;
        if (!part && !end) continue;
        if (!row) {
          row = document.createElement('span');
          if (numbered) row.dataset.line = number++;
          rows.append(row);
        }
        if (token && part) {
          const span = document.createElement('span');
          span.className = token.className;
          span.textContent = part;
          row.append(span);
        } else if (part) row.append(part);
        if (end) {
          row.append('\n');
          row = null;
        }
      }
    }
    view.replaceChildren(rows);
  }

  // WebKit doesn't consistently pan a focused pre with the arrow keys.
  function pan(event) {
    const pre = event.currentTarget;
    if (
      event.target !== pre ||
      event.defaultPrevented ||
      event.isComposing ||
      event.shiftKey ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
      pre.dataset.pagenestCode === 'wrap' ||
      window.getSelection()?.isCollapsed === false
    )
      return;
    const previous = pre.scrollLeft;
    pre.scrollLeft += event.key === 'ArrowRight' ? 40 : -40;
    if (pre.scrollLeft !== previous) event.preventDefault();
  }

  function read(code, trigger) {
    const overlays = window.PageNestOverlays;
    const pre = code.parentElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'pagenest-reading-dialog pagenest-code-dialog';
    dialog.dataset.pagenestGenerated = '';
    dialog.setAttribute('aria-label', focusLabel);
    const bar = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent =
      pre.parentElement.querySelector(':scope > .toolbar .toolbar-item > span')?.textContent ||
      focusLabel;
    const view = document.createElement('pre');
    view.tabIndex = 0;
    view.setAttribute('aria-label', title.textContent);
    view.addEventListener('keydown', pan);
    let left = pre.scrollLeft;
    let wrapped =
      pre.dataset.pagenestCode === 'wrap' || (!left && matchMedia('(max-width: 480px)').matches);
    const wrap = button('wrap', label, () => {
      const rect = view.getBoundingClientRect();
      let line = document.elementFromPoint(rect.left + 16, rect.top + 18);
      while (line && line !== view && line.parentElement !== view) line = line.parentElement;
      const top = line?.getBoundingClientRect().top;
      if (!wrapped) left = view.scrollLeft;
      wrapped = !wrapped;
      applyWrap();
      if (line) view.scrollTop += line.getBoundingClientRect().top - top;
    });
    const applyWrap = () => {
      view.dataset.pagenestCode = wrapped ? 'wrap' : 'scroll';
      wrap.setAttribute('aria-pressed', String(wrapped));
      view.scrollLeft = wrapped ? 0 : left;
    };
    const copyLabel = strings.pagenestCopyCode || 'Copy code';
    let reset;
    const copy = button('copy', copyLabel, async () => {
      clearTimeout(reset);
      const text = view.textContent;
      try {
        await navigator.clipboard.writeText(text);
        if (!dialog.open) return;
        copy.textContent = strings.pagenestCopied || 'Copied';
        reset = setTimeout(() => {
          copy.textContent = copyLabel;
        }, 1800);
      } catch {
        if (!dialog.open) return;
        // A denied clipboard still leaves the original, unnumbered text selectable.
        const area = document.createElement('textarea');
        area.readOnly = true;
        area.value = text;
        const hint = strings.pagenestManual || 'Code selected. Copy manually.';
        area.setAttribute('aria-label', hint);
        title.textContent = hint;
        wrap.hidden = copy.hidden = true;
        view.replaceWith(area);
        area.focus();
        area.select();
      }
    });
    copy.setAttribute('aria-live', 'polite');
    const close = () => overlays.close(dialog);
    const exit = button('exit', strings.pagenestCloseCode || 'Back to article', close);
    exit.dataset.pagenestDialogClose = '';
    bar.append(title, wrap);
    if (!strings.pagenestNoCopy) bar.append(copy);
    bar.append(exit);
    dialog.append(bar, view);
    renderLines(code, view);
    const highlight = new MutationObserver(() => {
      const { scrollLeft, scrollTop } = view;
      renderLines(code, view);
      view.scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'instant' });
    });
    highlight.observe(code, { childList: true });
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) close();
    });
    addEventListener('pagehide', close);
    addEventListener('popstate', close);
    trigger.setAttribute('aria-expanded', 'true');
    body.append(dialog);
    overlays.open(dialog, {
      trigger,
      onClose() {
        highlight.disconnect();
        clearTimeout(reset);
        removeEventListener('pagehide', close);
        removeEventListener('popstate', close);
        trigger.removeAttribute('aria-expanded');
        dialog.remove();
      },
    });
    applyWrap();
    view.focus({ preventScroll: true });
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
    const example =
      pre.matches('.wp-block-mbb-code') && pre.closest('.mbb-document[data-mbb-content-view]');
    if (
      pre.hasAttribute('data-pagenest-code') ||
      pre.closest(
        '.wp-block-mbb-code-tabs,.wp-block-mbb-code-compare,.wp-block-mbb-math,.wp-block-mbb-component,[data-mbb-teaching="component"],.pagenest-tool-host,.editor-styles-wrapper,[contenteditable],[data-mbb-generated],[data-pagenest-generated]',
      ) ||
      (!example &&
        pre.closest('.mbb-document,.mbb-code-display,.wp-block-mbb-code,[data-mbb-teaching]')) ||
      code.matches('.mbb-tex,[data-mbb-code-lines],[contenteditable]') ||
      pre.querySelector(':scope > code ~ code')
    )
      continue;
    if (!example) {
      pre.dataset.pagenestCode = 'scroll';
      pre.addEventListener('keydown', pan);
    }
    let action,
      focus,
      left = 0,
      ownsTabIndex = false;
    function place(control) {
      // Prism can arrive late. Keep the same controls and its own copy button.
      const bar = pre.parentElement.matches('.code-toolbar')
        ? pre.parentElement.querySelector(':scope > .toolbar')
        : null;
      if (bar && !bar.contains(control)) {
        const focused = document.activeElement === control;
        bar.insertBefore(control, bar.querySelector('.toolbar-item:has(button)'));
        if (focused) control.focus({ preventScroll: true });
      } else if (!bar && !control.isConnected) pre.before(control);
    }
    const update = () => {
      if (!pre.clientWidth) return;
      const wrapped = pre.dataset.pagenestCode === 'wrap';
      const scrollable = !wrapped && pre.scrollWidth > pre.clientWidth + 1;
      if (window.PageNestOverlays && window.HTMLDialogElement?.prototype.showModal) {
        if (
          scrollable ||
          wrapped ||
          code.getBoundingClientRect().height >= 9.5 * parseFloat(getComputedStyle(pre).lineHeight)
        ) {
          if (!focus) {
            focus = button('open', focusLabel, () => read(code, focus));
            focus.setAttribute('aria-haspopup', 'dialog');
            focus.addEventListener('blur', () => requestAnimationFrame(update));
          }
          place(focus);
        } else if (!focus?.matches('[aria-expanded="true"],:focus')) focus?.remove();
      }
      if (example) return;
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
        action = button('wrap', label, () => {
          const enable = pre.dataset.pagenestCode !== 'wrap';
          if (enable) left = pre.scrollLeft;
          pre.dataset.pagenestCode = enable ? 'wrap' : 'scroll';
          action.setAttribute('aria-pressed', String(enable));
          pre.scrollLeft = enable ? 0 : left;
          if (!enable) alignNumbers(code);
          update();
        });
        action.setAttribute('aria-pressed', 'false');
      }
      place(action);
      if (wrapped) alignNumbers(code);
    };
    controls.set(pre, update);
    sizes.observe(pre);
    controls.set(code, update);
    highlights.observe(code, { childList: true });
  }
})();
