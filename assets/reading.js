(() => {
  'use strict';
  const l10n = {
    uploadImage: 'Upload image',
    body: 'Article body',
    toggleHeading: 'Expand or collapse: %s',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    currentPosition: 'Contains the current reading position',
    find: 'Find headings',
    cancel: 'Cancel',
    previousMatch: 'Previous match',
    nextMatch: 'Next match',
    noMatch: 'No matching headings',
    go: 'Go',
    ...window.pagenestReadingL10n,
  };
  document.querySelectorAll('.pagenest-comment-avatar img').forEach((img) => {
    const fallback = () => {
      img.hidden = true;
    };
    img.addEventListener('error', fallback);
    if (img.complete && !img.naturalWidth) fallback();
  });
  const commentArea = document.querySelector('.pagenest-comments');
  if (commentArea) {
    const labelUploads = () =>
      commentArea.querySelectorAll('.chevereto-pup-button').forEach((b) => {
        b.type = 'button';
        const label = b.querySelector('.chevereto-pup-button-text');
        if (label && label.textContent !== l10n.uploadImage) label.textContent = l10n.uploadImage;
      });
    labelUploads();
    new MutationObserver(labelUploads).observe(commentArea, { childList: true, subtree: true });
  }

  function placeHeaderActions() {
    const bar = document.querySelector('[data-pagenest-header-actions]');
    if (!bar) return;
    document.querySelectorAll('[data-pagenest-header-action]').forEach((action) => {
      bar.append(action);
    });
  }
  placeHeaderActions();
  document.addEventListener('pagenest-integration-ready', placeHeaderActions);
  // Keep only text and explicit math source, never clone heading IDs or controls.
  function appendHeadingLabel(parent, node) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.textContent));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches('span.mbb-math[data-mbb-tex]')) {
      const math = document.createElement('span');
      math.className = 'mbb-math';
      math.setAttribute('data-mbb-tex', node.getAttribute('data-mbb-tex'));
      math.textContent = '$' + node.getAttribute('data-mbb-tex') + '$';
      parent.append(math);
      return;
    }
    if (node.matches('script,style,button,input,[aria-hidden="true"]')) return;
    node.childNodes.forEach((child) => appendHeadingLabel(parent, child));
  }
  // Work only on the existing directory. Read labels before math is typeset
  // and keep the original links, IDs and disclosure controls throughout.
  function headingFinder(toc, nav, controls, entries, branches, setExpanded) {
    const normalize = (s) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    const labels = entries.map(({ link }) => normalize(link.textContent));
    const names = labels.filter(Boolean);
    if (names.length <= 12 || new Set(names).size < 2) return;

    const button = (text, handler, name) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = text;
      if (name) {
        el.setAttribute('aria-label', name);
        el.title = name;
      }
      el.addEventListener('click', handler);
      return el;
    };
    const bar = document.createElement('div');
    bar.className = 'pagenest-toc-bar';
    bar.dataset.pagenestGenerated = '';
    const trigger = button(l10n.find, open);
    trigger.className = 'pagenest-toc-find';
    controls.append(trigger);
    bar.append(controls);
    nav.before(bar);

    let panel, input, status, prev, next, go, scroller, scroll, folds;
    let hits = [];
    let index = 0;
    let composing = false;
    let commitFrame = 0;

    function select(step) {
      if (!hits.length) return;
      hits[index]?.row.classList.remove('pagenest-toc-selected');
      index = (index + step + hits.length) % hits.length;
      const { row, link } = hits[index];
      row.classList.add('pagenest-toc-selected');
      status.textContent = index + 1 + ' / ' + hits.length;
      input.setAttribute('aria-description', status.textContent + ' · ' + link.textContent.trim());
      // scrollIntoView would also move the article. Pan the directory only.
      const bounds = scroller.getBoundingClientRect();
      const top = Math.max(bounds.top, bar.getBoundingClientRect().bottom);
      const bottom = Math.min(bounds.bottom, window.visualViewport?.height || innerHeight);
      const rect = row.getBoundingClientRect();
      if (rect.top < top || rect.bottom > bottom) {
        scroller.scrollTop += rect.top - top - Math.max(0, (bottom - top - rect.height) / 2);
      }
    }
    function filter() {
      if (composing || !panel) return;
      const query = normalize(input.value);
      hits[index]?.row.classList.remove('pagenest-toc-selected');
      index = 0;
      hits = query ? entries.filter((entry, i) => labels[i].includes(query)) : [];
      const matches = new Set(hits);
      const visible = new Set(hits);
      for (const hit of hits) {
        for (let p = hit.parent; p; p = p.parent) visible.add(p);
      }
      toc.classList.toggle('pagenest-toc-filtered', !!query);
      for (const entry of entries) {
        const hide = !!query && !visible.has(entry);
        if (entry.item.hidden !== hide) entry.item.hidden = hide;
        entry.row.classList.toggle('pagenest-toc-match', matches.has(entry));
        if (entry.toggle) {
          const expand = query ? visible.has(entry) : folds.has(entry);
          if (entry.children.hidden === expand) setExpanded(entry, expand);
        }
      }
      prev.hidden = next.hidden = hits.length < 2;
      go.hidden = !hits.length;
      status.textContent = query && !hits.length ? l10n.noMatch : '';
      input.removeAttribute('aria-description');
      if (hits.length) select(0);
      else scroller.scrollTop = query ? 0 : scroll;
    }
    function close(focus = false) {
      if (!panel) return;
      composing = false;
      cancelAnimationFrame(commitFrame);
      commitFrame = 0;
      input.value = '';
      filter();
      panel.remove();
      panel = null;
      controls.hidden = false;
      toc.classList.remove('pagenest-toc-finding');
      scroller.scrollTop = scroll;
      if (focus) trigger.focus({ preventScroll: true });
    }
    function jump() {
      if (!composing && !commitFrame) hits[index]?.link.click();
    }
    function open() {
      scroller = toc.closest('dialog,.pagenest-reading-rail') || nav;
      scroll = scroller.scrollTop;
      folds = new Set(branches.filter((e) => !e.children.hidden));
      controls.hidden = true;
      toc.classList.add('pagenest-toc-finding');
      panel = document.createElement('div');
      panel.className = 'pagenest-toc-finder';
      input = document.createElement('input');
      input.type = 'search';
      input.placeholder = l10n.find;
      input.setAttribute('aria-label', l10n.find);
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.enterKeyHint = 'go';
      input.addEventListener('compositionstart', () => (composing = true));
      input.addEventListener('compositionend', () => {
        composing = false;
        // Some IMEs dispatch the confirming Enter after compositionend.
        commitFrame = requestAnimationFrame(() => (commitFrame = 0));
        filter();
      });
      input.addEventListener('input', filter);
      status = document.createElement('span');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-atomic', 'true');
      prev = button('↑', () => select(-1), l10n.previousMatch);
      next = button('↓', () => select(1), l10n.nextMatch);
      go = button(l10n.go, jump);
      prev.hidden = next.hidden = go.hidden = true;
      const line = document.createElement('div');
      line.append(
        input,
        button(l10n.cancel, () => close(true)),
      );
      panel.append(line, status, prev, next, go);
      bar.append(panel);
      input.focus({ preventScroll: true });
    }
    toc.addEventListener('keydown', (event) => {
      if (
        !panel ||
        event.defaultPrevented ||
        composing ||
        event.isComposing ||
        event.keyCode === 229
      )
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
      } else if (
        event.target === input &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey
      ) {
        if (event.key === 'Enter') {
          event.preventDefault();
          jump();
        } else if (hits.length && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault();
          select(event.key === 'ArrowUp' ? -1 : 1);
        }
      }
    });
    toc.addEventListener('toggle', () => {
      if (!toc.open) close();
    });
    document.addEventListener('pagenest-overlay-change', () => {
      if (panel && toc.closest('dialog:not([open])')) close();
    });
    addEventListener('pagehide', () => close());
    return {
      bar,
      close,
      get open() {
        return !!panel;
      },
    };
  }
  const body = document.querySelector('.pagenest-article-body'),
    toc = document.querySelector('.pagenest-toc');
  const revealTeachingTarget = (target) => {
    if (target) window.MarkBridgeTeaching?.revealTarget(target);
  };
  if (body && toc) {
    let headings = [...body.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(
      (h) => h.textContent.trim() && !h.closest('[data-mbb-generated],[data-pagenest-generated]'),
    );
    if (!headings.length) headings = [body];
    if (headings.length) {
      const entries = [];
      const stack = [];
      const branches = [];
      const nav = toc.querySelector('nav');
      const tree = document.createElement('ul');
      tree.className = 'pagenest-toc-tree';
      nav.append(tree);
      const setExpanded = (entry, expanded) => {
        entry.children.hidden = !expanded;
        entry.toggle.setAttribute('aria-expanded', String(expanded));
      };
      headings.forEach((h, i) => {
        if (!h.id) {
          let id = 'pagenest-section-' + (i + 1);
          while (document.getElementById(id)) id += '-x';
          h.id = id;
        }
        const level = Number(h.tagName.slice(1)) || 2;
        while (stack.length && stack.at(-1).level >= level) stack.pop();
        const parent = stack.at(-1) || null;
        const item = document.createElement('li');
        const row = document.createElement('div');
        row.className = 'pagenest-toc-row';
        const a = document.createElement('a');
        a.href = '#' + encodeURIComponent(h.id);
        if (h === body) a.textContent = l10n.body;
        else appendHeadingLabel(a, h);
        row.append(a);
        item.append(row);
        const children = document.createElement('ul');
        children.className = 'pagenest-toc-children';
        let groupId = 'pagenest-toc-group-' + (i + 1);
        while (document.getElementById(groupId)) groupId += '-x';
        children.id = groupId;
        const entry = { heading: h, level, parent, item, row, link: a, children };
        (parent ? parent.children : tree).append(item);
        entries.push(entry);
        stack.push(entry);
      });
      entries.forEach((entry) => {
        if (!entry.children.childElementCount) {
          entry.row.classList.add('pagenest-toc-leaf');
          return;
        }
        if (!entry.parent) tree.classList.add('pagenest-toc-has-branches');
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'pagenest-toc-toggle';
        toggle.setAttribute(
          'aria-label',
          l10n.toggleHeading.replace('%s', () => entry.heading.textContent.trim()),
        );
        toggle.setAttribute('aria-controls', entry.children.id);
        entry.toggle = toggle;
        entry.row.prepend(toggle);
        entry.item.append(entry.children);
        setExpanded(entry, headings.length <= 12 || !entry.parent);
        toggle.addEventListener('click', () => {
          setExpanded(entry, entry.children.hidden);
          update();
        });
        branches.push(entry);
      });
      const controls = document.createElement('div');
      controls.className = 'pagenest-toc-controls';
      if (branches.length) {
        [
          [l10n.expandAll, true],
          [l10n.collapseAll, false],
        ].forEach(([label, expanded]) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = label;
          button.addEventListener('click', () => {
            branches.forEach((entry) => setExpanded(entry, expanded));
            update();
          });
          controls.append(button);
        });
        nav.before(controls);
      }
      let finder;
      const article = body.closest('.pagenest-reading-grid .pagenest-article');
      if (
        entries.length > 12 &&
        article?.querySelector(':scope > .pagenest-article-footer') &&
        !article.matches(
          '.pagenest-page,.pagenest-tool-page,.post-password-required,.post-password-protected',
        )
      ) {
        finder = headingFinder(toc, nav, controls, entries, branches, setExpanded);
      }
      const revealHash = () => {
        finder?.close();
        let id;
        try {
          id = decodeURIComponent(location.hash.slice(1));
        } catch {
          return;
        }
        const target = document.getElementById(id);
        // Back/forward restores an explicit teaching view, including a closed fold at this hash.
        // A user clicking a directory link still explicitly reveals its target below.
        if (!window.MarkBridgeTeaching?.hasCurrentHistoryView?.()) revealTeachingTarget(target);
        // Legacy empty anchors immediately preceding a heading share its directory branch.
        const entry = entries.find(
          (e) =>
            e.heading === target ||
            (target?.matches('a[id]:empty,span[id]:empty') &&
              target.nextElementSibling === e.heading),
        );
        if (!entry) return;
        for (let parent = entry.parent; parent; parent = parent.parent) setExpanded(parent, true);
        update();
      };
      addEventListener('hashchange', revealHash);
      toc.addEventListener('click', (event) => {
        const link = event.target.closest('a[href^="#"]');
        if (
          !link ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        try {
          const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
          finder?.close();
          revealTeachingTarget(target);
          if (event.detail === 0 && target) {
            // The modal restores its opener on close. Keyboard navigation should
            // continue at the requested text, after the link's native hash action.
            requestAnimationFrame(() => {
              if (!target.isConnected || !target.getClientRects().length) return;
              if (!target.hasAttribute('tabindex')) {
                target.setAttribute('tabindex', '-1');
                target.addEventListener('blur', () => target.removeAttribute('tabindex'), {
                  once: true,
                });
              }
              target.focus({ preventScroll: true });
            });
          }
        } catch {
          // Malformed fragment links remain subject to normal browser handling.
        }
      });
      const renderMath = () => window.MBB_MATH?.typeset(toc);
      renderMath();
      // Also cover a renderer script loaded after the directory script.
      if (document.readyState !== 'complete') addEventListener('load', renderMath, { once: true });
      toc.hidden = false;
      const anchor = document.createComment('desktop directory');
      toc.before(anchor);
      const mq = matchMedia('(max-width:1023px)');
      const place = () => {
        finder?.close();
        if (mq.matches) {
          body.prepend(toc);
          toc.classList.add('pagenest-mobile-toc');
          toc.open = false;
        } else {
          anchor.after(toc);
          toc.classList.remove('pagenest-mobile-toc');
          toc.open = true;
        }
        document.dispatchEvent(new Event('pagenest-toc-placed'));
      };
      place();
      mq.addEventListener('change', place);
      document.addEventListener('pagenest-toc-place-request', place);
      let queued = false;
      let active = -1;
      let lastVisible = null;
      let markedBranch = null;
      const headingTop = (heading) => {
        const rect = heading.getClientRects()[0];
        if (!rect) return null;
        if (
          heading.checkVisibility
            ? !heading.checkVisibility()
            : heading.closest('details:not([open])')
        )
          return null;
        return rect.top;
      };
      let ordered = true;
      const findCurrent = (scrolling) => {
        const limit = getReadingTop() + 120;
        // Check live bounds, not cached offsets. A jump, fold or section change
        // falls back to the full scan, including headings in hidden stages.
        if (scrolling && ordered && active >= 0) {
          const top = headingTop(headings[active]);
          const next = active === headings.length - 1 ? Infinity : headingTop(headings[active + 1]);
          if (top !== null && (active === 0 || top <= limit) && next !== null && next > limit)
            return active;
        }
        // Columns can present a different visual order than the source.
        ordered = true;
        let previous = -Infinity;
        let next = -1;
        headings.forEach((h, i) => {
          const top = headingTop(h);
          if (top === null) return;
          if (top < previous) ordered = false;
          previous = top;
          if (next === -1 || top <= limit) next = i;
        });
        return next;
      };
      const update = (scrolling = false) => {
        const next = findCurrent(scrolling);
        if (next !== active) {
          entries[active]?.link.removeAttribute('aria-current');
          entries[next]?.link.setAttribute('aria-current', 'location');
          active = next;
        }
        let visible = entries[active] || null;
        for (let parent = visible?.parent; parent; parent = parent.parent) {
          if (parent.children.hidden) visible = parent;
        }
        const branch = visible === entries[active] ? null : visible;
        if (branch !== markedBranch) {
          markedBranch?.row.classList.remove('pagenest-toc-contains-current');
          markedBranch?.toggle.removeAttribute('title');
          if (branch) {
            branch.row.classList.add('pagenest-toc-contains-current');
            branch.toggle.title = l10n.currentPosition;
          }
          markedBranch = branch;
        }
        if (visible === lastVisible || finder?.open) return;
        lastVisible = visible;
        if (!visible) return;
        const rail = toc.closest('.pagenest-reading-rail');
        if (
          rail &&
          !mq.matches &&
          !document.documentElement.classList.contains('pagenest-overlay-open') &&
          !rail.classList.contains('pagenest-panel-active') &&
          (!rail.contains(document.activeElement) ||
            document.activeElement.closest('.pagenest-reading-tools')) &&
          !rail.matches(':hover') &&
          getComputedStyle(rail).overflowY === 'auto'
        ) {
          const bounds = rail.getBoundingClientRect();
          const row = visible.row.getBoundingClientRect();
          const offset = getComputedStyle(rail).getPropertyValue('--pagenest-rail-actions-height');
          const top = bounds.top + (parseFloat(offset) || 0) + (finder?.bar.offsetHeight || 0);
          // Scroll this rail only, never the article or a reader's focused control.
          if (row.height > bounds.bottom - top || row.top < top)
            rail.scrollTop += Math.floor(row.top - top) - 8;
          else if (row.bottom > bounds.bottom)
            rail.scrollTop += Math.ceil(row.bottom - bounds.bottom) + 8;
        }
      };
      addEventListener(
        'scroll',
        () => {
          if (!queued) {
            queued = true;
            requestAnimationFrame(() => {
              queued = false;
              update(true);
            });
          }
        },
        { passive: true },
      );
      document.addEventListener('mbb:teaching-change', () => update());
      new ResizeObserver(() => {
        if (!document.documentElement.classList.contains('pagenest-overlay-open')) update();
      }).observe(body);
      update();
      revealHash();
    }
  }
  document.querySelectorAll('.pagenest-page .game-container').forEach((game) => {
    const frame = document.createElement('div');
    frame.className = 'pagenest-game-fit';
    game.before(frame);
    frame.append(game);
    const fit = () => {
      const scale = Math.min(1, frame.clientWidth / game.offsetWidth);
      game.style.transform = 'scale(' + scale + ')';
      frame.style.height = game.offsetHeight * scale + 'px';
    };
    new ResizeObserver(fit).observe(frame);
    fit();
  });
  if (location.hash) {
    const reveal = () => {
      // Loading images may finish after the reader has already changed a stage
      // or closed a disclosure. Honor that explicit view as on hashchange.
      if (window.MarkBridgeTeaching?.hasCurrentHistoryView?.()) return;
      let id;
      try {
        id = decodeURIComponent(location.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (target) {
        revealTeachingTarget(target);
        target.scrollIntoView();
      }
    };
    if (window.MathJax?.Hub) MathJax.Hub.Queue(reveal);
    else addEventListener('load', reveal, { once: true });
  }

  function getReadingTop() {
    const admin = document.getElementById('wpadminbar');
    const header = document.querySelector('.pagenest-header');
    const adminBottom = admin ? Math.max(0, admin.getBoundingClientRect().bottom) : 0;
    const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    return Math.max(adminBottom, headerBottom, 0) + 16;
  }
  const rail = document.querySelector('.pagenest-reading-rail');
  if (rail || document.querySelector('.pagenest-header-two-row')) {
    const header = document.querySelector('.pagenest-header');
    const mobile = matchMedia('(max-width:767px)');
    let queued = false;
    const size = () => {
      queued = false;
      const top = getReadingTop();
      document.documentElement.style.setProperty('--pagenest-reading-top', `${top}px`);
      // An upward fragment jump brings the translated phone header back into view.
      const anchorTop =
        rail && mobile.matches && header ? Math.max(top, header.offsetHeight + 16) : top;
      document.documentElement.style.setProperty('--pagenest-anchor-top', `${anchorTop + 8}px`);
      rail?.classList.toggle('pagenest-reading-short', innerHeight - top < 380);
      document.dispatchEvent(new Event('pagenest-reading-layout'));
    };
    const schedule = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(size);
      }
    };
    size();
    addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    new ResizeObserver(schedule).observe(header || rail);
    const admin = document.getElementById('wpadminbar');
    if (admin) new ResizeObserver(schedule).observe(admin);
  }
})();
