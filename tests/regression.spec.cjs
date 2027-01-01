const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

async function stubAmap(page) {
  await page.route('https://webapi.amap.com/**', route => route.fulfill({ contentType: 'application/javascript', body: `
    window.AMap = {
      Map: function() { this.add = () => {}; this.setFitView = () => {}; this.setMapStyle = () => {}; },
      Marker: function() { this.on = () => {}; },
      InfoWindow: function(options) { document.body.append(options.content); },
      Pixel: function() {}
    };
  ` }));
}

test('production resources and XML routes exist', async ({ request }) => {
  for (const url of ['/lccccc1024.png', '/robots.txt', '/manifest.json', '/search.json', '/pagefind/pagefind.js']) {
    expect((await request.get(url)).ok(), url).toBeTruthy();
  }
  for (const url of ['/sitemap.xml', '/sitemap-index.xml']) {
    const r = await request.get(url);
    expect(await r.text()).toContain('<sitemapindex');
    expect(r.headers()['content-type']).toContain('xml');
  }
  expect(fs.readFileSync('dist/sw.js', 'utf8')).not.toContain('__BUILD_VERSION__');
});

test('search works after navigation and uses one command panel', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/about/');
  await page.locator('.wordmark').click();
  await expect(page.locator('.hero-title')).toBeVisible();
  // cmdk.js 是 defer 脚本，必须等 load 完再发快捷键，否则按键会打在监听器绑定之前
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.locator('#search-trigger').click();
  await expect(page.locator('#cmdk-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.locator('#cmdk-input').fill('Kindle');
  await expect(page.locator('.cmdk-result-item').first()).toBeVisible();
  const excerpts = page.locator('.cmdk-result-excerpt');
  const excerptCount = await excerpts.count();
  for (let i = 0; i < excerptCount; i++) {
    expect(await excerpts.nth(i).textContent()).not.toMatch(/<\/?mark/i);
  }
  await expect(page.locator('.cmdk-overlay')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.goto('/404.html');
  await page.locator('#search-input-404').fill('Kindle');
  await expect(page.locator('#search-results-404 a').first()).toContainText('Kindle');
  expect(errors).toEqual([]);
});

test('mobile menu, progress and copy survive navigation', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#nav-hamburger').click();
  await expect(page.locator('#nav-overlay')).toHaveClass(/active/);
  // 验证展开菜单后仍可再次点击汉堡按钮关闭（不被遮罩遮挡）
  await page.locator('#nav-hamburger').click();
  await expect(page.locator('#nav-overlay')).not.toHaveClass(/active/);
  await page.locator('#nav-hamburger').click();
  await expect(page.locator('#nav-overlay')).toHaveClass(/active/);
  await page.locator('#nav-overlay a[href="/about/"]').click();
  await page.locator('#nav-hamburger').click();
  await expect(page.locator('#nav-overlay')).toHaveClass(/active/);
  const posts = await (await page.request.get('/search.json')).json();
  expect(posts.some(p => p.url.includes('test-post'))).toBeFalsy();
  const post = posts.find(p => p.title.includes('Kindle'));
  await page.goto(post.url);
  await expect(page.locator('.post-series')).toHaveCount(0);
  await expect(page.locator('.post-content table thead').first()).toBeVisible();
  await expect(page.locator('.post-table-wrap').first()).toBeVisible();
  const bttPos = await page.locator('#back-to-top').evaluate(el => getComputedStyle(el).position);
  expect(bttPos).toBe('fixed');
  await page.locator('#copy-link-btn').click();
  await expect(page.locator('#copy-link-btn')).toHaveText('已复制');
  await expect(page.locator('.code-copy-btn').first()).toBeAttached();
  await page.locator('.code-copy-btn').first().click({ force: true });
  await expect(page.locator('.code-copy-btn').first()).toHaveText('已复制');
  await page.evaluate(() => window.scrollTo(0, 1000));
  await expect(page.locator('#back-to-top')).toHaveClass(/visible/);
  await expect(page.locator('#read-progress-text')).toHaveClass(/visible/);
  await page.locator('#back-to-top').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('#bg-particles')).toHaveCount(0);
});

test('date sorting compares month and day', async ({ page }) => {
  await page.goto('/readlist/');
  await page.locator('tbody').evaluate(el => {
    el.replaceChildren();
    for (const date of ['2026-09-09', '2026-01-01', '2026-05-01']) {
      const tr = document.createElement('tr');
      for (const value of ['1', 'Book', 'Author', 'Type', '2026', date]) {
        const td = document.createElement('td'); td.textContent = value; tr.append(td);
      }
      el.append(tr);
    }
  });
  const header = page.locator('th').last();
  await header.click();
  await expect(page.locator('tbody tr td:last-child')).toHaveText(['2026-01-01', '2026-05-01', '2026-09-09']);
  await header.press('Enter');
  await expect(page.locator('tbody tr td:last-child')).toHaveText(['2026-09-09', '2026-05-01', '2026-01-01']);
});

test('map treats attacker-controlled HTML as text', async ({ page }) => {
  await stubAmap(page);
  const payload = '<img src=x onerror="window.auditXss=1">';
  await page.goto('/map.html#' + encodeURIComponent(JSON.stringify([{ name: payload, note: payload, date: '0000-00-00', lng: 10, lat: 10 }])));
  await expect(page.locator('b')).toHaveText(payload);
  await expect(page.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.auditXss)).toBeUndefined();
  await page.goto('/map.html#' + encodeURIComponent('{}'));
  await page.reload();
  await expect(page.locator('b')).toHaveCount(0);
});

test('random route chooses at visit time', async ({ browser }) => {
  const urls = [];
  for (const value of [0, 0.99]) {
    const context = await browser.newContext();
    await context.addInitScript(value => { Math.random = () => value; }, value);
    const page = await context.newPage();
    await page.goto('/random/');
    await page.waitForURL('**/posts/**'); urls.push(page.url());
    await context.close();
  }
  expect(urls[0]).not.toBe(urls[1]);
});

test('heatmap aligns weekdays and does not overflow mobile page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stats/');
  await expect(page.locator('.stats-panel')).toHaveCount(5);
  const cells = page.locator('.heatmap-cell');
  expect(await cells.count()).toBeGreaterThanOrEqual(365);
  const [first, second, nextWeek] = await cells.evaluateAll(elements => [0, 1, 7].map(i => { const r = elements[i].getBoundingClientRect(); return { x: r.x, y: r.y }; }));
  expect(second.y).toBeGreaterThan(first.y);
  expect(nextWeek.x).toBeGreaterThan(first.x);
  expect(nextWeek.y).toBe(first.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  const firstDay = page.locator('.heatmap-cell[title]').first();
  const weekday = new Date((await firstDay.getAttribute('title')).slice(0, 10)).getUTCDay();
  expect(await page.locator('.heatmap-cell[style]').count()).toBe(weekday);
  await firstDay.click();
  await expect(page.locator('#heatmap-detail')).toContainText('篇');
  await expect(page.locator('.bar-value').first()).toBeVisible();
});

test('service worker installs, refreshes online content and serves cached pages offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy();
  // Seed stale data: network-first must replace it rather than returning it.
  await page.evaluate(async () => {
    const keys = await caches.keys(); const cache = await caches.open(keys.find(k => k.startsWith('xianhua-')));
    await cache.put('/search.json', new Response('stale'));
  });
  expect(await page.evaluate(async () => (await fetch('/search.json')).json().then(Array.isArray))).toBeTruthy();
  await page.goto('/about/');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.about-card').first()).toBeVisible();
  await context.setOffline(false);
});


test('all generated local HTML links and resources resolve', async () => {
  const root = path.resolve('dist');
  const files = [];
  const walk = dir => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) walk(file);
      else if (file.endsWith('.html')) files.push(file);
    }
  };
  walk(root);
  const missing = [];
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    for (const match of html.matchAll(/(?:href|src)="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
      if (match[1].startsWith('//')) continue;
      const destination = path.join(root, decodeURIComponent(match[1]));
      if (!fs.existsSync(destination) && !fs.existsSync(path.join(destination, 'index.html'))) missing.push([file, match[1]]);
    }
  }
  expect(missing).toEqual([]);
  expect(files.length).toBeGreaterThan(50);
});

test('view transitions preserve dark theme, re-init widgets, and keep excerpts clean', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // 验证 /search.json 中所有文章摘要不含 Markdown 表格分隔符残渣
  const posts = await (await request.get('/search.json')).json();
  for (const p of posts) {
    expect(p.excerpt, p.title).not.toMatch(/\|[\s:-]*-{2,}|:{1}-{2,}:|\s*:\s*:\s*:/);
  }

  // 客户端软切页：首页 → 文章页 → 归档页 → 首页
  await page.goto('/');
  await page.locator('#theme-toggle-nav').click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.locator('.feed-row').filter({ hasText: 'Kindle' }).click();
  await page.waitForURL('**/posts/**');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('.post-toc')).toBeVisible();
  await expect(page.locator('.code-copy-btn').first()).toBeAttached();
  await expect(page.locator('.cmdk-overlay')).toHaveCount(1);

  await page.locator('#search-trigger').click();
  await expect(page.locator('#cmdk-input')).toBeFocused();
  await page.keyboard.press('Escape');

  await page.locator('.top-nav a[href="/archive/"]').click();
  await page.waitForURL('**/archive/');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('.archive-groups')).toBeVisible();
  await expect(page.locator('.top-nav > a, .top-nav > .nav-drop')).toHaveCount(5);
  await expect(page.locator('.archive-tab')).toHaveCount(3);
  await page.locator('.archive-tab[href="/categories/"]').click();
  await page.waitForURL('**/categories/');
  await expect(page.locator('.top-nav a[href="/archive/"]')).toHaveAttribute('aria-current', 'page');

  await page.locator('.wordmark').click();
  await page.waitForURL(url => url.pathname === '/');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('.hero-title')).toBeVisible();
  await expect(page.locator('.cmdk-overlay')).toHaveCount(1);

  expect(errors).toEqual([]);
});

test('home bento renders real data, stays within mobile viewport, and links cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await stubAmap(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('.hero-deck')).toBeVisible();
  const mainBox = await page.locator('.intro-main').boundingBox();
  const deckBox = await page.locator('.hero-deck').boundingBox();
  expect(mainBox && deckBox).toBeTruthy();
  expect(deckBox.x).toBeGreaterThan(mainBox.x);
  expect(deckBox.y).toBeLessThan(mainBox.y + mainBox.height);
  await expect(page.locator('.deck-card')).toHaveCount(3);
  await expect.poll(() => page.locator('.deck-poster').evaluate(el => el.complete && el.naturalWidth > 0)).toBeTruthy();
  await page.locator('.deck-tab[data-deck-tab="1"]').click();
  await expect(page.locator('.deck-tab[data-deck-tab="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.deck-card[data-deck-index="1"]')).toHaveClass(/is-front/);
  await expect(page.locator('.bento-card')).toHaveCount(3);
  await expect(page.locator('.bento-places')).toContainText('座城市');
  await expect(page.locator('.bento-media-item')).toHaveCount(2);
  await expect(page.locator('.bento-random-btn')).toBeVisible();

  // 移动端 390px 无横向溢出
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.hero-deck')).toBeVisible();
  await expect(page.locator('.bento-card')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

  // 点击足迹地图卡片软切页进入 /places/
  await page.locator('.bento-places').click();
  await page.waitForURL('**/places/');
  await expect(page.locator('#map-frame')).toBeAttached();
  expect(errors).toEqual([]);
});

test('tilt cards stay responsive and cmdk quick actions work', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // 首页首屏可见且命令面板空输入展示快捷操作区，可切换主题
  await page.goto('/');
  await expect(page.locator('.intro .hero-title')).toBeVisible();
  const bentoCovers = page.locator('.bento-cover.has-img img');
  await expect(bentoCovers).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await bentoCovers.nth(i).scrollIntoViewIfNeeded();
    await expect.poll(() => bentoCovers.nth(i).evaluate(el => el.complete && el.naturalWidth > 0)).toBeTruthy();
  }
  await page.locator('#search-trigger').click();
  await expect(page.locator('.cmdk-action-item').first()).toBeVisible();
  const wasDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
  await page.locator('[data-action="toggle-theme"]').click();
  await expect.poll(() => page.locator('html').evaluate(el => el.classList.contains('dark'))).toBe(!wasDark);

  // 390px 手机端下电影清单与阅读清单 3D 视差卡片正常渲染真实封面且无横向溢出
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/light/');
  await expect(page.locator('.tilt-card.poster-card.has-cover')).toHaveCount(8);
  await expect(page.locator('.tilt-card img.lightbox-attached')).toHaveCount(0);
  const movieImgs = page.locator('.tilt-card.poster-card.has-cover img');
  for (let i = 0; i < 8; i++) {
    await movieImgs.nth(i).scrollIntoViewIfNeeded();
    await expect.poll(() => movieImgs.nth(i).evaluate(el => el.complete && el.naturalWidth > 0)).toBeTruthy();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

  await page.goto('/readlist/');
  await expect(page.locator('.tilt-card.book-card.has-cover')).toHaveCount(8);
  await expect(page.locator('.tilt-card img.lightbox-attached')).toHaveCount(0);
  const bookImgs = page.locator('.tilt-card.book-card.has-cover img');
  for (let i = 0; i < 8; i++) {
    await bookImgs.nth(i).scrollIntoViewIfNeeded();
    await expect.poll(() => bookImgs.nth(i).evaluate(el => el.complete && el.naturalWidth > 0)).toBeTruthy();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

  await page.goto('/about/');
  await expect(page.locator('.about-hero')).toBeVisible();
  await expect(page.locator('.gear-item')).toHaveCount(4);
  await expect(page.locator('.dir-card')).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

  expect(errors).toEqual([]);
});

test('list-pages stays isolated from posts, sorts empty/range dates, and want shows link_text', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await stubAmap(page);

  await page.goto('/want/');
  await expect(page.locator('.want-stat-card')).toHaveCount(3);
  await expect(page.locator('.footer-copy')).toContainText('Asa');
  await expect(page.locator('.footer-copy')).not.toContainText('Lcc');
  const glassesRow = page.locator('tbody tr').filter({ hasText: '米家方框尼龙偏光太阳镜' });
  await expect(glassesRow).toContainText('已购');
  await expect(glassesRow).not.toContainText('N/A');
  const mbpRow = page.locator('tbody tr').filter({ hasText: '14寸 MacBook Pro (ProLED XDR显示屏)' });
  await expect(mbpRow).toContainText('22999.00');
  const rowStrikeFlags = await page.locator('tbody tr').evaluateAll(rows => rows.map(r => r.classList.contains('strike')));
  const firstBoughtIdx = rowStrikeFlags.indexOf(true);
  const lastUnboughtIdx = rowStrikeFlags.lastIndexOf(false);
  expect(firstBoughtIdx).toBeGreaterThan(0);
  expect(lastUnboughtIdx).toBeLessThan(firstBoughtIdx);
  const footerYear = Number(await page.locator('#footer-year').textContent());
  expect(footerYear).toBeGreaterThanOrEqual(2027);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.goto('/places/');
  const dateHeader = page.locator('.list-page-content thead th').nth(2);
  await dateHeader.click();
  const datesAsc = await page.locator('.list-page-content tbody tr td:nth-child(3)').allTextContents();
  const idxOct = datesAsc.findIndex(d => d.startsWith('2026-10-03'));
  const idxDec = datesAsc.findIndex(d => d.startsWith('2026-12-20'));
  expect(idxOct).toBeGreaterThanOrEqual(0);
  expect(idxDec).toBeGreaterThan(idxOct);
  expect(datesAsc[datesAsc.length - 1]).toBe('—');

  // 从清单页软切页进入含表格的文章页，验证表格不会被误绑排序/筛选
  await page.locator('.top-nav a[href="/archive/"]').click();
  await page.waitForURL('**/archive/');
  await page.locator('.archive-item a').filter({ hasText: 'Intel' }).first().click();
  await page.waitForURL('**/posts/**');
  await expect(page.locator('.post-content table').first()).toBeVisible();
  await expect(page.locator('.post-content table[data-sort-bound]')).toHaveCount(0);
  await expect(page.locator('.post-content table th[aria-sort]')).toHaveCount(0);
  await expect(page.locator('.list-filter-bar')).toHaveCount(0);

  expect(errors).toEqual([]);
});
