/* Homepage-only search: local inline data, native destinations, no stored state. */
(() => {
  'use strict';
  const normalise = value => String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();

  function initialise() {
    const form = document.querySelector('[data-home-search-form]');
    const data = document.getElementById('home-search-data');
    const input = document.getElementById('home-knowledge-query');
    const results = document.getElementById('home-search-results');
    const status = document.getElementById('home-search-status');
    if (!form || !data || !input || !results || !status || form.dataset.ready) return;
    const kind = document.getElementById('home-search-kind');
    const more = document.getElementById('home-search-more');
    const problems = document.getElementById('home-problem-data');
    const kinds = { guide: '专题导览', concept: '概念笔记', problem: '题目' };
    let records;
    try {
      records = JSON.parse(data.textContent);
      if (!Array.isArray(records)) return;
      if (problems) {
        const questions = JSON.parse(problems.textContent);
        if (Array.isArray(questions)) records.push(...questions);
      }
      records = records.filter(record => record && typeof record.title === 'string' && /^\.\/[a-zA-Z0-9_-]+\/index\.html$/.test(record.url));
    } catch (_) { return; }
    if (!records.length) return;
    form.dataset.ready = 'true';
    const index = records.map((record, position) => ({ record, position,
      title: normalise(record.title), aliases: (Array.isArray(record.aliases) ? record.aliases : []).map(normalise),
      text: normalise([record.title, record.field, record.id, ...(record.bookTerms || []), ...(Array.isArray(record.aliases) ? record.aliases : []), record.summary, record.subjectLabel].join(' ')) }));
    form.hidden = false;
    const panel = document.getElementById('knowledge-search');
    const surprise = document.querySelector('[data-surprise]');
    if (surprise) {
      const bank = records.filter(r => r.kind === 'problem');
      const draw = () => bank[Math.floor(Math.random() * bank.length)].url;
      if (bank.length) {
        surprise.querySelector('span').textContent = '随机一题';
        surprise.setAttribute('aria-label','随机一题');
        surprise.href = draw();
        window.addEventListener('pageshow', () => { surprise.href = draw(); });
        surprise.addEventListener('click', () => { surprise.href = draw(); });
      }
    }
    if (panel) {
      const reveal = () => { panel.dataset.open = 'true'; };
      const hide = () => { delete panel.dataset.open; };
      panel.addEventListener('focusin', reveal);
      form.addEventListener('click', reveal);
      document.addEventListener('pointerdown', e => { if (!panel.contains(e.target)) hide(); });
      document.addEventListener('focusin', e => { if (!panel.contains(e.target)) hide(); });
      panel.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          input.focus({preventScroll:true});
          hide();
        }
        if (e.key === 'ArrowDown' && e.target === input && !results.hidden) {
          e.preventDefault();
          results.querySelector('a')?.focus();
        }
      });
      const params = window.location.hash.match(/^#knowledge-search\?(.*)$/);
      if (params) input.value = (new URLSearchParams(params[1]).get('q') || '').slice(0,120);
    }
    const n = records.filter(r => r.kind === 'problem').length;
    const prompt = '可查找 ' + (records.length - n).toLocaleString('zh-CN') + ' 条笔记'
      + (n ? '和 ' + n.toLocaleString('zh-CN') + ' 道题。多个关键词用空格分隔。' : '。');
    let matches = [], shown = 0;

    function showBatch() {
      const next = matches.slice(shown, shown + 12);
      const fragment = document.createDocumentFragment();
      for (const { record } of next) {
        const item = document.createElement('li');
        const anchor = document.createElement('a');
        anchor.setAttribute('href', record.url);
        const title = document.createElement('strong');
        title.textContent = record.title;
        const subject = document.createElement('span');
        subject.textContent = [record.subjectLabel, kinds[record.kind], record.field].filter(Boolean).join(' · ');
        anchor.append(title, subject);
        if (record.summary) {
          const summary = document.createElement('p');
          summary.textContent = record.summary;
          anchor.appendChild(summary);
        }
        item.appendChild(anchor);
        fragment.appendChild(item);
      }
      results.appendChild(fragment);
      shown += next.length;
      results.hidden = !shown;
      if (more) more.hidden = matches.length <= shown;
      const label = n ? '项结果' : '条笔记';
      status.textContent = matches.length ? `找到 ${matches.length} ${label}${matches.length > shown ? `，显示前 ${shown} 条` : ''}。`
        : '没有找到匹配的内容。试试其他关键词或调整搜索范围。';
    }

    function search(submitted = false) {
      const query = normalise(input.value);
      if (panel) panel.classList.toggle('has-query', !!query);
      shown = 0;
      results.replaceChildren();
      results.hidden = true;
      if (more) more.hidden = true;
      if (!query) {
        status.textContent = submitted ? '请输入概念、题号或关键词。' : prompt;
        return;
      }
      const terms = query.split(' ');
      const score = item => (normalise(item.record.id) === query ? 140 : 0) +
        (item.title === query ? 100 : 0) + (item.aliases.includes(query) ? (item.record.kind === 'problem' ? 12 : 80) : 0)
        + (item.title.startsWith(query) ? 30 : 0) + (item.title.includes(query) ? 20 : 0)
        + terms.filter(term => item.title.includes(term)).length * 5;
      matches = index.filter(item => (!kind || kind.value === 'all' || item.record.kind === kind.value)
        && terms.every(term => item.text.includes(term))).map(item => ({...item, score: score(item)}));
      matches.sort((a, b) => b.score - a.score || a.position - b.position);
      showBatch();
      results.scrollTop = 0;
    }
    more?.addEventListener('click', () => {
      const first = shown;
      showBatch();
      const link = results.children[first]?.querySelector('a');
      link?.focus({ preventScroll: true });
      link?.scrollIntoView({block: 'nearest'});
    });
    kind?.addEventListener('change', () => search());
    input.addEventListener('input', () => {
      if (panel) panel.dataset.open = 'true';
      search();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (panel) panel.dataset.open = 'true';
      search(true);
    });
    search();
    window.addEventListener?.('pageshow', event => {
      if (!event.persisted && input.value && !shown) search();
    });
    document.querySelectorAll('a[href="#knowledge-search"]').forEach(anchor => {
      anchor.addEventListener('click', () => window.requestAnimationFrame(() => input.focus({ preventScroll: true })));
    });
    if (window.location?.hash?.startsWith('#knowledge-search')) input.focus({ preventScroll: true });

    const explore = document.querySelector('.home-explore');
    if (explore) {
      explore.querySelectorAll('a').forEach(anchor => anchor.addEventListener('click', () => { explore.open = false; }));
      document.addEventListener('click', event => { if (!explore.contains(event.target)) explore.open = false; });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && explore.open) {
          explore.open = false;
          explore.querySelector('summary').focus();
        }
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialise, { once: true });
  else initialise();
})();
