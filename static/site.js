(() => {
  const grid = document.querySelector('#article-grid');
  const filtersEl = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const countEl = document.querySelector('#article-count');
  const empty = document.querySelector('#empty-state');
  const pathsEl = document.querySelector('#learning-paths');
  const homePage = document.querySelector('#home-page');
  const articlePage = document.querySelector('#article-page');
  const aboutPage = document.querySelector('#about-page');
  const libraryNav = document.querySelector('#library-nav');
  const aboutNav = document.querySelector('#about-nav');
  let articles = [];
  let activeCategory = 'All notes';
  let helperHistory = [];
  let helperMode = 'explain';
  let searchTimer;
  let searchMatches = null;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('fieldnotes-theme', theme);
    document.querySelector('#theme-toggle').setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  setTheme(localStorage.getItem('fieldnotes-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.querySelector('#theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  libraryNav.addEventListener('click', event => { event.preventDefault(); showLibrary(); });
  aboutNav.addEventListener('click', event => { event.preventDefault(); showAbout(); });
  aboutPage.querySelectorAll('a[href="/#library"]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); showLibrary(); }));

  function renderFilters() {
    filtersEl.replaceChildren();
    const categories = ['All notes', ...new Set(articles.map(article => article.category))];
    for (const category of categories) {
      const button = el('button', `filter-button${category === activeCategory ? ' selected' : ''}`, category);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(category === activeCategory));
      button.addEventListener('click', () => { activeCategory = category; renderFilters(); renderCards(); });
      filtersEl.append(button);
    }
  }

  function renderCards() {
    const term = search.value.trim().toLowerCase();
    const shown = articles.filter(article => {
      const categoryMatch = activeCategory === 'All notes' || article.category === activeCategory;
      const searchMatch = !term || (searchMatches ? searchMatches.has(article.slug) : `${article.title} ${article.category}`.toLowerCase().includes(term));
      return categoryMatch && searchMatch;
    });
    grid.replaceChildren();
    for (const article of shown) {
      const card = el('a', 'article-link');
      card.href = `/?article=${encodeURIComponent(article.slug)}`;
      card.setAttribute('aria-label', `Read ${article.title}`);
      card.append(el('span', 'article-link-number', String(article.number).padStart(2, '0')));
      card.append(el('span', 'article-link-category', article.category));
      card.append(el('span', 'article-link-title', article.title));
      card.append(el('span', 'article-link-arrow', '↗'));
      const open = () => navigateTo(article.slug);
      card.addEventListener('click', event => { event.preventDefault(); open(); });
      grid.append(card);
    }
    empty.hidden = shown.length !== 0;
    countEl.textContent = String(articles.length).padStart(2, '0');
    document.querySelector('#hero-note-count').textContent = String(articles.length);
    document.querySelector('#hero-topic-count').textContent = String(new Set(articles.map(article => article.category)).size);
    const numbers = articles.map(article => article.number).filter(Number.isFinite);
    document.querySelector('#hero-index').textContent = numbers.length
      ? `${String(Math.min(...numbers)).padStart(2, '0')} — ${String(Math.max(...numbers)).padStart(2, '0')}`
      : 'NO NOTES YET';
  }

  function renderArticle(article) {
    const view = el('section', 'article-view');
    const back = el('a', 'article-back', '←  Back to all notes');
    back.href = '/#library';
    back.addEventListener('click', event => { event.preventDefault(); showLibrary(); });
    const cover = el('header', 'article-cover');
    cover.append(back, el('div', 'article-kicker', `${article.category.toUpperCase()}  /  FIELD NOTE ${String(article.number).padStart(2, '0')}`));
    cover.append(el('h1', 'article-title', article.title));
    const meta = el('div', 'article-meta');
    meta.append(el('span', '', `${article.minutes} MIN READ`), el('span', 'meta-separator', '·'), el('span', '', `${article.page_count} PAGES`), el('span', 'meta-separator', '·'), el('span', '', 'A FIELDNOTES GUIDE'));
    const ask = el('button', 'article-action', 'Discuss this note with the guide  ↗');
    ask.type = 'button';
    ask.addEventListener('click', () => openHelper(`Help me understand “${article.title}”.`));
    cover.append(meta, ask);
    const actions = el('div', 'reader-actions');
    const bookmarks = new Set(JSON.parse(localStorage.getItem('fieldnotes-bookmarks') || '[]'));
    const completed = new Set(JSON.parse(localStorage.getItem('fieldnotes-completed') || '[]'));
    const bookmark = el('button', 'reader-toggle', bookmarks.has(article.slug) ? '★ Saved' : '☆ Save note');
    bookmark.type = 'button'; bookmark.setAttribute('aria-pressed', String(bookmarks.has(article.slug)));
    bookmark.addEventListener('click', () => { const set = new Set(JSON.parse(localStorage.getItem('fieldnotes-bookmarks') || '[]')); set.has(article.slug) ? set.delete(article.slug) : set.add(article.slug); localStorage.setItem('fieldnotes-bookmarks', JSON.stringify([...set])); bookmark.textContent = set.has(article.slug) ? '★ Saved' : '☆ Save note'; bookmark.setAttribute('aria-pressed', String(set.has(article.slug))); renderProgress(); });
    const done = el('button', 'reader-toggle', completed.has(article.slug) ? '✓ Completed' : 'Mark as complete');
    done.type = 'button'; done.setAttribute('aria-pressed', String(completed.has(article.slug)));
    done.addEventListener('click', () => { const set = new Set(JSON.parse(localStorage.getItem('fieldnotes-completed') || '[]')); set.has(article.slug) ? set.delete(article.slug) : set.add(article.slug); localStorage.setItem('fieldnotes-completed', JSON.stringify([...set])); done.textContent = set.has(article.slug) ? '✓ Completed' : 'Mark as complete'; done.setAttribute('aria-pressed', String(set.has(article.slug))); renderProgress(); });
    actions.append(bookmark, done); cover.append(actions);
    view.append(cover);

    const layout = el('div', 'reader-layout');
    const contents = el('aside', 'reader-contents');
    contents.append(el('div', 'contents-label', 'IN THIS NOTE'));
    const contentsList = el('nav', 'contents-list');
    const pages = el('div', 'article-pages');
    const savedProgress = Number(localStorage.getItem(`fieldnotes-place-${article.slug}`) || 0);
    let headingIndex = 0;
    for (const page of article.pages) {
      const pageImages = Array.isArray(page.images) ? page.images : [];
      if (!page.text.trim() && !pageImages.length) continue;
      const blocks = page.text.trim() ? parsePageBlocks(page.text, article.title) : [];
      if (!blocks.length && !pageImages.length) continue;
      const section = el('section', 'article-page');
      section.id = `page-${page.page}`;
      section.append(el('span', 'article-page-number', `P. ${String(page.page).padStart(2, '0')}`));
      if (pageImages.length) {
        const diagrams = el('div', 'article-diagrams');
        pageImages.forEach((src, index) => {
          const img = el('img', 'article-diagram');
          img.src = src;
          img.alt = `${article.title} — page ${page.page} diagram ${index + 1}`;
          img.loading = 'lazy';
          diagrams.append(img);
        });
        section.append(diagrams);
      }
      for (const block of blocks) {
        if (block.type === 'heading') {
          const heading = el('h2', `reader-heading${/big idea/i.test(block.text) ? ' reader-heading-idea' : ''}`, block.text);
          heading.id = `section-${headingIndex++}`;
          const link = el('a', 'contents-link', block.text);
          link.href = `#${heading.id}`;
          link.addEventListener('click', event => { event.preventDefault(); document.getElementById(heading.id)?.scrollIntoView({behavior:'smooth',block:'start'}); });
          contentsList.append(link);
          section.append(heading);
        } else if (block.type === 'code') {
          const pre = el('pre', 'reader-code');
          pre.append(el('code', '', block.text));
          section.append(pre);
        } else if (block.type === 'list') {
          const list = el('ul', 'reader-list');
          for (const item of block.items) list.append(el('li', '', item));
          section.append(list);
        } else {
          section.append(el('p', 'reader-paragraph', block.text));
        }
      }
      pages.append(section);
    }
    contents.append(contentsList);
    if (!contentsList.children.length) contents.hidden = true;
    const paper = el('article', 'reader-paper');
    paper.append(pages);
    layout.append(contents, paper);
    view.append(layout, makeRelatedArticles(article), makeNextArticleCard(article));
    homePage.hidden = true;
    aboutPage.hidden = true;
    articlePage.replaceChildren(view);
    document.querySelector('#reading-progress')?.remove();
    const progress = el('div', 'reading-progress');
    progress.id = 'reading-progress';
    progress.append(el('div', 'reading-progress-bar'));
    document.body.append(progress);
    window.scrollTo({ top: 0, behavior: 'instant' });
    updateReadingProgress();
    if (savedProgress > 0) requestAnimationFrame(() => window.scrollTo({top: savedProgress * Math.max(0, document.documentElement.scrollHeight - window.innerHeight), behavior:'instant'}));
    window.addEventListener('scroll', () => { if (new URLSearchParams(location.search).get('article') === article.slug) { const max = document.documentElement.scrollHeight - innerHeight; if (max > 0) localStorage.setItem(`fieldnotes-place-${article.slug}`, String(Math.min(1, scrollY / max))); } }, {passive:true});
  }

  function makeRelatedArticles(article) {
    const section = el('section', 'related-notes'); section.append(el('h2', '', 'Related notes'));
    const related = articles.filter(item => item.slug !== article.slug && item.category === article.category).slice(0, 3);
    for (const item of related) { const link = el('a', 'related-note', `${item.title} ↗`); link.href = `/?article=${encodeURIComponent(item.slug)}`; link.addEventListener('click', event => { event.preventDefault(); navigateTo(item.slug); }); section.append(link); }
    if (!related.length) section.hidden = true;
    return section;
  }

  function renderPaths() {
    const definitions = [
      ['Web foundations', 'Understand what happens between a URL and a rendered page.', [5,6,7,8,28,29,30,31]],
      ['Programming foundations', 'Build a mental model of code, memory, functions, and errors.', [1,2,9,10,11,12,13,14]],
      ['Algorithms & data', 'Learn how data structures and algorithmic choices shape programs.', [16,17,18,19,20,21,22,23]],
    ];
    pathsEl.replaceChildren();
    for (const [title, description, numbers] of definitions) {
      const path = el('article', 'path-card'); path.append(el('span', 'path-count', `${numbers.length} NOTES`), el('h3', '', title), el('p', '', description));
      const links = el('div', 'path-links');
      for (const number of numbers) { const item = articles.find(note => note.number === number); if (!item) continue; const link = el('a', '', `${String(number).padStart(2,'0')} · ${item.title}`); link.href = `/?article=${encodeURIComponent(item.slug)}`; link.addEventListener('click', event => { event.preventDefault(); navigateTo(item.slug); }); links.append(link); }
      path.append(links); pathsEl.append(path);
    }
  }

  function renderProgress() {
    if (!articles.length) return;
    const completed = new Set(JSON.parse(localStorage.getItem('fieldnotes-completed') || '[]'));
    const bookmarks = new Set(JSON.parse(localStorage.getItem('fieldnotes-bookmarks') || '[]'));
    const reading = articles.map(article => ({...article, progress:Number(localStorage.getItem(`fieldnotes-place-${article.slug}`) || 0)}))
      .filter(article => article.progress > 0.005 && !completed.has(article.slug))
      .sort((a,b) => b.progress - a.progress);
    const saved = articles.filter(article => bookmarks.has(article.slug));
    const finished = articles.filter(article => completed.has(article.slug));
    const percent = Math.round(completed.size / articles.length * 100);
    document.querySelector('#progress-total').textContent = `${percent}%`;
    document.querySelector('#progress-completed').textContent = `${completed.size}/${articles.length}`;
    document.querySelector('#progress-reading').textContent = reading.length;
    document.querySelector('#progress-saved').textContent = saved.length;
    document.querySelector('#progress-caption').textContent = completed.size
      ? `You’ve completed ${completed.size} of ${articles.length} notes. Keep going at your own pace.`
      : 'Your reading progress is saved in this browser.';
    const meter = document.querySelector('.progress-meter');
    meter.setAttribute('aria-valuenow', String(percent));
    document.querySelector('#progress-meter-fill').style.width = `${percent}%`;
    const lists = document.querySelector('#progress-lists');
    lists.replaceChildren();
    const addGroup = (title, items, detail) => {
      if (!items.length) return;
      const group = el('section', 'progress-group'); group.append(el('h3', '', title));
      for (const article of items.slice(0, 4)) {
        const link = el('a', 'progress-item'); link.href = `/?article=${encodeURIComponent(article.slug)}`;
        link.append(el('span', 'progress-item-title', article.title), el('span', 'progress-item-detail', detail(article)));
        link.addEventListener('click', event => { event.preventDefault(); navigateTo(article.slug); }); group.append(link);
      }
      lists.append(group);
    };
    addGroup('Continue reading', reading, article => `${Math.round(article.progress * 100)}% read ↗`);
    addGroup('Saved notes', saved, article => `${article.category} ↗`);
    addGroup('Completed', finished.slice().reverse(), article => `${article.category} · Read again ↗`);
    if (!lists.children.length) lists.append(el('p', 'progress-empty', 'Open a note, save one for later, or mark a note complete. Your progress will appear here when you come back.'));
  }

  function makeNextArticleCard(article) {
    const currentIndex = articles.findIndex(item => item.slug === article.slug);
    const next = currentIndex >= 0 ? articles[currentIndex + 1] : null;
    const link = el('a', 'next-article');
    if (next) {
      link.href = `/?article=${encodeURIComponent(next.slug)}`;
      link.append(
        el('div', 'next-article-copy'),
        el('span', 'next-article-arrow', '↗'),
      );
      const copy = link.querySelector('.next-article-copy');
      copy.append(el('span', 'next-article-label', `UP NEXT  ·  NOTE ${String(next.number).padStart(2, '0')}`));
      copy.append(el('span', 'next-article-title', next.title));
      copy.append(el('span', 'next-article-meta', `${next.category}  /  CONTINUE READING`));
      link.addEventListener('click', event => { event.preventDefault(); navigateTo(next.slug); });
    } else {
      link.href = '/#library';
      link.append(el('div', 'next-article-copy'), el('span', 'next-article-arrow', '↗'));
      const copy = link.querySelector('.next-article-copy');
      copy.append(el('span', 'next-article-label', 'END OF THE READING PATH'));
      copy.append(el('span', 'next-article-title', 'Return to the full library'));
      copy.append(el('span', 'next-article-meta', `BROWSE ALL ${articles.length} NOTES`));
    }
    return link;
  }

  function cleanDescription(text, title) {
    let description = (text || '').replace(/�/g, ' ').replace(/\s+/g, ' ').trim();
    const metadata = description.match(/\b\d+\s*min(?:ute)?s?\s+read\b/i);
    if (metadata) description = description.slice(metadata.index + metadata[0].length).trim();
    else {
      const titleWords = (title || '').toLowerCase().match(/[a-z0-9]+/g) || [];
      const sourceWords = description.match(/\S+/g) || [];
      let matched = 0;
      while (matched < titleWords.length && matched < sourceWords.length && sourceWords[matched].toLowerCase().replace(/[^a-z0-9]/g, '') === titleWords[matched]) matched++;
      if (matched >= Math.min(3, titleWords.length)) description = sourceWords.slice(matched).join(' ');
    }
    return description.replace(/^[·•|\-–—\s]+/, '').trim();
  }

  function parsePageBlocks(rawText, title) {
    const titleWords = title.toLowerCase().match(/[a-z0-9]+/g) || [];
    const lines = rawText.replace(/\r/g, '').split('\n').map(line => line.replace(/[\t ]+/g, ' ').trim()).filter(Boolean);
    const clean = lines.filter(line => {
      if (/^(?:page\s+\d+\s+of\s+\d+|\d+\s*\/\s*\d+)$/i.test(line)) return false;
      if (/\b\d+\s*min(?:ute)?s?\s+read\b/i.test(line)) return false;
      const lineWords = line.toLowerCase().match(/[a-z0-9]+/g) || [];
      const overlap = lineWords.filter(word => titleWords.includes(word)).length;
      return !(lineWords.length >= 2 && overlap >= 2 && overlap / lineWords.length > 0.72);
    });
    const codePattern = /^(?:def\s|class\s|return\b|if\b.*:|elif\b.*:|else\s*:|for\b.*:|while\b.*:|try\s*:|except\b|finally\s*:|import\s|from\s|print\s*\(|with\b.*:|raise\b|[A-Za-z_]\w*\s*=|[{}\[\]])/;
    const blocks = [];
    let paragraph = [];
    let listItems = [];
    const flushParagraph = () => {
      if (paragraph.length) blocks.push({type:'paragraph', text:paragraph.join(' ')});
      paragraph = [];
    };
    const flushList = () => {
      if (listItems.length) blocks.push({type:'list', items:listItems});
      listItems = [];
    };
    for (let index = 0; index < clean.length; index++) {
      const line = clean[index].replace(/�/g, '•');
      if (codePattern.test(line)) {
        flushParagraph(); flushList();
        const codeLines = [line];
        while (index + 1 < clean.length && (codePattern.test(clean[index + 1]) || /^\s{2,}\S/.test(clean[index + 1]))) codeLines.push(clean[++index]);
        blocks.push({type:'code', text:codeLines.join('\n')});
        continue;
      }
      const listMatch = line.match(/^(?:[•*▪◦-]|\d+[.)])\s*(.+)$/);
      if (listMatch) { flushParagraph(); listItems.push(listMatch[1]); continue; }
      flushList();
      const headingContext = index === 0 || /[.!?]$/.test(clean[index - 1]);
      const isHeading = headingContext && line.length <= 68 && !/[.!?,;:]$/.test(line) && /^[A-Z0-9]/.test(line) && !/^(?:if|then|else|return)\b/i.test(line);
      if (isHeading) {
        flushParagraph();
        blocks.push({type:'heading', text:line.replace(/\s+[�•]$/, '')});
      } else {
        paragraph.push(line);
        if (/[.!?]$/.test(line)) flushParagraph();
      }
    }
    flushParagraph(); flushList();
    return blocks;
  }

  function updateReadingProgress() {
    const bar = document.querySelector('#reading-progress .reading-progress-bar');
    if (!bar) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = `${scrollable > 0 ? Math.min(100, window.scrollY / scrollable * 100) : 0}%`;
  }
  window.addEventListener('scroll', updateReadingProgress, {passive:true});

  function showLibrary(updateUrl = true) {
    if (updateUrl) history.pushState({}, '', '/#library');
    homePage.hidden = false;
    aboutPage.hidden = true;
    articlePage.replaceChildren();
    document.querySelector('#reading-progress')?.remove();
    libraryNav.classList.add('active');
    aboutNav.classList.remove('active');
    document.title = 'Fieldnotes — Learn how software works';
    renderProgress();
    window.scrollTo({top:0,behavior:'instant'});
    document.querySelector('#library').scrollIntoView({behavior:'smooth'});
  }

  function showAbout(updateUrl = true) {
    if (updateUrl) history.pushState({}, '', '/?page=about');
    homePage.hidden = true;
    articlePage.replaceChildren();
    aboutPage.hidden = false;
    document.querySelector('#reading-progress')?.remove();
    libraryNav.classList.remove('active');
    aboutNav.classList.add('active');
    document.title = 'About Fieldnotes';
    window.scrollTo({top:0,behavior:'instant'});
  }

  async function navigateTo(slug, updateUrl = true) {
    const article = articles.find(item => item.slug === slug);
    if (!article) return;
    if (updateUrl) history.pushState({ slug }, '', `/?article=${encodeURIComponent(slug)}`);
    homePage.hidden = true;
    aboutPage.hidden = true;
    articlePage.replaceChildren(el('div', 'not-found', 'Opening this note…'));
    try {
      const response = await fetch(`/api/articles/${encodeURIComponent(slug)}`);
      if (!response.ok) throw new Error('Could not load this note.');
      const detail = await response.json();
      renderArticle({ ...article, ...detail });
    } catch (error) {
      articlePage.replaceChildren(el('div', 'not-found', error.message));
    }
  }

  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(location.search);
    const slug = params.get('article');
    if (slug) navigateTo(slug, false);
    else if (params.get('page') === 'about') showAbout(false);
    else showLibrary(false);
  });

  search.addEventListener('input', () => {
    clearTimeout(searchTimer); searchMatches = null; renderCards();
    const query = search.value.trim(); if (!query) return;
    searchTimer = setTimeout(async () => { try { const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`); const data = await response.json(); if (search.value.trim() === query) { searchMatches = new Set(data.slugs || []); renderCards(); } } catch { /* Keep local title/category matches available. */ } }, 220);
  });
  const searchShortcut = document.querySelector('#search-shortcut');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  searchShortcut.textContent = isMac ? '⌘ + K' : 'Ctrl + K';
  searchShortcut.setAttribute('aria-label', isMac ? 'Keyboard shortcut: Command and K' : 'Keyboard shortcut: Control and K');
  searchShortcut.title = 'Focus topic search';
  search.title = isMac ? 'Press Command + K to search' : 'Press Ctrl + K to search';
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); search.focus(); }
    if (event.key === 'Escape') closeHelper();
  });

  const panel = document.querySelector('#helper-panel');
  const launcher = document.querySelector('#helper-launcher');
  const helperInput = document.querySelector('#helper-input');
  const helperMessages = document.querySelector('#helper-messages');
  const helperSend = document.querySelector('#helper-send');
  function openHelper(question = '') {
    panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); launcher.setAttribute('aria-expanded', 'true');
    if (question) helperInput.value = question;
    helperInput.focus();
  }
  function closeHelper() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); launcher.setAttribute('aria-expanded', 'false'); launcher.focus(); }
  launcher.setAttribute('aria-expanded', 'false'); launcher.setAttribute('aria-controls', 'helper-panel');
  launcher.addEventListener('click', () => panel.classList.contains('open') ? closeHelper() : openHelper());
  document.querySelector('#helper-close').addEventListener('click', closeHelper);
  document.querySelectorAll('.quick-prompts button').forEach(button => button.addEventListener('click', () => { helperInput.value = button.textContent; document.querySelector('#helper-form').requestSubmit(); }));
  document.querySelectorAll('.learning-modes button').forEach(button => button.addEventListener('click', () => { helperMode = button.dataset.mode; document.querySelectorAll('.learning-modes button').forEach(item => item.setAttribute('aria-pressed', String(item === button))); }));
  helperInput.addEventListener('input', () => { helperInput.style.height = 'auto'; helperInput.style.height = `${Math.min(helperInput.scrollHeight, 110)}px`; });

  function addHelperMessage(role, content, sources = [], options = {}) {
    document.querySelector('.helper-welcome')?.remove();
    const message = el('div', `helper-message ${role}`);
    const textNode = el('div', 'helper-text');
    if (role === 'assistant' && sources.length) {
      const byId = new Map(sources.map(source => [source.id, source]));
      const parts = content.split(/(\[S\d+\])/g);
      for (const part of parts) {
        const source = byId.get(part.slice(1, -1));
        if (!source) { textNode.append(document.createTextNode(part)); continue; }
        if (!source.slug) { textNode.append(document.createTextNode(part)); continue; }
        const citation = el('a', 'inline-citation', part);
        citation.href = `/?article=${encodeURIComponent(source.slug)}#page-${source.page}`;
        citation.addEventListener('click', event => { if (!source.slug) return; event.preventDefault(); navigateTo(source.slug).then(() => document.getElementById(`page-${source.page}`)?.scrollIntoView({behavior:'smooth'})); });
        textNode.append(citation);
      }
    } else textNode.textContent = content;
    message.append(el('div', 'helper-role', role === 'user' ? 'YOU' : 'LEARNING GUIDE'), textNode);
    if (sources.length) {
      const sourceBox = el('div', 'helper-sources');
      for (const source of sources) {
        const link = el('a', 'helper-source', `${source.id} · ${source.file} · page ${source.page}`);
        link.href = source.slug ? `/?article=${encodeURIComponent(source.slug)}#page-${source.page}` : '#';
        if (source.slug) link.addEventListener('click', event => { event.preventDefault(); navigateTo(source.slug).then(() => document.getElementById(`page-${source.page}`)?.scrollIntoView({behavior:'smooth'})); });
        sourceBox.append(link);
      }
      const inspect = el('details', 'passage-inspector'); inspect.append(el('summary', '', 'View retrieved passages'));
      for (const source of sources) inspect.append(el('blockquote', '', `${source.id} · ${source.file} · page ${source.page}\n${source.passage || ''}`));
      sourceBox.append(inspect);
      message.append(sourceBox);
    }
    if (role === 'assistant' && options.feedback && options.supported !== false) {
      const controls = el('div', 'feedback-controls', 'Was this answer helpful?');
      for (const [label, helpful] of [['Yes', true], ['Not really', false]]) { const button = el('button', '', label); button.type = 'button'; button.addEventListener('click', async () => { try { const response = await fetch('/api/feedback', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({helpful, question:options.question || ''})}); if (!response.ok) throw new Error('Feedback could not be saved.'); controls.textContent = 'Thanks for the feedback.'; } catch { controls.textContent = 'Feedback could not be saved.'; } }); controls.append(button); }
      message.append(controls);
    }
    helperMessages.append(message);
    helperMessages.scrollTop = helperMessages.scrollHeight;
    return message;
  }

  function persistChat() {
    const messages = [...helperMessages.querySelectorAll('.helper-message')].map(message => ({role:message.classList.contains('user') ? 'user' : 'assistant', text:message.querySelector('.helper-text')?.textContent || ''}));
    localStorage.setItem('fieldnotes-chat', JSON.stringify({history:helperHistory, messages}));
  }
  const savedChat = JSON.parse(localStorage.getItem('fieldnotes-chat') || 'null');
  if (savedChat?.messages?.length) { helperHistory = savedChat.history || []; helperMessages.replaceChildren(); savedChat.messages.forEach(message => addHelperMessage(message.role, message.text)); }
  document.querySelector('#new-chat').addEventListener('click', () => { helperHistory = []; helperMessages.replaceChildren(); localStorage.removeItem('fieldnotes-chat'); const welcome = el('div','helper-welcome'); welcome.append(el('span','welcome-spark','✳'),el('strong','','Curious about tech?'),el('p','','Ask about computer science, AI engineering, or related technology. I’ll explain clearly and use relevant notes when they help.')); const prompts=el('div','quick-prompts'); for(const prompt of ['How does DNS work?','When would I use a hash table?']) { const button=el('button','',prompt); button.type='button'; button.addEventListener('click',()=>{helperInput.value=prompt;document.querySelector('#helper-form').requestSubmit();}); prompts.append(button); } welcome.append(prompts); helperMessages.append(welcome); });
  document.querySelector('#helper-form').addEventListener('submit', async event => {
    event.preventDefault();
    const question = helperInput.value.trim();
    if (!question || helperSend.disabled) return;
    helperInput.value = ''; helperInput.style.height = 'auto';
    addHelperMessage('user', question);
    const pending = addHelperMessage('assistant', 'Putting together a clear answer…');
    helperSend.disabled = true;
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question, history: helperHistory, mode:helperMode}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'The guide could not answer just now.');
      pending.remove();
      addHelperMessage('assistant', data.answer, data.sources || [], {question, feedback:true});
      helperHistory.push({role:'user',content:question},{role:'assistant',content:data.answer});
      helperHistory = helperHistory.slice(-8);
      persistChat();
    } catch (error) { pending.querySelector('.helper-text').textContent = error.message; persistChat(); }
    finally { helperSend.disabled = false; helperInput.focus(); }
  });

  renderFilters();
  fetch('/api/articles').then(response => { if (!response.ok) throw new Error('Could not load the library.'); return response.json(); }).then(data => {
    articles = data.articles || [];
    renderPaths();
    renderProgress();
    renderFilters();
    renderCards();
    const params = new URLSearchParams(location.search);
    const slug = params.get('article');
    if (slug) navigateTo(slug, false);
    else if (params.get('page') === 'about') showAbout(false);
  }).catch(error => { grid.replaceChildren(el('div', 'not-found', error.message)); });
})();
