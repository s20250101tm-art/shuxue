/* StudyMate 导出页增强 v2：
 * ① 内容区分页翻页（每节一页：上一页/下一页/页码按钮 + 切换动画；滚轮触摸只滚页内不切页）
 * ② 错题本（自动收录答错的题） */
(function () {
  'use strict';

  /* ================================================================
   * 一、错题本
   * ================================================================ */
  var MISTAKES_KEY = 'studymate.mistakes.v1';

  function loadMistakes() {
    try { return JSON.parse(localStorage.getItem(MISTAKES_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveMistakes(list) {
    try { localStorage.setItem(MISTAKES_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function txt(el) { return el ? (el.innerText || el.textContent || '').trim() : ''; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function currentNodeTitle() {
    var crumb = document.querySelector('.smb-crumb');
    if (crumb) { var t = (crumb.innerText || '').trim(); if (t) return t; }
    var lt = document.querySelector('.smb-left__title');
    if (lt) { var t2 = (lt.innerText || '').trim(); if (t2) return t2; }
    return '';
  }
  function findCard(optEl) {
    var el = optEl;
    while (el && el !== document.body) {
      if (el.querySelector && el.querySelector('.smb-q__ask')) return el;
      el = el.parentElement;
    }
    return optEl.closest('.smb-practice') || null;
  }

  function recordMistake(optEl) {
    var card = findCard(optEl);
    if (!card) return;
    var q = txt(card.querySelector('.smb-q__text')) || txt(card.querySelector('.smb-q__ask'));
    var no = txt(card.querySelector('.smb-q__no'));
    var wrong = txt(card.querySelector('.smb-opt[data-state="wrong"]'));
    var right = txt(card.querySelector('.smb-opt[data-state="answer"]')) || txt(card.querySelector('.smb-opt[data-state="right"]'));
    var why = txt(card.querySelector('.smb-why'));
    var node = currentNodeTitle();
    if (!q && !wrong) return;
    var list = loadMistakes();
    var sig = node + '||' + q + '||' + no;
    var found = null;
    for (var i = 0; i < list.length; i++) if (list[i].sig === sig) { found = list[i]; break; }
    if (found) {
      found.count = (found.count || 1) + 1;
      found.at = Date.now();
      found.wrong = wrong || found.wrong;
      found.right = right || found.right;
      found.why = why || found.why;
    } else {
      list.push({ sig: sig, node: node, no: no, q: q, wrong: wrong, right: right, why: why, at: Date.now(), count: 1 });
    }
    saveMistakes(list);
    refreshBadge();
  }

  function buildPanel() {
    var panel = document.createElement('div');
    panel.id = 'smb-mistakes-panel';
    panel.innerHTML =
      '<div class="smb-mp__mask"></div>' +
      '<div class="smb-mp__box">' +
        '<div class="smb-mp__head"><span>错题本</span>' +
          '<button id="smb-mp-clear" title="清空">清空</button>' +
          '<button id="smb-mp-close" title="关闭">×</button></div>' +
        '<div class="smb-mp__list"></div>' +
      '</div>';
    document.body.appendChild(panel);
    panel.querySelector('#smb-mp-close').onclick = function () { panel.classList.remove('open'); };
    panel.querySelector('.smb-mp__mask').onclick = function () { panel.classList.remove('open'); };
    panel.querySelector('#smb-mp-clear').onclick = function () {
      if (confirm('确定清空错题本？')) { saveMistakes([]); renderList(); refreshBadge(); }
    };
    return panel;
  }

  function renderList() {
    var box = document.getElementById('smb-mistakes-panel');
    if (!box) return;
    var listEl = box.querySelector('.smb-mp__list');
    var list = loadMistakes();
    list.sort(function (a, b) { return b.at - a.at; });
    if (!list.length) {
      listEl.innerHTML = '<div class="smb-mp__empty">还没有错题。做错题时会自动收进来。</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      html += '<div class="smb-mp__item">' +
        '<div class="smb-mp__top">' + esc(m.node || '（未标课程）') + (m.no ? ' · ' + esc(m.no) : '') + '<span class="smb-mp__cnt">错 ' + m.count + ' 次</span></div>' +
        '<div class="smb-mp__q">' + esc(m.q) + '</div>' +
        '<div class="smb-mp__row smb-mp__wrong">你选：' + esc(m.wrong) + '</div>' +
        '<div class="smb-mp__row smb-mp__right">正确：' + esc(m.right) + '</div>' +
        (m.why ? '<div class="smb-mp__why">' + esc(m.why) + '</div>' : '') +
      '</div>';
    }
    listEl.innerHTML = html;
  }

  function refreshBadge() {
    var btn = document.getElementById('smb-mistakes-btn');
    if (!btn) return;
    var n = loadMistakes().length;
    var b = btn.querySelector('.smb-mp__badge');
    if (b) {
      b.textContent = n > 99 ? '99+' : String(n);
      b.style.display = n ? 'grid' : 'none';
    }
  }

  function buildMistakesButton() {
    var btn = document.createElement('button');
    btn.id = 'smb-mistakes-btn';
    btn.title = '错题本';
    btn.innerHTML = '<span class="smb-mp__badge">0</span>📕';
    document.body.appendChild(btn);
    btn.onclick = function () {
      var panel = document.getElementById('smb-mistakes-panel');
      if (!panel) panel = buildPanel();
      renderList();
      panel.classList.add('open');
    };
    refreshBadge();
  }

  var seenMistakes = {};
  function scanMistakes() {
    var els = document.querySelectorAll('.smb-opt[data-state="wrong"]');
    for (var i = 0; i < els.length; i++) {
      var card = findCard(els[i]);
      if (!card) continue;
      if (!(card.querySelector('.smb-opt[data-state="answer"]') || card.querySelector('.smb-opt[data-state="right"]'))) continue;
      var sig = (card.getAttribute('data-node') || '') + '|' + txt(card.querySelector('.smb-q__text'));
      if (sig && seenMistakes[sig]) continue;
      seenMistakes[sig] = true;
      recordMistake(els[i]);
    }
  }

  /* ================================================================
   * 二、学习状态 + 跨设备同步
   * ================================================================ */
  var STATUS_KEY = 'studymate.status.v1';
  function loadStatus() { try { return JSON.parse(localStorage.getItem(STATUS_KEY) || '{}'); } catch (e) { return {}; } }
  function saveStatus(m) { try { localStorage.setItem(STATUS_KEY, JSON.stringify(m)); } catch (e) {} }
  function nodeByNumber(num) {
    var root = window.__STUDYMATE_EXPORT__;
    var nodes = root && root.library && root.library.subjects && root.library.subjects[0] && root.library.subjects[0].nodes;
    if (!nodes) return null;
    for (var i = 0; i < nodes.length; i++) if (nodes[i].number === num) return nodes[i];
    return null;
  }
  function updateHeaderStatus(s) {
    var head = document.querySelector('.smb-center__head');
    if (!head) return;
    var chip = head.querySelector('.smb-chip--未开始, .smb-chip--学习中, .smb-chip--已学完');
    if (chip) {
      chip.classList.remove('smb-chip--未开始', 'smb-chip--学习中', 'smb-chip--已学完');
      chip.classList.add('smb-chip--' + s);
      chip.textContent = s;
    }
  }
  function markStatus(num, s) {
    if (!num) return;
    var order = { '未开始': 0, '学习中': 1, '已学完': 2 };
    var m = loadStatus();
    var cur = m[num] || '未开始';
    if ((order[s] || 0) > (order[cur] || 0)) {
      m[num] = s;
      saveStatus(m);
      var node = nodeByNumber(num);
      if (node) node.raw_status = s;
      if (s === '已学完' || s === '学习中') updateHeaderStatus(s);
    }
  }
  var lastSeenLesson = '';
  function trackLessonOpen() {
    var id = lessonId();
    if (id && id !== lastSeenLesson) {
      lastSeenLesson = id;
      markStatus(id, '学习中');
    }
  }

  function exportProgress() {
    var o = {};
    try {
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k) o[k] = localStorage.getItem(k); }
    } catch (e) {}
    var blob = new Blob([JSON.stringify(o)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'study-progress-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function importProgressFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(fr.result);
        var n = 0;
        for (var k in o) { localStorage.setItem(k, o[k]); n++; }
        alert('导入成功（' + n + ' 项），页面将刷新');
        location.reload();
      } catch (e) { alert('导入失败：文件不是有效的进度文件'); }
    };
    fr.readAsText(file);
  }
  function buildSyncButtons() {
    var wrap = document.createElement('div');
    wrap.id = 'smb-sync';
    wrap.innerHTML = '<button id="smb-sync-out" title="导出进度到文件">⬇导出</button>' +
                     '<button id="smb-sync-in" title="从文件导入进度">⬆导入</button>' +
                     '<input id="smb-sync-file" type="file" accept="application/json,.json,text/plain" style="display:none">';
    document.body.appendChild(wrap);
    wrap.querySelector('#smb-sync-out').onclick = exportProgress;
    wrap.querySelector('#smb-sync-in').onclick = function () { wrap.querySelector('#smb-sync-file').click(); };
    wrap.querySelector('#smb-sync-file').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importProgressFile(f);
      e.target.value = '';
    };
  }

  /* ================================================================
   * 三、内容区分页
   * ================================================================ */
  var PAGE_KEY = 'studymate.page.v1';
  var pag = { started: false, active: false, pages: [], always: [], parent: null,
              scrollEl: null, cur: 0, lessonId: '', sig: '', h2Start: 0 };

  function headEl() { return document.querySelector('.smb-center__head'); }
  function lessonId() {
    var head = headEl() || document.body;
    var m = ((head.innerText || '')).match(/第\s*(\d+)\s*课/);
    if (m) return m[1];
    var h1 = document.querySelector('h1');
    return h1 ? txt(h1) : 'x';
  }
  function loadPageMap() { try { return JSON.parse(localStorage.getItem(PAGE_KEY) || '{}'); } catch (e) { return {}; } }
  function saveCurPage() {
    var m = loadPageMap();
    m[pag.lessonId] = pag.cur;
    try { localStorage.setItem(PAGE_KEY, JSON.stringify(m)); } catch (e) {}
  }

  function groupPages(parent) {
    var head = headEl();
    var kids = Array.prototype.slice.call(parent.children);
    var pages = [], cur = [], always = [];
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (head && (el === head || (el.contains && el.contains(head)))) { always.push(el); continue; }
      if (el.matches && el.matches('h2[data-line]')) {
        if (cur.length) pages.push(cur);
        cur = [el];
      } else {
        cur.push(el);
      }
    }
    if (cur.length) pages.push(cur);
    return { pages: pages, always: always };
  }

  function findScrollEl(fromEl) {
    var el = fromEl;
    while (el && el !== document.body) {
      var st = getComputedStyle(el);
      if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 4) return el;
      el = el.parentElement;
    }
    return null;
  }

  function computePages() {
    var h2s = document.querySelectorAll('h2[data-line]');
    if (!h2s.length) return false;
    var parent = h2s[0].parentElement;
    if (!parent || !parent.isConnected) return false;
    var g = groupPages(parent);
    if (g.pages.length < 2) return false;
    pag.pages = g.pages;
    pag.always = g.always;
    pag.parent = parent;
    pag.scrollEl = findScrollEl(h2s[0]) || parent;
    pag.h2Start = (g.pages[0][0].matches && g.pages[0][0].matches('h2[data-line]')) ? 0 : 1;
    pag.lessonId = lessonId();
    return true;
  }

  function pageFromScroll() {
    var h2s = document.querySelectorAll('h2[data-line]');
    var vh = window.innerHeight || 600;
    var last = -1;
    for (var j = 0; j < h2s.length; j++) {
      var r = h2s[j].getBoundingClientRect();
      if (r.bottom > 0 && r.top <= vh * 0.35) last = j;
    }
    return last < 0 ? -1 : pag.h2Start + last;
  }

  function pageLabel(i) {
    var p = pag.pages[i];
    if (p && p[0] && p[0].matches && p[0].matches('h2[data-line]')) return txt(p[0]);
    return '开头';
  }
  function pageIndexOfTitle(t) {
    for (var i = 0; i < pag.pages.length; i++) {
      var p = pag.pages[i];
      if (p[0] && p[0].matches && p[0].matches('h2[data-line]') && txt(p[0]) === t) return i;
    }
    return -1;
  }

  function ensureBar() {
    if (document.getElementById('smb-pager')) return;
    var bar = document.createElement('div');
    bar.id = 'smb-pager';
    bar.innerHTML = '<button class="smb-pg-prev" title="上一页">‹</button>' +
                    '<div class="smb-pg-nums"></div>' +
                    '<span class="smb-pg-name"></span>' +
                    '<button class="smb-pg-next" title="下一页">›</button>' +
                    '<button class="smb-pg-done" title="标记本课为已学完">✓</button>';
    document.body.appendChild(bar);
    bar.querySelector('.smb-pg-prev').onclick = function () { goPage(pag.cur - 1, -1); };
    bar.querySelector('.smb-pg-next').onclick = function () { goPage(pag.cur + 1, 1); };
    bar.querySelector('.smb-pg-done').onclick = function () { markStatus(pag.lessonId, '已学完'); };
    bar.querySelector('.smb-pg-nums').addEventListener('click', function (e) {
      var b = e.target.closest('.smb-pg-num');
      if (!b) return;
      var i = parseInt(b.getAttribute('data-i'), 10);
      goPage(i, i > pag.cur ? 1 : -1);
    });
  }

  function renderBar() {
    var bar = document.getElementById('smb-pager');
    if (!bar) return;
    var nums = '';
    for (var i = 0; i < pag.pages.length; i++) {
      nums += '<button class="smb-pg-num' + (i === pag.cur ? ' on' : '') + '" data-i="' + i +
              '" title="' + esc(pageLabel(i)) + '">' + (i + 1) + '</button>';
    }
    bar.querySelector('.smb-pg-nums').innerHTML = nums;
    bar.querySelector('.smb-pg-name').textContent = pageLabel(pag.cur);
    bar.querySelector('.smb-pg-prev').disabled = pag.cur <= 0;
    bar.querySelector('.smb-pg-next').disabled = pag.cur >= pag.pages.length - 1;
  }

  function positionBar() {
    var bar = document.getElementById('smb-pager');
    if (!bar || !pag.active) return;
    var r = pag.scrollEl.getBoundingClientRect();
    var left = Math.max(8, r.left + 8);
    var width = Math.max(180, r.width - 16);
    var top = r.bottom - 48;
    if (top > window.innerHeight - 52) top = window.innerHeight - 52;
    if (top < 64) top = 64;
    bar.style.left = left + 'px';
    bar.style.width = width + 'px';
    bar.style.top = top + 'px';
  }

  function goPage(n, dir) {
    if (!pag.active) return;
    n = Math.max(0, Math.min(pag.pages.length - 1, n));
    if (n === pag.cur) { if (pag.scrollEl) pag.scrollEl.scrollTop = 0; renderBar(); return; }
    var d = dir || (n > pag.cur ? 1 : -1);
    pag.cur = n;
    applyPage(d);
    if (pag.cur === pag.pages.length - 1) markStatus(pag.lessonId, '已学完');
  }

  function applyPage(dir) {
    if (!pag.parent) return;
    var g = groupPages(pag.parent);
    pag.pages = g.pages;
    pag.always = g.always;
    if (pag.cur >= pag.pages.length) pag.cur = pag.pages.length - 1;
    var set = new Set(pag.pages[pag.cur] || []);
    var kids = pag.parent.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (g.always.indexOf(el) >= 0) { if (el.style.display === 'none') el.style.display = ''; continue; }
      if (set.has(el)) { if (el.style.display === 'none') el.style.display = ''; }
      else if (el.style.display !== 'none') el.style.display = 'none';
    }
    if (pag.scrollEl) {
      pag.scrollEl.classList.add('smb-paginated');
      pag.scrollEl.scrollTop = 0;
      if (dir) {
        pag.scrollEl.style.setProperty('--smb-pdir', dir > 0 ? '1' : '-1');
        pag.scrollEl.classList.remove('smb-page-anim');
        void pag.scrollEl.offsetWidth;
        pag.scrollEl.classList.add('smb-page-anim');
      }
    }
    renderBar();
    saveCurPage();
    positionBar();
  }

  function verifyAndFix() {
    if (!pag.parent || !pag.parent.isConnected) { pag.sig = ''; return; }
    var g = groupPages(pag.parent);
    if (g.pages.length !== pag.pages.length) { applyPage(0); return; }
    pag.pages = g.pages;
    pag.always = g.always;
    var kids = pag.parent.children;
    var expected = kids.length - (pag.pages[pag.cur] ? pag.pages[pag.cur].length : 0) - g.always.length;
    var hidden = 0;
    for (var i = 0; i < kids.length; i++) if (kids[i].style.display === 'none') hidden++;
    if (hidden !== expected) applyPage(0);
  }

  function deactivateAll() {
    pag.active = false;
    if (pag.parent) {
      var kids = pag.parent.children;
      for (var i = 0; i < kids.length; i++) if (kids[i].style.display === 'none') kids[i].style.display = '';
    }
    if (pag.scrollEl) pag.scrollEl.classList.remove('smb-paginated', 'smb-page-anim');
    var bar = document.getElementById('smb-pager');
    if (bar) bar.classList.remove('show');
  }

  var tickQueued = false;
  function queueTick() {
    if (tickQueued) return;
    tickQueued = true;
    requestAnimationFrame(function () { tickQueued = false; pagTick(); });
  }

  function pagTick() {
    var h2s = document.querySelectorAll('h2[data-line]');
    if (!h2s.length) { if (pag.active) deactivateAll(); return; }
    var sig = h2s.length + '|' + (h2s[0].getAttribute('data-line') || '') + '|' + lessonId();
    if (!pag.active || sig !== pag.sig) {
      pag.sig = sig;
      if (!computePages()) { if (pag.active) deactivateAll(); return; }
      var pos = pageFromScroll();
      var saved = loadPageMap()[pag.lessonId];
      pag.cur = (pos >= 0) ? pos : (typeof saved === 'number' && saved < pag.pages.length ? saved : 0);
      pag.active = true;
      ensureBar();
      applyPage(0);
    } else {
      verifyAndFix();
    }
    positionBar();
    var bar = document.getElementById('smb-pager');
    if (bar) bar.classList.toggle('show', pag.active && pag.pages.length >= 2);
  }

  /* 点头部的小节标签 / 其它跳节入口 → 翻到对应页 */
  function chipIntercept(e) {
    if (!pag.active) return;
    var el = e.target;
    if (!el || el.nodeType !== 1) return;
    if (el.closest && (el.closest('#smb-pager') || el.closest('#smb-mistakes-panel') ||
        el.closest('#smb-mistakes-btn') || el.closest('#smb-dark-toggle'))) return;
    if (pag.scrollEl && pag.scrollEl.contains(el)) return;
    for (var up = 0; el && up < 6; up++, el = el.parentElement) {
      var t = txt(el);
      if (!t || t.length > 24) return;
      var idx = pageIndexOfTitle(t);
      if (idx >= 0) { if (idx !== pag.cur) goPage(idx, idx > pag.cur ? 1 : -1); return; }
      var h1 = document.querySelector('h1');
      if (h1 && t === txt(h1) && pag.cur !== 0) { goPage(0, -1); return; }
    }
  }

  /* ================================================================
   * 三、样式
   * ================================================================ */
  function injectStyle() {
    var css = [
      /* 错题本 */
      '#smb-mistakes-btn { position: fixed; right: 14px; bottom: 62px; z-index: 99998; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--dsw-alias-border-l2, #d5d9e2); background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1f27); font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; box-shadow: 0 1px 8px rgba(0,0,0,.18); }',
      '#smb-mistakes-btn .smb-mp__badge { position: absolute; top: -4px; right: -4px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: #c3352b; color: #fff; font-size: 10px; font-weight: 700; display: none; place-items: center; }',
      '#smb-mistakes-panel { display: none; position: fixed; inset: 0; z-index: 100000; }',
      '#smb-mistakes-panel.open { display: block; }',
      '#smb-mistakes-panel .smb-mp__mask { position: absolute; inset: 0; background: rgba(0,0,0,.4); }',
      '#smb-mistakes-panel .smb-mp__box { position: absolute; top: 0; right: 0; bottom: 0; width: min(420px, 92vw); background: var(--dsw-alias-bg-base, #f6f7f9); color: var(--dsw-alias-label-primary, #1b1f27); display: flex; flex-direction: column; box-shadow: -4px 0 20px rgba(0,0,0,.25); }',
      '#smb-mistakes-panel .smb-mp__head { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--dsw-alias-border-l1, #e6e8ee); font-weight: 600; }',
      '#smb-mistakes-panel .smb-mp__head span { flex: 1; }',
      '#smb-mistakes-panel .smb-mp__head button { border: 1px solid var(--dsw-alias-border-l2, #d5d9e2); background: transparent; color: inherit; border-radius: 6px; padding: 3px 9px; font-size: 12px; cursor: pointer; }',
      '#smb-mistakes-panel .smb-mp__list { flex: 1; overflow-y: auto; padding: 10px 12px; }',
      '#smb-mistakes-panel .smb-mp__item { background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, #e6e8ee); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }',
      '#smb-mistakes-panel .smb-mp__top { font-size: 12px; color: var(--dsw-alias-label-secondary, #4d5666); margin-bottom: 6px; }',
      '#smb-mistakes-panel .smb-mp__cnt { float: right; color: #c3352b; font-weight: 700; }',
      '#smb-mistakes-panel .smb-mp__q { font-size: 14px; margin-bottom: 6px; line-height: 1.5; }',
      '#smb-mistakes-panel .smb-mp__row { font-size: 13px; padding: 4px 8px; border-radius: 6px; margin-bottom: 4px; }',
      '#smb-mistakes-panel .smb-mp__wrong { background: rgba(195,53,43,.1); color: #c3352b; }',
      '#smb-mistakes-panel .smb-mp__right { background: rgba(26,127,67,.1); color: #1a7f43; }',
      '#smb-mistakes-panel .smb-mp__why { font-size: 12px; color: var(--dsw-alias-label-secondary, #4d5666); margin-top: 4px; white-space: pre-line; }',
      '#smb-mistakes-panel .smb-mp__empty { padding: 24px; text-align: center; color: var(--dsw-alias-label-tertiary, #6b7484); }',
      /* 分页条 */
      '#smb-pager { position: fixed; z-index: 6000; display: none; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l2, #d5d9e2); box-shadow: 0 2px 10px rgba(0,0,0,.16); }',
      '#smb-pager.show { display: flex; }',
      '#smb-pager button { border: 1px solid var(--dsw-alias-border-l2, #d5d9e2); background: var(--dsw-alias-bg-layer-2, #f4f5f8); color: var(--dsw-alias-label-primary, #1b1f27); border-radius: 8px; min-width: 28px; height: 28px; padding: 0 7px; font-size: 13px; line-height: 1; cursor: pointer; }',
      '#smb-pager button.on { background: var(--dsw-alias-brand-primary, #2f6fdc); border-color: var(--dsw-alias-brand-primary, #2f6fdc); color: var(--dsw-alias-label-primary-inverted, #fff); font-weight: 700; }',
      '#smb-pager button:disabled { opacity: .35; cursor: default; }',
      '.smb-pg-nums { display: flex; gap: 4px; flex-wrap: nowrap; overflow-x: auto; max-width: 62%; scrollbar-width: none; }',
      '.smb-pg-nums::-webkit-scrollbar { display: none; }',
      '.smb-pg-name { font-size: 11px; opacity: .65; max-width: 8em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      /* 分页态的正文容器 */
      '.smb-paginated { padding-bottom: 64px !important; }',
      '@keyframes smbPageIn { from { opacity: 0; transform: translateX(calc(var(--smb-pdir, 1) * 26px)); } to { opacity: 1; transform: none; } }',
      '.smb-page-anim { animation: smbPageIn .26s ease; }',
      '#smb-pager .smb-pg-done { border-color: var(--dsw-alias-state-success-primary, #1a7f43); color: var(--dsw-alias-state-success-primary, #1a7f43); font-weight: 700; }',
      '#smb-sync { position: fixed; left: 14px; bottom: 14px; z-index: 99997; display: flex; flex-direction: column; gap: 6px; }',
      '#smb-sync button { border: 1px solid var(--dsw-alias-border-l2, #d5d9e2); background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1f27); border-radius: 8px; padding: 5px 9px; font-size: 12px; cursor: pointer; box-shadow: 0 1px 6px rgba(0,0,0,.14); }'
    ].join('\n');
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ================================================================
   * 四、启动
   * ================================================================ */
  function boot() {
    injectStyle();
    buildMistakesButton();
    buildSyncButtons();
    var mo = new MutationObserver(function () {
      scanMistakes();
      trackLessonOpen();
      if (pag.started) queueTick();
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
    window.addEventListener('resize', function () { if (pag.started) positionBar(); });
    document.addEventListener('click', chipIntercept, true);
    /* 等阅读端渲染 + 续读位置恢复完，再接管成分页（此时按当前滚动位置定起始页） */
    setTimeout(function () { pag.started = true; trackLessonOpen(); queueTick(); }, 900);
    setInterval(function () { scanMistakes(); trackLessonOpen(); if (pag.started) queueTick(); }, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
