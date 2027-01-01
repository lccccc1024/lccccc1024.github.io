(function() {
    if (window.__xianhuaThemeToggleBound) return;
    window.__xianhuaThemeToggleBound = true;

    let boundMessage, boundClick, boundBtn;
    let lastNavId = -1;
    let lastGiscusTheme = null;

    function cleanup() {
        if (boundMessage) window.removeEventListener('message', boundMessage);
        if (boundClick && boundBtn) boundBtn.removeEventListener('click', boundClick);
        boundMessage = boundClick = boundBtn = null;
        lastGiscusTheme = null;
    }

    function init() {
        const navId = window.__xianhuaNavId || 0;
        if (lastNavId === navId) return;
        lastNavId = navId;
        cleanup();
        let btn = document.getElementById('theme-toggle-nav');
        if (!btn) return;

        let icon = btn.querySelector('.theme-icon-nav');

        function syncThemeColor(isDark) {
            let meta = document.getElementById('meta-theme-color') || document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', isDark ? '#080c14' : '#f8fafc');
        }

        // Apply saved theme on navigation (FOUC only runs on first load)
        let saved = localStorage.getItem('theme');
        let prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        let initialDark = saved === 'dark' || (!saved && prefersDark);
        document.documentElement.classList.toggle('dark', initialDark);
        syncThemeColor(initialDark);

        function updateIcon() {
            let isDark = document.documentElement.classList.contains('dark');
            icon.innerHTML = isDark
                ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
                : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
            btn.setAttribute('aria-pressed', isDark);
        }

        function updateGiscusTheme(isDark, force) {
            let giscus = document.querySelector('iframe.giscus-frame');
            if (!giscus || !giscus.contentWindow) return;
            let theme = isDark
                ? 'https://blog.950922.xyz/giscus-theme-dark.css'
                : 'https://blog.950922.xyz/giscus-theme-light.css';
            if (!force && lastGiscusTheme === theme) return;
            lastGiscusTheme = theme;
            // 与 src/pages/posts/[...slug].astro 里的 THEMES 保持一致
            giscus.contentWindow.postMessage({
                giscus: {
                    setConfig: {
                        theme: theme
                    }
                }
            }, 'https://giscus.app');
        }

        boundMessage = function(e) {
            if (e.origin !== 'https://giscus.app') return;
            if (!e.data || typeof e.data !== 'object' || !('giscus' in e.data)) return;
            updateGiscusTheme(document.documentElement.classList.contains('dark'), false);
        };
        window.addEventListener('message', boundMessage);

        boundClick = function() {
            let root = document.documentElement;
            // Enable transition animation
            root.classList.add('dark-mode-transitioning');
            // Toggle theme
            let isDark = root.classList.toggle('dark');
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            syncThemeColor(isDark);
            updateIcon();
            updateGiscusTheme(isDark, true);
            // Remove transition class after animation completes
            setTimeout(function() {
                root.classList.remove('dark-mode-transitioning');
            }, 400);
        };
        boundBtn = btn;
        btn.addEventListener('click', boundClick);

        updateIcon();
    }

    document.addEventListener('astro:page-load', init);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
