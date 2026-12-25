/* Small, optional enhancements to the Forester-generated pages. */
(() => {
  'use strict';
  const KEY = 'sanjiaodi-v2';
  const OLD_KEY = 'sanjiaodi-v1';

  const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  function readState() {
    const problems = Object.create(null);
    try {
      const raw = localStorage.getItem(KEY);
      const legacy = raw === null;
      const source = legacy ? localStorage.getItem(OLD_KEY) : raw;
      if (source === null) return {problems};
      const saved = JSON.parse(source);
      // A corrupt storage root must not be overwritten by an empty session.
      if (!isRecord(saved?.problems)) throw new Error('Invalid saved progress');
      for (const [id, item] of Object.entries(saved.problems)) {
        if (!isRecord(item)) continue;
        const picked = Array.isArray(item.lastPick)
          ? [...new Set(item.lastPick.filter(v => typeof v === 'string' && /^[A-D]$/.test(v)))] : [];
        const indices = values => Array.isArray(values)
          ? [...new Set(values.filter(Number.isSafeInteger).map(n => legacy ? n+1 : n).filter(n => n>0))] : [];
        const tries = Number(item.tries);
        problems[id] = {
          solved: (legacy ? item.ac : item.solved) === true,
          lastPick: picked.length ? picked : null,
          incorrect: legacy ? Boolean(picked.length && !item.ac) : item.incorrect === true,
          reviewed: legacy ? Boolean(item.ac && !picked.length) : item.reviewed === true,
          tries: Number.isSafeInteger(tries) && tries > 0 ? tries : 0,
          revealed: indices(item.revealed),
          ...(Array.isArray(item.open) ? {open:indices(item.open)} : {})
        };
      }
    } catch (_) { persistent = false; }
    return {problems};
  }

  let persistent = true;
  let state = {problems:{}};
  let refreshView = () => {};
  function sync() {
    if (!persistent) return;
    const next = readState();
    if (persistent) state = next;
    else storageWarning();
  }
  function storageWarning() {
    document.querySelectorAll('[data-storage-info]').forEach(el => {
      el.textContent = '浏览器未能保存进度。你仍可在本页作答、查看解析。';
    });
  }
  function save() {
    if (!persistent) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (_) { persistent = false; storageWarning(); }
  }
  function record(id) { return state.problems[id] || (state.problems[id] = {}); }

  function status(id, type) {
    const item = state.problems[id] || {};
    if (type === 'choice' || type === 'multiple') {
      if (item.incorrect) return '◐ 需订正';
      if (item.solved) return item.lastPick?.length ? '✓ 已答对' : '✓ 曾答对';
      if (item.lastPick && item.lastPick.length) return '◐ 已作答';
    } else {
      if (item.reviewed) return '✓ 已核对';
      if (item.revealed && item.revealed.length) return '◐ 已查看答案';
    }
    return '○ 未开始';
  }

  function updateStatuses(refresh = true) {
    document.querySelectorAll('[data-problem-row]').forEach(row => {
      const cell = row.querySelector('[data-status-for]');
      const {id, mode, type} = row.dataset;
      const label = status(id, mode === 'manual' ? 'short' : type);
      row.dataset.progress = label.startsWith('✓') ? 'done' : label.startsWith('◐') ? 'started' : 'new';
      row.dataset.review = mode === 'auto' && state.problems[id]?.incorrect ? 'yes' : 'no';
      if (cell) cell.textContent = label;
    });
    document.querySelectorAll('[data-detail-status]').forEach(el => {
      const form = document.querySelector('.quiz');
      el.textContent = status(el.dataset.detailStatus, form ? form.dataset.type : 'short');
    });
    const count = document.getElementById('solved-count');
    if (count) {
      const rows = [...document.querySelectorAll('[data-problem-row]')];
      const done = rows.filter(row => row.dataset.progress === 'done').length;
      count.textContent = `${done} 道已完成`;
    }
    if (refresh) refreshView();
  }

  const normalise = text => String(text || '').normalize('NFKC').toLocaleLowerCase().trim();
  const terms = input => normalise(input.value).split(/\s+/).filter(Boolean);
  const pressed = (chip, active) => chip.setAttribute('aria-pressed', String(active));

  // file: previews may forbid replaceState with a new query. Keep a fragment
  // fallback on those browsers without forcing network or storage access.
  function filtersFromURL() {
    if (!window.location) return null;
    const {search, hash} = window.location;
    return new URLSearchParams(hash.startsWith('#filters?') ? hash.slice(9) : search);
  }
  function saveFilters(fields) {
    if (!window.location || !window.history) return;
    const url = new URL(window.location.href);
    Object.entries(fields).forEach(([key, values]) => {
      url.searchParams.delete(key);
      for (const value of [values].flat()) {
        if (value && value !== 'all') url.searchParams.append(key, value);
      }
    });
    if (url.hash.startsWith('#filters?')) url.hash = '';
    try {
      window.history.replaceState(window.history.state, '', url);
    } catch (_) {
      try {
        window.history.replaceState(window.history.state, '', '#filters?' + url.searchParams);
      } catch (_) { /* In a read-only frame the filters still work. */ }
    }
  }
  function selectValue(select, value) {
    if (select && value && [...select.options].some(option => option.value === value)) select.value = value;
  }

  function initNotes() {
    const grid = document.getElementById('notes-grid');
    if (!grid) return;
    const cards = [...grid.querySelectorAll('[data-note-card]')];
    const input = document.getElementById('notes-search');
    const chips = [...document.querySelectorAll('#cluster-filters button[data-cluster]')];
    const stageChips = [...document.querySelectorAll('#stage-filters button[data-note-stage]')];
    const sortButton = document.getElementById('notes-sort');
    const count = document.getElementById('notes-count');
    const empty = document.getElementById('notes-empty');
    const kind = document.getElementById('notes-kind');
    const clear = document.getElementById('notes-clear');
    const params = filtersFromURL();
    const label = document.querySelector('.more-filters > summary');
    let cluster = chips.find(c => c.dataset.cluster === params?.get('cluster'))?.dataset.cluster || 'all';
    let stage = stageChips.find(c => c.dataset.noteStage === params?.get('stage'))?.dataset.noteStage || 'all';
    let sortLinks = params?.get('sort') === 'links';
    if (params?.has('q')) input.value = params.get('q');
    selectValue(kind, params?.get('kind'));
    const index = cards.map(card => normalise(card.dataset.search));
    let sorted = false;
    function render(save = true) {
      const query = terms(input);
      const type = kind?.value || 'all';
      chips.forEach(item => pressed(item, item.dataset.cluster === cluster));
      stageChips.forEach(item => pressed(item, item.dataset.noteStage === stage));
      pressed(sortButton, sortLinks);
      let visible = 0;
      cards.forEach((card, i) => {
        card.hidden = (cluster !== 'all' && card.dataset.cluster !== cluster) ||
          (stage !== 'all' && card.dataset.stage !== stage) || (type !== 'all' && card.dataset.kind !== type) ||
          !query.every(term => index[i].includes(term));
        if (!card.hidden) visible += 1;
      });
      if (sorted !== sortLinks) {
        const order = sortLinks ? [...cards].sort((a,b) => Number(b.dataset.links) - Number(a.dataset.links)) : cards;
        order.forEach(card => grid.append(card));
        sorted = sortLinks;
      }
      count.textContent = visible + ' 条笔记';
      if (empty) empty.hidden = visible > 0;
      if (label) {
        const selected = [...chips, ...stageChips].filter(c => c.getAttribute('aria-pressed') === 'true' && (c.dataset.cluster || c.dataset.noteStage) !== 'all');
        label.textContent = selected.length ? '已选 · ' + selected.map(c => c.textContent).join(' · ') : '按领域筛选';
      }
      if (clear) clear.hidden = !query.length && !sortLinks && [type, stage, cluster].every(v => v === 'all');
      if (save) saveFilters({q: input.value.trim(), cluster, stage, kind:type, sort:sortLinks ? 'links' : ''});
    }
    chips.forEach(chip => chip.addEventListener('click', () => { cluster = chip.dataset.cluster; render(); }));
    stageChips.forEach(chip => chip.addEventListener('click', () => { stage = chip.dataset.noteStage; render(); }));
    input.addEventListener('input', () => render());
    kind?.addEventListener('change', () => render());
    sortButton.addEventListener('click', () => { sortLinks = !sortLinks; render(); });
    clear?.addEventListener('click', () => {
      input.value = ''; cluster = stage = 'all'; sortLinks = false;
      if (kind) kind.value = 'all';
      render();
      input.focus({preventScroll:true});
    });
    render(false);
  }

  function initProblems() {
    const search = document.getElementById('problems-search');
    if (!search) return;
    const rows = [...document.querySelectorAll('[data-problem-row]')];
    const index = rows.map(row => normalise(row.dataset.search));
    const filters = [...document.querySelectorAll('[data-filter-group]')];
    const count = document.getElementById('problems-count');
    const empty = document.getElementById('problems-empty');
    const table = document.getElementById('problems-table');
    const selects = ['cluster', 'year', 'state'].map(key => document.getElementById('problems-' + key));
    const clear = document.getElementById('problems-clear');
    const params = filtersFromURL();
    const label = document.querySelector('.more-filters > summary');
    if (params?.has('q')) search.value = params.get('q');
    selects.forEach(select => selectValue(select, params?.get(select.id.slice(9))));
    filters.forEach(button => {
      const active = params?.getAll(button.dataset.filterGroup).includes(button.dataset.filterValue);
      if (active) {
        pressed(button, true);
        const group = button.closest('details');
        if (group) group.open = true;
      }
    });
    function render(save = true) {
      const query = terms(search);
      const [cluster, year, progress] = selects.map(select => select.value);
      const selected = { difficulty: [], type: [], tag: [] };
      filters.forEach(button => {
        if (button.getAttribute('aria-pressed') === 'true') selected[button.dataset.filterGroup].push(button.dataset.filterValue);
      });
      let visible = 0;
      rows.forEach((row, i) => {
        const data = row.dataset;
        const tags = data.tags.split('|');
        const matches = query.every(term => index[i].includes(term)) &&
          (!cluster || data.clusters.split('|').includes(cluster)) &&
          (!year || data.year === year) &&
          (!progress || (progress === 'review' ? data.review === 'yes' : data.progress === progress)) &&
          (!selected.difficulty.length || selected.difficulty.includes(data.difficulty)) &&
          (!selected.type.length || selected.type.includes(data.type)) &&
          (!selected.tag.length || selected.tag.some(tag => tags.includes(tag)));
        row.hidden = !matches;
        if (matches) visible += 1;
      });
      count.textContent = visible + ' 道题';
      if (empty) empty.hidden = visible > 0;
      if (table) table.hidden = visible === 0;
      if (label) {
        const active = selects.filter(select => select.value).map(select => select.selectedOptions[0].textContent)
          .concat(filters.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent));
        label.textContent = active.length ? '已选 · ' + active.slice(0,3).join(' · ') + (active.length > 3 ? ' 等 ' + active.length + ' 项' : '') : '筛选题目';
      }
      clear.hidden = !query.length && !cluster && !year && !progress && !Object.values(selected).some(list => list.length);
      if (save) saveFilters({...selected, q:search.value.trim(), cluster, year, state:progress});
    }
    filters.forEach(button => button.addEventListener('click', () => {
      pressed(button, button.getAttribute('aria-pressed') !== 'true');
      render();
    }));
    selects.forEach(select => select.addEventListener('change', () => render()));
    search.addEventListener('input', () => render());
    clear.addEventListener('click', () => {
      filters.forEach(button => pressed(button, false));
      search.value = '';
      selects.forEach(select => { select.value = ''; });
      render();
      search.focus({preventScroll:true});
    });
    document.getElementById('reset-progress').addEventListener('click', () => {
      if (!window.confirm('确定清除此学科全部 ' + rows.length + ' 道题的本地记录吗？筛选之外的题目也会清除。')) return;
      sync();
      rows.forEach(row => { delete state.problems[row.dataset.id]; });
      save();
      updateStatuses();
    });
    refreshView = () => render(false);
    updateStatuses();
  }

  function initChoice() {
    const form = document.querySelector('.quiz');
    if (!form) return;
    const id = form.dataset.problemId;
    const inputs = [...form.querySelectorAll('input[name="answer"]')];
    const correct = inputs.filter(input => input.dataset.correct === 'true').map(input => input.value).sort();
    const verdict = form.querySelector('.verdict');
    const retry = form.querySelector('[data-retry]');

    function showResult(picked) {
      const sorted = [...picked].sort();
      const ok = sorted.join(',') === correct.join(',');
      form.classList.add('submitted');
      inputs.forEach(input => {
        input.checked = picked.includes(input.value);
        input.disabled = true;
        input.closest('.option').classList.toggle('correct', input.dataset.correct === 'true');
        input.closest('.option').classList.toggle('wrong-pick', input.checked && input.dataset.correct !== 'true');
      });
      verdict.className = `verdict ${ok ? 'ok' : 'bad'}`;
      verdict.textContent = `${ok ? '✓ 答案正确' : '✗ 答案未全对'}。正确答案：${correct.join('、')}；你的选择：${sorted.join('、') || '未选择'}。`;
      return ok;
    }

    refreshView = () => {
      const previous = state.problems[id];
      if (Array.isArray(previous?.lastPick) && previous.lastPick.length) showResult(previous.lastPick);
      else if (form.classList.contains('submitted')) reset();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (form.classList.contains('submitted')) return;
      const picked = inputs.filter(input => input.checked).map(input => input.value);
      if (!picked.length) {
        verdict.className = 'verdict bad';
        verdict.textContent = '请先选择至少一个选项。';
        return;
      }
      const ok = showResult(picked);
      sync();
      const item = record(id);
      item.incorrect = !ok;
      item.lastPick = picked;
      item.tries = (item.tries || 0) + 1;
      item.solved = Boolean(item.solved || ok);
      save();
      updateStatuses(false);
      retry.focus?.({preventScroll:true});
    });
    function reset() {
      form.classList.remove('submitted');
      inputs.forEach(input => {
        input.checked = false;
        input.disabled = false;
        input.closest('.option').classList.remove('correct', 'wrong-pick');
      });
      verdict.className = 'verdict';
      verdict.textContent = '';
    }
    retry.addEventListener('click', () => {
      sync();
      record(id).lastPick = null;
      reset();
      save();
      updateStatuses(false);
      inputs[0]?.focus?.();
    });
    updateStatuses();
  }

  function initOpenQuestions() {
    const mark = document.getElementById('mark-reviewed');
    if (!mark) return;
    const details = [...document.querySelectorAll('.answer-details')];
    const id = mark.dataset.problemId;
    refreshView = () => {
      const item = state.problems[id] || {};
      const open = new Set(item.open || item.revealed || []);
      details.forEach(detail => {
        const visible = open.has(Number(detail.dataset.questionIndex));
        if (detail.open !== visible) detail.open = visible;
      });
      mark.textContent = item.reviewed ? '✓ 已核对 · 取消标记' : '标记为已核对';
      pressed(mark, Boolean(item.reviewed));
    };
    details.forEach(detail => {
      const index = Number(detail.dataset.questionIndex);
      detail.addEventListener('toggle', () => {
        sync();
        const item = record(id);
        const open = new Set(item.open || item.revealed || []);
        if (open.has(index) === detail.open) return;
        if (detail.open) {
          open.add(index);
          item.revealed = [...new Set([...(item.revealed || []), index])];
        } else open.delete(index);
        item.open = [...open];
        save();
        updateStatuses(false);
      });
    });
    mark.addEventListener('click', () => {
      sync();
      const current = record(id);
      current.reviewed = !current.reviewed;
      save();
      updateStatuses(false);
      mark.textContent = current.reviewed ? '✓ 已核对 · 取消标记' : '标记为已核对';
      pressed(mark, current.reviewed);
    });
    updateStatuses();
  }

  function initNavigation() {
    const filters = document.querySelector('.more-filters');
    if (filters && window.matchMedia('(max-width: 730px)').matches) filters.open = false;
    const menu = document.querySelector('[data-directory]');
    if (menu) {
      document.addEventListener('click', event => {
        if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
      });
      document.addEventListener('focusin', event => {
        if (!menu.contains(event.target)) menu.open = false;
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.open) {
          menu.open = false;
          menu.querySelector('summary').focus();
        }
      });
    }
    function reveal(hash) {
      if (!hash?.startsWith('#problem-')) return;
      const target = document.getElementById(hash.slice(1));
      if (target?.tagName === 'DETAILS') target.open = true;
    }
    document.querySelectorAll('.problem-jumps a').forEach(link =>
      link.addEventListener('click', () => reveal(link.hash)));
    reveal(window.location?.hash);
    window.addEventListener?.('hashchange', () => reveal(window.location.hash));
  }

  initNavigation();
  initNotes();
  // A focus stop lets keyboard readers pan wide tables without trapping them
  // on narrow ones. The region also works with scripts disabled.
  document.querySelectorAll('.reading-table').forEach(region => {
    const measure = () => {
      const wide = region.scrollWidth > region.clientWidth + 1;
      region.toggleAttribute('data-scrollable', wide);
      if (wide) region.setAttribute('tabindex', '0');
      else region.removeAttribute('tabindex');
    };
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure);
      observer.observe(region);
      observer.observe(region.querySelector('table'));
    }
    measure();
  });
  if (document.querySelector('[data-storage-info]') || document.querySelector('.quiz')) {
    state = readState();
    if (!persistent) storageWarning();
    else if (window.location?.protocol === 'file:') {
      document.querySelectorAll('[data-storage-info]').forEach(el => {
        el.textContent = '本地文件模式下，部分浏览器会分开保存各页的记录。';
      });
    }
    initProblems();
    initChoice();
    initOpenQuestions();
    window.addEventListener?.('pageshow', event => { if (event.persisted) { sync(); updateStatuses(); } });
    window.addEventListener?.('storage', event => {
      if (event.key === KEY || event.key === null) { sync(); updateStatuses(); }
    });
  }
})();
