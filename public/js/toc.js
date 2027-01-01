(function() {
  if (window.__xianhuaTocBound) return;
  window.__xianhuaTocBound = true;

  let boundScroll, boundResize, boundLoad;
  let rafId = 0;
  let lastNavId = -1;

  function cleanup() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (boundScroll) window.removeEventListener('scroll', boundScroll);
    if (boundResize) window.removeEventListener('resize', boundResize);
    if (boundLoad) window.removeEventListener('load', boundLoad);
    boundScroll = null;
    boundResize = null;
    boundLoad = null;
    let oldToc = document.querySelector('.post-toc');
    if (oldToc) oldToc.remove();
  }

  function buildTOC() {
    const navId = window.__xianhuaNavId || 0;
    if (lastNavId === navId) return;
    lastNavId = navId;
    cleanup();
    let content = document.querySelector('.post-content');
    if (!content) return;

    let headings = content.querySelectorAll('h2, h3');
    if (headings.length < 3) return;

    let toc = document.createElement('nav');
    toc.className = 'post-toc';
    toc.setAttribute('aria-label', '文章目录');

    let title = document.createElement('div');
    title.className = 'toc-title';
    title.textContent = '目录';
    let toggle = document.createElement('span');
    toggle.className = 'toc-toggle';
    toggle.textContent = '折叠';
    title.appendChild(toggle);
    toc.appendChild(title);

    let list = document.createElement('ul');
    list.className = 'toc-list';

    headings.forEach(function(h, i) {
      if (!h.id) {
        h.id = 'toc-' + i;
      }
      let li = document.createElement('li');
      li.className = h.tagName === 'H3' ? 'toc-h3' : 'toc-h2';
      let a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      li.appendChild(a);
      list.appendChild(li);
    });

    toc.appendChild(list);

    // 有信息栏就放信息栏（sticky 跟随），没有就退回正文顶部
    let slot = document.getElementById('post-toc-slot');
    if (slot) {
      slot.appendChild(toc);
    } else {
      content.insertBefore(toc, content.firstChild);
    }

    // Toggle collapse
    title.addEventListener('click', function() {
      toc.classList.toggle('toc-collapsed');
      toggle.textContent = toc.classList.contains('toc-collapsed') ? '展开' : '折叠';
    });

    // Smooth scroll on click
    toc.querySelectorAll('a').forEach(function(a) {
      a.addEventListener('click', function(e) {
        e.preventDefault();
        let target = document.getElementById(this.getAttribute('href').slice(1));
        if (target) {
          let offset = target.getBoundingClientRect().top + window.scrollY - 90;
          window.scrollTo({ top: offset, behavior: 'smooth' });
        }
      });
    });

    // === Active section tracking（缓存标题偏移 + rAF 节流，消除滚动重排） ===
    let tocLinks = list.querySelectorAll('a');
    if (tocLinks.length === 0) return;

    let headingList = Array.from(headings);
    let tops = [];
    let lastActiveIndex = -2;

    function measureTops() {
      let sy = window.scrollY;
      tops = headingList.map(function(h) {
        return h.getBoundingClientRect().top + sy;
      });
    }

    function flushActive() {
      rafId = 0;
      let scrollY = window.scrollY;
      let activeIndex = -1;

      for (let i = 0; i < tops.length; i++) {
        if (tops[i] < scrollY + 200) {
          activeIndex = i;
        }
      }

      if (activeIndex !== lastActiveIndex) {
        lastActiveIndex = activeIndex;
        tocLinks.forEach(function(link, i) {
          link.classList.toggle('toc-active', i === activeIndex);
        });
      }
    }

    function scheduleActive() {
      if (!rafId) rafId = requestAnimationFrame(flushActive);
    }

    function onResize() {
      measureTops();
      scheduleActive();
    }

    measureTops();
    flushActive();
    boundScroll = scheduleActive;
    boundResize = onResize;
    boundLoad = onResize;
    window.addEventListener('scroll', boundScroll, { passive: true });
    window.addEventListener('resize', boundResize, { passive: true });
    window.addEventListener('load', boundLoad, { once: true });
  }

  document.addEventListener('astro:page-load', buildTOC);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildTOC);
  } else {
    buildTOC();
  }
})();
