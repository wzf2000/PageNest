(() => {
  const initialize = () => {
    'use strict';
    const article = document.querySelector('.pagenest-reading-grid .pagenest-article');
    const overlays = window.PageNestOverlays;
    if (
      !article ||
      !overlays ||
      article.matches('.pagenest-page,.pagenest-tool-page,.post-password-required')
    )
      return;
    const t = {
      contents: 'Contents',
      discussion: 'Discussion',
      more: 'Reading and more',
      settings: 'Reading settings',
      share: 'Share article',
      close: 'Close',
      returnToReading: 'Back to reading',
      foldReturn: 'Move return shortcut to Reading and more',
      table: 'Table',
      panTable: 'Scroll sideways',
      left: 'Scroll left',
      right: 'Scroll right',
      expandTable: 'Expand table',
      backToArticle: 'Back to article',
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
      returnToReading: 'm9 5-6 6 6 6M3 11h11a7 7 0 0 1 7 7v1',
      left: 'm15 5-7 7 7 7',
      right: 'm9 5 7 7-7 7',
      expandTable: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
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
    moreButton.title = t.more;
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
    const readingLine = () =>
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--pagenest-anchor-top'),
      ) || 100;
    const focusText = (point) => {
      if (!point.hasAttribute('tabindex') && point.tabIndex < 0) {
        point.setAttribute('tabindex', '-1');
        point.addEventListener('blur', () => point.removeAttribute('tabindex'), { once: true });
      }
      point.focus({ preventScroll: true });
    };
    const plainClick = (e) =>
      !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    const toc = document.querySelector('.pagenest-toc');
    const mobile = matchMedia('(max-width:767px)');
    const desktop = matchMedia('(min-width:1024px)');
    const headerActions = document.querySelector('.pagenest-header [data-pagenest-header-actions]');
    const desktopActions = article
      .closest('.pagenest-reading-grid')
      .querySelector('[data-pagenest-reading-actions]');
    const useHeader = () =>
      toc &&
      headerActions &&
      !mobile.matches &&
      (!desktop.matches || desktopActions?.closest('.pagenest-reading-short'));
    let syncContents;
    if (toc) {
      const contents = panel(t.contents);
      // Lend the existing outline to the dialog. Reserve its exact space so finding
      // a heading never changes the reading position captured on activation.
      function lendOutline() {
        if (mobile.matches) return;
        const expanded = toc.open;
        const slot = element(
          'div',
          toc.classList.contains('pagenest-mobile-toc') ? 'pagenest-mobile-toc' : '',
        );
        slot.style.visibility = 'hidden';
        slot.style.boxSizing = 'border-box';
        slot.setAttribute('aria-hidden', 'true');
        slot.style.height = toc.getBoundingClientRect().height + 'px';
        slot.style.margin = getComputedStyle(toc).margin;
        toc.before(slot);
        contents.body.append(toc);
        toc.classList.add('pagenest-mobile-toc');
        return () => {
          if (toc.parentElement === contents.body && !mobile.matches) {
            toc.classList.toggle('pagenest-mobile-toc', !desktop.matches);
            toc.open = expanded;
            slot.replaceWith(toc);
          }
          slot.remove();
        };
      }
      const control = button(t.contents, 'contents', () => {
        const { dialog } = contents;
        const onClose = lendOutline();
        toc.open = true;
        overlays.open(dialog, { trigger: control, onClose });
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
      syncContents = () => {
        control.hidden = !mobile.matches && !useHeader();
        if (control.hidden) overlays.close(contents.dialog);
      };
      const place = () => {
        syncContents();
        if (mobile.matches) {
          contents.body.append(toc);
          toc.open = true;
        } else overlays.close(contents.dialog);
      };
      document.addEventListener('pagenest-toc-placed', place);
      mobile.addEventListener('change', () => {
        overlays.close(contents.dialog);
        document.dispatchEvent(new Event('pagenest-toc-place-request'));
      });
      place();
      // One transient position for a native article jump. Never rewrite the
      // fragment or the browser's own back/forward entries.
      const body = article.querySelector('.pagenest-article-body');
      let origin = null;
      let pending = null;
      const clear = () => {
        origin = null;
        back.remove();
        fold.remove();
      };
      const back = button(t.returnToReading, 'returnToReading', () => {
        if (!origin) return;
        if (more.dialog.open) overlays.close(more.dialog);
        const { node, canRevealOrigin, offset, y, stage } = origin;
        // Sample the outgoing section before revealing a different step can hide it.
        const section = origin.hash === location.hash && document.querySelector(':target');
        const remaining =
          section && section.getClientRects().length
            ? section.getBoundingClientRect().top -
              (parseFloat(getComputedStyle(section).scrollMarginTop) || readingLine())
            : 0;
        clear();
        let point = canRevealOrigin && !canRevealOrigin() ? null : node;
        // Respect a disclosure the reader closed since leaving this paragraph.
        for (
          let fold = node?.closest('details');
          fold;
          fold = fold.parentElement?.closest('details')
        ) {
          if (!fold.open) point = fold.querySelector('summary');
        }
        if (point && article.contains(point) && !point.getClientRects().length) {
          // Reveal only the stage. Reopening the code panel could undo a later manual fold.
          if (!stage || (stage.hidden && stage.contains(point)))
            window.MarkBridgeTeaching?.revealTarget?.(stage || point);
        }
        const visible = point && article.contains(point) && point.getClientRects().length;
        let top = y;
        if (visible) {
          const rect = point.getBoundingClientRect();
          const line = readingLine();
          let desired = line + (point === node ? offset : 0);
          // Keep a returning reference out from under the header and phone bar
          // when the viewport or text size has changed.
          if (point instanceof HTMLAnchorElement) {
            const bottom = mobile.matches ? toolbar.getBoundingClientRect().top : innerHeight;
            if (desired < line - 16 || desired + rect.height > bottom - 4)
              desired = Math.max(line, Math.min(desired, bottom - rect.height - 8));
          }
          top = scrollY + rect.top - desired;
        }
        scrollTo({ top, behavior: 'instant' });
        focusText(visible ? point : article);
        // A canceled native jump can deliver one last delta before the next paint.
        // Yield to any newer intent, including input that leaves the same element focused.
        const tableLink =
          visible && point.matches('td a[href]') && point.closest('.pagenest-table-keyed');
        if (
          !point ||
          document.activeElement !== point ||
          document.hidden ||
          (!tableLink && Math.abs(remaining) < 1)
        )
          return;
        const landed = scrollY;
        if (!tableLink && Math.abs(landed - top) >= 1) return;
        const pageTop = point.getBoundingClientRect().top + landed;
        const address = location.href;
        const events = [
          'wheel',
          'keydown',
          'touchstart',
          'pointerdown',
          'click',
          'focusin',
          'focusout',
          'hashchange',
          'popstate',
          'pagehide',
          'visibilitychange',
          'resize',
        ];
        let pending = true;
        const release = () => {
          pending = false;
          for (const type of events) window.removeEventListener(type, release, true);
        };
        for (const type of events)
          window.addEventListener(type, release, { capture: true, passive: true });
        requestAnimationFrame(() => {
          if (!pending) return;
          release();
          if (
            document.hidden ||
            location.href !== address ||
            document.activeElement !== point ||
            !point.getClientRects().length
          )
            return;
          const drift = scrollY - landed;
          if (
            !tableLink &&
            (drift * remaining <= 0 ||
              Math.abs(drift) > Math.abs(remaining) + 1 ||
              Math.abs(point.getBoundingClientRect().top + scrollY - pageTop) >= 1)
          )
            return;
          if (Math.abs(scrollY - top) >= 1) scrollTo({ top, behavior: 'instant' });
        });
      });
      back.classList.add('pagenest-reading-return');
      // The shortcut restores a reading position. A heading URL cannot reopen a code range.
      const caption = t.sectionAddress || 'Keeps section URL';
      const note = element('small', 'pagenest-return-address');
      note.id = 'pagenest-return-address';
      while (document.getElementById(note.id)) note.id += '-hint';
      function visibleLinkedLine() {
        const [kind, group, tab, lines, extra] = location.hash.split('/');
        if (kind !== '#mbb-code' || !tab || !lines || extra !== undefined) return null;
        const panel = document.getElementById(tab);
        if (
          !panel?.matches('.mbb-code-tab[role="tabpanel"]:not([hidden])') ||
          panel.parentElement?.id !== group ||
          !body.contains(panel)
        )
          return null;
        const rows = panel.querySelectorAll('.mbb-code-line[data-mbb-selected]');
        if (!rows.length) return null;
        const first = rows[0].dataset.line;
        const last = rows[rows.length - 1].dataset.line;
        if (lines !== (first === last ? 'L' + first : 'L' + first + '-L' + last)) return null;
        const r = rows[0].getBoundingClientRect();
        const bottom = mobile.matches ? toolbar.getBoundingClientRect().top : innerHeight;
        if (!r.height || r.top < readingLine() || r.bottom > bottom) return null;
        const x = (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2;
        const hit = document.elementFromPoint(x, r.top + r.height / 2);
        return rows[0].contains(hit) ? rows[0] : null;
      }
      const fold = button(t.foldReturn, 'close', () => {
        // The dialog has room for a single line. Keep its original button height.
        if (note.isConnected) note.replaceChildren('\u2002', caption);
        more.body.prepend(back);
        fold.remove();
        moreButton.focus({ preventScroll: true });
      });
      fold.classList.add('pagenest-return-fold');
      fold.title = t.foldReturn;
      const remember = (link, event, inline = false) => {
        if (
          !body ||
          body.offsetHeight < innerHeight * 2 ||
          (!inline && toc.querySelectorAll('.pagenest-toc-row a').length < 2)
        )
          return;
        let id;
        try {
          id = decodeURIComponent(link.hash.slice(1));
        } catch {
          return;
        }
        const target = document.getElementById(id);
        if (!target || !body.contains(target) || target === link || toc.contains(target)) return;
        const line = readingLine();
        if (target.getClientRects().length) {
          const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || line;
          const delta = target.getBoundingClientRect().top - margin;
          if (
            Math.abs(delta) < 2 ||
            (delta > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1)
          )
            return;
        }
        // Probe the text and nearby whitespace only on activation. A paragraph
        // reference survives text resizing and content expanding above the reader.
        let node = inline ? link : null;
        let stepSurface;
        if (!inline) {
          const rect = body.getBoundingClientRect();
          const x = rect.left + rect.width / 2;
          const offsets = [2, 44, 88];
          for (const dy of offsets) {
            const hit = document.elementFromPoint(x, line + dy);
            const item = hit?.closest('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote,summary,figure,table');
            if (!node && !item && !stepSurface)
              stepSurface = hit?.closest(
                '.wp-block-mbb-code-tabs, [data-mbb-teaching="step"] > .mbb-teaching-body',
              );
            // On a short viewport a sticky in-article control can cover all three probes.
            // Sample the text just below it, without moving the reader or changing the control.
            if (!node && !item && dy === 88 && useHeader()) {
              const bar = document
                .elementsFromPoint(x, line + dy)
                .find((n) => body.contains(n) && getComputedStyle(n).position === 'sticky');
              if (bar) {
                const y = bar.getBoundingClientRect().bottom + 6;
                if (y > line + dy && y < innerHeight) offsets.push(y - line);
              }
            }
            if (item && article.contains(item) && !toc.contains(item)) {
              node = item;
              // Prefer the next block over a clipped last line beneath the header.
              const bounds = item.getBoundingClientRect();
              if (bounds.top >= line - 4 || bounds.bottom >= line + 32) break;
            }
          }
        }
        const linked = inline ? null : visibleLinkedLine();
        let canRevealOrigin;
        const surface = node ? node.closest('.wp-block-mbb-code-tabs') : stepSurface;
        if (!inline && !linked && surface && useHeader() && innerWidth > innerHeight) {
          const step = '[data-mbb-teaching="step"]';
          const source = surface.closest(step);
          const destination = target?.closest(step);
          const lesson = source?.closest('.wp-block-mbb-steps[data-mbb-enhanced]');
          const [tab, other] = surface.querySelectorAll('[role="tab"][aria-selected="true"]');
          const tabs = tab?.closest('.wp-block-mbb-code-tabs');
          if (
            lesson &&
            destination &&
            destination !== source &&
            destination.closest('.wp-block-mbb-steps') === lesson &&
            tabs &&
            !other &&
            source.contains(tabs)
          ) {
            // A gap in the step is unambiguous only when the active tab is actually in view.
            const rect = tab.getBoundingClientRect();
            if (
              surface === tabs ||
              tab.contains(
                document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2),
              )
            ) {
              // Keep the reading point, not a line that reflow has put offscreen.
              if (!node) node = tabs;
              canRevealOrigin = () =>
                destination.getClientRects().length > 0 &&
                source.contains(tab) &&
                tab.getAttribute('aria-selected') === 'true' &&
                !tabs.closest('details:not([open])');
            }
          }
        }
        // A sticky control can cover the reading line while a paragraph remains in view.
        // Accept only visible text from a single outgoing step in this same lesson.
        if (!node && !inline && !linked && useHeader() && innerWidth > innerHeight) {
          const step = '[data-mbb-teaching="step"]';
          const stages = '.wp-block-mbb-steps[data-mbb-enhanced]';
          const destination = target?.closest(step);
          const lesson = destination?.closest(stages);
          if (lesson && !destination.getClientRects().length) {
            const visible = Array.from(lesson.querySelectorAll(step)).filter(
              (el) => el.closest(stages) === lesson && el.getClientRects().length,
            );
            if (visible.length === 1) {
              const source = visible[0];
              const range = document.createRange();
              for (const paragraph of source.querySelectorAll('p')) {
                const box = paragraph.getBoundingClientRect();
                if (
                  !box.height ||
                  box.bottom <= 0 ||
                  box.top >= innerHeight ||
                  paragraph.closest(step) !== source ||
                  paragraph.closest(
                    'button, summary, nav, pre, [aria-hidden="true"], [role="toolbar"], .mbb-teaching-controls, .mbb-code-line-navigation',
                  )
                )
                  continue;
                const text = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
                while (text.nextNode()) {
                  if (!text.currentNode.textContent.trim()) continue;
                  range.selectNodeContents(text.currentNode);
                  if (
                    Array.from(range.getClientRects()).some((rect) => {
                      const x = rect.left + rect.width / 2;
                      const y = rect.top + rect.height / 2;
                      return (
                        rect.width > 0 &&
                        rect.height > 0 &&
                        y > 0 &&
                        y < innerHeight &&
                        paragraph.contains(document.elementFromPoint(x, y))
                      );
                    })
                  ) {
                    node = paragraph;
                    canRevealOrigin = () => {
                      const hidden = paragraph.closest(
                        '[hidden], [inert], [aria-hidden="true"], details:not([open])',
                      );
                      return (
                        destination.getClientRects().length > 0 &&
                        source.contains(paragraph) &&
                        (!hidden || hidden === source)
                      );
                    };
                    break;
                  }
                }
                if (node) break;
              }
            }
          }
        }
        let stage = null;
        // Sticky stage and line controls can occupy all three sample points.
        // Keep the real source block only for a jump between sibling stages.
        if (linked && (!node || node.contains(linked))) {
          const from = linked.closest('[data-mbb-teaching="step"]');
          const to = target.closest('[data-mbb-teaching="step"]');
          if (from && to && from !== to && from.parentElement === to.parentElement) {
            if (!node) node = linked.closest('pre');
            if (node && from.contains(node)) stage = from;
          }
        }
        const spot = {
          stage,
          node,
          canRevealOrigin,
          offset: node ? node.getBoundingClientRect().top - line : 0,
          y: scrollY,
          hash: link.hash,
          addressNote: !!linked,
        };
        pending = spot;
        requestAnimationFrame(() => {
          if (pending !== spot) return;
          pending = null;
          if (event.defaultPrevented || location.hash !== spot.hash) return;
          origin = spot;
          if (spot.addressNote) {
            note.replaceChildren(element('br'), caption);
            back.querySelector('span').append(note);
            back.setAttribute('aria-label', t.returnToReading);
            back.setAttribute('aria-describedby', note.id);
          } else {
            note.remove();
            back.removeAttribute('aria-label');
            back.removeAttribute('aria-describedby');
          }
          if (!toolbar.contains(back)) control.after(back, fold);
          if (
            inline &&
            event.detail === 0 &&
            document.activeElement !== target &&
            target.isConnected &&
            target.getClientRects().length
          )
            focusText(target);
        });
      };
      // Back and Forward can both run before the click's first animation frame.
      // Discard a pending jump as soon as the browser leaves its fragment.
      const followHistory = () => {
        if (pending && location.hash !== pending.hash) pending = null;
        if (origin && location.hash !== origin.hash) clear();
      };
      addEventListener('popstate', followHistory);
      addEventListener('hashchange', followHistory);
      addEventListener('pagehide', () => {
        pending = null;
        clear();
      });
      body?.addEventListener('click', (event) => {
        if (!plainClick(event)) return;
        const link = event.target.closest('a[href]');
        if (
          !(link instanceof HTMLAnchorElement) ||
          !link.hash ||
          link.href.split('#', 1)[0] !== location.href.split('#', 1)[0] ||
          link.hasAttribute('download') ||
          (link.target && link.target.toLowerCase() !== '_self') ||
          link.isContentEditable ||
          link.closest(
            '.pagenest-toc,[data-pagenest-generated],[data-mbb-generated],.pagenest-tool-host,[role="button"]',
          ) ||
          link.closest('.mbb-footnote-backrefs,.footnote-backref,[role="doc-backlink"]') ||
          link.matches('.wp-block-footnotes a[href$="-link"]')
        )
          return;
        remember(link, event, true);
      });
      toc.addEventListener(
        'click',
        (e) => {
          const link = e.target.closest('.pagenest-toc-row a[href^="#"]');
          if (!link || !plainClick(e)) return;
          // Close first so the phone's sticky header and reading position are
          // restored, then capture before the target's teaching fold opens.
          if (contents.dialog.open) overlays.close(contents.dialog);
          remember(link, e);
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
    const articleFooter = article.querySelector('.pagenest-article-footer');
    const placeToolbar = () => {
      const host = useHeader()
        ? headerActions
        : desktop.matches && desktopActions
          ? desktopActions
          : articleFooter;
      const focused = document.activeElement;
      if (host && toolbar.parentElement !== host) host.append(toolbar);
      syncContents?.();
      if (toolbar.contains(focused) && focused !== document.activeElement)
        (focused.hidden ? toc?.querySelector('summary') : focused)?.focus({ preventScroll: true });
    };
    placeToolbar();
    desktop.addEventListener('change', placeToolbar);
    mobile.addEventListener('change', placeToolbar);
    document.addEventListener('pagenest-reading-layout', placeToolbar);
    attachComments();
    document.addEventListener('pagenest-pc-ready', attachComments);
    document.body.classList.add('pagenest-has-reading-tools');
    if (
      article.matches('.type-post.status-publish:not(.post-password-protected)') &&
      window.ResizeObserver &&
      window.HTMLDialogElement?.prototype.showModal
    ) {
      const tables = article.querySelectorAll(
        ':scope > .pagenest-article-body .pagenest-table-scroll > table',
      );
      if (tables.length) tableReaders(tables);
    }

    function tableReaders(tables) {
      // Keep the readout outside the table. Native selection, find and printing
      // must see only the original cells, never a duplicate header or button.
      let active;
      const excluded =
        '[hidden],[inert],[aria-hidden="true"],[data-pagenest-private],[data-mbb-private],[data-pn-private],[data-private],.pagenest-exercise-hint,.private-note,.screen-reader-text,.sr-only,[contenteditable]';
      function readable(node) {
        return (
          node?.getClientRects().length &&
          !node.closest(excluded) &&
          !node.querySelector(
            excluded + ',script,style,math,mjx-container,.MathJax,.katex,.mbb-math',
          ) &&
          getComputedStyle(node).visibility === 'visible'
        );
      }
      const labelOf = (node) => {
        if (!readable(node)) return '';
        const value = node.innerText.trim().replace(/\s+/g, ' ');
        return value.length <= 100 ? value : '';
      };

      function explain(table, box, cell, name, dialog) {
        const same = active?.cell === cell;
        active?.stop();
        if (
          same ||
          !window.AbortController ||
          !readable(cell) ||
          cell.colSpan !== 1 ||
          cell.rowSpan !== 1 ||
          window.getSelection()?.isCollapsed === false
        )
          return;

        // Column geometry accounts for grouped headings and repeated names
        // without flattening the grid or changing rowspan/colspan.
        const rect = cell.getBoundingClientRect();
        const x = (rect.left + rect.right) / 2;
        const headers = [];
        for (const row of table.tHead?.rows || []) {
          const head = [...row.cells].find((th) => {
            // A pinned first header can cover the centre of a partly
            // visible neighbour. It never labels a data cell to its side.
            if (!th.cellIndex && cell.cellIndex && getComputedStyle(th).position === 'sticky')
              return false;
            const b = th.getBoundingClientRect();
            return th.tagName === 'TH' && b.left <= x && x < b.right;
          });
          const label = labelOf(head);
          if (label) headers.push(label);
        }
        if (!headers.length) return;
        const heading = cell.parentElement.querySelector(':scope > th[scope="row"]');
        const row = labelOf(heading);
        const title = [labelOf(table.caption) || name, row].filter(Boolean).join(' · ');
        const note = element('div', 'pagenest-table-context tex2jax_ignore');
        note.dataset.pagenestGenerated = '';
        const meta = element('div');
        meta.setAttribute('role', 'status');
        const copy = element('button', 'pagenest-table-copy', t.tableCopy || 'Copy cell');
        copy.type = 'button';
        note.append(meta, copy);
        box.after(note);
        meta.append(element('span', '', title), element('strong', '', headers.join(' › ')));

        const events = new AbortController();
        const { signal } = events;
        const highlights = window.Highlight && window.CSS?.highlights;
        if (highlights) {
          const value = document.createRange();
          value.selectNodeContents(cell);
          highlights.set('pagenest-table-value', new Highlight(value));
        }
        const changes = new MutationObserver(stop);
        changes.observe(table, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: [
            'hidden',
            'inert',
            'aria-hidden',
            'class',
            'style',
            'data-private',
            'data-mbb-private',
            'data-pn-private',
            'data-pagenest-private',
          ],
        });
        let frame;
        let away = false;
        let keyboard = false;
        function stop() {
          if (highlights) highlights.delete('pagenest-table-value');
          changes.disconnect();
          cancelAnimationFrame(frame);
          events.abort();
          note.remove();
          active = null;
        }
        function place() {
          frame = 0;
          if (!cell.isConnected || !cell.getClientRects().length) return stop();
          const b = box.getBoundingClientRect();
          const c = cell.getBoundingClientRect();
          const top = dialog
            ? Math.max(b.top, table.tHead?.getBoundingClientRect().bottom || 0)
            : readingLine();
          const bottom = dialog
            ? b.bottom
            : matchMedia('(max-width:767px)').matches ||
                getComputedStyle(toolbar).position === 'fixed'
              ? toolbar.getBoundingClientRect().top
              : innerHeight;
          const left = Math.max(b.left, c.left, 8);
          const right = Math.min(b.right, c.right, innerWidth - 8);
          const focus = document.activeElement;
          const link = table.contains(focus) && focus.closest('a[href]')?.getBoundingClientRect();
          away = left >= right || c.bottom <= top || c.top >= bottom;
          if (away && !link) return stop();
          if (note.style.maxWidth) note.style.removeProperty('max-width');
          let { width, height } = note.getBoundingClientRect();
          const above = c.top - height - 6;
          let y = above >= top ? above : c.bottom + 6;
          let start = Math.max(8, Math.min((left + right - width) / 2, innerWidth - width - 8));
          if (away) {
            // Keep the named action in document order while tabbing to a distant
            // link. Reveal its source again only when the action gets focus.
            y = link.top - top > bottom - link.bottom ? top : bottom - height;
          } else if (y + height > bottom) {
            // A tall cell and the fixed return bar can fill a landscape screen.
            // Use a free side of this row without covering its key or the hit.
            const pin =
              heading &&
              getComputedStyle(heading).position === 'sticky' &&
              heading.getBoundingClientRect();
            const before = left - (pin && pin.right <= left ? pin.right : Math.max(b.left, 8)) - 12;
            const after =
              (pin && pin.left >= right ? pin.left : Math.min(b.right, innerWidth - 8)) -
              right -
              12;
            const room = Math.max(before, after);
            if (room < 180) return stop();
            if (width > room) {
              note.style.maxWidth = room + 'px';
              ({ width, height } = note.getBoundingClientRect());
            }
            if (height > bottom - top) return stop();
            start = before >= after ? left - width - 6 : right + 6;
            y = Math.max(top, Math.min(bottom - height, (c.top + c.bottom - height) / 2));
          }
          if (
            link &&
            start < link.right &&
            start + width > link.left &&
            y < link.bottom + 3 &&
            y + height > link.top - 3
          ) {
            const below = Math.max(link.bottom, c.bottom) + 6;
            const upper = Math.min(link.top, c.top) - height - 6;
            if (below + height <= bottom) y = below;
            else if (upper >= top) y = upper;
          }
          note.style.left = start + 'px';
          note.style.top = y + 'px';
        }
        function restoreCell() {
          if (away) cell.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
          place();
        }
        active = { cell, stop };
        copy.addEventListener('click', async (event) => {
          if (!event.detail) keyboard = true;
          if (away) restoreCell();
          if (!readable(cell)) return stop();
          const text = cell.innerText;
          try {
            await navigator.clipboard.writeText(text);
            if (signal.aborted) return;
            copy.textContent = t.tableCopied || 'Copied';
            place();
          } catch {
            if (signal.aborted || !readable(cell) || cell.innerText !== text) return;
            const manual = element('textarea');
            manual.readOnly = true;
            manual.value = text;
            const help = t.tableManual || 'Copy the text below manually.';
            manual.setAttribute('aria-label', help);
            meta.textContent = help;
            copy.replaceWith(manual);
            place();
            manual.focus({ preventScroll: true });
            manual.select();
          }
        });
        // Keep the note beside its cell when the viewport changes.
        const reposition = () => {
          if (!frame) frame = requestAnimationFrame(place);
        };
        document.addEventListener('scroll', reposition, { capture: true, passive: true, signal });
        addEventListener('resize', reposition, { signal });
        window.visualViewport?.addEventListener('resize', reposition, { signal });
        table.addEventListener(
          'click',
          (event) => {
            if (event.target.closest('a[href]')) stop();
          },
          { signal },
        );
        for (const event of ['pointerdown', 'focusin']) {
          document.addEventListener(
            event,
            (e) => {
              if (event === 'focusin') {
                if (away && note.contains(e.target)) return restoreCell();
                if (table.contains(e.target) && e.target.closest('a[href]')) return reposition();
              }
              if (!cell.contains(e.target) && !note.contains(e.target) && e.target !== box) stop();
            },
            { capture: true, signal },
          );
        }
        document.addEventListener(
          'selectionchange',
          () => {
            if (!note.contains(document.activeElement) && !window.getSelection()?.isCollapsed)
              stop();
          },
          { signal },
        );
        document.addEventListener(
          'keydown',
          (event) => {
            if (event.key !== 'Escape') return;
            if (note.contains(document.activeElement)) {
              event.preventDefault();
              if (keyboard) focusText(cell);
              else box.focus({ preventScroll: true });
            }
            stop();
          },
          { signal },
        );
        for (const event of ['pagehide', 'beforeprint']) addEventListener(event, stop, { signal });
        place();
      }

      const readers = new WeakMap();
      const pending = new Set();
      const resize = new ResizeObserver((entries) => {
        // A new control row changes the height observed by the reading rail.
        // Wait until the resize delivery has finished before changing layout.
        if (!pending.size)
          requestAnimationFrame(() => {
            for (const update of pending) update();
            pending.clear();
          });
        for (const { target } of entries) pending.add(readers.get(target));
      });
      for (const [index, table] of tables.entries()) {
        const box = table.parentElement;
        // Keep live widgets, nested grids and generated content in their original context.
        if (
          box.closest(
            'table,dialog,.pagenest-tool-host,[data-mbb-teaching],[data-mbb-generated],[data-pagenest-generated],[contenteditable]',
          ) ||
          table.querySelector(
            'table,form,button,input,select,textarea,iframe,embed,object,video,audio,canvas,pre,[contenteditable],[data-mbb-teaching],.pagenest-tool-host',
          )
        )
          continue;
        let inline,
          expanded,
          max,
          rtl,
          pinned = 0;
        const name = t.table + ' ' + (index + 1);
        const label = labelOf(table.caption) || name;
        if (!box.hasAttribute('aria-description')) box.setAttribute('aria-description', label);
        function revealColumn(node) {
          const bounds = box.getBoundingClientRect();
          const left = bounds.left + (rtl ? 0 : pinned);
          const right = bounds.right - (rtl ? pinned : 0);
          const rect = node.getBoundingClientRect();
          // A tap can land on the exposed end of a cell behind a sticky
          // heading. Move only the obscured edge, preserving the row position.
          if (rect.width > right - left) return;
          const gap = Math.max(0, Math.min(8, (right - left - rect.width) / 2));
          if (rect.left < left) box.scrollLeft += rect.left - left - gap;
          else if (rect.right > right) box.scrollLeft += rect.right - right + gap;
        }
        function revealCell(cell) {
          if (
            (!expanded && !max && table.offsetHeight <= innerHeight) ||
            window.getSelection()?.isCollapsed === false
          )
            return;
          revealColumn(cell);
          explain(table, box, cell, name, expanded?.dialog);
        }
        box.addEventListener('focusin', (event) => {
          // An author link can have native focus behind the sticky row header.
          const link = event.target.closest('td a[href]');
          if (link && link.closest('table') === table) revealColumn(link);
        });
        box.addEventListener('click', (event) => {
          const cell = event.target.closest('td');
          if (
            !plainClick(event) ||
            !cell ||
            cell.closest('table') !== table ||
            event.target.closest(
              'a,button,label,input,textarea,select,summary,[role="button"],[contenteditable]',
            ) ||
            !readable(cell)
          )
            return;
          revealCell(cell);
        });
        function pan(direction) {
          const step = Math.max(48, box.clientWidth * 0.75 - pinned);
          box.scrollLeft += direction * step;
        }
        function controls(full) {
          const bar = element('div', 'pagenest-table-tools');
          bar.dataset.pagenestGenerated = '';
          bar.setAttribute('role', 'group');
          bar.setAttribute('aria-label', label);
          const arrows = element('div', 'pagenest-table-pan');
          const left = button(t.left, 'left', () => pan(-1));
          const right = button(t.right, 'right', () => pan(1));
          left.title = t.left;
          right.title = t.right;
          const action = full
            ? button(t.backToArticle, 'close', close)
            : button(t.expandTable, 'expandTable', open);
          if (full) action.dataset.pagenestDialogClose = '';
          else action.setAttribute('aria-haspopup', 'dialog');
          arrows.append(
            left,
            element('span', 'pagenest-table-pan-long', t.panTable),
            element('span', 'pagenest-table-pan-short', t.panTableShort || t.panTable),
            right,
          );
          bar.append(arrows);
          if (full) bar.append(element('strong', '', t.table));
          bar.append(action);
          return { bar, arrows, left, right, action };
        }
        function edges() {
          const active = expanded || inline;
          if (!active || max <= 1) return;
          const x = box.scrollLeft + (rtl ? max : 0);
          const edge = x <= 1 ? -1 : x >= max - 1 ? 1 : 0;
          if (active.edge === edge) return;
          active.edge = edge;
          active.left.setAttribute('aria-disabled', String(edge < 0));
          active.right.setAttribute('aria-disabled', String(edge > 0));
        }
        function update() {
          // Closed details can retain their last layout without a resize notification.
          if (!expanded && box.closest('details:not([open])')) {
            inline?.bar.remove();
            return;
          }
          max = box.scrollWidth - box.clientWidth;
          const overflow = box.clientWidth && max > 1;
          if (overflow) rtl = getComputedStyle(box).direction === 'rtl';
          const first = table.tBodies[0]?.rows[0]?.cells[0];
          const pin =
            overflow &&
            first?.matches('th[scope="row"]:not([colspan])') &&
            first.offsetWidth <= box.clientWidth * 0.38 &&
            !table.querySelector('th[rowspan],td[rowspan],thead th[colspan]');
          const simple =
            pin &&
            !table.querySelector('tbody tr > :first-child:not(th[scope="row"]),tbody [colspan]');
          pinned = (expanded ? pin : simple) ? first.offsetWidth : 0;
          box.classList.toggle('pagenest-table-keyed', !!simple && !expanded);
          if (expanded) {
            expanded.arrows.hidden = !overflow;
            expanded.dialog.classList.toggle('pagenest-table-pin', !!pin);
          } else if (!overflow) {
            if (inline?.bar.contains(document.activeElement)) box.focus({ preventScroll: true });
            inline?.bar.remove();
            return;
          } else {
            inline ??= controls(false);
            if (!inline.bar.isConnected) box.before(inline.bar);
          }
          edges();
        }
        function close() {
          if (expanded) overlays.close(expanded.dialog);
        }
        function open() {
          active?.stop();
          const { action } = inline;
          const top = action.getBoundingClientRect().top;
          const left = box.scrollLeft;
          const spacer = element('div', 'pagenest-table-scroll');
          spacer.style.height = box.getBoundingClientRect().height + 'px';
          spacer.setAttribute('aria-hidden', 'true');
          spacer.dataset.pagenestGenerated = '';
          const dialog = element('dialog', 'pagenest-reading-dialog pagenest-table-dialog');
          dialog.setAttribute('aria-label', table.caption?.textContent.trim() || t.table);
          expanded = { ...controls(true), dialog };
          dialog.append(expanded.bar);
          box.after(dialog);
          dialog.addEventListener('cancel', (e) => {
            e.preventDefault();
            close();
          });
          dialog.addEventListener('click', (e) => {
            if (e.target === dialog || (e.target.closest('a[href]') && plainClick(e))) close();
          });
          // Print the one original table in its article, never the modal or its spacer.
          addEventListener('beforeprint', close);
          addEventListener('pagehide', close);
          addEventListener('popstate', close);
          overlays.open(dialog, {
            trigger: action,
            onClose() {
              removeEventListener('beforeprint', close);
              removeEventListener('pagehide', close);
              removeEventListener('popstate', close);
              active?.stop();
              if (spacer.isConnected) spacer.replaceWith(box);
              dialog.remove();
              expanded = null;
              box.scrollTop = 0;
              box.scrollLeft = left;
              const delta = action.getBoundingClientRect().top - top;
              if (Math.abs(delta) >= 1) scrollBy({ top: delta, behavior: 'instant' });
              update();
            },
          });
          // Reuse the same table, labels and listeners. Leave the article's height intact.
          box.before(spacer);
          dialog.append(box);
          box.scrollLeft = left;
          update();
          expanded.action.focus({ preventScroll: true });
        }
        box.addEventListener('scroll', edges, { passive: true });
        box.addEventListener('keydown', (e) => {
          if (
            e.target !== box ||
            e.defaultPrevented ||
            e.isComposing ||
            e.shiftKey ||
            e.ctrlKey ||
            e.altKey ||
            e.metaKey ||
            !['ArrowLeft', 'ArrowRight'].includes(e.key) ||
            window.getSelection()?.isCollapsed === false
          )
            return;
          const previous = box.scrollLeft;
          box.scrollLeft += e.key === 'ArrowLeft' ? -48 : 48;
          if (previous !== box.scrollLeft) e.preventDefault();
        });
        for (const node of [table, box]) {
          readers.set(node, update);
          resize.observe(node);
        }
        for (
          let fold = box.closest('details');
          fold;
          fold = fold.parentElement?.closest('details')
        ) {
          fold.addEventListener('toggle', update);
        }
      }
    }
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
