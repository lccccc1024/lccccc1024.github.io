/**
 * 图片点击放大功能
 * 点击文章中的图片可放大查看（单例模式）
 */
(function() {
    if (window.__xianhuaLightboxBound) return;
    window.__xianhuaLightboxBound = true;

    let lightbox, lightboxImg;
    let boundKeydown;
    let lastNavId = -1;
    let lastTrigger = null;

    function cleanup() {
        if (boundKeydown) document.removeEventListener('keydown', boundKeydown);
        boundKeydown = null;
        if (lightbox && lightbox.classList.contains('active')) {
            lightbox.classList.remove('active');
            document.body.style.overflow = '';
        }
        lastTrigger = null;
    }

    function init(img) {
        if (!lightbox || !document.body.contains(lightbox)) {
            lightbox = document.createElement('div');
            lightbox.className = 'lightbox-overlay';
            lightbox.setAttribute('role', 'dialog');
            lightbox.setAttribute('aria-modal', 'true');
            lightbox.setAttribute('aria-label', '图片预览');
            lightboxImg = document.createElement('img');
            lightboxImg.setAttribute('tabindex', '0');
            lightbox.appendChild(lightboxImg);
            document.body.appendChild(lightbox);

            // 点击背景关闭灯箱
            lightbox.addEventListener('click', function(e) {
                if (e.target === lightbox) close();
            });
        }

        if (img.closest('.lightbox-attached')) return;
        img.classList.add('lightbox-attached');
        img.setAttribute('tabindex', '0');
        img.setAttribute('role', 'button');
        img.setAttribute('aria-label', '点击查看大图: ' + (img.alt || '图片'));

        img.addEventListener('click', function(e) {
            e.preventDefault();
            open(img);
        });

        img.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                open(img);
            }
        });
    }

    function open(img) {
        lastTrigger = img;
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt || '';
        lightbox.classList.add('active');
        document.body.style.overflow = 'hidden';
        lightboxImg.focus();
    }

    function close() {
        lightbox.classList.remove('active');
        document.body.style.overflow = '';
        if (lastTrigger && document.contains(lastTrigger)) {
            lastTrigger.focus();
        }
        lastTrigger = null;
    }

    function init_lightbox() {
        const navId = window.__xianhuaNavId || 0;
        if (lastNavId === navId) return;
        lastNavId = navId;
        cleanup();
        let images = document.querySelectorAll('.post-content img');
        images.forEach(function(img) {
            if (img.closest('a')) return;
            init(img);
        });

        boundKeydown = function(e) {
            if (e.key === 'Escape' && lightbox && lightbox.classList.contains('active')) {
                close();
            }
        };
        document.addEventListener('keydown', boundKeydown);
    }
document.addEventListener('astro:page-load', init_lightbox);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init_lightbox); else init_lightbox();
})();
