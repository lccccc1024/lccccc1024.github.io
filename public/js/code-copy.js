/**
 * 代码复制按钮功能
 * 为文章中的代码块添加复制按钮
 */
(function() {
    if (window.__xianhuaCodeCopyBound) return;
    window.__xianhuaCodeCopyBound = true;

    let lastNavId = -1;

    function init_copy() {
        const navId = window.__xianhuaNavId || 0;
        if (lastNavId === navId) return;
        lastNavId = navId;
        let codeBlocks = document.querySelectorAll('pre.astro-code');

        codeBlocks.forEach(function(block) {
            let code = block.querySelector('code');
            if (!code) return;
            if (block.querySelector('.code-copy-btn')) return;

            let codeText = code.textContent;

            let btn = document.createElement('button');
            btn.className = 'code-copy-btn';
            btn.textContent = '复制';

            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();

                navigator.clipboard.writeText(codeText).then(function() {
                    btn.textContent = '已复制';
                    btn.classList.add('copied');

                    setTimeout(function() {
                        btn.textContent = '复制';
                        btn.classList.remove('copied');
                    }, 2000);
                }).catch(function() {
                    btn.textContent = '失败';
                });
            });

            block.style.position = 'relative';
            block.appendChild(btn);
        });
    }

    document.addEventListener('astro:page-load', init_copy);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init_copy);
    } else {
        init_copy();
    }
})();
