(() => {
  const grid = document.querySelector('#article-grid');
  const filtersEl = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const countEl = document.querySelector('#article-count');
  const empty = document.querySelector('#empty-state');
  const homePage = document.querySelector('#home-page');
  const articlePage = document.querySelector('#article-page');
  const aboutPage = document.querySelector('#about-page');
  const libraryNav = document.querySelector('#library-nav');
  const aboutNav = document.querySelector('#about-nav');
  let articles = [];
  let activeCategory = 'All notes';
  let helperHistory = [];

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
      button.addEventListener('click', () => { activeCategory = category; renderFilters(); renderCards(); });
      filtersEl.append(button);
    }
  }

  function renderCards() {
    const term = search.value.trim().toLowerCase();
    const shown = articles.filter(article => {
      const categoryMatch = activeCategory === 'All notes' || article.category === activeCategory;
      const searchMatch = !term || `${article.title} ${article.category}`.toLowerCase().includes(term);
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
    cover.append(el('h1', 'article-title', article.title), el('p', 'article-deck', cleanDescription(article.description, article.title)));
    const meta = el('div', 'article-meta');
    meta.append(el('span', '', `${article.minutes} MIN READ`), el('span', 'meta-separator', '·'), el('span', '', `${article.page_count} PAGES`), el('span', 'meta-separator', '·'), el('span', '', 'A FIELDNOTES GUIDE'));
    const ask = el('button', 'article-action', 'Discuss this note with the guide  ↗');
    ask.type = 'button';
    ask.addEventListener('click', () => openHelper(`Help me understand “${article.title}”.`));
    cover.append(meta, ask);
    view.append(cover);

    const layout = el('div', 'reader-layout');
    const contents = el('aside', 'reader-contents');
    contents.append(el('div', 'contents-label', 'IN THIS NOTE'));
    const contentsList = el('nav', 'contents-list');
    const pages = el('div', 'article-pages');
    let headingIndex = 0;
    for (const page of article.pages) {
      if (!page.text.trim()) continue;
      const blocks = parsePageBlocks(page.text, article.title);
      if (!blocks.length) continue;
      const section = el('section', 'article-page');
      section.id = `page-${page.page}`;
      section.append(el('span', 'article-page-number', `P. ${String(page.page).padStart(2, '0')}`));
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
    view.append(layout, makeNextArticleCard(article));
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
      if (/^page\s+\d+\s+of\s+\d+$/i.test(line)) return false;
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

  search.addEventListener('input', renderCards);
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
  function closeHelper() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); launcher.setAttribute('aria-expanded', 'false'); }
  launcher.addEventListener('click', () => panel.classList.contains('open') ? closeHelper() : openHelper());
  document.querySelector('#helper-close').addEventListener('click', closeHelper);
  document.querySelectorAll('.quick-prompts button').forEach(button => button.addEventListener('click', () => { helperInput.value = button.textContent; document.querySelector('#helper-form').requestSubmit(); }));
  helperInput.addEventListener('input', () => { helperInput.style.height = 'auto'; helperInput.style.height = `${Math.min(helperInput.scrollHeight, 110)}px`; });

  function addHelperMessage(role, content, sources = []) {
    document.querySelector('.helper-welcome')?.remove();
    const message = el('div', `helper-message ${role}`);
    message.append(el('div', 'helper-role', role === 'user' ? 'YOU' : 'LEARNING GUIDE'), el('div', 'helper-text', content));
    if (sources.length) {
      const sourceBox = el('div', 'helper-sources');
      for (const source of sources) sourceBox.append(el('div', 'helper-source', `${source.id} · ${source.file} · page ${source.page}`));
      message.append(sourceBox);
    }
    helperMessages.append(message);
    helperMessages.scrollTop = helperMessages.scrollHeight;
    return message;
  }

  document.querySelector('#helper-form').addEventListener('submit', async event => {
    event.preventDefault();
    const question = helperInput.value.trim();
    if (!question || helperSend.disabled) return;
    helperInput.value = ''; helperInput.style.height = 'auto';
    addHelperMessage('user', question);
    const pending = addHelperMessage('assistant', 'Looking through the notes…');
    helperSend.disabled = true;
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question, history: helperHistory}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'The guide could not answer just now.');
      pending.querySelector('.helper-text').textContent = data.answer;
      if (data.sources.length) {
        const box = el('div', 'helper-sources');
        for (const source of data.sources) box.append(el('div', 'helper-source', `${source.id} · ${source.file} · page ${source.page}`));
        pending.append(box);
      }
      helperHistory.push({role:'user',content:question},{role:'assistant',content:data.answer});
      helperHistory = helperHistory.slice(-8);
    } catch (error) { pending.querySelector('.helper-text').textContent = error.message; }
    finally { helperSend.disabled = false; helperInput.focus(); }
  });

  renderFilters();
  fetch('/api/articles').then(response => { if (!response.ok) throw new Error('Could not load the library.'); return response.json(); }).then(data => {
    articles = data.articles || [];
    renderFilters();
    renderCards();
    const params = new URLSearchParams(location.search);
    const slug = params.get('article');
    if (slug) navigateTo(slug, false);
    else if (params.get('page') === 'about') showAbout(false);
  }).catch(error => { grid.replaceChildren(el('div', 'not-found', error.message)); });
})();
