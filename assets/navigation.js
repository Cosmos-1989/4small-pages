/* All navigation also has native links. Preferences never leave the browser. */
(() => {
  'use strict';
  const {page, subject, section} = document.body.dataset;
  const home = page === 'index';
  const $ = selector => document.querySelector(selector);
  const labels = {bio:'生物学', geo:'地理学', his:'历史学', ipe:'思想政治'};
  const storageKey = 'small4-library-v1';
  const rail = $('.rail-toggle');
  const input = $('#quick-query') || $('#home-knowledge-query');
  if (rail) {
    const update = collapsed => {
      document.body.classList.toggle('rail-collapsed', collapsed);
      rail.setAttribute('aria-expanded', String(!collapsed));
      rail.setAttribute('aria-label', collapsed ? '展开侧栏' : '收起侧栏');
      rail.title = rail.getAttribute('aria-label');
    };
    try { update(localStorage.getItem('small4-rail') === 'closed'); }
    catch { update(false); }
    rail.hidden = false;
    rail.addEventListener('click', () => {
      const closed = rail.getAttribute('aria-expanded') === 'true';
      update(closed);
      try { localStorage.setItem('small4-rail', closed ? 'closed' : 'open'); }
      catch { /* Layout still works without storage. */ }
      window.dispatchEvent(new Event('resize'));
    });
  }

  const quick = $('.quick-search');
  if (quick) {
    quick.hidden = false;
    quick.addEventListener('submit', event => {
      event.preventDefault();
      // Fragment searches work offline and keep the terms out of HTTP requests.
      location.href = quick.action + (input.value.trim() ? '?' + new URLSearchParams({q:input.value}) : '');
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.closest('input,textarea,select,[contenteditable="true"],dialog') || event.isComposing) return;
    if (input?.getClientRects().length) {
      event.preventDefault();
      input.focus();
      if (home) input.scrollIntoView({block:'center'});
    }
  });

  if (home) {
    const views = $('.view-options');
    const grid = $('.home-course-grid');
    const show = mode => {
      grid.dataset.view = mode;
      views.querySelectorAll('button').forEach(btn => btn.setAttribute('aria-pressed',String(btn.dataset.view === mode)));
    };
    try { show(localStorage.getItem('small4-layout') === 'list' ? 'list' : 'cards'); }
    catch { show('cards'); }
    views.hidden = false;
    views.addEventListener('click', e => {
      const mode = e.target.closest('button')?.dataset.view;
      if (!mode) return;
      show(mode);
      try { localStorage.setItem('small4-layout',mode); } catch { /* Session-only. */ }
    });
    const features = [...document.querySelectorAll('[data-feature]')];
    const controls = $('.feature-controls');
    let current = 0;
    if (features.length > 1) {
      controls.hidden = false;
      controls.addEventListener('click', e => {
        const step = Number(e.target.closest('button')?.dataset.move);
        if (!step) return;
        current = (current + step + features.length) % features.length;
        features.forEach((item,index) => { item.hidden = index !== current; });
      });
    }
  }

  // Store only public page IDs and display names, never URLs, inputs or answers.
  const panel = $('#learning-shelf');
  const trigger = $('[data-shelf-open]');
  const saveButton = $('[data-bookmark]');
  if (!panel?.showModal || !trigger) return;
  const list = $('.shelf-list');
  const clear = $('[data-clear-history]');
  const footer = $('.shelf-footer small');
  const valid = entry => entry && typeof entry.title === 'string' && typeof entry.id === 'string'
    && /^[A-Za-z0-9_-]+$/.test(entry.id) && Object.hasOwn(labels,entry.subject)
    && ['problem','note'].includes(entry.section);
  let enabled = true;
  let view = 'recent';
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{"saved":[],"recent":[]}');
      if (Array.isArray(saved?.saved) && Array.isArray(saved?.recent)) {
        return {recent:saved.recent.filter(valid), saved:saved.saved.filter(valid)};
      }
    } catch { /* The reader works even if storage is blocked. */ }
    enabled = false;
    return {recent:[], saved:[]};
  }
  let library = read();
  function write() {
    if (!enabled) return;
    try { localStorage.setItem(storageKey,JSON.stringify(library)); }
    catch { enabled = false; }
  }
  const entry = {id:page, subject, section, title:document.title.replace(/ · 天人之际$/, '')};
  const updateSaveButton = () => {
    if (!saveButton) return;
    const saved = library.saved.some(item => item.id === page);
    saveButton.setAttribute('aria-pressed',String(saved));
    saveButton.setAttribute('aria-label',saved ? '取消收藏' : '收藏本页');
    saveButton.title = saveButton.getAttribute('aria-label');
    saveButton.hidden = !enabled;
  };
  if (valid(entry)) {
    library.recent = [entry, ...library.recent.filter(item => page !== item.id)].slice(0,30);
    write();
    updateSaveButton();
    saveButton?.addEventListener('click', () => {
      if (enabled) library = read();
      library.saved = library.saved.some(item => item.id === page)
        ? library.saved.filter(item => item.id !== page) : [entry, ...library.saved];
      write();
      updateSaveButton();
      if (!enabled) openPanel('saved');
    });
  }
  function render() {
    list.replaceChildren();
    clear.hidden = view !== 'recent' || !library.recent.length;
    clear.textContent = '清空浏览记录';
    clear.removeAttribute('data-confirm');
    footer.textContent = enabled ? '记录只保存在当前浏览器。' : '浏览器存储不可用，记录无法跨页保存。';
    panel.querySelectorAll('[data-shelf-view]').forEach(btn =>
      btn.setAttribute('aria-pressed', String(view === btn.dataset.shelfView)));
    if (!library[view].length) {
      const empty = document.createElement('p');
      empty.textContent = view === 'saved' ? '在笔记或题目页点击书签，即可收藏到这里。' : '读过的笔记和练过的题目会显示在这里。';
      list.append(empty);
    }
    for (const item of library[view]) {
      const row = document.createElement('div');
      const a = document.createElement('a');
      const detail = document.createElement('small');
      a.href = (home ? './' : '../') + item.id + '/index.html';
      detail.textContent = labels[item.subject] + ' · ' + (item.section === 'problem' ? item.id : '知识笔记');
      a.append(detail,document.createTextNode(item.title));
      row.append(a);
      if (view === 'saved') {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('aria-label','取消收藏 ' + item.title);
        remove.textContent = '移除';
        remove.addEventListener('click', () => {
          if (enabled) library = read();
          library.saved = library.saved.filter(i => i.id !== item.id);
          write();
          updateSaveButton();
          render();
          panel.querySelector('[data-shelf-view="saved"]').focus();
        });
        row.append(remove);
      }
      list.append(row);
    }
  }
  function openPanel(mode) {
    if (enabled) library = read();
    view = mode;
    render();
    panel.showModal();
  }
  trigger.hidden = false;
  trigger.addEventListener('click',() => openPanel('recent'));
  panel.querySelector('[data-close-shelf]').addEventListener('click',() => panel.close());
  panel.querySelectorAll('[data-shelf-view]').forEach(btn => btn.addEventListener('click',() => {
    view = btn.dataset.shelfView;
    render();
  }));
  clear.addEventListener('click', () => {
    if (!clear.dataset.confirm) {
      clear.textContent = '确认清空浏览记录';
      clear.dataset.confirm = 'true';
      return;
    }
    if (enabled) library = read();
    library.recent = [];
    write();
    render();
    panel.querySelector('[data-shelf-view="recent"]').focus();
  });
  panel.addEventListener('click', e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) panel.close();
  });
  function refresh() {
    if (enabled) library = read();
    updateSaveButton();
    if (panel.open) render();
  }
  window.addEventListener('storage', e => { if (!e.key || e.key === storageKey) refresh(); });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
})();
