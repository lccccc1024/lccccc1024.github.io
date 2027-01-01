/**
 * 公共列表页面脚本
 * 功能：表格排序
 */
(function() {
if (window.__xianhuaListPagesBound) return;
window.__xianhuaListPagesBound = true;

function isEmptyCell(v) {
    return !v || v === '—' || v === '-' || v === 'N/A' || v === 'NA';
}

// 表格排序功能
function initTableSort() {
    const tables = document.querySelectorAll('.list-page-content table');

    tables.forEach(table => {
        if (table.dataset.sortBound) return;
        const headers = table.querySelectorAll('th');
        const tbody = table.querySelector('tbody');

        if (!tbody) return;
        table.dataset.sortBound = '1';

        headers.forEach((th, index) => {
            // 键盘无障碍：表头可聚焦
            th.setAttribute('tabindex', '0');
            th.setAttribute('role', 'columnheader');
            th.setAttribute('aria-sort', 'none');

            function sortTable() {
                const rows = Array.from(tbody.querySelectorAll('tr'));
                const isAsc = th.classList.contains('sorted-asc');

                // 清除其他列的排序状态
                headers.forEach(h => {
                    h.classList.remove('sorted-asc', 'sorted-desc');
                    h.setAttribute('aria-sort', 'none');
                });

                // 设置当前列的排序状态
                if (isAsc) {
                    th.classList.add('sorted-desc');
                    th.setAttribute('aria-sort', 'descending');
                } else {
                    th.classList.add('sorted-asc');
                    th.setAttribute('aria-sort', 'ascending');
                }

                // 排序行
                const dateRe = /^(\d{4}-\d{2}(?:-\d{2})?)/;
                rows.sort((a, b) => {
                    let aVal = a.children[index]?.textContent.trim() || '';
                    let bVal = b.children[index]?.textContent.trim() || '';

                    const aEmpty = isEmptyCell(aVal);
                    const bEmpty = isEmptyCell(bVal);
                    if (aEmpty && bEmpty) return 0;
                    if (aEmpty) return 1;
                    if (bEmpty) return -1;

                    // 优先按开头的 ISO 日期排序（兼容区间日期如 2026-10-03 至 2026-10-04）
                    const aDateMatch = dateRe.exec(aVal);
                    const bDateMatch = dateRe.exec(bVal);
                    if (aDateMatch && bDateMatch) {
                        const cmp = aDateMatch[1].localeCompare(bDateMatch[1]);
                        if (cmp !== 0) return isAsc ? -cmp : cmp;
                        return isAsc
                            ? bVal.localeCompare(aVal, 'zh-CN')
                            : aVal.localeCompare(bVal, 'zh-CN');
                    }

                    // 仅在两个单元格去符号后均非空且为有限数值时做数字排序
                    const aClean = aVal.replace(/[,¥￥$\s]/g, '');
                    const bClean = bVal.replace(/[,¥￥$\s]/g, '');
                    const aNum = aClean !== '' ? Number(aClean) : NaN;
                    const bNum = bClean !== '' ? Number(bClean) : NaN;

                    if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
                        return isAsc ? bNum - aNum : aNum - bNum;
                    }

                    // 字符串排序
                    return isAsc
                        ? bVal.localeCompare(aVal, 'zh-CN')
                        : aVal.localeCompare(bVal, 'zh-CN');
                });

                // 重新插入排序后的行
                rows.forEach(row => tbody.appendChild(row));

                // 更新序号
                updateRowNumbers(table, tbody);
            }

            th.addEventListener('click', sortTable);
            th.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    sortTable();
                }
            });
        });
    });
}

// 更新行序号（仅在首列表头为序号列时重排）
function updateRowNumbers(table, tbody) {
    const firstHeader = table.querySelector('thead th:first-child');
    const headerText = firstHeader ? firstHeader.textContent.trim() : '';
    if (headerText !== '#' && headerText !== '序号') return;

    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, index) => {
        const firstCell = row.querySelector('td:first-child');
        if (firstCell) {
            const currentVal = firstCell.textContent.trim();
            if (/^\d+$/.test(currentVal)) {
                firstCell.textContent = index + 1;
            }
        }
    });
}

// 表格关键词筛选功能
function initTableFilter() {
    const containers = document.querySelectorAll('.list-page-content .table-container');
    containers.forEach(container => {
        if (container.previousElementSibling && container.previousElementSibling.classList.contains('list-filter-bar')) return;
        const tbody = container.querySelector('tbody');
        if (!tbody) return;

        const bar = document.createElement('div');
        bar.className = 'list-filter-bar';

        const input = document.createElement('input');
        input.type = 'search';
        input.className = 'list-filter-input';
        input.placeholder = '输入关键词筛选当前列表…';
        input.setAttribute('aria-label', '筛选列表内容');

        const countEl = document.createElement('span');
        countEl.className = 'list-filter-count';

        const updateFilter = () => {
            const q = input.value.trim().toLowerCase();
            const rows = Array.from(tbody.querySelectorAll('tr'));
            let visible = 0;
            rows.forEach(row => {
                const match = !q || (row.textContent || '').toLowerCase().includes(q);
                row.style.display = match ? '' : 'none';
                if (match) visible++;
            });
            countEl.textContent = q ? ('匹配 ' + visible + ' / ' + rows.length + ' 项') : '';
        };

        input.addEventListener('input', updateFilter);
        bar.appendChild(input);
        bar.appendChild(countEl);
        container.parentNode.insertBefore(bar, container);
    });
}

// 页面加载完成后初始化表格排序与筛选
let lastNavId = -1;
function initList() {
    const navId = window.__xianhuaNavId || 0;
    if (lastNavId === navId) return;
    lastNavId = navId;
    initTableSort();
    initTableFilter();
}
document.addEventListener('astro:page-load', initList);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initList); else initList();

})();
