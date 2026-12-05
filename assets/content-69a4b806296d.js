(() => {
  'use strict';
  const l10n = {
    tableLabel: 'Horizontally scrollable table',
    ...window.pagenestContentL10n,
  };
  const wrap = () => {
    const aliases = window.PageNestContentAliases;
    if (aliases && typeof aliases === 'object' && !Array.isArray(aliases)) {
      const valid = Object.entries(aliases).filter(
        ([from, to]) =>
          typeof to === 'string' && /^[a-zA-Z0-9_-]+$/.test(from) && /^[a-zA-Z0-9_-]+$/.test(to),
      );
      document.querySelectorAll('.editormd-preview-container [class]').forEach((node) => {
        valid.forEach(([from, to]) => {
          if (node.classList.contains(from)) node.classList.add(to);
        });
      });
    }
    document
      .querySelectorAll('.pagenest-article-body table, .editormd-preview-container table')
      .forEach((table) => {
        if (table.parentElement.classList.contains('pagenest-table-scroll')) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'pagenest-table-scroll';
        wrapper.tabIndex = 0;
        wrapper.setAttribute('role', 'region');
        wrapper.setAttribute('aria-label', l10n.tableLabel);
        table.before(wrapper);
        wrapper.append(table);
      });
  };
  wrap();
  if (document.querySelector('.editormd'))
    new MutationObserver(wrap).observe(document.body, { childList: true, subtree: true });
})();

// Keep mounted tools connected so late layout cannot drop focus or close dialogs.
document.querySelectorAll('.pagenest-tool-page .pagenest-article-body').forEach((body) => {
  const hosts = [...body.querySelectorAll('.pagenest-tool-host')];
  if (!hosts.length) return;
  const isResource = (node) => ['LINK', 'STYLE', 'SCRIPT'].includes(node.nodeName);
  // WebKit can close a live dialog even when moving its host just one level.
  // Leave MarkBridge's tool container in place and move the article markup instead.
  const containers = new Set();
  for (const wrapper of body.querySelectorAll(':scope > div.mbb-document[data-mbb-content-view]')) {
    const tools = [...wrapper.querySelectorAll('.pagenest-tool-host')];
    if (!tools.length || tools.some((tool) => tool.parentNode !== wrapper)) continue;
    const guide = document.createElement('div');
    guide.className = wrapper.className;
    guide.dataset.mbbContentView = wrapper.dataset.mbbContentView;
    wrapper.classList.remove('mbb-document', 'tex2jax_ignore');
    delete wrapper.dataset.mbbContentView;
    wrapper.before(guide);
    for (const node of [...wrapper.childNodes]) {
      if (tools.includes(node)) continue;
      if (isResource(node)) wrapper.before(node);
      else guide.append(node);
    }
    containers.add(wrapper);
  }
  const roots = [
    ...new Set(hosts.map((host) => (containers.has(host.parentNode) ? host.parentNode : host))),
  ];
  // Older pages can wrap a shortcode in other markup. Lift only those hosts,
  // working backwards so the following host is already a direct child.
  for (let i = roots.length - 1; i >= 0; i--) {
    const host = roots[i];
    if (host.parentNode === body) continue;
    const next = roots[i + 1] || null;
    if (body.moveBefore) body.moveBefore(host, next);
    else body.insertBefore(host, next);
  }
  const resources = document.createDocumentFragment();
  const details = document.createElement('details');
  details.className = 'pagenest-tool-guide';
  const summary = document.createElement('summary');
  summary.textContent = '使用说明与规则';
  details.append(summary);
  [...body.childNodes].forEach((node) => {
    if (roots.includes(node)) return;
    // Shortcode resources belong to the tool, even when there is no guide text.
    if (isResource(node)) resources.append(node);
    else details.append(node);
  });
  body.append(resources);
  if (
    details.textContent.replace(summary.textContent, '').trim() ||
    details.querySelector('img,video,iframe')
  )
    body.append(details);
  // An explicitly opted-in, registered tool owns its UI typography. Keep
  // ordinary articles and older tool renderers on their existing layout.
  if (hosts.length === 1 && hosts[0].querySelector(':scope > [data-tool-layout="studio"]')) {
    body.classList.replace('pagenest-article-body', 'pagenest-tool-body');
    body.closest('article')?.classList.add('pagenest-tool-studio');
    body.closest('.pagenest-page-column')?.classList.add('pagenest-studio-column');
    body.closest('.pagenest-main')?.classList.add('pagenest-studio-main');
  }
});
