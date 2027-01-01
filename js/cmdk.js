(function() {
  'use strict';
  if (window.__xianhuaCmdkBound) return;
  window.__xianhuaCmdkBound = true;

  let overlay, input, results, selectedIndex = -1;
  let pagefind, searchTimeout;
  let boundKeydown, boundClick;
  let searchGeneration = 0;
  let lastNavId = -1;

  const QUICK_NAV = [
    { label: '随便看看', href: '/random/', meta: '随机一篇', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>' },
    { label: '足迹地图', href: '/places/', meta: '去过的地方', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' },
    { label: '阅读清单', href: '/readlist/', meta: '书架记录', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' },
    { label: '电影清单', href: '/light/', meta: '观影记录', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/></svg>' },
    { label: '写作统计', href: '/stats/', meta: '字数与热力图', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>' },
    { label: '文章归档', href: '/archive/', meta: '全部文章', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>' },
  ];

  function buildSafeExcerpt(rawHtml, maxChars) {
    const frag = document.createDocumentFragment();
    if (!rawHtml) return frag;
    const tpl = document.createElement('template');
    tpl.innerHTML = String(rawHtml);
    let remaining = maxChars;
    let truncated = false;

    const walk = (node, inMark) => {
      if (truncated || remaining <= 0) {
        if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.length > 0) {
          truncated = true;
        }
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue || '';
        if (!text) return;
        const slice = text.slice(0, remaining);
        remaining -= slice.length;
        if (inMark) {
          const mark = document.createElement('mark');
          mark.className = 'search-highlight';
          mark.textContent = slice;
          frag.appendChild(mark);
        } else {
          frag.appendChild(document.createTextNode(slice));
        }
        if (text.length > slice.length) truncated = true;
        return;
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        const isMark = inMark || node.tagName.toLowerCase() === 'mark';
        node.childNodes.forEach(function(child) {
          walk(child, isMark);
        });
      }
    };

    tpl.content.childNodes.forEach(function(child) {
      walk(child, false);
    });
    if (truncated) frag.appendChild(document.createTextNode('…'));
    return frag;
  }

  function renderQuickActions() {
    if (!results) return;
    const isDark = document.documentElement.classList.contains('dark');
    const themeLabel = isDark ? '切换为浅色模式' : '切换为深色模式';
    const themeIcon = isDark
      ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
      : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

    results.innerHTML =
      '<div class="cmdk-group-title">快捷直达</div>' +
      QUICK_NAV.map(function(item) {
        return '<a href="' + item.href + '" class="cmdk-action-item" data-cmdk-item>' +
          '<span class="cmdk-action-icon" aria-hidden="true">' + item.icon + '</span>' +
          '<span class="cmdk-action-label">' + item.label + '</span>' +
          '<span class="cmdk-action-meta">' + item.meta + '</span>' +
        '</a>';
      }).join('') +
      '<div class="cmdk-group-title">偏好设置</div>' +
      '<button type="button" class="cmdk-action-item" data-cmdk-item data-action="toggle-theme">' +
        '<span class="cmdk-action-icon" aria-hidden="true">' + themeIcon + '</span>' +
        '<span class="cmdk-action-label">' + themeLabel + '</span>' +
        '<span class="cmdk-action-meta">外观</span>' +
      '</button>';

    results.classList.add('has-results');
    selectedIndex = -1;
  }

  function cleanup() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null; input = null; results = null;
    if (boundKeydown) document.removeEventListener('keydown', boundKeydown);
    if (boundClick) document.removeEventListener('click', boundClick);
    boundKeydown = null;
    boundClick = null;
  }

  function init() {
    const navId = window.__xianhuaNavId || 0;
    if (lastNavId === navId) return;
    lastNavId = navId;
    cleanup();

    // Create DOM
    overlay = document.createElement('div');
    overlay.className = 'cmdk-overlay';
    overlay.innerHTML =
      '<div class="cmdk-modal" role="dialog" aria-modal="true" aria-label="站内搜索与快捷操作">' +
        '<div class="cmdk-input-wrap">' +
          '<svg class="cmdk-search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
          '<input class="cmdk-input" id="cmdk-input" type="search" placeholder="搜索文章，或直达常用页面…" autocomplete="off" autocorrect="off" spellcheck="false">' +
          '<kbd class="cmdk-esc-hint">ESC</kbd>' +
        '</div>' +
        '<div class="cmdk-results" id="cmdk-results"></div>' +
        '<div class="cmdk-footer">' +
          '<span><kbd class="cmdk-key">↑</kbd><kbd class="cmdk-key">↓</kbd> 导航</span>' +
          '<span><kbd class="cmdk-key">↵</kbd> 打开</span>' +
          '<span><kbd class="cmdk-key">ESC</kbd> 关闭</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    input = document.getElementById('cmdk-input');
    results = document.getElementById('cmdk-results');

    // Keyboard shortcut
    boundKeydown = function(e) {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
      // Forward slash (not in input)
      if (e.key === '/' && !e.ctrlKey && !e.metaKey &&
          e.target && e.target.matches && !e.target.matches('input, textarea, [contenteditable]')) {
        e.preventDefault();
        open();
      }
      // ESC to close
      if (e.key === 'Escape' && overlay.classList.contains('active')) {
        close();
      }
      // Arrow navigation when open
      if (overlay.classList.contains('active') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        navigate(e.key === 'ArrowDown' ? 1 : -1);
      }
      // Enter to go
      if (overlay.classList.contains('active') && e.key === 'Enter') {
        e.preventDefault();
        go();
      }
    };
    document.addEventListener('keydown', boundKeydown);

    // Input handler
    input.addEventListener('input', function() {
      searchGeneration++;
      selectedIndex = -1;
      clearTimeout(searchTimeout);
      let q = input.value.trim();
      if (q.length < 1) {
        renderQuickActions();
        return;
      }
      searchTimeout = setTimeout(function() { doSearch(q); }, 150);
    });

    // Quick actions & result clicks
    results.addEventListener('click', function(e) {
      const actionBtn = e.target && e.target.closest ? e.target.closest('[data-action="toggle-theme"]') : null;
      if (actionBtn) {
        e.preventDefault();
        const toggle = document.getElementById('theme-toggle-nav');
        if (toggle) toggle.click();
        close();
        return;
      }
      const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (link) close();
    });

    // Click outside to close
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) close();
    });

    // Trigger buttons (top bar / mobile drawer)
    boundClick = function(e) {
      if (e.target && e.target.closest && e.target.closest('[data-cmdk-trigger]')) {
        e.preventDefault();
        open();
      }
    };
    document.addEventListener('click', boundClick);
  }

  async function open() {
    overlay.classList.add('active');
    if (!input.value.trim()) renderQuickActions();
    input.focus();
    requestAnimationFrame(function() {
      if (overlay && overlay.classList.contains('active') && input) input.focus();
    });
    if (!pagefind) {
      try { pagefind = await import('/pagefind/pagefind.js'); if (input.value.trim()) doSearch(input.value.trim()); }
      catch { if (input.value.trim()) results.textContent = '搜索暂不可用，请稍后重试'; }
    }
  }

  function close() {
    overlay.classList.remove('active');
    searchGeneration++;
    clearTimeout(searchTimeout);
    input.value = '';
    results.innerHTML = '';
    results.classList.remove('has-results');
    selectedIndex = -1;
  }

  function doSearch(q) {
    if (!pagefind) {
      results.innerHTML = '<div class="cmdk-empty">正在加载搜索索引…</div>';
      results.classList.add('has-results');
      return;
    }
    const generation = ++searchGeneration;
    pagefind.search(q).then(function(searchResults) {
      if (generation !== searchGeneration || input.value.trim() !== q) return;
      if (!searchResults || !searchResults.results) {
        results.innerHTML = '<div class="cmdk-empty">未找到匹配文章</div>';
        results.classList.add('has-results');
        return;
      }
      return Promise.all(searchResults.results.slice(0, 10).map(function(r) { return r.data(); }))
        .then(function(data) {
          if (generation !== searchGeneration || input.value.trim() !== q) return;
          if (data.length === 0) {
            results.innerHTML = '<div class="cmdk-empty">未找到匹配文章</div>';
            results.classList.add('has-results');
            return;
          }
          results.replaceChildren();
          data.forEach(function(item, i) {
            const href = typeof item.url === 'string' && item.url.startsWith('/') ? item.url : '#';
            const link = document.createElement('a');
            link.href = href;
            link.className = 'cmdk-result-item';
            link.setAttribute('data-cmdk-item', '');
            link.setAttribute('data-index', String(i));

            const title = document.createElement('span');
            title.className = 'cmdk-result-title';
            title.textContent = item.meta && item.meta.title ? item.meta.title : '';
            link.appendChild(title);

            if (item.excerpt) {
              const excerpt = document.createElement('span');
              excerpt.className = 'cmdk-result-excerpt';
              excerpt.appendChild(buildSafeExcerpt(item.excerpt, 100));
              link.appendChild(excerpt);
            }

            results.appendChild(link);
          });
          results.classList.add('has-results');
          selectedIndex = -1;
        });
    }).catch(function() { if (generation === searchGeneration) results.textContent = '搜索失败，请重试'; });
  }

  function getItems() {
    return results.querySelectorAll('.cmdk-result-item, .cmdk-action-item');
  }

  function navigate(dir) {
    let items = getItems();
    if (items.length === 0) return;
    if (items[selectedIndex]) items[selectedIndex].classList.remove('selected');
    selectedIndex = Math.max(0, Math.min(items.length - 1, selectedIndex + dir));
    items[selectedIndex].classList.add('selected');
    items[selectedIndex].scrollIntoView({ block: 'nearest' });
  }

  function go() {
    let items = getItems();
    let target = (selectedIndex >= 0 && items[selectedIndex]) ? items[selectedIndex] : items[0];
    if (target) {
      target.click();
    }
  }

  document.addEventListener('astro:before-preparation', function() {
    if (overlay && overlay.classList.contains('active')) close();
  });
  document.addEventListener('astro:page-load', init);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
