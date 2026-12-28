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

// Keep native anchors, original-size links and a printable article without JavaScript.
(() => {
  'use strict';
  const article = document.querySelector('.note-article[data-note-kind]');
  if (!article) return;
  const nav = article.querySelector('.reading-levels');
  if (nav) {
    const sections = [...article.querySelectorAll('.reading-stage')];
    const anchors = [...nav.querySelectorAll('a')];
    let pending = false;
    function update() {
      const edge = nav.getBoundingClientRect().bottom + 28;
      let current = sections[0];
      for (const s of sections) if (s.getBoundingClientRect().top <= edge) current = s;
      if (innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections.at(-1);
      for (const a of anchors) {
        if (a.hash === '#' + current.id) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
      pending = false;
    }
    function schedule() {
      if (!pending) { pending = true; requestAnimationFrame(update); }
    }
    addEventListener('scroll',schedule,{passive:true});
    addEventListener('resize',schedule);
    addEventListener('load',schedule);
    article.addEventListener('load',schedule,true);
    schedule();
  }
  // Return to the specific passage even if several texts refer to the same plate.
  let returnLink;
  for (const link of article.querySelectorAll('.compare-plate')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const passage = link.closest('.book-passage');
      const image = document.getElementById(link.hash.slice(1));
      const caption = image?.closest('.fig')?.querySelector('figcaption');
      if (!passage || !caption) return;
      returnLink?.remove();
      returnLink = document.createElement('a');
      returnLink.className = 'plate-return';
      returnLink.href = '#' + passage.id;
      returnLink.textContent = '返回' + passage.closest('.reading-stage').querySelector('h2').textContent + '讲解';
      returnLink.setAttribute('aria-label', '返回' + passage.querySelector('h3').textContent);
      // A side-by-side specimen has three caption rows. An extra grid item
      // would cover the zoom button in the bottom row.
      const note = caption.closest('.specimen-series') && caption.querySelector('.fig-caption-note');
      (note || caption).append(returnLink);
    });
  }
  const figures = article.querySelectorAll('.fig');
  if (!figures.length || !window.HTMLDialogElement?.prototype.showModal) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'plate-dialog';
  dialog.setAttribute('aria-labelledby','plate-heading');
  dialog.innerHTML = '<header><h2 id="plate-heading"></h2><button type="button" data-key hidden aria-pressed="true">标注</button><button type="button" data-less aria-label="缩小">−</button>' +
    '<button type="button" data-fit>适应窗口</button><button type="button" data-more aria-label="放大">＋</button>' +
    '<button type="button" data-exit autofocus>关闭</button></header>' +
    '<div class="canvas" role="region" aria-label="图像，可用方向键平移" tabindex="0"><div class="zoom-frame"></div></div>';
  document.body.append(dialog);
  const frame = dialog.querySelector('.zoom-frame'), area = dialog.querySelector('.canvas');
  const key = dialog.querySelector('[data-key]');
  key.addEventListener('click', () => {
    const hidden = frame.classList.toggle('hide-key');
    key.setAttribute('aria-pressed', String(!hidden));
  });
  const less = dialog.querySelector('[data-less]'), more = dialog.querySelector('[data-more]');
  let factor = 1, origin;
  function zoom(x) {
    const centerX = (area.scrollLeft + area.clientWidth/2)/factor;
    const centerY = (area.scrollTop + area.clientHeight/2)/factor;
    factor = Math.max(1,Math.min(x,5));
    frame.style.width = frame.style.height = factor*100 + '%';
    less.disabled = factor === 1;
    more.disabled = factor === 5;
    area.scrollLeft = centerX*factor - area.clientWidth/2;
    area.scrollTop = centerY*factor - area.clientHeight/2;
    if (factor > 1) area.focus({preventScroll:true});
  }
  more.addEventListener('click', () => zoom(factor + .5));
  less.addEventListener('click', () => zoom(factor - .5));
  dialog.querySelector('[data-fit]').addEventListener('click',() => zoom(1));
  dialog.querySelector('[data-exit]').addEventListener('click',() => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close',() => {
    // close is queued. Do not steal focus from a return link or clear a
    // newly opened image if the reader has already moved on.
    if (dialog.open) return;
    frame.replaceChildren();
    if (document.activeElement === document.body || dialog.contains(document.activeElement))
      origin?.focus({preventScroll:true});
    origin = null;
  });
  for (const figure of figures) {
    const picture = figure.querySelector('img');
    const title = figure.querySelector('.fig-caption-title').textContent;
    const link = figure.querySelector('.fig-open');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn ghost small plate-zoom';
    const comparison = figure.closest('.specimen-series');
    button.textContent = comparison ? '放大' : '放大查看';
    if (comparison) {
      link.textContent = '原图';
      link.setAttribute('aria-label', '在新标签页查看' + title + '的原图');
    }
    button.setAttribute('aria-label','放大查看' + title);
    button.setAttribute('aria-haspopup','dialog');
    link.before(button);
    const field = picture.closest('.specimen-field');
    if (field) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'btn ghost small plate-key';
      toggle.textContent = '标注';
      toggle.setAttribute('aria-pressed','true');
      toggle.addEventListener('click', () => {
        const hidden = field.classList.toggle('hide-key');
        toggle.setAttribute('aria-pressed', String(!hidden));
      });
      button.before(toggle);
    }
    function open() {
      origin = button;
      key.hidden = !field;
      const hasKey = !field?.classList.contains('hide-key');
      key.setAttribute('aria-pressed',String(hasKey));
      frame.classList.toggle('hide-key',!hasKey);
      const element = (field || picture).cloneNode(true);
      element.classList.remove('hide-key');
      const image = field ? element.querySelector('img') : element;
      image.removeAttribute('id');
      image.removeAttribute('tabindex');
      image.loading = 'eager';
      frame.replaceChildren(element);
      dialog.querySelector('h2').textContent = title;
      dialog.showModal();
      zoom(1);
    }
    button.addEventListener('click',open);
    picture.addEventListener('click',open);
  }
})();
