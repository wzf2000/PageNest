(() => {
  'use strict';
  const l10n = {
    loading: 'Searching…',
    results: 'Suggestions: %s. Submit your search for all results.',
    empty: 'No suggestions found. Try another keyword or submit your search.',
    unavailable: 'Suggestions are unavailable. Press Enter to continue searching.',
    ...window.pagenestDiscoveryL10n,
  };
  const panel = document.querySelector('.pagenest-header-search');
  panel?.addEventListener('toggle', () => {
    if (panel.open) panel.querySelector('input')?.focus();
  });
  panel?.addEventListener('keydown', (event) => {
    if (
      (event.key !== 'Escape' && event.key !== 'Tab') ||
      !(event.target instanceof Element) ||
      !panel.open ||
      event.defaultPrevented ||
      event.isComposing ||
      event.keyCode === 229 ||
      event.target.closest('dialog, [role="dialog"], [aria-modal="true"]')
    )
      return;
    if (event.key === 'Tab') {
      // Let the browser choose the next tab stop before dismissing the popover.
      requestAnimationFrame(() => {
        if (!panel.contains(document.activeElement)) panel.open = false;
      });
      return;
    }
    event.preventDefault();
    panel.open = false;
    panel.querySelector('summary').focus();
  });
  document.addEventListener('click', (event) => {
    if (panel?.open && !panel.contains(event.target)) panel.open = false;
  });
  document.querySelectorAll('form[data-pagenest-search-endpoint]').forEach((form) => {
    const input = form.querySelector('[name="s"]');
    const kind = form.querySelector('[name="pn_kind"]');
    const results = form.querySelector('.pagenest-search-suggestions');
    const status = form.querySelector('.pagenest-search-status');
    const popover = form.closest('.pagenest-header-search');
    let timer,
      controller,
      resume = false,
      generation = 0;
    const reset = () => {
      generation++;
      clearTimeout(timer);
      timer = null;
      controller?.abort();
      controller = null;
      results.replaceChildren();
      results.hidden = true;
      status.textContent = '';
    };
    const update = () => {
      reset();
      const query = input.value.trim();
      if (Array.from(query).length < 2) return;
      const turn = generation;
      timer = setTimeout(async () => {
        timer = null;
        const requestController = new AbortController();
        controller = requestController;
        const timeout = setTimeout(() => requestController.abort(), 8000);
        status.textContent = l10n.loading;
        try {
          const url = new URL(form.dataset.pagenestSearchEndpoint, location.href);
          if (url.origin !== location.origin) throw new Error('Invalid search origin');
          url.searchParams.set('q', query.slice(0, 100));
          url.searchParams.set('kind', kind.value);
          for (const name of ['category', 'series', 'sort'])
            url.searchParams.set(
              name,
              form.querySelector(`[name="pn_${name}"]`)?.value ||
                (name === 'category' ? '0' : name === 'sort' ? 'relevance' : ''),
            );
          const response = await fetch(url, {
            signal: requestController.signal,
            credentials: 'omit',
            cache: 'no-store',
          });
          if (!response.ok) throw new Error('Search unavailable');
          const data = await response.json();
          if (turn !== generation) return;
          if (!Array.isArray(data.items)) throw new Error('Invalid results');
          data.items.slice(0, 8).forEach((item) => {
            const url = new URL(item.url, location.href);
            if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol))
              return;
            const li = document.createElement('li');
            const link = document.createElement('a');
            link.href = url.href;
            link.textContent = item.title;
            const label = document.createElement('small');
            label.textContent = item.kind_label;
            const detail = document.createElement('div');
            detail.append(link);
            const excerpt = document.createElement('p');
            const highlight = (target, text) => {
              const position = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
              if (position < 0) {
                target.textContent = text;
                return;
              }
              const mark = document.createElement('mark');
              mark.textContent = text.slice(position, position + query.length);
              target.append(
                document.createTextNode(text.slice(0, position)),
                mark,
                document.createTextNode(text.slice(position + query.length)),
              );
            };
            highlight(excerpt, String(item.excerpt || ''));
            detail.append(excerpt);
            for (const section of (item.sections || []).slice(0, 2)) {
              const sectionUrl = new URL(section.url, location.href);
              if (
                sectionUrl.origin !== location.origin ||
                !['http:', 'https:'].includes(sectionUrl.protocol)
              )
                continue;
              const a = document.createElement('a');
              a.href = sectionUrl.href;
              a.className = 'pagenest-search-section';
              highlight(a, String(section.title || ''));
              detail.append(a);
            }
            li.append(detail, label);
            results.append(li);
          });
          results.hidden = !results.childElementCount;
          status.textContent = results.childElementCount
            ? l10n.results.replace('%s', () => String(results.childElementCount))
            : l10n.empty;
        } catch (error) {
          if (turn === generation) status.textContent = l10n.unavailable;
        } finally {
          clearTimeout(timeout);
          if (turn === generation) controller = null;
        }
      }, 300);
    };
    popover?.addEventListener('toggle', () => {
      if (!popover.open && (timer || controller)) {
        reset();
        resume = true;
      } else if (popover.open && resume) {
        resume = false;
        update();
      }
    });
    // Suggestions stay ordinary links, with a keyboard path from the search field.
    input.addEventListener('keydown', (event) => {
      if (event.isComposing || event.keyCode === 229 || event.key !== 'ArrowDown') return;
      const first = !results.hidden && results.querySelector('a[href]');
      if (first) {
        event.preventDefault();
        first.focus();
      }
    });
    results.addEventListener('keydown', (event) => {
      if (
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const links = [...results.querySelectorAll('a[href]')];
      const index = links.indexOf(document.activeElement);
      if (index < 0) return;
      if (event.key === 'Escape' || (event.key === 'ArrowUp' && index === 0)) {
        event.preventDefault();
        input.focus();
      } else if (event.key === 'ArrowDown' && links[index + 1]) {
        event.preventDefault();
        links[index + 1].focus();
      } else if (event.key === 'ArrowUp' && links[index - 1]) {
        event.preventDefault();
        links[index - 1].focus();
      }
    });
    input.addEventListener('input', (event) => {
      if (!event.isComposing) update();
    });
    input.addEventListener('compositionstart', reset);
    input.addEventListener('compositionend', update);
    form
      .querySelectorAll('select, [name="pn_series"]')
      .forEach((control) => control.addEventListener('change', update));
    form.addEventListener('submit', reset);
  });
})();

// Follow a real same-tab result only. Navigation state is separate from history.state,
// which readers can use for their own stages. Never copy a URL into storage or markup.
(() => {
  'use strict';
  const nav = window.navigation;
  if (self !== top || !nav?.activation || !nav.updateCurrentEntry || !nav.traverseTo) return;
  const form = document.querySelector('.pagenest-header-search form.pagenest-search');
  if (!form) return;
  const home = new URL(form.action);
  const isResults = (href) => {
    if (!href) return false;
    const u = new URL(href);
    const allowed = new Set(['s', 'pn_kind', 'pn_category', 'pn_sort', 'pn_series', 'paged']);
    return (
      home.origin === location.origin &&
      u.origin === home.origin &&
      !u.username &&
      !u.password &&
      !u.hash &&
      (u.pathname === home.pathname ||
        (u.pathname.startsWith(home.pathname) &&
          /^page\/[1-9]\d*\/?$/.test(u.pathname.slice(home.pathname.length)))) &&
      u.searchParams.get('s')?.trim() &&
      [...u.searchParams.keys()].every(
        (key) => allowed.has(key) && u.searchParams.getAll(key).length === 1,
      )
    );
  };
  const results = document.querySelector('body.search-results main .pagenest-post-list');
  if (results && isResults(location.href)) {
    // Consume only our own state. A cancelled departure must not authorize
    // a subsequent unrelated visit, even to the same article.
    const consume = () => {
      const state = nav.currentEntry?.getState();
      const hit = state?.pagenestResult;
      if (
        !Number.isSafeInteger(hit?.post) ||
        !Number.isFinite(hit?.top) ||
        Object.keys(state).length !== 1
      )
        return;
      nav.updateCurrentEntry({ state: null });
      return hit;
    };
    nav.addEventListener('navigate', consume);
    window.addEventListener('pageshow', () => {
      const hit = consume();
      if (!hit || nav.activation.from?.getState()?.pagenestReturn !== nav.currentEntry.id) return;
      const title = results.querySelector('[data-result-post="' + hit.post + '"] h2 a');
      if (!title) return;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (document.activeElement !== document.body && document.activeElement !== title) return;
          title.focus({ preventScroll: true });
          const box = title.getBoundingClientRect();
          const y =
            hit.top >= 100 && hit.top + box.height <= innerHeight - 20 ? hit.top : innerHeight / 2;
          window.scrollBy({ top: box.top - y, behavior: 'instant' });
        }),
      );
    });
    window.addEventListener('click', (event) => {
      if (
        !event.isTrusted ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        !(event.target instanceof Element) ||
        nav.currentEntry.getState() != null
      )
        return;
      const link = event.target.closest('a[href]');
      const card = link?.closest('article[data-result-post]');
      const title = card?.querySelector('h2 a');
      if (
        !title ||
        !results.contains(card) ||
        link.target ||
        link.hasAttribute('download') ||
        link.origin !== location.origin ||
        link.pathname !== title.pathname ||
        link.search !== title.search ||
        !link.matches('h2 a, .pagenest-entry-image, .pagenest-search-sections a')
      )
        return;
      // No marker for a cancelled click, copied link or a newly opened tab.
      const mark = (move) => {
        if (
          !move.isTrusted ||
          move.navigationType !== 'push' ||
          move.destination.url !== link.href ||
          !move.userInitiated ||
          move.defaultPrevented
        )
          return;
        const hit = {
          post: Number(card.dataset.resultPost),
          top: Math.round(title.getBoundingClientRect().top),
        };
        nav.updateCurrentEntry({ state: { pagenestResult: hit } });
      };
      nav.addEventListener('navigate', mark, { once: true });
      setTimeout(() => nav.removeEventListener('navigate', mark), 0);
    });
    return;
  }
  const { from, navigationType } = nav.activation;
  if (
    navigationType !== 'push' ||
    !from ||
    from.index + 1 !== nav.currentEntry.index ||
    !document.body.classList.contains('single-post') ||
    !isResults(from.url)
  )
    return;
  const hit = from.getState()?.pagenestResult;
  if (!Number.isSafeInteger(hit?.post)) return;
  const labels = document.querySelector(
    'main .pagenest-reading-grid article#post-' +
      hit.post +
      ':not(.post-password-required,.status-private) > .pagenest-article-header .pagenest-entry-labels',
  );
  if (!labels) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pagenest-search-return';
  button.textContent = window.pagenestDiscoveryL10n?.backToSearch || 'Back to search results';
  const adjacent = labels
    .closest('article')
    .parentElement.querySelector(':scope > .pagenest-adjacent');
  const end = button.cloneNode(true);
  const remove = () => {
    button.remove();
    end.remove();
  };
  const back = () => {
    // Recheck the specific entry after the article has added history of its own.
    const source = nav.entries()[from.index];
    if (
      source?.id !== from.id ||
      source.key !== from.key ||
      source.index >= nav.currentEntry.index ||
      source.getState()?.pagenestResult?.post !== hit.post
    )
      return remove();
    if (nav.currentEntry.getState() == null) {
      nav.updateCurrentEntry({ state: { pagenestReturn: source.id } });
    }
    nav.traverseTo(source.key).finished.catch(remove);
  };
  button.addEventListener('click', back);
  labels.prepend(button);
  // Also offer a way back at the end when the two positions are a screen apart.
  if (adjacent) {
    requestAnimationFrame(() => {
      if (
        button.isConnected &&
        adjacent.getBoundingClientRect().top - labels.getBoundingClientRect().top > innerHeight
      ) {
        end.addEventListener('click', back);
        adjacent.prepend(end);
      }
    });
  }
  window.addEventListener('pagehide', remove, { once: true });
})();
