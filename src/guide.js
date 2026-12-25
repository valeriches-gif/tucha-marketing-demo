(() => {
  'use strict';
  const normalize = value => String(value).toLowerCase().replace(/ё/g, 'е').replace(/n/g, 'н');
  function node(tag, name, text) {
    const el = document.createElement(tag);
    el.className = 'gd-' + name;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function dropbox(raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
          /^(?:[a-z0-9-]+\.)*dropbox\.com$/.test(url.hostname)) return url.href;
    } catch { /* No external link for invalid or missing destinations. */ }
    return '';
  }
  function highlight(el, text, terms) {
    if (!terms.length) { el.textContent = text; return el; }
    const plain = normalize(text);
    let start = 0;
    while (start < plain.length) {
      let next = -1, size = 0;
      for (const word of terms) {
        const i = plain.indexOf(word, start);
        if (i !== -1 && (next < 0 || i < next || (i === next && word.length > size))) {
          next = i; size = word.length;
        }
      }
      if (next < 0) break;
      el.append(document.createTextNode(text.slice(start, next)), node('mark', 'hit', text.slice(next, next + size)));
      start = next + size;
    }
    el.append(document.createTextNode(text.slice(start)));
    return el;
  }
  window.renderGuide = (host, doc) => {
    const sections = doc.sections.map(s => ({
      title: s.title, plain: normalize(s.title), url: dropbox(s.url),
      lines: s.lines.map(text => ({text, plain: normalize(text)}))
    }));
    const folders = sections.length > 0 && sections.every(s => s.url);
    const box = node('div', 'root'), tools = node('div', 'tools');
    const search = node('input', 'search');
    search.type = 'search';
    search.maxLength = 140;
    search.placeholder = folders ? 'Поиск по папкам и описаниям' : 'Поиск по разделам, вопросам и ответам';
    search.setAttribute('aria-label', search.placeholder);
    const count = node('span', 'count');
    count.setAttribute('role', 'status');
    const expand = node('button', 'expand');
    expand.type = 'button';
    const list = node('div', folders ? 'folders' : 'list');
    tools.append(search, count, expand);
    box.append(tools, list);
    host.replaceChildren(box);
    function sync() {
      expand.hidden = !list.querySelector('details');
      expand.textContent = list.querySelector('details:not([open])') ? 'Раскрыть всё' : 'Свернуть всё';
    }
    expand.addEventListener('click', () => {
      const open = !!list.querySelector('details:not([open])');
      for (const el of list.querySelectorAll('details')) el.open = open;
      sync();
    });
    list.addEventListener('toggle', sync, true);
    function draw() {
      const terms = [...new Set(normalize(search.value.trim()).split(/\s+/).filter(Boolean))];
      const fragment = document.createDocumentFragment();
      let shown = 0;
      for (const s of sections) {
        const missing = terms.filter(t => !s.plain.includes(t));
        const lines = s.lines.filter(l => missing.every(t => l.plain.includes(t)));
        if (missing.length && !lines.length) continue;
        shown++;
        if (s.url) {
          const link = node('a', 'folder');
          link.href = s.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
          link.append(highlight(node('strong', 'name'), s.title, terms));
          for (const line of lines) link.append(highlight(node('span', 'desc'), line.text, terms));
          fragment.append(link);
          continue;
        }
        const section = node('details', 'section');
        section.open = !!terms.length || shown === 1;
        section.append(highlight(node('summary', 'heading'), s.title, terms));
        const body = node('div', 'body');
        for (const {text, plain} of lines) {
          const cut = text.indexOf('\n');
          if (cut < 1) {
            body.append(highlight(node('p', 'line'), text, terms));
          } else {
            const qa = node('details', 'qa');
            qa.open = terms.some(t => plain.includes(t));
            qa.append(highlight(node('summary', 'question'), text.slice(0, cut), terms),
              highlight(node('p', 'answer'), text.slice(cut + 1), terms));
            body.append(qa);
          }
        }
        section.append(body);
        fragment.append(section);
      }
      count.textContent = (folders ? 'Папки ' : 'Разделы ') + shown + ' из ' + sections.length;
      if (!shown) fragment.append(node('p', 'empty', terms.length ?
        'Совпадений нет. Попробуйте другое слово или сократите запрос.' : 'В этом справочнике пока нет разделов.'));
      list.replaceChildren(fragment);
      sync();
    }
    search.addEventListener('input', draw);
    draw();
  };
})();
