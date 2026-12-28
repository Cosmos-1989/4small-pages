// Derive lookup results from the visible catalogue. Local files need no fetch or index service.
(() => {
  'use strict';
  const navigation = document.querySelector('nav.book-picker');
  if (!navigation) return;
  const books = new Map();
  const panel = document.createElement('section');
  panel.className = 'folio-lookup';
  panel.setAttribute('aria-label','按教材页码查找');
  panel.innerHTML =
    '<form role="search" aria-label="按书面页码查找">' +
      '<label>卷册<span class="volume-choice"><select name="book"></select><span aria-hidden="true"></span></span></label>' +
      '<label>书面页码<input name="page" type="number" inputmode="numeric" step="1" required></label>' +
      '<button type="submit">查找条目</button>' +
      '<button type="button" data-appendix>书末附图</button>' +
    '</form>' +
    '<div class="folio-actions"><span role="status"></span><span class="folio-pages" hidden><button type="button" data-prev>上一页</button><button type="button" data-next>下一页</button></span><button type="button" data-clear hidden>清除结果</button></div>' +
    '<div class="book-chapter" hidden><ul></ul></div>';
  const get = key => panel.querySelector(key);
  const form = get('form'), select = get('select'), input = get('input');
  const appendix = get('[data-appendix]'), clear = get('[data-clear]');
  const pages = get('.folio-pages'), previous = get('[data-prev]'), next = get('[data-next]');
  const message = get('[role=status]'), list = get('ul');
  for (const group of navigation.querySelectorAll('.volume-group')) {
    const options = document.createElement('optgroup');
    options.label = group.dataset.level;
    for (const link of group.querySelectorAll('a[href^="#"]')) {
      const book = document.getElementById(link.hash.slice(1));
      if (!book || !book.matches('section.book-volume')) continue;
      books.set(book.id, book);
      options.append(new Option(link.dataset.name, book.id));
      const lookup = document.createElement('button');
      lookup.className = 'book-find';
      lookup.type = 'button';
      lookup.textContent = '按页查找';
      lookup.addEventListener('click',()=>{
        if (select.value!==book.id) {
          select.value=book.id;
          reset();
          remember('');
        }
        panel.scrollIntoView({block:'start'});
        input.focus({preventScroll:true});
      });
      book.querySelector('header').append(lookup);
    }
    select.append(options);
  }
  if (!books.size) return;
  navigation.after(panel);
  const params = new URLSearchParams(location.search);
  const initial = params.get('book');
  function linkedBook() {
    const el = document.getElementById(location.hash.slice(1));
    if (el?.matches('.volume-group')) return el.querySelector('a')?.hash.slice(1);
    return el?.closest('.book-volume')?.id;
  }
  const linked = linkedBook();
  if (books.has(linked)) select.value = linked;
  else if (books.has(initial)) select.value = initial;

  function remember(value, keepHash = false) {
    const url = new URL(location.href);
    if (!keepHash) url.hash = '';
    if (value) {
      url.searchParams.set('book',select.value);
      url.searchParams.set('page', value);
    } else {
      url.searchParams.delete('book');
      url.searchParams.delete('page');
    }
    // Some local-file browsers disallow replacing query parameters.
    try { history.replaceState(history.state, '', url); } catch { /* Local lookup still works. */ }
  }

  function reset() {
    const book = books.get(select.value);
    for (const chip of navigation.querySelectorAll('a')) {
      if (chip.hash.slice(1) === select.value) chip.setAttribute('aria-current','true');
      else chip.removeAttribute('aria-current');
    }
    panel.dataset.grade = book.dataset.grade;
    get('.volume-choice span').textContent = select.selectedOptions[0].text;
    input.min = book.dataset.first;
    input.max = book.dataset.last;
    input.placeholder = input.min+'–'+input.max;
    input.value = '';
    appendix.hidden = !book.querySelector('[data-insert]');
    appendix.textContent = book.dataset.appendixLabel || book.querySelector('[id$="-insert"] h3')?.textContent || '';
    message.textContent = '依书上印出的页码查找。本册可查第 '+input.min+'–'+input.max+' 页。';
    list.replaceChildren();
    pages.hidden = list.parentElement.hidden = clear.hidden = true;
  }

  function find(inserts, save = true) {
    if (!inserts && !form.reportValidity()) return;
    const page = input.valueAsNumber;
    const book = books.get(select.value);
    const hits = [...book.querySelectorAll(inserts ? 'li[data-insert]' : 'li[data-start]')]
      .filter(row => inserts || (+row.dataset.start<=page && page<=+row.dataset.end));
    if (inserts) input.value = '';
    list.replaceChildren(...hits.map(row => {
      const li = document.createElement('li');
      li.append(row.querySelector('a').cloneNode(true));
      return li;
    }));
    clear.hidden = false;
    pages.hidden = inserts;
    previous.disabled = page <= +input.min;
    next.disabled = page >= +input.max;
    list.parentElement.hidden = hits.length === 0;
    const where = inserts ? appendix.textContent : '第 '+page+' 页';
    message.textContent = where + ' · ' + hits.length + ' 条讲解';
    if (save) remember(inserts ? 'insert' : String(page));
  }
  form.addEventListener('submit',event=>{ event.preventDefault(); find(false); });
  select.addEventListener('change',()=>{reset(); remember('');});
  input.addEventListener('input',()=>{
    if (clear.hidden) return;
    list.replaceChildren();
    pages.hidden = list.parentElement.hidden = clear.hidden = true;
    message.textContent = '按回车或选择“查找条目”。';
    remember('');
  });
  previous.addEventListener('click',()=>{input.stepDown(); find(false); if (previous.disabled) next.focus();});
  next.addEventListener('click',()=>{input.stepUp(); find(false); if (next.disabled) previous.focus();});
  appendix.addEventListener('click',()=>find(true));
  window.addEventListener('hashchange',()=>{
    const key = linkedBook();
    if (key && books.has(key) && key !== select.value) {
      select.value = key;
      reset();
      if (new URLSearchParams(location.search).has('book')) remember('', true);
    }
  });
  clear.addEventListener('click',()=>{reset();remember('');input.focus();});
  reset();
  const value = params.get('page') || '';
  if (books.has(initial) && initial === select.value) {
    if ((value === 'insert' || value === books.get(initial).dataset.appendixKey) && !appendix.hidden) find(true, false);
    else if (/^\d+$/.test(value) && +value >= +input.min && +value <= +input.max) {
      input.value = value;
      find(false, false);
    }
    // On a narrow screen the volume picker can fill the first viewport.
    if (!location.hash && !clear.hidden && panel.getBoundingClientRect().bottom > innerHeight) {
      panel.scrollIntoView({block:'start', behavior:'instant'});
    }
  }
})();
