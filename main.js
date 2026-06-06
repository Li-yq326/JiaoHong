/* ==================== 全局核心 ==================== */
const DB = {}; // Database references

function getData(key) {
  return (window.DATA && window.DATA[key]) || null;
}

/* ==================== 人物代表字提取 ==================== */
function extractRepresentChar(name) {
  if (!name) return '？';
  const suffixRemoval = ['娘', '儿', '子', '之妻', '之女'];
  let base = name;
  for (const s of suffixRemoval) {
    if (base.endsWith(s) && base.length > s.length) {
      base = base.slice(0, -s.length);
    }
  }
  if (base.length === 0) return name[0] || '？';
  if (base.length === 1) return base;
  // 对于"王通判""申纯"等取最后一个字符
  const last = base[base.length - 1];
  // 取最后一个字（非姓）
  if (['申', '王', '陈', '丁'].includes(last)) return base[base.length - 1];
  return last;
}

/* ==================== 数据加载 ==================== */
function checkDataReady() {
  const required = [
    { key: '全文本', label: '全文本' },
    { key: '人物数据库', label: '人物数据库' },
    { key: '诗词数据库', label: '诗词数据库' },
    { key: '全文词频', label: '全文词频' },
    { key: '诗词词频', label: '诗词词频' },
    { key: '时空叙事图谱', label: '时空叙事图谱' },
    { key: '事件因果图谱', label: '事件因果图谱' },
    { key: '隐性叙事线索', label: '隐性叙事线索' },
    { key: '娇红传数据库', label: '娇红传数据库' },
    { key: '人物系统分析', label: '人物系统分析' },
    { key: '人物情感关系分析', label: '人物情感关系分析' },
    { key: '情感心理分析', label: '情感心理分析' },
    { key: '文本结构分析', label: '文本结构分析' },
    { key: '词汇语义分析', label: '词汇语义分析' },
    { key: '人物诗词对比分析', label: '人物诗词对比分析' },
  ];
  const missing = required.filter(r => !getData(r.key));
  if (missing.length > 0) {
    return { ready: false, missing: missing.map(m => m.label) };
  }
  return { ready: true, missing: [] };
}

/* ==================== 模块隔离辅助 ==================== */
function requireData(moduleName, keys) {
  var missing = keys.filter(function(k) { return !getData(k); });
  if (missing.length > 0) {
    console.warn('[' + moduleName + '] 数据缺失，模块降级：' + missing.join('、'));
    return false;
  }
  return true;
}

function toArray(val, sep) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && sep) return val.split(sep).map(function(s) { return s.trim(); }).filter(Boolean);
  if (typeof val === 'string') return [val];
  return [];
}

function parseRelationField(relationField) {
  if (Array.isArray(relationField)) {
    return relationField.map(function(r) {
      if (typeof r === 'object' && r.类型 && r.对象) {
        return { type: r.类型, targets: toArray(r.对象, '、') };
      }
      return null;
    }).filter(Boolean);
  }
  if (typeof relationField === 'string') {
    var result = [];
    var parts = relationField.split(';');
    parts.forEach(function(p) {
      var match = p.match(/([^:]+):(.+)/);
      if (match) {
        result.push({ type: match[1].trim(), targets: toArray(match[2].trim(), '、') });
      }
    });
    return result;
  }
  return [];
}

function showFallback(containerId, msg) {
  var el = document.getElementById(containerId);
  if (el) el.innerHTML = '<div class="module-fallback">' + (msg || '该模块数据暂不可用') + '</div>';
}

function transposeSheetData(rawData, idField) {
  if (!rawData || rawData.length === 0) return [];
  if (!rawData[0] || !rawData[0].row_count) return rawData;
  const result = [];
  let current = null;
  for (let i = 0; i < rawData.length; i++) {
    const row = rawData[i];
    if (row[idField]) {
      if (current) result.push(current);
      current = {};
    }
    if (current) Object.assign(current, row);
  }
  if (current) result.push(current);
  return result;
}

function transposeCharData(rawData) {
  return transposeSheetData(rawData, '人物ID');
}

function getCharacters() {
  const jh = getData('娇红传数据库');
  if (jh && jh.sheets && jh.sheets.人物表 && jh.sheets.人物表.data) {
    const raw = jh.sheets.人物表.data;
    const chars = transposeSheetData(raw, '人物ID');
    const rwMap = getData('人物数据库');
    if (rwMap) {
      chars.forEach(function(c) {
        if (rwMap[c.姓名] && rwMap[c.姓名].ID) c.ID = rwMap[c.姓名].ID;
      });
    }
    return chars;
  }
  const rw = getData('人物数据库');
  if (rw) {
    return Object.entries(rw).map(([name, data]) => ({
      姓名: name,
      ...data,
      人物ID: data.人物ID || name,
    }));
  }
  return [];
}

function getRelations() {
  const jh = getData('娇红传数据库');
  if (jh && jh.sheets && jh.sheets.关系表 && jh.sheets.关系表.data) {
    return transposeSheetData(jh.sheets.关系表.data, '关系ID');
  }
  return [];
}

function getParagraphs() {
  const qt = getData('全文本');
  if (qt && qt.paragraphs) return qt.paragraphs;
  return [];
}

function getPoems() {
  const ps = getData('诗词数据库');
  if (ps && ps.poems) return ps.poems;
  return [];
}

/* ==================== Hash 路由 ==================== */
const PAGE_IDS = ['home', 'close-reading', 'characters', 'narrative', 'intertextuality', 'findings'];
let currentPage = null;
let isTransitioning = false;

function navigateTo(pageId, data) {
  if (isTransitioning || pageId === currentPage) return;
  if (!PAGE_IDS.includes(pageId)) pageId = 'home';
  isTransitioning = true;
  const oldPage = document.querySelector('.page.active');
  const newPage = document.getElementById('page-' + pageId);

  const doTransition = () => {
    if (oldPage) {
      oldPage.classList.remove('active', 'fade-in');
      oldPage.classList.add('fade-out');
      setTimeout(() => {
        oldPage.style.display = 'none';
        oldPage.classList.remove('fade-out');
        showNewPage();
      }, 350);
    } else {
      showNewPage();
    }
  };

  const showNewPage = () => {
    newPage.style.display = 'block';
    newPage.classList.remove('fade-out');
    newPage.classList.add('fade-in');
    setTimeout(() => {
      newPage.classList.add('active');
      isTransitioning = false;
    }, 10);
    currentPage = pageId;
    updateNav(pageId);
    if (pageId === 'close-reading') initTextModule();
    if (pageId === 'characters') initCharactersModule();
    if (pageId === 'narrative') initNarrativeModule();
    if (pageId === 'intertextuality') initIntertextualityModule();
    if (pageId === 'findings') initFindingsModule();
  };

  doTransition();
}

function updateNav(activeId) {
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.toggle('active', a.dataset.page === activeId);
  });
}

function handleHash() {
  let hash = location.hash.replace('#', '') || 'home';
  navigateTo(hash);
}

function initRouter() {
  window.addEventListener('hashchange', handleHash);
  handleHash();
}

/* ==================== 正文渲染（文本导读模块） ==================== */
let textModuleInited = false;

function initTextModule() {
  if (textModuleInited) return;
  textModuleInited = true;
  try {
    if (!requireData('文本细读', ['全文本', '娇红传数据库', '诗词数据库'])) {
      showFallback('text-container', '文本数据暂不可用');
      return;
    }
    renderTextContent();
    renderEntityFilterBar();

    var backBtn = document.getElementById('back-to-top');
    var textWrap = document.getElementById('text-content');
    if (backBtn && textWrap) {
      textWrap.addEventListener('scroll', function() {
        backBtn.classList.toggle('show', textWrap.scrollTop > 300);
      });
      backBtn.addEventListener('click', function() {
        textWrap.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  } catch (e) {
    console.error('[文本细读] 初始化失败:', e);
    showFallback('text-container', '文本模块加载异常');
  }
}

function findFirstAppearance(char) {
  var paragraphs = getParagraphs();
  if (!paragraphs || paragraphs.length === 0) return 0;
  // Collect all name variants
  var names = [char.姓名 || ''];
  if (char.别名) {
    if (Array.isArray(char.别名)) {
      names = names.concat(char.别名);
    } else if (typeof char.别名 === 'string') {
      names = names.concat(char.别名.split(/[、,，]/).map(function(s) { return s.trim(); }));
    }
  }
  // Filter out single-character aliases (avoid false matches like "娇" in "娇红传")
  var validNames = names.filter(function(n) { return n.length >= 2; });
  // If no multi-char names exist, fall back to all (including single-char)
  if (validNames.length === 0) validNames = names;
  // Search paragraphs starting from index 1 (skip title paragraph "娇红传")
  for (var i = 1; i < paragraphs.length; i++) {
    var p = paragraphs[i];
    var text = p.text || p.content || '';
    for (var j = 0; j < validNames.length; j++) {
      if (text.indexOf(validNames[j]) !== -1) {
        return i + 1; // 1-indexed paragraph number
      }
    }
  }
  return 0;
}



function findPoemMatches(poemContent, paragraphs) {
  var matches = [];
  for (var pi = 1; pi < paragraphs.length; pi++) {
    var text = paragraphs[pi].text || '';
    if (!text) continue;
    var paraBestScore = 0;
    var paraBestMatch = '';
    var searchLen = Math.min(poemContent.length, text.length, 80);
    while (searchLen >= 12) {
      var found = false;
      for (var offset = 0; offset <= poemContent.length - searchLen; offset++) {
        var sub = poemContent.substring(offset, offset + searchLen);
        if (text.indexOf(sub) !== -1) {
          if (searchLen > paraBestScore) {
            paraBestScore = searchLen;
            paraBestMatch = sub;
            found = true;
          }
          break;
        }
      }
      if (found) break;
      searchLen -= 3;
    }
    if (paraBestScore >= 12) {
      matches.push({ paraNum: paragraphs[pi].index, matchStr: paraBestMatch, score: paraBestScore });
    }
  }
  return matches;
}

function renderTextContent() {
  var container = document.getElementById('text-content');
  if (!container) return;
  var paragraphs = getParagraphs();
  var poems = getPoems();
  if (!paragraphs || paragraphs.length === 0) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无正文数据</p>';
    return;
  }

  // Content-based poem matching (search ALL paragraphs, support cross-paragraph)
  var paraPoems = {};
  var unmatchedPoems = [];
  poems.forEach(function(poem) {
    var content = poem.content || '';
    if (!content) { unmatchedPoems.push(poem); return; }
    var matches = findPoemMatches(content, paragraphs);
    if (matches.length > 0) {
      matches.forEach(function(m) {
        if (!paraPoems[m.paraNum]) paraPoems[m.paraNum] = [];
        paraPoems[m.paraNum].push({ id: poem.id, matchStr: m.matchStr, poem: poem, score: m.score });
      });
    } else {
      unmatchedPoems.push(poem);
    }
  });
  // Fallback: match unmatched poems by title
  unmatchedPoems.forEach(function(poem) {
    var title = poem.title || '';
    if (!title) return;
    for (var pi = 1; pi < paragraphs.length; pi++) {
      var text = paragraphs[pi].text || '';
      if (text.indexOf(title) !== -1) {
        var paraNum = paragraphs[pi].index;
        if (!paraPoems[paraNum]) paraPoems[paraNum] = [];
        paraPoems[paraNum].push({ id: poem.id, matchStr: title, poem: poem, score: 10 });
        break;
      }
    }
  });

  // Build output paragraphs
  var output = [];
  for (var idx = 0; idx < paragraphs.length; idx++) {
    var paraNum = paragraphs[idx].index;
    var p = paragraphs[idx];
    var text = p.text || p.content || p || '';
    var poemsInPara = paraPoems[paraNum] || [];
    // Sort by match length descending to apply longer matches first
    poemsInPara.sort(function(a, b) { return b.score - a.score; });
    poemsInPara.forEach(function(pp) {
      if (text.indexOf(pp.matchStr) !== -1) {
        text = text.replace(pp.matchStr, '<span class="poem-text" data-poem-id="' + pp.id + '">' + pp.matchStr + '</span>');
      }
    });
    output.push({ text: text, paraNum: paraNum, poems: poemsInPara.map(function(pp) { return pp.poem; }) });
  }

  container.innerHTML = output.map(function(o) {
    return '<div class="text-paragraph" data-para="' + o.paraNum + '">' + o.text + '</div>';
  }).join('');

  // Save original HTML for entity highlight restoration
  container.querySelectorAll('.text-paragraph').forEach(function(el) {
    if (!el.dataset.originalHtml) {
      el.dataset.originalHtml = el.innerHTML;
    }
  });

  bindPoemClicks(container);
}

function bindPoemClicks(container) {
  container.addEventListener('click', function(e) {
    var el = e.target.closest('.poem-text');
    if (el) {
      var poemId = el.dataset.poemId;
      var poem = getPoems().find(function(p) { return p.id === poemId; });
      if (poem) showPoemNote(poem);
      e.stopPropagation();
    }
  });
}

function scrollToFirstHighlight(container) {
  var first = container.querySelector('.entity-highlight');
  if (first) {
    var para = first.closest('.text-paragraph');
    if (para) para.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function highlightCharacterText(charName) {
  const paragraphs = getParagraphs();
  const container = document.getElementById('text-content');
  if (!container) return;
  // Find first occurrence paragraph
  let foundPara = -1;
  paragraphs.forEach((p, idx) => {
    const text = p.text || p.content || p || '';
    if (text.includes(charName) && foundPara === -1) foundPara = idx + 1;
  });
  if (foundPara > 0) {
    container.querySelectorAll('.text-paragraph').forEach(el => {
      el.classList.remove('highlight');
      if (parseInt(el.dataset.para) === foundPara) {
        el.classList.add('highlight');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }
}

/* ==================== 实体过滤导航栏 ==================== */
let efCurrentType = null;
let efCurrentEntity = null;

function renderEntityFilterBar() {
  var bar = document.querySelector('.ef-bar');
  if (!bar) return;
  var tabs = bar.querySelectorAll('.ef-tab');
  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      var type = this.dataset.type;
      if (efCurrentType === type) {
        closeDropdown();
        return;
      }
      tabs.forEach(function(t) { t.classList.remove('active'); });
      this.classList.add('active');
      efCurrentType = type;
      renderEntityDropdown(type);
    });
  });
  document.addEventListener('click', function(e) {
    var filterBar = document.querySelector('.entity-filter-bar');
    if (filterBar && !filterBar.contains(e.target)) {
      closeDropdown();
    }
  });
}

function closeDropdown() {
  var dd = document.getElementById('ef-dropdown');
  if (dd) dd.classList.remove('show');
  document.querySelectorAll('.ef-tab').forEach(function(t) { t.classList.remove('active'); });
  efCurrentType = null;
}

function renderEntityDropdown(type) {
  var dd = document.getElementById('ef-dropdown');
  if (!dd) return;

  if (type === '地点') {
    renderPlaceDropdown(dd);
    return;
  }

  var items = [];
  if (type === '人物') {
    var ann = getData('人物实体标注');
    if (ann && ann.entities) {
      items = Object.entries(ann.entities).map(function([id, e]) {
        return { id: id, name: e.name, aliases: e.aliases || [] };
      });
      items.sort(function(a, b) { return a.id.localeCompare(b.id); });
    }
  } else if (type === '诗词') {
    var poems = getPoems();
    var titleCount = {};
    poems.forEach(function(p) {
      var t = p.title || '(无题)';
      titleCount[t] = (titleCount[t] || 0) + 1;
    });
    items = poems.map(function(p) {
      var title = p.title || '(无题)';
      var displayName = titleCount[title] > 1 ? title + ' · ' + p.author : title;
      return { name: title, displayName: displayName, meta: p.author || '' };
    });
  }
  var clearBtn = efCurrentEntity ? '<button class="ef-clear-btn" id="ef-clear-filter">清除过滤</button>' : '';
  dd.innerHTML = items.map(function(item) {
    var isActive = efCurrentEntity === item.name;
    var label = item.displayName || item.name;
    var metaHtml = item.meta && !item.displayName ? '<span class="ef-item-meta">' + item.meta + '</span>' : '';
    return '<div class="ef-dropdown-item' + (isActive ? ' active' : '') + '" data-type="' + type + '" data-entity="' + item.name + '">' + label + metaHtml + '</div>';
  }).join('') + clearBtn;
  dd.classList.add('show');
  dd.querySelectorAll('.ef-dropdown-item[data-type]').forEach(function(el) {
    el.addEventListener('click', function() {
      var entityType = this.dataset.type;
      var entityName = this.dataset.entity;
      filterTextByEntity(entityType, entityName);
      dd.classList.remove('show');
      document.querySelectorAll('.ef-tab').forEach(function(t) { t.classList.remove('active'); });
      efCurrentType = null;
    });
  });
  var clearFilterBtn = document.getElementById('ef-clear-filter');
  if (clearFilterBtn) {
    clearFilterBtn.addEventListener('click', function() {
      clearEntityFilter();
      dd.classList.remove('show');
    });
  }
  updateEfStatus();
}

function renderPlaceDropdown(dd) {
  var ann = getData('地名实体标注');
  if (!ann || !ann.entities) { dd.classList.remove('show'); return; }

  var groups = {};
  Object.entries(ann.entities).forEach(function([id, e]) {
    var cat = e.category || '未分类';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push({ id: id, name: e.name });
  });
  var catOrder = ['叙事空间', '现实地名', '文学地名'];
  catOrder.forEach(function(cat) {
    if (groups[cat]) groups[cat].sort(function(a, b) { return a.name.localeCompare(b.name); });
  });

  function renderItemList(cat) {
    return (groups[cat] || []).map(function(item) {
      var active = efCurrentEntity === item.name ? ' active' : '';
      return '<div class="ef-dropdown-item' + active + '" data-type="地点" data-entity="' + item.name + '">' + item.name + '</div>';
    }).join('');
  }

  var html = '<div class="ef-sub-tabs">';
  catOrder.forEach(function(cat) {
    var active = cat === '叙事空间' ? ' active' : '';
    html += '<div class="ef-sub-tab' + active + '" data-category="' + cat + '">' + cat + '</div>';
  });
  html += '</div><div class="ef-place-list">' + renderItemList('叙事空间') + '</div>';
  var clearBtn = efCurrentEntity ? '<button class="ef-clear-btn" id="ef-clear-filter">清除过滤</button>' : '';
  html += clearBtn;
  dd.innerHTML = html;
  dd.classList.add('show');

  function bindItemClicks(container) {
    container.querySelectorAll('.ef-dropdown-item[data-type]').forEach(function(el) {
      el.addEventListener('click', function() {
        filterTextByEntity('地点', this.dataset.entity);
        dd.classList.remove('show');
        document.querySelectorAll('.ef-tab').forEach(function(t) { t.classList.remove('active'); });
        efCurrentType = null;
      });
    });
  }

  dd.querySelectorAll('.ef-sub-tab').forEach(function(tab) {
    tab.addEventListener('mouseenter', function() {
      var cat = this.dataset.category;
      dd.querySelectorAll('.ef-sub-tab').forEach(function(t) { t.classList.remove('active'); });
      this.classList.add('active');
      var listEl = dd.querySelector('.ef-place-list');
      listEl.innerHTML = renderItemList(cat);
      bindItemClicks(listEl);
    });
  });

  bindItemClicks(dd);
  var clearFilterBtn = document.getElementById('ef-clear-filter');
  if (clearFilterBtn) {
    clearFilterBtn.addEventListener('click', function() {
      clearEntityFilter();
      dd.classList.remove('show');
    });
  }
  updateEfStatus();
}

function highlightTextRange(el, start, end, className) {
  var textNodes = [];
  var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  var pos = 0;
  for (var i = 0; i < textNodes.length; i++) {
    var node = textNodes[i];
    var len = node.textContent.length;
    var nodeStart = pos;
    var nodeEnd = pos + len;
    if (start < nodeEnd && end > nodeStart) {
      var rs = Math.max(0, start - nodeStart);
      var re = Math.min(len, end - nodeStart);
      if (rs >= re) { pos = nodeEnd; continue; }
      var afterFirst = node.splitText(rs);
      var mid = afterFirst.splitText(re - rs);
      var span = document.createElement('span');
      span.className = className;
      afterFirst.parentNode.replaceChild(span, afterFirst);
      span.appendChild(afterFirst);
    }
    pos = nodeEnd;
  }
}

function filterTextByEntity(type, entity) {
  efCurrentEntity = entity;
  var container = document.getElementById('text-content');
  if (!container) return;
  var paragraphs = getParagraphs();
  if (!paragraphs) return;

  // Restore all paragraphs to original HTML first (clear previous highlights)
  container.querySelectorAll('.text-paragraph').forEach(function(el) {
    if (el.dataset.originalHtml) {
      el.innerHTML = el.dataset.originalHtml;
    }
  });
  bindPoemClicks(container);

  if (type === '人物') {
    var ann = getData('人物实体标注');
    if (!ann || !ann.entities || !ann.annotations) return;

    // Find entity_id by entity name
    var entityId = null;
    Object.keys(ann.entities).forEach(function(id) {
      if (ann.entities[id].name === entity) entityId = id;
    });
    if (!entityId) return;

    // Collect annotations for this entity, grouped by paragraph index
    var annsByPara = {};
    Object.keys(ann.annotations).forEach(function(pk) {
      var hits = ann.annotations[pk].filter(function(a) { return a.entity_id === entityId; });
      if (hits.length) annsByPara[pk] = hits;
    });

    var matchedParas = 0;
    container.querySelectorAll('.text-paragraph').forEach(function(el) {
      var anns = annsByPara[el.dataset.para];
      if (!anns) return;
      var html = el.innerHTML;
      // Sort by start descending to avoid position shifts during replacement
      anns.sort(function(a, b) { return b.start - a.start; });
      anns.forEach(function(a) {
        var before = html.substring(0, a.start);
        var match = html.substring(a.start, a.end);
        var after = html.substring(a.end);
        html = before + '<span class="entity-highlight type-人物">' + match + '</span>' + after;
      });
      el.innerHTML = html;
      matchedParas++;
    });

    var statusEl = document.querySelector('.ef-status');
    if (statusEl) statusEl.textContent = '标注: ' + entity + ' (' + matchedParas + '段)';
    scrollToFirstHighlight(container);
    return;
  }

  if (type === '诗词') {
    var poems = getPoems();
    var poem = poems.find(function(p) { return (p.title || '') === entity; });
    if (!poem) return;

    var matchedParas = 0;
    container.querySelectorAll('.text-paragraph').forEach(function(el) {
      var spans = el.querySelectorAll('.poem-text[data-poem-id="' + poem.id + '"]');
      if (!spans.length) return;
      spans.forEach(function(span) {
        span.classList.add('entity-highlight', 'type-诗词');
      });
      matchedParas++;
    });

    var statusEl = document.querySelector('.ef-status');
    if (statusEl) statusEl.textContent = '标注: ' + entity + ' (' + matchedParas + '段)';
    scrollToFirstHighlight(container);
    return;
  }

  // For '地点' type, use pre-computed annotations
  var ann = getData('地名实体标注');
  if (!ann || !ann.entities || !ann.annotations) return;

  var entityId = null;
  Object.keys(ann.entities).forEach(function(id) {
    if (ann.entities[id].name === entity) entityId = id;
  });
  if (!entityId) return;

  var annsByPara = {};
  Object.keys(ann.annotations).forEach(function(pk) {
    var hits = ann.annotations[pk].filter(function(a) { return a.entity_id === entityId; });
    if (hits.length) annsByPara[pk] = hits;
  });

  var matchedParas = 0;
  container.querySelectorAll('.text-paragraph').forEach(function(el) {
    var anns = annsByPara[el.dataset.para];
    if (!anns) return;
    anns.sort(function(a, b) { return b.start - a.start; });
    anns.forEach(function(a) {
      highlightTextRange(el, a.start, a.end, 'entity-highlight type-地点');
    });
    matchedParas++;
  });

  var statusEl = document.querySelector('.ef-status');
  if (statusEl) statusEl.textContent = '标注: ' + entity + ' (' + matchedParas + '段)';
  scrollToFirstHighlight(container);
}

function clearEntityFilter() {
  efCurrentEntity = null;
  var container = document.getElementById('text-content');
  if (container) {
    container.querySelectorAll('.text-paragraph').forEach(function(el) {
      if (el.dataset.originalHtml) {
        el.innerHTML = el.dataset.originalHtml;
      }
    });
    bindPoemClicks(container);
  }
  var statusEl = document.querySelector('.ef-status');
  if (statusEl) statusEl.textContent = '';
}

function updateEfStatus() {
  var statusEl = document.querySelector('.ef-status');
  if (!statusEl) return;
  if (efCurrentEntity) {
    var container = document.getElementById('text-content');
    var highlightCount = container ? container.querySelectorAll('.entity-highlight').length : 0;
    statusEl.textContent = '标注: ' + efCurrentEntity + ' (' + highlightCount + '处)';
  } else {
    statusEl.textContent = '';
  }
}

/* ==================== 笺注卡片 ==================== */
function showPoemNote(poem) {
  const overlay = document.getElementById('poem-note-overlay');
  if (!overlay) return;
  const card = overlay.querySelector('.poem-note-card');
  card.innerHTML = `
    <button class="note-close" onclick="document.getElementById('poem-note-overlay').classList.remove('show')">&times;</button>
    <div class="note-title">${poem.title || '(无题)'}</div>
    <div class="note-author">${poem.author || ''} · ${poem.form || ''}</div>
    <div class="note-content">${poem.content || ''}</div>
    <div class="note-detail">
      ${poem.创作原因 ? '<p><strong>创作原因：</strong>' + poem.创作原因 + '</p>' : ''}
      ${poem.作用 ? '<p><strong>作用：</strong>' + poem.作用 + '</p>' : ''}
      ${poem.表达情感 ? '<p><strong>表达情感：</strong>' + poem.表达情感 + '</p>' : ''}
    </div>
  `;
  overlay.classList.add('show');
}

/* ==================== 人物群像模块 ==================== */
let charactersModuleInited = false;

function initCharactersModule() {
  if (charactersModuleInited) return;
  try {
    if (!requireData('人物群像', ['娇红传数据库', '人物数据库'])) {
      showFallback('char-cards-container', '人物数据暂不可用');
      return;
    }
    charactersModuleInited = true;
    renderCharCards();
    if (typeof d3 !== 'undefined') {
      renderRelationGraph();
    } else {
      var container = document.getElementById('relation-graph');
      if (container) container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">关系图谱库(D3.js)正在加载，请稍后...</p>';
      var checkD3 = setInterval(function() {
        if (typeof d3 !== 'undefined') {
          clearInterval(checkD3);
          renderRelationGraph();
        }
      }, 500);
    }
  } catch (e) {
    console.error('[人物群像] 初始化失败:', e);
    showFallback('char-cards-container', '人物模块加载异常');
  }
}

function renderCharCards() {
  const container = document.getElementById('char-cards-container');
  if (!container) return;
  const chars = getCharacters();
  container.innerHTML = chars.map((c, i) => `
    <div class="char-card" data-idx="${i}" data-char-id="${c.人物ID || ''}" data-char-name="${c.姓名 || ''}">
      <div class="char-card-portrait">
        <div class="portrait-frame" data-char-id="${c.ID || c.人物ID || ''}"></div>
      </div>
      <div class="char-card-annotation">
        <div class="annotation-entry">
          <span class="annotation-label">姓名</span>
          <span class="annotation-value char-name">${c.姓名 || ''}</span>
        </div>
        <div class="annotation-entry">
          <span class="annotation-label">别号</span>
          <span class="annotation-value char-alias">${Array.isArray(c.别名) ? c.别名.join('、') : (c.别名 || '')}</span>
        </div>
        <div class="annotation-entry">
          <span class="annotation-label">身份</span>
          <span class="annotation-value char-identity">${c.身份 || c.角色定位 || ''}</span>
        </div>
        <div class="annotation-entry">
          <span class="annotation-label">特质</span>
          <span class="annotation-value char-trait">${Array.isArray(c.核心特质) ? c.核心特质.join('、') : (c.核心特质 || c.性格特点 || '')}</span>
        </div>
      </div>
    </div>
  `).join('');
  // Load character portraits
  container.querySelectorAll('.portrait-frame').forEach(function(pf) {
    var id = pf.dataset.charId;
    if (id) {
      var img = new Image();
      img.onload = function() { pf.style.backgroundImage = 'url(assets/characters/' + id + '.png)'; };
      img.src = 'assets/characters/' + id + '.png';
    }
  });
  container.querySelectorAll('.char-card').forEach(el => {
    el.addEventListener('click', () => {
      var charId = el.dataset.charId;
      if (charId) {
        showCharacterDetail(charId);
        if (window.d3) highlightGraphNode(charId);
      }
    });
  });
}

/* ==================== D3 力导向关系图 ==================== */
let relationGraphData = null;
let relationSimulation = null;
let relationGraphZoom = null;

function renderRelationGraph() {
  const container = document.getElementById('relation-graph');
  if (!container || typeof d3 === 'undefined') return;

  const chars = getCharacters();
  const relations = getRelations();
  if (chars.length === 0) return;

  // Build graph data
  const nodes = chars.map((c, i) => {
    var emotionCurve = Array.isArray(c.情感曲线) ? c.情感曲线.join(' → ') : (c.情感曲线 || '');
    var traits = Array.isArray(c.核心特质) ? c.核心特质.join('、') : (c.核心特质 || '');
    return {
      id: c.姓名 || 'char-' + i,
      name: c.姓名 || '',
      sortIndex: i,
      repChar: extractRepresentChar(c.姓名),
      identity: c.身份 || c.角色定位 || '',
      description: c.人物描述 || '',
      emotionCurve: emotionCurve,
      traits: traits,
      charId: c.ID || '',
      gender: c.性别 || '',
    };
  });

  const links = relations.map(r => ({
    source: r.人物A_姓名,
    target: r.人物B_姓名,
    type: r.关系类型 || '',
    description: r.关系描述 || '',
    evolution: r.关系演变 || '',
    keyEvents: r.关键情节 || '',
  }));

  // Add inferred links from character data if relations empty
  var inferredLinks = [];
  if (links.length === 0) {
    chars.forEach(c => {
      if (c.人物关系) {
        var rels = parseRelationField(c.人物关系);
        rels.forEach(function(rel) {
          rel.targets.forEach(function(t) {
            const targetChar = chars.find(cc => cc.姓名 === t);
            if (targetChar) {
              inferredLinks.push({ source: c.姓名, target: targetChar.姓名, type: rel.type });
            }
          });
        });
      }
    });
  }

  // Deduplicate: keep official relations, discard inferred duplicates
  inferredLinks.forEach(function(il) {
    var key = [il.source, il.target].sort().join('__');
    var exists = links.some(function(l) {
      var lKey = [l.source, l.target].sort().join('__');
      return lKey === key;
    });
    if (!exists) {
      links.push(il);
    }
  });

  // --- Populate graphNodeLookup ---
  nodes.forEach(function(n, i) { graphNodeLookup[n.id] = i; });

  relationGraphData = { nodes, links };

  // Calculate weights and communities
  var paragraphs = getData('全文本') && getData('全文本').paragraphs || [];
  var emotionData = getData('情感心理分析');
  relationWeights = calculateRelationWeights(chars, relations, paragraphs, emotionData);
  relationCommunities = assignCommunitiesLouvain(nodes, relationWeights);

  const width = container.offsetWidth || 800;
  const height = container.offsetHeight || 550;
  container.innerHTML = '<div class="graph-tooltip"></div>';

  const svg = d3.select(container).append('svg')
    .attr('width', width).attr('height', height);

  const tooltip = container.querySelector('.graph-tooltip');
  const g = svg.append('g');

  const zoom = d3.zoom()
    .scaleExtent([0.3, 3])
    .on('zoom', (event) => { g.attr('transform', event.transform); });
  svg.call(zoom);
  relationGraphZoom = zoom;

  const simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(120))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide(30));

  const linkTypes = [...new Set(links.map(l => l.type))];
  const colorScale = d3.scaleOrdinal()
    .domain(linkTypes)
    .range(d3.schemeCategory10);
  window.__pathFinderColorScale = colorScale;

  // --- Incorporate 其他人物关系强度 into weights ---
  var erData = getData('人物情感关系分析');
  var extraWeightMap = {};
  if (erData && erData.其他人物关系强度) {
    erData.其他人物关系强度.forEach(function(r) {
      var pair = r.关系对;
      if (!pair || pair.length < 2) return;
      var intensity = r.关系强度;
      if (intensity) {
        var extraKey = [pair[0], pair[1]].sort().join('__');
        extraWeightMap[extraKey] = intensity / 10;
      }
    });
  }

  // Merge weight into links for D3 (after colorScale is defined)
  var maxWeight = 1;
  relationWeights.forEach(function(w) { if (w.weight > maxWeight) maxWeight = w.weight; });
  links.forEach(function(l) {
    var sId = l.source && (l.source.id || l.source);
    var tId = l.target && (l.target.id || l.target);
    var sName = nodes.find(function(n) { return n.id === sId; });
    var tName = nodes.find(function(n) { return n.id === tId; });
    var sNameStr = sName ? sName.name : sId;
    var tNameStr = tName ? tName.name : tId;
    var pairKey = [sNameStr, tNameStr].sort().join('__');
    var extraWeight = extraWeightMap[pairKey] || 0;

    var weight = relationWeights.find(function(w) {
      var ws = w.sourceId || w.source;
      var wt = w.targetId || w.target;
      return (ws === sId && wt === tId) || (ws === tId && wt === sId);
    });
    if (weight) {
      // Blend: original weight + extraWeight boost
      weight.weight = Math.min(1, weight.weight + extraWeight * 0.3);
      l._weight = weight.weight;
    } else if (l._sysWeight) {
      // Use social network weight normalized
      l._weight = Math.min(1, l._sysWeight / 80 + extraWeight * 0.3);
    } else {
      l._weight = 0.15 + extraWeight * 0.3;
    }
    if (l._weight > maxWeight) maxWeight = l._weight;
  });

  // Community colors (红笺色系)
  var communityColors = ['#8B2635', '#2F4F4F', '#B8860B', '#6B4C3B', '#4A6B6B', '#8B5A2B'];

  const link = g.append('g').selectAll('line')
    .data(links).join('line')
    .attr('stroke', d => colorScale(d.type))
    .attr('stroke-width', d => 0.5 + (d._weight || 0.3) * 4)
    .attr('stroke-dasharray', d => {
      if (d.type.includes('恋人') || d.type.includes('殉情')) return 'none';
      if (d.type.includes('兄弟') || d.type.includes('舅甥')) return '4,2';
      return '2,2';
    })
    .attr('opacity', 0.6);

  // Link labels
  const linkLabel = g.append('g').selectAll('text')
    .data(links).join('text')
    .text(d => {
      const types = d.type.split('→');
      return types[types.length - 1].trim();
    })
    .attr('font-size', 10)
    .attr('fill', '#5D4037')
    .attr('font-family', '"楷体","KaiTi","STKaiti",serif')
    .attr('opacity', 0.7);

  const node = g.append('g').selectAll('g')
    .data(nodes).join('g')
    .call(d3.drag()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        setTimeout(() => { d.fx = null; d.fy = null; }, 300);
      }));

  // Community outer ring
  node.append('circle')
    .attr('r', 28)
    .attr('fill', 'none')
    .attr('stroke', function(d) {
      var cid = relationCommunities[d.id];
      return communityColors[cid % communityColors.length] || '#8B2635';
    })
    .attr('stroke-width', 3)
    .attr('opacity', 0.35)
    .attr('class', 'community-ring');

  // Inner circle
  node.append('circle')
    .attr('r', 22)
    .attr('fill', d => d.gender === '女' ? '#C04040' : '#2C3E50')
    .attr('stroke', '#F5E6C8')
    .attr('stroke-width', 2)
    .attr('opacity', 0.85);

  node.append('text')
    .text(d => d.repChar)
    .attr('text-anchor', 'middle')
    .attr('dy', '0.35em')
    .attr('fill', '#fff')
    .attr('font-size', 14)
    .attr('font-family', '"楷体","KaiTi","STKaiti",serif')
    .attr('font-weight', 'bold');

  // Try loading portrait images for nodes that have charId
  setTimeout(function() {
    node.filter(function(d) { return d.charId; }).each(function(d) {
      var el = d3.select(this);
      var img = new Image();
      img.onload = function() {
        el.selectAll('circle, text').remove();
        // Community ring (keep it)
        el.append('circle')
          .attr('r', 28)
          .attr('fill', 'none')
          .attr('stroke', function() {
            var cid = relationCommunities[d.id];
            return communityColors[cid % communityColors.length] || '#8B2635';
          })
          .attr('stroke-width', 3)
          .attr('opacity', 0.35)
          .attr('class', 'community-ring');
        el.append('circle')
          .attr('r', 22)
          .attr('fill', '#fff')
          .attr('stroke', d.gender === '女' ? '#C04040' : '#2C3E50')
          .attr('stroke-width', 2);
        el.append('image')
          .attr('href', 'assets/characters/' + d.charId + '.png')
          .attr('x', -22).attr('y', -22)
          .attr('width', 44).attr('height', 44)
          .attr('preserveAspectRatio', 'xMidYMid slice')
          .style('clip-path', 'circle(22px)');
      };
      img.src = 'assets/characters/' + d.charId + '.png';
    });
  }, 100);

  node.on('mouseenter', function(event, d) {
    var sel = d3.select(this);
    sel.selectAll('circle:not(.community-ring)').transition().duration(200).attr('r', 30).attr('opacity', 1);
    sel.select('image').transition().duration(200)
      .attr('x', -30).attr('y', -30)
      .attr('width', 60).attr('height', 60);
    const connectedIds = new Set();
    link.attr('opacity', l => {
      if (l.source.id === d.id || l.target.id === d.id) {
        connectedIds.add(l.source.id);
        connectedIds.add(l.target.id);
        return 1;
      }
      return 0.08;
    });
    linkLabel.attr('opacity', l => {
      if (l.source.id === d.id || l.target.id === d.id) return 1;
      return 0.08;
    });
    node.attr('opacity', n => connectedIds.has(n.id) ? 1 : 0.2);
    d3.select(this).attr('opacity', 1);

    tooltip.innerHTML = `
      <div class="tt-name">${d.name}（${d.repChar}）</div>
      <div class="tt-detail">
        ${d.identity ? '<p><strong>身份：</strong>' + d.identity + '</p>' : ''}
        ${d.description ? '<p>' + d.description.slice(0, 60) + '...</p>' : ''}
        ${d.emotionCurve ? '<p><strong>情感：</strong>' + d.emotionCurve + '</p>' : ''}
        ${d.traits ? '<p><strong>特质：</strong>' + d.traits + '</p>' : ''}
      </div>
    `;
    tooltip.classList.add('show');
  });

  node.on('mousemove', function(event) {
    const rect = container.getBoundingClientRect();
    tooltip.style.left = (event.clientX - rect.left + 12) + 'px';
    tooltip.style.top = (event.clientY - rect.top - 10) + 'px';
  });

  node.on('mouseleave', function() {
    var sel = d3.select(this);
    sel.selectAll('circle:not(.community-ring)').transition().duration(200).attr('r', 22).attr('opacity', 0.85);
    sel.select('image').transition().duration(200)
      .attr('x', -22).attr('y', -22)
      .attr('width', 44).attr('height', 44);
    link.attr('opacity', 0.6);
    linkLabel.attr('opacity', 0.7);
    node.attr('opacity', 1);
    tooltip.classList.remove('show');
  });

  // Click to show relation ranking + character sidebar
  node.on('click', function(event, d) {
    showRelationRanking(d.id, nodes, relationWeights);
    showCharSidebar(d.id);
  });

  simulation.on('tick', () => {
    link
      .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
      .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
    linkLabel
      .attr('x', d => (d.source.x + d.target.x) / 2)
      .attr('y', d => (d.source.y + d.target.y) / 2 - 6);
    node.attr('transform', d => `translate(${d.x},${d.y})`);
  });

  relationSimulation = simulation;
  var initialTransform = d3.zoomIdentity.translate(60, 30).scale(0.8);

  svg.transition().duration(500).call(zoom.transform, initialTransform);

  // Reset button
  var resetBtn = document.getElementById('relation-reset-btn');
  window.__graphResetHandler = function() {
    svg.transition().duration(500).call(zoom.transform, initialTransform);
    simulation.alpha(0.5).restart();
    setTimeout(function() { simulation.alpha(0); }, 2000);
    link.attr('stroke', d => colorScale(d.type))
      .attr('stroke-width', d => 0.5 + (d._weight || 0.3) * 4)
      .attr('opacity', 0.6);
    linkLabel.attr('opacity', 0.7);
    node.attr('opacity', 1);
    node.each(function(d) {
      var el = d3.select(this);
      el.selectAll('circle:not(.community-ring)').attr('stroke', '#F5E6C8').attr('stroke-width', 2);
    });
    closeCharSidebar();
  };
  if (resetBtn) {
    resetBtn.onclick = window.__graphResetHandler;
  }

  // Init analysis panels
  renderCentralityTable(nodes, relationWeights);
  initPathFinder(nodes, relationWeights, relations);
}

function highlightGraphNode(charId) {
  if (!relationGraphData || !relationSimulation) return;
  const container = document.getElementById('relation-graph');
  if (!container) return;
  const node = relationGraphData.nodes.find(n => n.id === charId);
  if (node) {
    // Scroll to graph
    container.scrollIntoView({ behavior: 'smooth' });
    // Zoom to node (simulate by centering)
    const svg = d3.select(container).select('svg');
    if (svg.node()) {
      const transform = d3.zoomIdentity.translate(
        container.offsetWidth / 2 - node.x * 0.8,
        container.offsetHeight / 2 - node.y * 0.8
      ).scale(0.8);
      svg.transition().duration(600).call(relationGraphZoom.transform, transform);
    }
  }
}

/* ==================== 图谱量化分析 ==================== */
let relationWeights = [];       // [{source, target, weight, coOccurrence, interaction, emotion}]
let relationCommunities = {};   // {nodeId: communityId}
let graphNodeLookup = {};       // {charId: nodeIndex}


/**
 * 段落级 + 句级共现度计算
 */
function calculateCoOccurrence(chars, paragraphs) {
  var charNames = chars.map(function(c) { return c.姓名; });
  var n = charNames.length;
  var paraCounts = {};
  var sentCounts = {};
  for (var i = 0; i < n; i++) {
    paraCounts[charNames[i]] = {};
    sentCounts[charNames[i]] = {};
    for (var j = 0; j < n; j++) {
      paraCounts[charNames[i]][charNames[j]] = 0;
      sentCounts[charNames[i]][charNames[j]] = 0;
    }
  }
  paragraphs.forEach(function(p) {
    var text = p.text || '';
    var present = [];
    for (var i = 0; i < n; i++) {
      if (text.indexOf(charNames[i]) !== -1) present.push(i);
    }
    // Paragraph-level
    for (var a = 0; a < present.length; a++) {
      for (var b = a + 1; b < present.length; b++) {
        paraCounts[charNames[present[a]]][charNames[present[b]]]++;
        paraCounts[charNames[present[b]]][charNames[present[a]]]++;
      }
    }
    // Sentence-level
    var sentences = text.split(/[。！？;；\n]/);
    sentences.forEach(function(s) {
      var sPresent = [];
      for (var i = 0; i < n; i++) {
        if (s.indexOf(charNames[i]) !== -1) sPresent.push(i);
      }
      for (var a = 0; a < sPresent.length; a++) {
        for (var b = a + 1; b < sPresent.length; b++) {
          sentCounts[charNames[sPresent[a]]][charNames[sPresent[b]]]++;
          sentCounts[charNames[sPresent[b]]][charNames[sPresent[a]]]++;
        }
      }
    });
  });
  // Normalize and combine: sentence weight 0.7, paragraph weight 0.3
  var maxPara = 0, maxSent = 0;
  for (var i = 0; i < n; i++) {
    for (var j = i + 1; j < n; j++) {
      if (paraCounts[charNames[i]][charNames[j]] > maxPara) maxPara = paraCounts[charNames[i]][charNames[j]];
      if (sentCounts[charNames[i]][charNames[j]] > maxSent) maxSent = sentCounts[charNames[i]][charNames[j]];
    }
  }
  maxPara = maxPara || 1; maxSent = maxSent || 1;
  var result = {};
  for (var i = 0; i < n; i++) {
    result[charNames[i]] = {};
    for (var j = 0; j < n; j++) {
      var pN = paraCounts[charNames[i]][charNames[j]] / maxPara;
      var sN = sentCounts[charNames[i]][charNames[j]] / maxSent;
      result[charNames[i]][charNames[j]] = sN * 0.7 + pN * 0.3;
    }
  }
  return result;
}

/**
 * 计算关系权重: 共现×0.25 + 互动×0.40 + 情感×0.35
 */
function calculateRelationWeights(chars, relations, paragraphs, emotionData) {
  var coOccurrence = calculateCoOccurrence(chars, paragraphs);
  var n = chars.length;
  var nameSet = {};
  chars.forEach(function(c) { nameSet[c.姓名] = c; });

  // Interaction strength from relation data (关键情节 + 关系演变 length)
  var maxInteract = 0;
  var relInteraction = {};
  relations.forEach(function(r) {
    var keyA = r.人物A_姓名, keyB = r.人物B_姓名;
    if (!keyA || !keyB) return;
    var key = [keyA, keyB].sort().join('__');
    var len = (r.关键情节 || '').length + (r.关系演变 || '').length;
    relInteraction[key] = (relInteraction[key] || 0) + len;
    if (relInteraction[key] > maxInteract) maxInteract = relInteraction[key];
  });
  maxInteract = maxInteract || 1;

  // Emotion intensity from 情感心理分析.js
  var emotionUnits = (emotionData && emotionData.情感曲线 && emotionData.情感曲线.分析单元) || [];
  var totalEmotion = 0;
  emotionUnits.forEach(function(u) { totalEmotion += Math.abs(u.情感值 || 0); });
  totalEmotion = totalEmotion || 1;

  var result = [];
  var seen = {};
  relations.forEach(function(r) {
    var srcName = r.人物A_姓名, tgtName = r.人物B_姓名;
    if (!srcName || !tgtName) return;
    var key = [srcName, tgtName].sort().join('__');
    if (seen[key]) return;
    seen[key] = true;

    // Co-occurrence
    var coVal = (coOccurrence[srcName] && coOccurrence[srcName][tgtName]) || 0;

    // Interaction
    var interactVal = (relInteraction[key] || 0) / maxInteract;

    // Emotion - average emotion value across all units where both chars appear
    var emoVal = 0;
    var emoCount = 0;
    var paragraphs = getData('全文本') && getData('全文本').paragraphs || [];
    emotionUnits.forEach(function(u) {
      var rangeStr = u.段落范围 || '';
      var parts = rangeStr.split('-');
      var start = parseInt(parts[0]) || 0, end = parseInt(parts[1]) || 0;
      var bothFound = false;
      for (var pi = start; pi <= end && pi < paragraphs.length; pi++) {
        var txt = paragraphs[pi] && paragraphs[pi].text || '';
        if (txt.indexOf(srcName) !== -1 && txt.indexOf(tgtName) !== -1) {
          bothFound = true;
          break;
        }
      }
      if (bothFound) {
        emoVal += Math.abs(u.情感值 || 0);
        emoCount++;
      }
    });
    var emotionNorm = emoCount > 0 ? (emoVal / emoCount) : 0;
    // Normalize against max possible
    var maxEmo = 0;
    emotionUnits.forEach(function(u) { var v = Math.abs(u.情感值 || 0); if (v > maxEmo) maxEmo = v; });
    maxEmo = maxEmo || 1;
    emotionNorm = emotionNorm / maxEmo;

    var weight = coVal * 0.25 + interactVal * 0.40 + emotionNorm * 0.35;

    result.push({
      source: srcName,
      target: tgtName,
      sourceId: r.人物A_ID,
      targetId: r.人物B_ID,
      type: r.关系类型 || '',
      weight: Math.min(1, Math.max(0.01, weight)),
      coOccurrence: coVal,
      interaction: interactVal,
      emotion: emotionNorm,
    });
  });
  return result;
}

/**
 * 简单 Louvain 社区检测 (模块度优化)
 */
function assignCommunitiesLouvain(nodes, weightedLinks) {
  var n = nodes.length;
  var nodeMap = {};
  nodes.forEach(function(d, i) { nodeMap[d.id] = i; });

  // Community assignment: start with each node in its own community
  var community = {};
  nodes.forEach(function(d) { community[d.id] = d.id; });

  var totalWeight = 0;
  var edgeWeight = {};
  nodes.forEach(function(d) {
    edgeWeight[d.id] = {};
    nodes.forEach(function(e) { edgeWeight[d.id][e.id] = 0; });
  });
  weightedLinks.forEach(function(l) {
    var s = l.source, t = l.target;
    if (typeof s === 'object') s = s.id || s.source;
    if (typeof t === 'object') t = t.id || t.target;
    if (nodeMap[s] === undefined || nodeMap[t] === undefined) return;
    var w = l.weight || 1;
    edgeWeight[s][t] = w;
    edgeWeight[t][s] = w;
    totalWeight += w;
  });
  totalWeight = totalWeight || 1;

  function computeModularity() {
    var mod = 0;
    var sumTot = {};
    var communityNodes = {};
    nodes.forEach(function(d) {
      var c = community[d.id];
      sumTot[c] = (sumTot[c] || 0);
      communityNodes[c] = communityNodes[c] || [];
      communityNodes[c].push(d.id);
    });
    // Calculate sum of weights per community
    Object.keys(communityNodes).forEach(function(c) {
      var s = 0;
      communityNodes[c].forEach(function(u) {
        communityNodes[c].forEach(function(v) {
          if (u !== v) s += edgeWeight[u][v];
        });
      });
      sumTot[c] = s;
    });
    nodes.forEach(function(d) {
      nodes.forEach(function(e) {
        if (d.id === e.id) return;
        var A = edgeWeight[d.id][e.id] || 0;
        var ki = 0, kj = 0;
        nodes.forEach(function(x) { ki += edgeWeight[d.id][x.id] || 0; kj += edgeWeight[e.id][x.id] || 0; });
        var expected = (ki * kj) / (2 * totalWeight);
        var delta = community[d.id] === community[e.id] ? 1 : 0;
        mod += (A - expected) * delta;
      });
    });
    return mod / (2 * totalWeight);
  }

  var improved = true;
  var iterations = 0;
  while (improved && iterations < 20) {
    improved = false;
    iterations++;
    var currentMod = computeModularity();
    nodes.forEach(function(d) {
      var bestCommunity = community[d.id];
      var bestDelta = 0;
      var neighbors = {};
      Object.keys(edgeWeight[d.id]).forEach(function(n) {
        if (edgeWeight[d.id][n] > 0) {
          neighbors[community[n]] = (neighbors[community[n]] || 0) + edgeWeight[d.id][n];
        }
      });
      Object.keys(neighbors).forEach(function(c) {
        var oldC = community[d.id];
        community[d.id] = c;
        var newMod = computeModularity();
        var delta = newMod - currentMod;
        if (delta > bestDelta) {
          bestDelta = delta;
          bestCommunity = c;
        }
        community[d.id] = oldC;
      });
      if (bestCommunity !== community[d.id]) {
        community[d.id] = bestCommunity;
        improved = true;
      }
    });
  }

  // Assign numeric community IDs
  var commIds = {};
  var commCounter = 0;
  var result = {};
  nodes.forEach(function(d) {
    if (commIds[community[d.id]] === undefined) {
      commIds[community[d.id]] = commCounter++;
    }
    result[d.id] = commIds[community[d.id]];
  });
  return result;
}

/**
 * 图谱分析 tab 切换
 */
/**
 * 互动排行
 */
function showRelationRanking(charId, nodes, weights) {
  var panel = document.getElementById('panel-ranking');
  if (!panel) return;
  var node = nodes.find(function(n) { return n.id === charId; });
  if (!node) { panel.innerHTML = '<div class="panel-placeholder">未找到该人物</div>'; return; }
  var name = node.name || '';

  // Gather all edges for this node
  var edges = [];
  weights.forEach(function(w) {
    if (w.source === charId) edges.push({ target: w.target, weight: w.weight, type: w.type, targetId: w.targetId });
    else if (w.target === charId) edges.push({ target: w.source, weight: w.weight, type: w.type, targetId: w.sourceId });
  });
  edges.sort(function(a, b) { return b.weight - a.weight; });
  var maxW = edges.length > 0 ? edges[0].weight : 1;

  var html = '<div class="ranking-list">' +
    '<div style="font-family:var(--font-sub);font-size:0.85em;color:var(--text-dark);margin-bottom:6px;letter-spacing:1px;">' +
    name + ' 的互动排行</div>';

  // New data: relationship intensity curve for main characters
  var erData = getData('人物情感关系分析');
  var showCurve = false;
  if (erData && erData.核心关系强度分析 && (name === '申纯' || name === '王娇娘')) {
    var curve = erData.核心关系强度分析.关系强度曲线;
    if (curve && curve.length > 0) {
      showCurve = true;
      html += '<div style="margin-bottom:8px;">';
      html += '<div style="font-size:0.72em;color:var(--ink-green);margin-bottom:4px;opacity:0.7;">互动发展轨迹</div>';
      html += '<div style="display:flex;flex-wrap:wrap;gap:3px;">';
      curve.forEach(function(s, si) {
        var pct = (s.关系强度 / 10 * 100).toFixed(0);
        var barColor = s.关系强度 >= 7 ? '#8B2635' : s.关系强度 >= 4 ? '#B8860B' : '#5D4037';
        html += '<div style="flex:1;min-width:50px;text-align:center;font-size:0.65em;">' +
          '<div style="height:' + (s.关系强度 * 8) + 'px;max-height:80px;background:' + barColor + ';border-radius:2px;opacity:0.7;margin:0 auto 2px;width:100%;"></div>' +
          '<span style="color:var(--text-brown);">' + s.阶段 + '</span>' +
          '</div>';
      });
      html += '</div></div>';
    }
  }

  // New data: enhance edge weights with relationship intensity from 人物情感关系分析
  if (erData && erData.其他人物关系强度) {
    erData.其他人物关系强度.forEach(function(r) {
      var pair = r.关系对;
      if (!pair || pair.length < 2) return;
      var otherName = null;
      if (pair[0] === name) otherName = pair[1];
      else if (pair[1] === name) otherName = pair[0];
      if (!otherName) return;
      // Check if this pair is already in edges
      var existing = edges.find(function(e) { return e.target === otherName; });
      if (existing) {
        // Add the new intensity as additional info
        existing._newIntensity = r.关系强度;
        existing._newDesc = r.关系描述;
      } else {
        // It's a new edge from the new data
        edges.push({
          target: otherName,
          weight: r.关系强度 / 2,
          type: r.关系类型,
          targetId: '',
          _newIntensity: r.关系强度,
          _newDesc: r.关系描述,
        });
      }
    });
    // Re-sort after adding new edges
    edges.sort(function(a, b) { return b.weight - a.weight; });
    if (edges.length > 0) maxW = edges[0].weight;
  }

  if (edges.length === 0) {
    html += '<div class="panel-placeholder">无关联数据</div>';
  } else {
    edges.forEach(function(e, i) {
      var pct = (e.weight / maxW * 100).toFixed(0);
      html += '<div class="ranking-item" data-other="' + e.target + '" data-name="' + name + '" style="cursor:pointer;">' +
        '<span class="ranking-rank">' + (i + 1) + '</span>' +
        '<span class="ranking-name">' + e.target + '</span>' +
        '<span class="ranking-type">' + (e.type ? e.type.split('→')[0] : '') + '</span>' +
        '<div class="ranking-bar-wrap"><div class="ranking-bar" style="width:' + pct + '%"></div></div>' +
        '<span class="ranking-weight">' + e.weight.toFixed(2) + '</span>' +
        '</div>';
      if (e._newDesc) {
        html += '<div style="font-size:0.68em;color:var(--text-brown);opacity:0.55;padding:0 0 4px 24px;margin-top:-4px;">' + e._newDesc + '</div>';
      }
    });
  }

  html += '</div>';
  panel.innerHTML = html;

  // Add click event for interaction details
  panel.addEventListener('click', function(e) {
    var item = e.target.closest('.ranking-item');
    if (item) {
      var charName = item.dataset.name;
      var otherName = item.dataset.other;
      showInteractionDetails(charName, otherName);
    }
  });
}

/**
 * 显示互动详情弹窗
 */
function showInteractionDetails(name1, name2) {
  var erData = getData('人物情感关系分析');
  if (!erData || !erData.其他人物关系强度) return;

  var overlay = document.getElementById('interaction-overlay');
  var card = document.getElementById('interaction-card');
  if (!overlay || !card) return;

  var relData = erData.其他人物关系强度.find(function(r) {
    return (r.关系对[0] === name1 && r.关系对[1] === name2) ||
           (r.关系对[0] === name2 && r.关系对[1] === name1);
  });

  if (!relData || !relData.互动记录) {
    alert('暂无详细互动记录');
    return;
  }

  var records = relData.互动记录;
  var directCount = records.filter(function(r) { return r.类型 === '直接'; }).length;
  var indirectCount = records.filter(function(r) { return r.类型 === '间接'; }).length;

  var html = '<button class="interaction-close" onclick="document.getElementById(\'interaction-overlay\').classList.remove(\'show\')">&times;</button>' +
    '<div class="interaction-header">' +
    '<div>' +
    '<div class="interaction-title">' + name1 + ' ↔ ' + name2 + '</div>' +
    '<div class="interaction-subtitle">' + relData.关系类型 + ' · 共 ' + records.length + ' 次互动</div>' +
    '</div>' +
    '</div>' +
    '<div class="interaction-stats">' +
    '<span><span class="stat-direct">直接互动:</span> ' + directCount + ' 次</span>' +
    '<span><span class="stat-indirect">间接影响:</span> ' + indirectCount + ' 次</span>' +
    '</div>' +
    '<div class="interaction-timeline-title">互动时间线</div>';

  records.forEach(function(record) {
    var typeClass = record.类型 === '直接' ? 'direct' : 'indirect';
    html += '<div class="interaction-record">' +
      '<div class="interaction-record-header">' +
      '<span class="interaction-record-type ' + typeClass + '">' + record.类型 + '</span>' +
      '</div>' +
      '<div class="interaction-record-desc">' + record.描述 + '</div>' +
      '<div class="interaction-record-quote">"' + record.原文 + '"</div>' +
      '<div class="interaction-record-action">' +
      '<button class="interaction-record-btn" onclick="jumpToParagraph(' + record.段落 + ', \'' + record.原文.replace(/\\/g, '\\\\').replace(/'/g, '\\\'') + '\');document.getElementById(\'interaction-overlay\').classList.remove(\'show\')">查看原文</button>' +
      '</div>' +
      '</div>';
  });

  card.innerHTML = html;
  overlay.classList.add('show');
}

/**
 * 跳转到指定段落并高亮对应句子
 * @param {number} index - 段落号
 * @param {string} quoteText - 要精确匹配的原文（可选）
 */
function jumpToParagraph(index, quoteText) {
  // 1. 切换到文本细读模块（通过hash变化触发页面切换）
  var targetHash = 'close-reading';
  if (location.hash !== '#' + targetHash) {
    location.hash = targetHash;
  }

  // 2. 等待页面切换完成后定位段落
  setTimeout(function() {
    var container = document.getElementById('text-content');
    if (!container) {
      console.warn('[跳转] 未找到文本容器');
      return;
    }

    // 清除之前的高亮（段落级别）
    container.querySelectorAll('.interaction-highlight').forEach(function(el) {
      el.classList.remove('interaction-highlight');
    });
    // 清除句子级别高亮
    container.querySelectorAll('.sentence-highlight').forEach(function(el) {
      el.outerHTML = el.innerHTML;
    });

    // 查找目标段落
    var paraEl = container.querySelector('[data-para="' + index + '"]');
    if (!paraEl) {
      console.warn('[跳转] 未找到段落:', index);
      return;
    }

    // 3. 如果提供了精确的原文，尝试在innerHTML中精确匹配句子
    var highlightSuccess = false;
    if (quoteText && quoteText.trim()) {
      var quote = quoteText.trim();
      var innerHTML = paraEl.innerHTML;
      
      // 使用正则表达式在innerHTML中查找原文（需要转义特殊字符）
      var escapedQuote = quote.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var regex = new RegExp(escapedQuote, 'g');
      
      // 检查是否已经有高亮span包裹
      if (!innerHTML.includes('<span class="sentence-highlight">') && 
          !innerHTML.includes('<span class="interaction-highlight">')) {
        // 使用replace直接替换（只替换第一个匹配）
        var matchCount = (innerHTML.match(regex) || []).length;
        if (matchCount > 0) {
          var newHTML = innerHTML.replace(regex, '<span class="sentence-highlight">' + quote + '</span>');
          paraEl.innerHTML = newHTML;
          highlightSuccess = true;
        }
      }
    }
    
    // 4. 如果精确匹配失败，使用段落高亮作为后备
    if (!highlightSuccess) {
      paraEl.classList.add('interaction-highlight');
    }

    // 5. 滚动到目标段落（居中显示）
    paraEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 6. 添加段落级别高亮效果
    setTimeout(function() {
      paraEl.classList.add('interaction-highlight');
      // 3秒后移除高亮
      setTimeout(function() {
        paraEl.classList.remove('interaction-highlight');
        var sentenceEl = paraEl.querySelector('.sentence-highlight');
        if (sentenceEl) {
          sentenceEl.outerHTML = sentenceEl.innerHTML;
        }
      }, 3000);
    }, 300);

    // 7. 确保目标区域可见（屏幕适配）
    setTimeout(function() {
      var rect = paraEl.getBoundingClientRect();
      var viewportHeight = window.innerHeight;
      // 如果段落太高或太低，进行调整
      if (rect.top < 80) {
        container.scrollTop -= (80 - rect.top);
      } else if (rect.bottom > viewportHeight - 80) {
        container.scrollTop += (rect.bottom - viewportHeight + 80);
      }
    }, 500);
  }, 500);
}

/**
 * 中心性排名: 度中心性 + 中介中心性 (Brandes)
 */
function renderCentralityTable(nodes, weights) {
  var panel = document.getElementById('centrality-content');
  if (!panel) return;
  var n = nodes.length;
  if (n === 0) { panel.innerHTML = '<div class="panel-placeholder">无数据</div>'; return; }

  var nodeIndex = {};
  nodes.forEach(function(d, i) { nodeIndex[d.id] = i; });
  var adj = {};
  nodes.forEach(function(d) { adj[d.id] = {}; });
  weights.forEach(function(w) {
    var s = w.source, t = w.target;
    if (typeof s === 'object') s = s.id || s.source;
    if (typeof t === 'object') t = t.id || t.target;
    if (nodeIndex[s] === undefined || nodeIndex[t] === undefined) return;
    adj[s][t] = w.weight || 1;
    adj[t][s] = w.weight || 1;
  });

  // Degree centrality
  var degree = {};
  nodes.forEach(function(d) {
    var deg = 0;
    Object.keys(adj[d.id]).forEach(function(nb) { deg += adj[d.id][nb]; });
    degree[d.id] = deg;
  });
  var maxDeg = 1;
  Object.keys(degree).forEach(function(k) { if (degree[k] > maxDeg) maxDeg = degree[k]; });

  // Betweenness centrality (Brandes, simplified for unweighted)
  var betweenness = {};
  nodes.forEach(function(d) { betweenness[d.id] = 0; });
  nodes.forEach(function(s) {
    var stack = [];
    var pred = {}; nodes.forEach(function(t) { pred[t.id] = []; });
    var sigma = {}; nodes.forEach(function(t) { sigma[t.id] = 0; });
    sigma[s.id] = 1;
    var dist = {}; nodes.forEach(function(t) { dist[t.id] = -1; });
    dist[s.id] = 0;
    var queue = [s.id];
    while (queue.length > 0) {
      var v = queue.shift();
      stack.push(v);
      Object.keys(adj[v]).forEach(function(w) {
        if (dist[w] < 0) {
          dist[w] = dist[v] + 1;
          queue.push(w);
        }
        if (dist[w] === dist[v] + 1) {
          sigma[w] += sigma[v];
          pred[w].push(v);
        }
      });
    }
    var delta = {}; nodes.forEach(function(t) { delta[t.id] = 0; });
    while (stack.length > 0) {
      var w = stack.pop();
      pred[w].forEach(function(v) {
        delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      });
      if (w !== s.id) betweenness[w] += delta[w];
    }
  });

  var maxBet = 1;
  Object.keys(betweenness).forEach(function(k) { if (betweenness[k] > maxBet) maxBet = betweenness[k]; });

  // Build combined table sorted by degree
  var tableData = nodes.map(function(d) {
    return {
      id: d.id,
      name: d.name || d.id,
      degree: degree[d.id] || 0,
      degreeNorm: ((degree[d.id] || 0) / maxDeg),
      betweenness: betweenness[d.id] || 0,
      betweennessNorm: ((betweenness[d.id] || 0) / maxBet),
    };
  });
  tableData.sort(function(a, b) { return b.degree - a.degree; });
  tableData.forEach(function(d, i) { d.rank = i + 1; });

  var html = '<table class="centrality-table">' +
    '<thead><tr><th>#</th><th>人物</th><th>度中心性</th><th>中介中心性</th></tr></thead><tbody>';
  tableData.forEach(function(d) {
    var degPct = (d.degreeNorm * 100).toFixed(0);
    var betPct = (d.betweennessNorm * 100).toFixed(0);
    html += '<tr>' +
      '<td><span class="centrality-rank-num">' + d.rank + '</span></td>' +
      '<td>' + d.name + '</td>' +
      '<td><div class="centrality-bar-cell">' +
        '<div class="centrality-bar-wrap"><div class="centrality-bar degree" style="width:' + degPct + '%"></div></div>' +
        '<span style="font-size:0.78em;color:var(--text-brown);">' + d.degree.toFixed(1) + '</span>' +
      '</div></td>' +
      '<td><div class="centrality-bar-cell">' +
        '<div class="centrality-bar-wrap"><div class="centrality-bar betweenness" style="width:' + betPct + '%"></div></div>' +
        '<span style="font-size:0.78em;color:var(--text-brown);">' + d.betweenness.toFixed(1) + '</span>' +
      '</div></td>' +
      '</tr>';
  });
  html += '</tbody></table>';
  panel.innerHTML = html;
}

/**
 * BFS 路径查找
 */
function findShortestPath(adjacency, source, target) {
  if (source === target) return [source];
  var visited = {}; visited[source] = true;
  var prev = {}; prev[source] = null;
  var queue = [source];
  while (queue.length > 0) {
    var v = queue.shift();
    var neighbors = adjacency[v] || {};
    var found = false;
    Object.keys(neighbors).forEach(function(nb) {
      if (!visited[nb]) {
        visited[nb] = true;
        prev[nb] = v;
        queue.push(nb);
        if (nb === target) found = true;
      }
    });
    if (found) break;
  }
  if (!prev[target]) return null;
  var path = [];
  var cur = target;
  while (cur !== null) {
    path.unshift(cur);
    cur = prev[cur];
  }
  return path;
}

function findMostIntimatePath(adjacency, source, target) {
  if (source === target) return [source];
  var dist = {}; var prev = {}; var unvisited = [];
  nodesLoop:
  for (var key in adjacency) {
    dist[key] = Infinity;
    prev[key] = null;
    unvisited.push(key);
  }
  dist[source] = 0;

  while (unvisited.length > 0) {
    var minDist = Infinity; var u = null; var minIdx = -1;
    unvisited.forEach(function(id, i) {
      if (dist[id] < minDist) { minDist = dist[id]; u = id; minIdx = i; }
    });
    if (u === null) break;
    if (u === target) break;
    if (u !== null) unvisited.splice(minIdx, 1);

    var neighbors = adjacency[u] || {};
    Object.keys(neighbors).forEach(function(v) {
      if (dist[v] === undefined) return;
      if (unvisited.indexOf(v) === -1) return;
      var cost = neighbors[v]; // cost = 1/weight, lower cost = higher intimacy
      var alt = dist[u] + cost;
      if (alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
      }
    });
  }

  if (prev[target] === null && source !== target) return null;
  var path = [];
  var cur = target;
  while (cur !== null) {
    path.unshift(cur);
    cur = prev[cur];
  }
  return path;
}

/**
 * 路径查找 UI 初始化 + 高亮（增强版：双路径 + 关系序列 + 解读）
 */
let pathFinderInited = false;

function initPathFinder(nodes, weights, relations) {
  var sourceSelect = document.getElementById('path-source');
  var targetSelect = document.getElementById('path-target');
  var compareBtn = document.getElementById('path-compare-btn');
  var resultDiv = document.getElementById('path-result');
  if (!sourceSelect || !targetSelect) return;

  if (pathFinderInited) return;
  pathFinderInited = true;

  // Populate selects
  sourceSelect.innerHTML = '<option value="">选择起点</option>';
  targetSelect.innerHTML = '<option value="">选择终点</option>';
  var sortedNodes = nodes.slice().sort(function(a, b) { return (a.sortIndex || 0) - (b.sortIndex || 0); });
  sortedNodes.forEach(function(d) {
    sourceSelect.innerHTML += '<option value="' + d.id + '">' + d.name + '</option>';
    targetSelect.innerHTML += '<option value="' + d.id + '">' + d.name + '</option>';
  });

  // Build adjacency (unweighted for BFS) and weighted adjacency (for Dijkstra)
  var adj = {}, wAdj = {};
  nodes.forEach(function(d) { adj[d.id] = {}; wAdj[d.id] = {}; });
  weights.forEach(function(w) {
    var s = w.source, t = w.target;
    if (typeof s === 'object') s = s.id || s.source;
    if (typeof t === 'object') t = t.id || t.target;
    if (!adj[s] || !adj[t]) return;
    adj[s][t] = 1;
    adj[t][s] = 1;
    var weight = w.weight || 0.5;
    wAdj[s][t] = Math.max(0.01, 1 / weight);
    wAdj[t][s] = Math.max(0.01, 1 / weight);
  });

  // Build relation type lookup: (idA, idB) → relation type
  var relTypeLookup = {};
  relations.forEach(function(r) {
    var aId = r.人物A_ID || r.人物A_姓名;
    var bId = r.人物B_ID || r.人物B_姓名;
    if (!aId || !bId) return;
    var type = r.关系类型 || '关联';
    var lastType = type;
    if (type.indexOf('→') >= 0) {
      var parts = type.split('→');
      lastType = parts[parts.length - 1].trim();
    }
    var key1 = [aId, bId].sort().join('::');
    relTypeLookup[key1] = lastType;
  });

  // Fallback: if relation data is missing, infer edges from 人物关系 field
  var edgeCount = 0;
  Object.keys(adj).forEach(function(id) { edgeCount += Object.keys(adj[id]).length; });
  if (edgeCount < nodes.length) {
    var chars = getCharacters();
    chars.forEach(function(c) {
      if (!c.人物关系) return;
      var rels = parseRelationField(c.人物关系);
      rels.forEach(function(rel) {
        rel.targets.forEach(function(t) {
          var srcNode = nodes.find(function(n) { return n.name === c.姓名; });
          var tgtNode = nodes.find(function(n) { return n.name === t; });
          if (!srcNode || !tgtNode || !adj[srcNode.id] || !adj[tgtNode.id]) return;
          adj[srcNode.id][tgtNode.id] = 1;
          adj[tgtNode.id][srcNode.id] = 1;
          var w = 0.5;
          wAdj[srcNode.id][tgtNode.id] = Math.max(0.01, 1 / w);
          wAdj[tgtNode.id][srcNode.id] = Math.max(0.01, 1 / w);
          var key = [srcNode.id, tgtNode.id].sort().join('::');
          if (!relTypeLookup[key]) relTypeLookup[key] = rel.type;
        });
      });
    });
  }

  // Enrich with 人物数据库.js 关系演化 data
  var charDb = getData('人物数据库');
  if (charDb) {
    nodes.forEach(function(n) {
      var charName = n.name;
      var charData = charDb[charName];
      if (!charData || !charData.关系演化) return;
      Object.keys(charData.关系演化).forEach(function(otherName) {
        var evo = charData.关系演化[otherName];
        var otherNode = nodes.find(function(m) { return m.name === otherName; });
        if (!otherNode) return;
        var key2 = [n.id, otherNode.id].sort().join('::');
        var fullType = evo.关系类型 || relTypeLookup[key2] || '关联';
        var stages = evo.演化阶段 || [];
        relTypeLookup[key2] = fullType;
        // Store evolution stages for richer display
        if (stages.length > 0) {
          relTypeLookup[key2 + '::stages'] = stages;
        }
      });
    });
  }

  var showCompare = false;

  function runSearch() {
    var src = sourceSelect.value;
    var tgt = targetSelect.value;
    if (!src || !tgt) { resultDiv.innerHTML = '<div class="path-result-placeholder">请选择起终点</div>'; return; }
    if (src === tgt) { resultDiv.innerHTML = '<div class="path-result-placeholder">起终点不能相同</div>'; return; }

    var pathA = findShortestPath(adj, src, tgt);
    var pathB = findMostIntimatePath(wAdj, src, tgt);

    if (!pathA && !pathB) {
      resultDiv.innerHTML = '<div class="path-result-placeholder">未找到路径</div>';
      return;
    }
    if (!pathA) pathA = pathB;
    if (!pathB) pathB = pathA;

    var html = '<div class="path-result-dual">';
    html += renderPathCard(pathA, nodes, relTypeLookup, '最短路径');
    if (showCompare && pathA !== pathB) {
      html += renderPathCard(pathB, nodes, relTypeLookup, '情感最密切路径');
    }
    html += '</div>';

    html += generatePathInterpretation(pathA, nodes, relTypeLookup, weights);

    resultDiv.innerHTML = html;

    highlightPathOnGraph(pathA, relations, showCompare && pathA !== pathB ? pathB : null, relTypeLookup);

    if (pathA !== pathB && !showCompare) {
      compareBtn.style.display = 'inline-block';
    } else {
      compareBtn.style.display = 'none';
    }
  }

  compareBtn.addEventListener('click', function() {
    showCompare = true;
    compareBtn.style.display = 'none';
    runSearch();
  });

  // Real-time search on select change
  sourceSelect.addEventListener('change', function() {
    showCompare = false;
    runSearch();
  });
  targetSelect.addEventListener('change', function() {
    showCompare = false;
    runSearch();
  });
}

function renderPathCard(path, nodes, relTypeLookup, title) {
  var totalStrength = 0;
  var types = [];
  for (var i = 0; i < path.length; i++) {
    var node = nodes.find(function(n) { return n.id === path[i]; });
    var name = node ? node.name : path[i];
    var type = '';
    if (i > 0) {
      var key = [path[i - 1], path[i]].sort().join('::');
      type = relTypeLookup[key] || '关联';
      types.push(type);
    }
    // Calculate strength (sum of edge weights along path)
    if (i > 0) {
      var wKey = [path[i - 1], path[i]].sort().join('::');
      var foundW = relationWeights.find(function(w) {
        var ws = typeof w.source === 'object' ? (w.source.id || w.source) : w.source;
        var wt = typeof w.target === 'object' ? (w.target.id || w.target) : w.target;
        return [ws, wt].sort().join('::') === wKey;
      });
      if (foundW) totalStrength += foundW.weight || 0;
    }
  }

  var html = '<div class="path-result-card">';
  html += '<div class="path-result-card-title">' + title + '</div>';

  // Path sequence (name arrows)
  html += '<div class="path-result-list">';
  path.forEach(function(id, i) {
    var node = nodes.find(function(n) { return n.id === id; });
    var name = node ? node.name : id;
    html += '<span class="path-result-step">' + name + '</span>';
    if (i < path.length - 1) html += '<span class="path-result-arrow">→</span>';
  });
  html += '</div>';

  // Relation type sequence with evolution stages
  html += '<div class="path-rel-sequence">';
  path.forEach(function(id, i) {
    if (i > 0) {
      var key = [path[i - 1], path[i]].sort().join('::');
      var type = relTypeLookup[key] || '关联';
      html += '<span class="path-rel-step"><span class="path-rel-type">' + type + '</span>';
      var stageKey = key + '::stages';
      var stages = relTypeLookup[stageKey];
      if (stages && stages.length > 0) {
        var stageNames = stages.map(function(s) { return s['阶段'] || s.阶段 || ''; }).filter(Boolean);
        html += '<div class="path-stage-names">' + stageNames.join(' → ') + '</div>';
      }
      html += '</span>';
      if (i < path.length - 1) html += '<span class="path-rel-arrow">→</span>';
    }
  });
  html += '</div>';

  // Stats
  html += '<div class="path-card-stats">';
  html += '<span class="path-card-stat">路径长度：<span class="stat-val">' + (path.length - 1) + ' 步</span></span>';
  html += '<span class="path-card-stat">途经人物：<span class="stat-val">' + path.length + ' 人</span></span>';
  html += '<span class="path-card-stat">关系强度：<span class="stat-val">' + totalStrength.toFixed(2) + '</span></span>';
  html += '</div>';

  html += '</div>';
  return html;
}

function generatePathInterpretation(path, nodes, relTypeLookup, weights) {
  var totalStrength = 0;
  var typeCounts = {};
  var stageDescriptions = [];
  for (var i = 1; i < path.length; i++) {
    var key = [path[i - 1], path[i]].sort().join('::');
    var type = relTypeLookup[key] || '关联';
    typeCounts[type] = (typeCounts[type] || 0) + 1;
    var foundW = weights.find(function(w) {
      var ws = typeof w.source === 'object' ? (w.source.id || w.source) : w.source;
      var wt = typeof w.target === 'object' ? (w.target.id || w.target) : w.target;
      return [ws, wt].sort().join('::') === key;
    });
    if (foundW) totalStrength += foundW.weight || 0;

    var stageKey = key + '::stages';
    var stages = relTypeLookup[stageKey];
    if (stages && stages.length > 0) {
      var aNode = nodes.find(function(n) { return n.id === path[i - 1]; });
      var bNode = nodes.find(function(n) { return n.id === path[i]; });
      var aName = aNode ? aNode.name : path[i - 1];
      var bName = bNode ? bNode.name : path[i];
      var stageDescs = stages.map(function(s) {
        return (s['阶段'] || s.阶段 || '') + '（' + (s['描述'] || s.描述 || '').substring(0, 20) + '…）';
      });
      stageDescriptions.push(aName + '与' + bName + '：' + stageDescs.join('，'));
    }
  }

  var startNode = nodes.find(function(n) { return n.id === path[0]; });
  var endNode = nodes.find(function(n) { return n.id === path[path.length - 1]; });
  var startName = startNode ? startNode.name : path[0];
  var endName = endNode ? endNode.name : path[path.length - 1];

  var steps = (path.length - 1) + ' 步';
  var typesList = Object.keys(typeCounts).join('、');
  var avgStr = (totalStrength / (path.length - 1)).toFixed(2);

  var text = startName + ' 与 ' + endName + ' 之间存在 ' + steps + ' 的关系路径，';
  text += '经过 ' + path.length + ' 个人物（' + path.map(function(id) {
    var n = nodes.find(function(node) { return node.id === id; });
    return n ? n.name : id;
  }).join(' → ') + '）。';
  text += '涉及 ' + typesList + ' 等关系类型，路径关系强度总和 ' + totalStrength.toFixed(2) + '，';
  text += '平均每段关系强度 ' + avgStr + '。';

  if (stageDescriptions.length > 0) {
    text += '各段关系演化：' + stageDescriptions.join('；') + '。';
  }

  if (totalStrength > 3) text += '该路径情感纽带较为紧密，核心人物间关系网络丰富。';
  else if (totalStrength > 1.5) text += '路径存在一定的情感关联，间接关系通过中间人物维系。';
  else text += '路径关系较为间接，人物间的情感联系相对薄弱。';

  return '<div class="path-interpretation">' + text + '</div>';
}

/**
 * 高亮路径节点和边（增强版：支持双路径 + 关系类型标注）
 */
function highlightPathOnGraph(primaryPath, relations, secondaryPath, relTypeLookup) {
  if (!relationGraphData || !relationSimulation) return;
  var container = document.getElementById('relation-graph');
  if (!container) return;
  var svg = d3.select(container).select('svg');
  if (svg.empty()) return;

  // Clear all previous path highlights before applying new ones
  svg.selectAll('g g g').filter(function(d) { return d && d.id; }).each(function() {
    d3.select(this).select('circle:not(.community-ring)').attr('stroke', '#F5E6C8').attr('stroke-width', 2);
    d3.select(this).attr('opacity', 1);
  });
  svg.selectAll('g line').attr('stroke', function(d) {
      var cs = window.__pathFinderColorScale;
      return d && d.type && cs ? cs(d.type) : '#ccc';
    }).attr('stroke-width', function(d) {
      return 0.5 + ((d && d._weight) || 0.3) * 4;
    }).attr('stroke-dasharray', null).attr('opacity', 0.6);
  svg.selectAll('g text:not(.nv-path-labels text)').attr('opacity', 0.7);
  svg.selectAll('g.nv-path-labels text').remove();

  // Build relation type lookup
  var relTypeMap = relTypeLookup || {};
  if (!relTypeLookup && relations) {
    relations.forEach(function(r) {
      var aId = r.人物A_姓名;
      var bId = r.人物B_姓名;
      if (!aId || !bId) return;
      var type = r.关系类型 || '';
      var lastType = type;
      if (type.indexOf('→') >= 0) {
        var parts = type.split('→');
        lastType = parts[parts.length - 1].trim();
      }
      var key = [aId, bId].sort().join('::');
      relTypeMap[key] = lastType;
    });
  }

  var primarySet = {};
  (primaryPath || []).forEach(function(id) { primarySet[id] = true; });
  var secondarySet = {};
  (secondaryPath || []).forEach(function(id) { secondarySet[id] = true; });

  // Build edge pair sets
  var primaryEdgeSet = {};
  if (primaryPath) {
    for (var i = 0; i < primaryPath.length - 1; i++) {
      primaryEdgeSet[[primaryPath[i], primaryPath[i + 1]].sort().join('::')] = true;
    }
  }
  var secondaryEdgeSet = {};
  if (secondaryPath) {
    for (var j = 0; j < secondaryPath.length - 1; j++) {
      secondaryEdgeSet[[secondaryPath[j], secondaryPath[j + 1]].sort().join('::')] = true;
    }
  }

  // Highlight nodes
  svg.selectAll('g g g').filter(function(d) { return d && d.id; }).each(function(d) {
    var el = d3.select(this);
    if (primarySet[d.id]) {
      el.select('circle:not(.community-ring)').attr('stroke', '#B8860B').attr('stroke-width', 5);
      el.attr('opacity', 1);
    } else if (secondarySet[d.id]) {
      el.select('circle:not(.community-ring)').attr('stroke', '#C49A6C').attr('stroke-width', 3);
      el.attr('opacity', 0.75);
    } else {
      el.select('circle:not(.community-ring)').attr('stroke', '#F5E6C8').attr('stroke-width', 2);
      el.attr('opacity', 0.2);
    }
  });

  // Highlight edges + add relation type labels
  svg.selectAll('g line').each(function(d) {
    if (!d) return;
    var sId = d.source && (d.source.id || d.source);
    var tId = d.target && (d.target.id || d.target);
    var key = [sId, tId].sort().join('::');
    var line = d3.select(this);
    if (primaryEdgeSet[key]) {
      line.attr('stroke', '#B8860B').attr('stroke-width', 3.5).attr('opacity', 1);
      // Add label if not exists
      var labelGroup = svg.select('g.nv-path-labels');
      if (labelGroup.empty()) labelGroup = svg.append('g').attr('class', 'nv-path-labels');
      var existingLabel = labelGroup.select('text[label-key="' + key + '"]');
      if (existingLabel.empty() && relTypeMap[key]) {
        var midX = (d.source.x + d.target.x) / 2;
        var midY = (d.source.y + d.target.y) / 2;
        var labelText = relTypeMap[key];
        var stageKey = key + '::stages';
        var stages = relTypeMap[stageKey];
        if (stages && stages.length > 0) {
          var firstStage = stages[0]['阶段'] || stages[0].阶段 || '';
          labelText = firstStage ? firstStage + '·' + labelText : labelText;
        }
        labelGroup.append('text')
          .attr('label-key', key)
          .attr('x', midX).attr('y', midY - 10)
          .attr('text-anchor', 'middle')
          .attr('font-size', '9px')
          .attr('font-family', '"楷体","KaiTi","STKaiti",serif')
          .attr('fill', '#B8860B')
          .attr('font-weight', 'bold')
          .text(labelText);
      }
    } else if (secondaryEdgeSet[key]) {
      line.attr('stroke', '#C49A6C').attr('stroke-width', 2.5).attr('opacity', 0.7).attr('stroke-dasharray', '6,3');
    } else {
      line.attr('opacity', 0.06);
    }
  });

  svg.selectAll('g text:not(.nv-path-labels text)').attr('opacity', function(d) {
    if (!d) return 0.06;
    var sId = d.source && (d.source.id || d.source);
    var tId = d.target && (d.target.id || d.target);
    var key = [sId, tId].sort().join('::');
    return (primaryEdgeSet[key] || secondaryEdgeSet[key]) ? 1 : 0.06;
  });

  // Restore button with cleanup
  var resetBtn = document.getElementById('relation-reset-btn');
  if (resetBtn) {
    resetBtn.onclick = function() {
      svg.selectAll('g.nv-path-labels').remove();
      if (typeof window.__graphResetHandler === 'function') {
        window.__graphResetHandler();
      }
    };
  }
}

/* ==================== 人物侧边栏（左侧替换视图） ==================== */
var charSidebarOpen = false;

function renderMiniEmotionCurve(container, char) {
  if (!container || !char) return;
  var nodes = null;
  var name = char.姓名 || '';
  // Try new data source first
  var erData = getData('人物情感关系分析');
  if (erData && erData.人物情感强度分析) {
    var key = name + '情感强度';
    var curveData = erData.人物情感强度分析[key];
    if (curveData && curveData.情感曲线 && curveData.情感曲线.length >= 2) {
      nodes = curveData.情感曲线.map(function(n) {
        return { 强度: n.情感强度, 情感状态: n.主导情感, 阶段: n.阶段, 关键事件: n.关键事件 };
      });
    }
  }
  // Fall back to old data
  if (!nodes) {
    var old = char.情感曲线 && char.情感曲线.关键节点;
    if (old && old.length >= 2) nodes = old;
  }
  if (!nodes) {
    container.innerHTML = '<div class="cdv-emotion-placeholder">暂无情感曲线数据</div>';
    return;
  }
  var w = container.offsetWidth || 240;
  var h = 120;
  var margin = { top: 8, right: 40, bottom: 18, left: 30 };
  var iw = w - margin.left - margin.right;
  var ih = h - margin.top - margin.bottom;
  if (iw < 60) { iw = 60; w = iw + margin.left + margin.right; }

  var values = nodes.map(function(n) { return n.强度 || 0; });
  var maxVal = Math.max.apply(null, values);
  if (maxVal === 0) maxVal = 10;
  var minVal = Math.min.apply(null, values);

  var xScale = function(i) { return margin.left + (i / (nodes.length - 1)) * iw; };
  var yScale = function(v) { return margin.top + ih - ((v - minVal) / Math.max(maxVal - minVal, 1)) * ih; };

  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

  // Line path
  var pts = nodes.map(function(n, i) { return xScale(i) + ',' + yScale(n.强度 || 0); }).join(' ');
  var line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', pts);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#8B2635');
  line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke-linejoin', 'round');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('opacity', '0.85');
  svg.appendChild(line);

  // Dots + labels
  nodes.forEach(function(n, i) {
    var cx = xScale(i);
    var cy = yScale(n.强度 || 0);

    var dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    dot.setAttribute('r', '3');
    dot.setAttribute('fill', '#8B2635');
    dot.setAttribute('stroke', '#F5ECD8');
    dot.setAttribute('stroke-width', '1.5');
    svg.appendChild(dot);

    // Label for last node
    if (i === nodes.length - 1) {
      var label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', cx + 4);
      label.setAttribute('y', cy + 3);
      label.setAttribute('fill', '#5D4037');
      label.setAttribute('font-size', '9');
      label.setAttribute('font-family', 'Noto Serif SC, serif');
      label.textContent = n.情感状态 || '';
      svg.appendChild(label);
    }
  });

  // Y axis hints
  var yTicks = [minVal, (minVal + maxVal) / 2, maxVal];
  yTicks.forEach(function(t) {
    var y = yScale(t);
    var line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line2.setAttribute('x1', margin.left - 4);
    line2.setAttribute('x2', margin.left);
    line2.setAttribute('y1', y);
    line2.setAttribute('y2', y);
    line2.setAttribute('stroke', '#B8860B');
    line2.setAttribute('stroke-width', '0.5');
    line2.setAttribute('opacity', '0.3');
    svg.appendChild(line2);
  });

  // Extremum labels
  if (erData && erData.人物情感强度分析) {
    var key2 = name + '情感强度';
    var extremes = erData.人物情感强度分析[key2] && erData.人物情感强度分析[key2].情感极值;
    if (extremes) {
      var extGroup = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      extGroup.setAttribute('x', margin.left);
      extGroup.setAttribute('y', margin.top + ih + 14);
      extGroup.setAttribute('fill', '#5D4037');
      extGroup.setAttribute('font-size', '7');
      extGroup.setAttribute('font-family', 'Noto Serif SC, serif');
      extGroup.setAttribute('opacity', '0.6');
      extGroup.textContent = '峰值 ' + extremes.最高 + ' · 谷值 ' + extremes.最低 + ' · 均值 ' + extremes.平均;
      svg.appendChild(extGroup);
    }
  }

  container.innerHTML = '';
  container.appendChild(svg);
}

function closeCharSidebar() {
  var listSection = document.getElementById('char-list-section');
  var detailView = document.getElementById('char-detail-view');
  if (listSection) listSection.style.display = '';
  if (detailView) detailView.style.display = 'none';
  charSidebarOpen = false;
}

function showCharSidebar(charId) {
  var char = getCharacterByNameOrId(charId);
  if (!char) return;
  var container = document.getElementById('char-detail-view-content');
  if (!container) return;

  // Hide list, show detail
  var listSection = document.getElementById('char-list-section');
  var detailView = document.getElementById('char-detail-view');
  if (listSection) listSection.style.display = 'none';
  if (detailView) detailView.style.display = 'block';

  // Load portrait
  var avatarHtml = '<div class="cdv-avatar" id="cdv-avatar"></div>';
  var identity = char.身份 || char.角色定位 || '';

  var html = '<button class="cdv-back-btn" id="cdv-back-btn">← 返回人物列表</button>' +
    '<div class="cdv-header">' +
    avatarHtml +
    '<div class="cdv-meta">' +
    '<div class="cdv-name">' + (char.姓名 || '') + '</div>' +
    (identity ? '<span class="cdv-identity-tag">' + identity + '</span>' : '') +
    '</div></div>';

  // Emotion curve section
  html += '<div class="cdv-section">' +
    '<div class="cdv-section-title">情感曲线</div>' +
    '<div class="cdv-emotion-mini" id="cdv-emotion-mini"></div></div>';

  // Poems section (only render if poems exist)
  var poems = getPoemsByAuthor(char.姓名);
  if (poems.length > 0) {
    html += '<div class="cdv-section">' +
      '<div class="cdv-section-title">诗词创作 (' + poems.length + ')</div>' +
      '<div class="cdv-poems-list">';
    var perPage = 6;
    var totalPages = Math.ceil(poems.length / perPage);
    for (var pi = 0; pi < totalPages; pi++) {
      var activeClass = pi === 0 ? ' active' : '';
      html += '<div class="cdv-poem-page' + activeClass + '" data-page="' + pi + '">';
      var start = pi * perPage;
      var end = Math.min(start + perPage, poems.length);
      for (var i = start; i < end; i++) {
        var p = poems[i];
        var title = p.title || p.form || '(无题)';
        var excerpt = (p.content || '').replace(/<[^>]+>/g, '').slice(0, 30);
        var reason = p.创作原因 || '';
        html += '<div class="cdv-poem-item" data-poem-id="' + (p.id || '') + '">' +
          '<div class="cdv-poem-title">' + title + '</div>' +
          (excerpt ? '<div class="cdv-poem-excerpt">' + excerpt + '…</div>' : '') +
          (reason ? '<div class="cdv-poem-reason">' + reason + '</div>' : '') +
          '</div>';
      }
      html += '</div>';
    }
    if (totalPages > 1) {
      html += '<div class="cdv-poem-pagination">' +
        '<button class="cdv-page-btn" data-dir="prev">上一页</button>' +
        '<span class="cdv-page-info">1/' + totalPages + '</span>' +
        '<button class="cdv-page-btn" data-dir="next">下一页</button>' +
        '</div>';
    }
    html += '</div></div>';
  }

  container.innerHTML = html;

  // Load avatar
  var avatarEl = document.getElementById('cdv-avatar');
  if (char && char.ID) {
    var img = new Image();
    img.onload = function() { avatarEl.style.backgroundImage = 'url(assets/characters/' + char.ID + '.png)'; };
    img.src = 'assets/characters/' + char.ID + '.png';
  }

  // Render mini emotion curve
  var emotionContainer = document.getElementById('cdv-emotion-mini');
  renderMiniEmotionCurve(emotionContainer, char);

  // Bind back button
  var backBtn = document.getElementById('cdv-back-btn');
  if (backBtn) {
    backBtn.addEventListener('click', closeCharSidebar);
  }

  // Bind poem click → show poem note overlay
  container.querySelectorAll('.cdv-poem-item').forEach(function(el) {
    el.addEventListener('click', function() {
      var poemId = this.dataset.poemId;
      if (poemId) {
        var poem = getPoems().find(function(p) { return p.id === poemId; });
        if (poem) showPoemNote(poem);
      }
    });
  });

  // Pagination
  var currentPage = 0;
  var pagination = container.querySelector('.cdv-poem-pagination');
  if (pagination) {
    pagination.querySelectorAll('.cdv-page-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var dir = this.dataset.dir;
        var pages = container.querySelectorAll('.cdv-poem-page');
        if (pages.length === 0) return;
        if (dir === 'prev' && currentPage > 0) currentPage--;
        if (dir === 'next' && currentPage < pages.length - 1) currentPage++;
        pages.forEach(function(p, i) { p.classList.toggle('active', i === currentPage); });
        var info = pagination.querySelector('.cdv-page-info');
        if (info) info.textContent = (currentPage + 1) + '/' + pages.length;
      });
    });
  }

  charSidebarOpen = true;
}

/* ==================== 人物详情面板 ==================== */
function getCharacterByNameOrId(id) {
  var chars = getCharacters();
  return chars.find(function(c) { return c.人物ID === id || c.姓名 === id; });
}

function getPoemsByAuthor(authorName) {
  var poems = getPoems();
  var result = poems.filter(function(p) { return p.author === authorName; });
  // 壁间词 belongs to both Shen Chun and Wang Jiaoniang
  var ghostPoem = poems.find(function(p) { return p.id === 'poem_060'; });
  if (ghostPoem && (authorName === '申纯' || authorName === '王娇娘')) {
    if (!result.find(function(p) { return p.id === 'poem_060'; })) {
      result.push(ghostPoem);
    }
  }
  return result;
}

function closeCharacterDetail() {
  var overlay = document.getElementById('char-detail-overlay');
  if (overlay) overlay.classList.remove('show');
  document.body.style.overflow = '';
}

function showCharacterDetail(charId) {
  var char = getCharacterByNameOrId(charId);
  if (!char) return;
  var overlay = document.getElementById('char-detail-overlay');
  if (!overlay) return;
  var container = document.getElementById('char-detail-inner');
  if (!container) return;

  // Render character info
  var html = '<div class="char-detail-header">' +
    '<div class="char-detail-avatar" id="char-detail-avatar-img"></div>' +
    '<div class="char-detail-meta">' +
    '<div class="char-detail-name">' + (char.姓名 || '') + '</div>' +
    (char.别名 ? '<div class="char-detail-alias">' + char.别名 + '</div>' : '') +
    (char.身份 ? '<div class="char-detail-identity">' + char.身份 + '</div>' : '') +
    (char.角色定位 ? '<span class="char-detail-role">' + char.角色定位 + '</span>' : '') +
    '</div></div>';

  if (char.人物描述) {
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">人物描述</div>' +
      '<div class="char-detail-text">' + char.人物描述 + '</div></div>';
  }
  if (char.核心特质) {
    var traits = Array.isArray(char.核心特质) ? char.核心特质.join('、') : char.核心特质;
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">核心特质</div>' +
      '<div class="char-detail-text">' + traits + '</div></div>';
  }
  if (char.性格详解) {
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">性格详解</div>' +
      '<div class="char-detail-text">' + char.性格详解 + '</div></div>';
  }
  if (char.情感曲线) {
    var emotionCurve = Array.isArray(char.情感曲线) ? char.情感曲线.join(' → ') : char.情感曲线;
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">情感曲线</div>' +
      '<div class="char-detail-text">' + emotionCurve + '</div></div>';
  }
  if (char.人物关系) {
    var rels = parseRelationField(char.人物关系);
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">人物关系</div>' +
      '<div class="relation-list">';
    rels.forEach(function(rel) {
      rel.targets.forEach(function(target) {
        html += '<span class="relation-tag relation-link" data-char-name="' + target + '">' +
          rel.type + '·<em>' + target + '</em></span>';
      });
    });
    html += '</div></div>';
  }
  if (char.关键事件) {
    var events = toArray(char.关键事件, '、');
    html += '<div class="char-detail-section">' +
      '<div class="char-detail-section-label">关键事件</div>' +
      '<ul class="key-events-list">';
    events.forEach(function(e) {
      if (e.trim()) html += '<li>' + e.trim() + '</li>';
    });
    html += '</ul></div>';
  }

  // Poems section
  var poems = getPoemsByAuthor(char.姓名);
  if (poems.length > 0) {
    html += '<div class="char-poetry-section">' +
      '<div class="char-detail-section-label">诗词创作</div>';

    // Directory
    html += '<div class="poetry-directory" id="poetry-dir">';
    poems.forEach(function(p, i) {
      var title = p.title || p.content.slice(0, 8) + '…';
      html += '<span class="poetry-dir-item" data-poem-idx="' + i + '">' + (i + 1) + '.' + title + '</span>';
    });
    html += '</div>';

    // Navigation header
    html += '<div class="char-poetry-header">' +
      '<div class="poetry-nav">' +
      '<button class="poetry-nav-btn" id="poem-prev">◀</button>' +
      '<span class="poetry-counter" id="poem-counter">1/' + poems.length + '</span>' +
      '<button class="poetry-nav-btn" id="poem-next">▶</button>' +
      '</div></div>';

    // Cards container
    html += '<div class="poetry-card-container">' +
      '<div class="poetry-cards-wrapper" id="poetry-cards-wrapper">';
    poems.forEach(function(p) {
      var note = '';
      note += p.创作原因 ? '<p><strong>创作原因：</strong>' + p.创作原因 + '</p>' : '';
      note += p.作用 ? '<p><strong>作用：</strong>' + p.作用 + '</p>' : '';
      note += p.表达情感 ? '<p><strong>表达情感：</strong>' + p.表达情感 + '</p>' : '';
      html += '<div class="poetry-card">' +
        '<div class="poetry-card-title">' + (p.title || '(无题)') + '</div>' +
        '<div class="poetry-card-form">' + (p.author || '') + ' · ' + (p.form || '') + '</div>' +
        '<div class="poetry-card-content">' + (p.content || '') + '</div>' +
        (note ? '<div class="poetry-card-footer">' + note + '</div>' : '') +
        '<div class="poetry-card-click-hint" data-poem-id="' + p.id + '">查看详情 →</div>' +
        '</div>';
    });
    html += '</div></div></div>';
  }

  container.innerHTML = html;

  // Bind relation link clicks
  container.querySelectorAll('.relation-link').forEach(function(el) {
    el.addEventListener('click', function() {
      var name = this.dataset.charName;
      if (name) showCharacterDetail(name);
    });
  });

  // Load character portrait
  var avatarEl = document.getElementById('char-detail-avatar-img');
  if (char && char.ID) {
    var img = new Image();
    img.onload = function() { avatarEl.style.backgroundImage = 'url(assets/characters/' + char.ID + '.png)'; };
    img.src = 'assets/characters/' + char.ID + '.png';
  }

  overlay.classList.add('show');

  // Prevent body scroll
  document.body.style.overflow = 'hidden';

  // Setup poetry navigation
  setTimeout(setupPoetryNav, 50);
}

function setupPoetryNav() {
  var wrapper = document.getElementById('poetry-cards-wrapper');
  if (!wrapper) return;
  var cards = wrapper.querySelectorAll('.poetry-card');
  var total = cards.length;
  if (total <= 1) return;
  var current = 0;

  function goTo(idx) {
    if (idx < 0 || idx >= total) return;
    current = idx;
    wrapper.style.transform = 'translateX(-' + (idx * 100) + '%)';
    var counter = document.getElementById('poem-counter');
    if (counter) counter.textContent = (idx + 1) + '/' + total;
    var prevBtn = document.getElementById('poem-prev');
    var nextBtn = document.getElementById('poem-next');
    if (prevBtn) prevBtn.disabled = idx === 0;
    if (nextBtn) nextBtn.disabled = idx === total - 1;
    // Update directory
    var items = document.querySelectorAll('#poetry-dir .poetry-dir-item');
    items.forEach(function(item, i) {
      item.classList.toggle('active', i === idx);
      // Scroll directory to show active
      if (i === idx) {
        var parent = item.parentElement;
        if (parent) {
          var scrollLeft = item.offsetLeft - parent.offsetLeft - parent.offsetWidth / 2 + item.offsetWidth;
          parent.scrollLeft = Math.max(0, scrollLeft);
        }
      }
    });
  }

  var prevBtn = document.getElementById('poem-prev');
  var nextBtn = document.getElementById('poem-next');
  if (prevBtn) prevBtn.addEventListener('click', function() { goTo(current - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function() { goTo(current + 1); });

  // Directory click
  var dirItems = document.querySelectorAll('#poetry-dir .poetry-dir-item');
  dirItems.forEach(function(item) {
    item.addEventListener('click', function() {
      var idx = parseInt(this.dataset.poemIdx);
      if (!isNaN(idx)) goTo(idx);
    });
  });

  // Click hint to show full poem note
  wrapper.querySelectorAll('.poetry-card-click-hint').forEach(function(el) {
    el.addEventListener('click', function(e) {
      var poemId = this.dataset.poemId;
      var poem = getPoems().find(function(p) { return p.id === poemId; });
      if (poem) {
        showPoemNote(poem);
        closeCharacterDetail();
      }
      e.stopPropagation();
    });
  });

  goTo(0);
}

// Close on overlay background click
document.addEventListener('click', function(e) {
  var overlay = document.getElementById('char-detail-overlay');
  if (overlay && overlay.classList.contains('show') && e.target === overlay) {
    closeCharacterDetail();
  }
});

// Close on escape
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    closeCharacterDetail();
    var poemOverlay = document.getElementById('poem-note-overlay');
    if (poemOverlay) poemOverlay.classList.remove('show');
  }
});

// Close poem note on background click
document.addEventListener('click', function(e) {
  var overlay = document.getElementById('poem-note-overlay');
  if (overlay && overlay.classList.contains('show') && e.target === overlay) {
    overlay.classList.remove('show');
  }
});

/* ==================== 知识图谱模块 ==================== */
let narrativeModuleInited = false;

function initNarrativeModule() {
  if (narrativeModuleInited) return;
  try {
    setupNarrativeTabs();
    renderCausalityView();
    narrativeModuleInited = true;
    if (typeof d3 !== 'undefined') {
      renderImplicitView();
    } else {
      var el = document.getElementById('implicit-container');
      if (el) el.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">图谱库(D3.js)正在加载，请稍后...</p>';
      var checkD3 = setInterval(function() {
        if (typeof d3 !== 'undefined') {
          clearInterval(checkD3);
          renderImplicitView();
        }
      }, 500);
    }
  } catch (e) {
    console.error('[叙事结构] 初始化失败:', e);
  }
}

function setupNarrativeTabs() {
  document.querySelectorAll('.n-subtab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.n-subtab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.knowledge-view').forEach(v => v.classList.remove('active'));
      tab.classList.add('active');
      const view = document.getElementById(tab.dataset.view);
      if (view) view.classList.add('active');
    });
  });
}

/* ---------- 时空叙事 ---------- */
function renderTimelineView() {
  const container = document.getElementById('timeline-container');
  if (!container) return;
  const data = getData('时空叙事图谱');
  let events = [];
  let locations = [];

  if (data && data.entity_types) {
    if (data.entity_types.events) events = data.entity_types.events;
    if (data.entity_types.locations) locations = data.entity_types.locations;
    if (data.entity_types.timeline) {
      // timeline may be an array
    }
  } else if (Array.isArray(data)) {
    events = data;
  } else if (data && data.events) {
    events = data.events;
  }

  if (events.length === 0) {
    const altData = getData('娇红传数据库');
    if (altData && altData.sheets && altData.sheets.时空叙事 && altData.sheets.时空叙事.data) {
      events = altData.sheets.时空叙事.data;
    }
  }

  if (events.length === 0) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无时空叙事数据</p>';
    return;
  }

  container.innerHTML = '<div class="viz-tooltip"></div>';
  var tlContainer = document.createElement('div');
  tlContainer.className = 'timeline-container';
  var axis = document.createElement('div');
  axis.className = 'timeline-axis';
  tlContainer.appendChild(axis);
  container.appendChild(tlContainer);

  // Use RAF to ensure layout
  requestAnimationFrame(function() {
    var axisRect = axis.getBoundingClientRect();
    var containerRect = tlContainer.getBoundingClientRect();
    var axisLeft = axisRect.left - containerRect.left;
    var axisWidth = axisRect.width || 200;

    events.forEach(function(evt, i) {
      var name = evt.事件名称 || evt.name || evt.event || '';
      var desc = evt.描述 || evt.description || evt.desc || '';
      var place = evt.地点 || evt.location || evt.place || '';
      var time = evt.时间阶段 || evt.time || evt.stage || '';
      var pct = ((i + 0.5) / events.length);
      var leftPos = axisLeft + pct * axisWidth - 5;

      var marker = document.createElement('div');
      marker.className = 'timeline-event';
      marker.style.left = leftPos + 'px';
      marker.innerHTML =
        '<div class="event-dot"></div>' +
        '<div class="event-name">' + name + '</div>';
      tlContainer.appendChild(marker);

      marker.addEventListener('click', function() {
        showVizTooltip(container, marker,
          '<strong>' + name + '</strong><br>' +
          (desc ? desc + '<br>' : '') +
          (place ? '<em>地点：</em>' + place + '<br>' : '') +
          (time ? '<em>时间：</em>' + time : '')
        );
      });
    });
  });
}

/* ---------- 事件因果图谱 ---------- */
function renderCausalityView() {
  var nav = document.getElementById('causality-chain-nav');
  var detail = document.getElementById('causality-detail');
  var graphContainer = document.getElementById('causality-graph');
  if (!nav || !detail || !graphContainer) return;

  var data = getData('事件因果图谱');
  if (!data || !data.causal_chains || data.causal_chains.length === 0) {
    detail.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无事件因果数据</p>';
    nav.innerHTML = '';
    return;
  }

  // Build shared data
  var eventNameMap = {};
  if (data.turning_points) {
    data.turning_points.forEach(function(tp) {
      if (tp.event_id) eventNameMap[tp.event_id] = tp.name || tp.event_id;
    });
  }
  var allRelationList = [];
  if (data.causal_relations) {
    data.causal_relations.forEach(function(r) {
      allRelationList.push({
        source: r.cause, target: r.effect, desc: r.description || '',
        type: r.relation_type || '因果', strength: r.strength || 0.5
      });
    });
  }
  // Add chain sequential edges
  data.causal_chains.forEach(function(chain) {
    if (!chain.events) return;
    for (var i = 0; i < chain.events.length - 1; i++) {
      var exists = allRelationList.some(function(r) {
        return r.source === chain.events[i] && r.target === chain.events[i + 1];
      });
      if (!exists) {
        allRelationList.push({
          source: chain.events[i], target: chain.events[i + 1],
          type: '链式因果', desc: chain.name || '', strength: 0.6
        });
      }
    }
  });
  // Fill missing event names from relations
  data.causal_chains.forEach(function(chain) {
    if (!chain.events) return;
    chain.events.forEach(function(eid) {
      if (eventNameMap[eid]) return;
      var rel = allRelationList.find(function(r) { return r.source === eid || r.target === eid; });
      if (rel && rel.desc) {
        var parts = rel.desc.split('，');
        eventNameMap[eid] = parts[0] || eid;
      } else {
        eventNameMap[eid] = eid;
      }
    });
  });

  // Render nav
  var chains = data.causal_chains;
  var navHtml = '';
  chains.forEach(function(chain, idx) {
    navHtml +=
      '<div class="chain-nav-item" data-chain="' + idx + '">' +
        '<span class="chain-nav-dot"></span>' +
        '<span class="chain-nav-name">' + chain.name + '</span>' +
      '</div>';
  });
  nav.innerHTML = navHtml;

  // Collect all event IDs for "show all"
  var allEventIds = new Set();
  allRelationList.forEach(function(r) { allEventIds.add(r.source); allEventIds.add(r.target); });

  // Track current selection for D3 retry
  var selectedIdx = 0;

  // Init D3 container
  graphContainer.innerHTML = '<div class="viz-tooltip"></div>';
  if (typeof d3 === 'undefined') {
    graphContainer.innerHTML = '<div class="viz-tooltip"></div><p style="text-align:center;padding:50px 20px;color:var(--text-brown);font-size:0.85em;">图谱库(D3.js)正在加载，请稍后...</p>';
  }

  // Select chain: update center detail + right D3 graph
  var selectChain = function(idx) {
    selectedIdx = idx;
    nav.querySelectorAll('.chain-nav-item').forEach(function(n) { n.classList.remove('active'); });
    var target = nav.querySelector('.chain-nav-item[data-chain="' + idx + '"]');
    if (target) target.classList.add('active');

    var chain = chains[idx];
    renderChainDetail(detail, chain, eventNameMap);

    // Filter events & relations for this chain
    var chainEvents = chain.events || [];
    var chainEventSet = new Set(chainEvents);
    var chainRelations = [];
    allRelationList.forEach(function(r) {
      var src = r.source && typeof r.source === 'object' ? r.source.id : r.source;
      var tgt = r.target && typeof r.target === 'object' ? r.target.id : r.target;
      if (chainEventSet.has(src) && chainEventSet.has(tgt)) {
        chainRelations.push({
          source: src, target: tgt,
          type: r.type || '因果', desc: r.desc || '', strength: r.strength || 0.5
        });
      }
    });
    var chainNodes = chainEvents.map(function(eid) {
      return { id: eid, name: eventNameMap[eid] || eid };
    });
    renderD3Graph('causality-graph', chainNodes, chainRelations);
  };

  nav.querySelectorAll('.chain-nav-item').forEach(function(item) {
    item.addEventListener('click', function() {
      selectChain(parseInt(this.dataset.chain));
    });
  });

  // "显示全部" button
  var showAllBtn = document.getElementById('causality-show-all');
  if (showAllBtn) {
    showAllBtn.addEventListener('click', function() {
      nav.querySelectorAll('.chain-nav-item').forEach(function(n) { n.classList.remove('active'); });
      var allNodes = [];
      allEventIds.forEach(function(eid) {
        allNodes.push({ id: eid, name: eventNameMap[eid] || eid });
      });
      var cleanAll = allRelationList.map(function(r) {
        return {
          source: r.source && typeof r.source === 'object' ? r.source.id : r.source,
          target: r.target && typeof r.target === 'object' ? r.target.id : r.target,
          type: r.type || '因果', desc: r.desc || '', strength: r.strength || 0.5
        };
      });
      renderD3Graph('causality-graph', allNodes, cleanAll);
      detail.innerHTML = '<div class="chain-placeholder" style="padding:60px 20px;">显示全部因果网络<br><span style="font-size:0.8em;opacity:0.6;">点击左侧链名查看详情</span></div>';
    });
  }

  // Auto-select first chain
  if (chains.length > 0) selectChain(0);

  // Retry D3 graph if D3 not yet loaded
  if (typeof d3 === 'undefined') {
    var d3Retry = setInterval(function() {
      if (typeof d3 !== 'undefined') {
        clearInterval(d3Retry);
        var graphEl = document.getElementById('causality-graph');
        if (graphEl) {
          graphEl.innerHTML = '<div class="viz-tooltip"></div>';
          // Re-trigger current selection
          selectChain(selectedIdx);
        }
      }
    }, 500);
  }
}

function renderChainDetail(container, chain, eventNameMap) {
  var events = chain.events || [];
  var keyFactors = chain.key_factors || [];
  var emotion = chain.emotion_trajectory || [];

  var maxEmotion = 0;
  emotion.forEach(function(v) { var a = Math.abs(v); if (a > maxEmotion) maxEmotion = a; });
  if (maxEmotion === 0) maxEmotion = 1;

  var html = '<div class="chain-detail">';
  html += '<div class="chain-detail-title">' + chain.name + '</div>';
  if (chain.description) {
    html += '<div class="chain-detail-desc">' + chain.description + '</div>';
  }
  html += '<div class="chain-event-flow">';
  events.forEach(function(eid, i) {
    var name = eventNameMap[eid] || eid;
    var emoVal = emotion[i] !== undefined ? emotion[i] : 0;
    var emoPct = maxEmotion > 0 ? (Math.abs(emoVal) / maxEmotion) * 100 : 0;
    var barColor = emoVal >= 0 ? '#C04040' : '#2C3E50';
    var sign = emoVal > 0 ? '+' : '';

    if (i > 0) {
      html += '<div class="chain-event-arrow"></div>';
    }
    html += '<div class="chain-event-node">';
    html += '<div class="chain-event-row">';
    html += '<div class="chain-event-info">';
    html += '<span class="chain-event-dot"></span>';
    html += '<span class="chain-event-name">' + name + '</span>';
    html += '</div>';
    html += '<div class="chain-emotion-cell">';
    html += '<div class="chain-emotion-bar-wrap">';
    html += '<div class="chain-emotion-bar" style="width:' + emoPct + '%;background:' + barColor + ';"></div>';
    html += '</div>';
    html += '<span class="chain-emotion-val">' + sign + emoVal.toFixed(1) + '</span>';
    html += '</div>';
    html += '</div>';
    html += '</div>';
  });
  html += '</div>';

  if (keyFactors.length > 0) {
    html += '<div class="chain-key-factors">';
    html += '<div class="chain-factors-title">关键要素</div>';
    html += '<div class="chain-factors-tags">';
    keyFactors.forEach(function(f) {
      html += '<span class="chain-factor-tag">' + f + '</span>';
    });
    html += '</div></div>';
  }

  html += '<div style="margin-top:16px;font-size:0.72em;color:var(--text-brown);opacity:0.5;display:flex;gap:16px;">';
  html += '<span style="display:flex;align-items:center;gap:4px;"><span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:#C04040;"></span> 正向情感</span>';
  html += '<span style="display:flex;align-items:center;gap:4px;"><span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:#2C3E50;"></span> 负向情感</span>';
  html += '</div>';
  html += '</div>';
  container.innerHTML = html;
}

function renderD3Graph(containerId, nodes, links) {
  var container = document.getElementById(containerId);
  if (!container || typeof d3 === 'undefined' || nodes.length === 0) return;

  // Clear previous
  var existingSvg = container.querySelector('svg');
  if (existingSvg) existingSvg.remove();
  var tooltip = container.querySelector('.viz-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.className = 'viz-tooltip';
    container.appendChild(tooltip);
    tooltip = container.querySelector('.viz-tooltip');
  }

  var width = container.offsetWidth || 380;
  var height = container.offsetHeight || 460;

  var svg = d3.select(container).append('svg')
    .attr('width', width).attr('height', height);
  var g = svg.append('g');

  var zoom = d3.zoom()
    .scaleExtent([0.3, 3])
    .on('zoom', function(event) { g.attr('transform', event.transform); });
  svg.call(zoom);

  var relTypes = [...new Set(links.map(function(l) { return l.type; }))];
  var colorScale = d3.scaleOrdinal()
    .domain(relTypes)
    .range(['#C04040', '#2C3E50', '#B8860B', '#5D4037', '#8E44AD', '#D35400']);

  var simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(function(d) { return d.id; }).distance(160))
    .force('charge', d3.forceManyBody().strength(-250))
    .force('center', d3.forceCenter(width / 2, height / 2));

  // Arrow marker
  svg.append('defs').append('marker')
    .attr('id', 'causality-arrow')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 22)
    .attr('refY', 0)
    .attr('markerWidth', 8)
    .attr('markerHeight', 8)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#B8860B');

  var link = g.append('g').selectAll('line')
    .data(links).join('line')
    .attr('stroke', function(d) { return colorScale(d.type); })
    .attr('stroke-width', function(d) { return Math.max(1, d.strength * 3); })
    .attr('marker-end', 'url(#causality-arrow)')
    .attr('opacity', 0.6);

  var linkLabel = g.append('g').selectAll('text')
    .data(links).join('text')
    .text(function(d) { return d.type; })
    .attr('font-size', 8)
    .attr('fill', '#5D4037')
    .attr('font-family', '"楷体","KaiTi","STKaiti",serif')
    .attr('opacity', 0.6);

  var node = g.append('g').selectAll('g')
    .data(nodes).join('g')
    .call(d3.drag()
      .on('start', function(event, d) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on('drag', function(event, d) { d.fx = event.x; d.fy = event.y; })
      .on('end', function(event, d) {
        if (!event.active) simulation.alphaTarget(0);
        setTimeout(function() { d.fx = null; d.fy = null; }, 300);
      }));

  node.append('rect')
    .attr('width', function(d) { return Math.max(d.name.length * 12 + 20, 80); })
    .attr('height', 38)
    .attr('x', function(d) { return -Math.max(d.name.length * 12 + 20, 80) / 2; })
    .attr('y', -19)
    .attr('rx', 6).attr('ry', 6)
    .attr('fill', 'rgba(255,252,245,0.92)')
    .attr('stroke', function(d) { return colorScale(relTypes[0] || '#B8860B'); })
    .attr('stroke-width', 1.5);

  node.append('text')
    .text(function(d) { return d.name; })
    .attr('text-anchor', 'middle')
    .attr('dy', '0.35em')
    .attr('fill', '#3E2723')
    .attr('font-size', 11)
    .attr('font-family', '"楷体","KaiTi","STKaiti",serif');

  node.on('mouseenter', function(event, d) {
    d3.select(this).select('rect').transition().duration(200)
      .attr('stroke-width', 2.5)
      .attr('stroke', '#C04040');
    var connectedIds = new Set([d.id]);
    link.attr('opacity', function(l) {
      if (l.source.id === d.id || l.target.id === d.id) {
        connectedIds.add(l.source.id); connectedIds.add(l.target.id);
        return 1;
      }
      return 0.08;
    });
    linkLabel.attr('opacity', function(l) {
      return (l.source.id === d.id || l.target.id === d.id) ? 1 : 0.08;
    });
    node.attr('opacity', function(n) { return connectedIds.has(n.id) ? 1 : 0.2; });
  });

  node.on('mouseleave', function() {
    d3.select(this).select('rect').transition().duration(200)
      .attr('stroke-width', 1.5)
      .attr('stroke', function() { return colorScale(relTypes[0] || '#B8860B'); });
    link.attr('opacity', 0.6);
    linkLabel.attr('opacity', 0.6);
    node.attr('opacity', 1);
  });

  node.on('click', function(event, d) {
    var tt = container.querySelector('.viz-tooltip');
    if (!tt) return;
    tt.innerHTML = '<strong>' + d.name + '</strong><br>' + '事件ID: ' + d.id;
    tt.classList.add('show');
    var rect = container.getBoundingClientRect();
    var elRect = this.getBoundingClientRect();
    tt.style.left = (elRect.left - rect.left + 10) + 'px';
    tt.style.top = (elRect.top - rect.top - 10) + 'px';
    clearTimeout(tt._hideTimeout);
    tt._hideTimeout = setTimeout(function() { tt.classList.remove('show'); }, 3000);
  });

  simulation.on('tick', function() {
    link
      .attr('x1', function(d) { return d.source.x; })
      .attr('y1', function(d) { return d.source.y; })
      .attr('x2', function(d) { return d.target.x; })
      .attr('y2', function(d) { return d.target.y; });
    linkLabel
      .attr('x', function(d) { return (d.source.x + d.target.x) / 2; })
      .attr('y', function(d) { return (d.source.y + d.target.y) / 2 - 8; });
    node.attr('transform', function(d) { return 'translate(' + d.x + ',' + d.y + ')'; });
  });
}

/* ---------- 隐性叙事线索 ---------- */
function renderImplicitView() {
  var container = document.getElementById('implicit-container');
  if (!container) return;
  var data = getData('隐性叙事线索');
  if (!data) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无隐性叙事线索数据</p>';
    return;
  }

  // Use pure HTML/CSS layout since data is category-based, not graph
  var html = '';
  var excludeKeys = ['作品', '分析类型', '分析日期'];

  Object.keys(data).forEach(function(key) {
    if (excludeKeys.includes(key)) return;
    var val = data[key];
    html += '<div class="implicit-card">';

    // Section title
    html += '<div class="implicit-card-title">' + key + '</div>';

    if (typeof val === 'object' && val !== null) {
      if (val.色调分析 || val.空间分析 || val.身体语言分析 || val.时空分析) {
        // Summary card
        var summary = val.色调分析 || val.空间分析 || val.时空分析 || val.身体语言分析 || '';
        if (summary) {
          html += '<div style="font-size:0.85em;color:#5D4037;line-height:1.7;margin-bottom:10px;padding:8px 10px;background:rgba(192,64,64,0.04);border-left:2px solid #C04040;border-radius:2px;">' + summary + '</div>';
        }
      }
      // Color palette visualization
      if (key === '颜色与光影谱系' && val.小说调色盘) {
        html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">';
        var colorMap = { '红色系':'#C04040', '黄色系':'#B8860B', '白色系':'#F5E6C8', '青色系':'#2C3E50', '黑色系':'#3E2723', '灰色系':'#999', '紫色系':'#9B59B6', '粉色系':'#E8A0BF' };
        var total = 0;
        Object.keys(val.小说调色盘).forEach(function(c) { total += val.小说调色盘[c]; });
        Object.keys(val.小说调色盘).forEach(function(c) {
          var cnt = val.小说调色盘[c];
          var pct = total > 0 ? (cnt / total * 100) : 0;
          html += '<div style="text-align:center;">' +
            '<div style="width:36px;height:36px;border-radius:50%;background:' + (colorMap[c] || '#999') + ';margin:0 auto 2px;border:1px solid rgba(0,0,0,0.1);"></div>' +
            '<div style="font-size:0.65em;color:#5D4037;">' + c.replace('系','') + '<br>' + cnt + '</div>' +
          '</div>';
        });
        html += '</div>';
        // Light shadow
        if (val.光影词汇) {
          html += '<div style="margin-top:6px;font-size:0.8em;color:#3E2723;"><strong>光影词汇：</strong>';
          Object.keys(val.光影词汇).forEach(function(lk) {
            html += '<span style="display:inline-block;margin:2px 6px 2px 0;padding:1px 6px;background:rgba(184,134,11,0.06);border-radius:2px;">' + lk + ' ' + val.光影词汇[lk] + '</span>';
          });
          html += '</div>';
        }
      }
      // Spatiotemporal field
      else if (key === '时空场域') {
        if (val.时间词总计 || val.空间词总计) {
          html += '<div style="display:flex;gap:20px;margin-bottom:8px;">';
          if (val.时间词总计) {
            html += '<div style="flex:1;text-align:center;padding:10px;background:rgba(44,62,80,0.06);border-radius:4px;"><div style="font-size:1.6em;color:#2C3E50;font-weight:bold;">' + val.时间词总计 + '</div><div style="font-size:0.7em;color:#5D4037;">时间词总计</div></div>';
          }
          if (val.空间词总计) {
            html += '<div style="flex:1;text-align:center;padding:10px;background:rgba(184,134,11,0.06);border-radius:4px;"><div style="font-size:1.6em;color:#B8860B;font-weight:bold;">' + val.空间词总计 + '</div><div style="font-size:0.7em;color:#5D4037;">空间词总计</div></div>';
          }
          if (val.时间词密度) {
            html += '<div style="flex:1;text-align:center;padding:10px;background:rgba(192,64,64,0.06);border-radius:4px;"><div style="font-size:1.1em;color:#C04040;">' + val.时间词密度 + '</div><div style="font-size:0.7em;color:#5D4037;">时间词密度</div></div>';
          }
          if (val.空间词密度) {
            html += '<div style="flex:1;text-align:center;padding:10px;background:rgba(44,62,80,0.06);border-radius:4px;"><div style="font-size:1.1em;color:#2C3E50;">' + val.空间词密度 + '</div><div style="font-size:0.7em;color:#5D4037;">空间词密度</div></div>';
          }
          html += '</div>';
        }
        if (val.空间特点) {
          html += '<div style="font-size:0.85em;color:#5D4037;margin-bottom:4px;"><strong>空间特点：</strong>' + val.空间特点 + '</div>';
        }
        if (val.叙事侧重) {
          html += '<div style="font-size:0.85em;color:#5D4037;"><strong>叙事侧重：</strong>' + val.叙事侧重 + '</div>';
        }
      }
      // Body language
      else if (key === '身体语言编码') {
        if (val.高频动作) {
          html += '<div style="font-size:0.8em;color:#3E2723;margin-bottom:6px;"><strong>高频动作：</strong>';
          var sorted = Object.entries(val.高频动作).sort(function(a,b) { return b[1] - a[1]; });
          sorted.forEach(function(kv, i) {
            if (i > 6) return;
            html += '<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;background:rgba(44,62,80,0.06);border-radius:3px;">' + kv[0] + ' ' + kv[1] + '</span>';
          });
          html += '</div>';
        }
        if (val.主导模式) {
          html += '<div style="font-size:0.85em;color:#3E2723;margin-bottom:4px;"><strong>主导模式：</strong>' + val.主导模式 + '</div>';
        }
        // Comparison bars
        ['收缩防御型动作', '扩张进攻型动作'].forEach(function(type) {
          if (val[type] && val[type].总计) {
            var total = val[type].总计;
            var items = Object.keys(val[type]).filter(function(k) { return k !== '总计'; });
            html += '<div style="margin:4px 0;"><div style="font-size:0.8em;color:#5D4037;margin-bottom:2px;">' + type + ' (' + total + ')</div>';
            items.forEach(function(k) {
              var v = val[type][k];
              var pct = (v / total) * 100;
              html += '<div style="display:flex;align-items:center;gap:6px;margin:1px 0;">' +
                '<span style="width:40px;font-size:0.7em;color:#5D4037;text-align:right;flex-shrink:0;">' + k + '</span>' +
                '<div style="flex:1;height:12px;background:rgba(184,134,11,0.08);border-radius:2px;overflow:hidden;">' +
                '<div style="height:100%;width:' + pct + '%;background:' + (type.includes('收缩') ? '#2C3E50' : '#C04040') + ';border-radius:2px;"></div></div>' +
                '<span style="width:30px;font-size:0.7em;color:#5D4037;">' + v + '</span></div>';
            });
            html += '</div>';
          }
        });
        if (val.情感基调) {
          html += '<div style="font-size:0.85em;color:#5D4037;margin-top:6px;padding:6px 8px;background:rgba(44,62,80,0.04);border-left:2px solid #2C3E50;border-radius:2px;">' + val.情感基调 + '</div>';
        }
      }
      // Generic object display
      else {
        Object.keys(val).forEach(function(subKey) {
          var subVal = val[subKey];
          if (typeof subVal === 'object' && subVal !== null) {
            html += '<div style="font-size:0.85em;color:#3E2723;margin:4px 0;"><strong>' + subKey + '：</strong>';
            Object.keys(subVal).forEach(function(k) {
              html += '<span style="display:inline-block;margin:2px 4px;padding:1px 6px;background:rgba(184,134,11,0.05);border-radius:2px;">' + k + ' ' + subVal[k] + '</span>';
            });
            html += '</div>';
          } else {
            html += '<div style="font-size:0.85em;color:#5D4037;margin:3px 0;"><strong>' + subKey + '：</strong>' + subVal + '</div>';
          }
        });
      }
    } else {
      html += '<div style="font-size:0.85em;color:#5D4037;">' + val + '</div>';
    }
    html += '</div>';
  });

  if (!html) {
    html = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无隐性叙事线索数据</p>';
  }
  container.innerHTML = html;
}

/* ---------- 诗词统计（意象系统分析+关联诗歌） ---------- */
var poemStatsState = { currentWord: null, poems: [] };

function renderPoemStatsView() {
  var container = document.getElementById('poemstats-container');
  if (!container) return;
  poemStatsState.currentWord = null;
  poemStatsState.poems = [];
  renderImagerySystem(container);
}

function renderImagerySystem(container) {
  var data = getData('诗词词频');
  var imagery = data && data.expanded_analysis && data.expanded_analysis.imagery_system;
  if (!imagery) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无意象系统分析数据</p>';
    return;
  }

  var html = '<div class="imagery-system">' +
    '<div class="imagery-system-title">诗词意象系统分析</div>' +
    '<div class="imagery-system-desc">点击意象词查看包含该词的诗歌</div>';

  var sections = [
    { key: 'natural_imagery', name: '自然意象' },
    { key: 'object_imagery', name: '器物意象' },
    { key: 'body_imagery', name: '身体意象' }
  ];

  sections.forEach(function(s) {
    var sectionData = imagery[s.key];
    if (!sectionData) return;

    var maxFreq = 1;
    sectionData.categories.forEach(function(c) { if (c.frequency > maxFreq) maxFreq = c.frequency; });

    html += '<div class="imagery-section" data-section="' + s.key + '">' +
      '<div class="imagery-section-header">' +
      '<span class="imagery-section-title">' + s.name + '</span>' +
      '<span class="imagery-section-desc">' + sectionData.description + '</span>' +
      '<button class="imagery-expand-btn">展开 ▼</button>' +
      '</div>' +
      '<div class="imagery-section-body collapsed">';

    sectionData.categories.forEach(function(cat) {
      var pct = Math.max((cat.frequency / maxFreq) * 100, 2);
      html += '<div class="imagery-category" data-word="' + cat.image + '">' +
        '<div class="imagery-word-row">' +
        '<span class="imagery-word">' + cat.image + '</span>' +
        '<div class="imagery-bar-track"><div class="imagery-bar-fill" data-target="' + pct + '"></div></div>' +
        '<span class="imagery-frequency">' + cat.frequency + '次</span>' +
        '</div>' +
        '<div class="imagery-meta">' +
        '<div class="imagery-symbolism">象征：' + cat.symbolism + '</div>' +
        '<div class="imagery-examples">例：' + cat.examples.join('、') + '</div>' +
        '<div class="imagery-connotation">' + cat.emotional_connotation + '</div>' +
        '</div>' +
        '</div>';
    });

    html += '</div></div>';
  });

  html += '</div>';
  container.innerHTML = html;

  // Bind expand/collapse
  container.querySelectorAll('.imagery-expand-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var section = this.closest('.imagery-section');
      var body = section.querySelector('.imagery-section-body');
      var isCollapsed = body.classList.contains('collapsed');
      if (isCollapsed) {
        body.classList.remove('collapsed');
        this.textContent = '收起 ▲';
        animateBars(body);
      } else {
        body.classList.add('collapsed');
        this.textContent = '展开 ▼';
        body.querySelectorAll('.imagery-bar-fill').forEach(function(bar) { bar.style.width = '0%'; });
      }
    });
  });

  // Bind header click to toggle
  container.querySelectorAll('.imagery-section-header').forEach(function(header) {
    header.addEventListener('click', function(e) {
      if (e.target.closest('.imagery-expand-btn')) return;
      var btn = this.querySelector('.imagery-expand-btn');
      if (btn) btn.click();
    });
  });

  // Bind word click -> show poems
  container.querySelectorAll('.imagery-category').forEach(function(el) {
    el.addEventListener('click', function(e) {
      if (e.target.closest('.imagery-expand-btn') || e.target.closest('.imagery-section-header')) return;
      var word = this.dataset.word;
      if (word) showPoemsContaining(word, container);
    });
  });
}

function animateBars(container) {
  var bars = container.querySelectorAll('.imagery-bar-fill');
  bars.forEach(function(bar, i) {
    var target = parseFloat(bar.dataset.target) || 0;
    setTimeout(function() {
      bar.style.width = target + '%';
    }, i * 80);
  });
}

function showPoemsContaining(word, container) {
  var poems = getPoems();
  var matched = poems.filter(function(p) { return p.content && p.content.includes(word); });
  poemStatsState.currentWord = word;
  poemStatsState.poems = matched;

  if (matched.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-brown);">未找到包含"' + word + '"的诗歌</div>' +
      '<div style="text-align:center;margin-top:8px;"><button class="poem-stats-back">← 返回意象系统</button></div>';
    container.querySelector('.poem-stats-back').addEventListener('click', function() { renderImagerySystem(container); });
    return;
  }

  var html = '<div class="poem-stats-results">' +
    '<div class="psr-header">' +
    '<button class="poem-stats-back">← 返回意象系统</button>' +

    '<span class="psr-title">包含"<strong>' + word + '</strong>"的诗歌（共' + matched.length + '首）</span>' +
    '</div>';

  matched.forEach(function(p) {
    // Find the sentence containing the word
    var content = p.content || '';
    var idx = content.indexOf(word);
    var snippet = content;
    if (idx > -1) {
      var start = Math.max(0, idx - 20);
      var end = Math.min(content.length, idx + word.length + 30);
      snippet = (start > 0 ? '…' : '') + content.slice(start, end) + (end < content.length ? '…' : '');
    }
    html += '<div class="poem-stats-poem" data-poem-id="' + p.id + '">' +
      '<div class="psp-title">' + (p.title || '(无题)') + '<span class="psp-meta">' + (p.author || '') + ' · ' + (p.form || '') + '</span></div>' +
      '<div class="psp-snippet">' + snippet + '</div></div>';
  });
  html += '</div>';
  container.innerHTML = html;

  // Back button
  container.querySelector('.poem-stats-back').addEventListener('click', function() { renderImagerySystem(container); });

  // Poem click → show note
  container.querySelectorAll('.poem-stats-poem').forEach(function(el) {
    el.addEventListener('click', function() {
      var poemId = this.dataset.poemId;
      var poem = getPoems().find(function(p) { return p.id === poemId; });
      if (poem) showPoemNote(poem);
    });
  });
}

/* ==================== 诗词分析模块 ==================== */
let intertextualityModuleInited = false;

function initIntertextualityModule() {
  if (intertextualityModuleInited) return;
  try {
    setupPoemAnalysisTabs();
    renderImagerySystem(document.getElementById('poemstats-container'));
    renderComparisonView();
    renderImageryFlowView();
    intertextualityModuleInited = true;
  } catch (e) {
    console.error('[诗词分析] 初始化失败:', e);
  }
}

function setupPoemAnalysisTabs() {
  document.querySelectorAll('.pa-subtab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.pa-subtab').forEach(function(t) { t.classList.remove('active'); });
      document.querySelectorAll('.pa-view').forEach(function(v) { v.classList.remove('active'); });
      this.classList.add('active');
      var view = document.getElementById(this.dataset.paView);
      if (view) view.classList.add('active');
    });
  });
}

/* ---------- 对比分析 ---------- */
function renderComparisonView() {
  var container = document.getElementById('comparison-container');
  if (!container) return;
  var data = getData('人物诗词对比分析');
  if (!data) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无对比分析数据</p>';
    return;
  }

  var sc = data.theme_comparison["jhj-01_themes"];
  var wj = data.theme_comparison["jhj-02_themes"];
  var scEmo = data.emotion_comparison["jhj-01_emotions"];
  var wjEmo = data.emotion_comparison["jhj-02_emotions"];
  var scImg = data.imagery_comparison["jhj-01_imagery"];
  var wjImg = data.imagery_comparison["jhj-02_imagery"];
  var diff = data.theme_comparison.key_differences; 
  var sum = data.comparison_summary;

  var html = '<div class="comparison-view">';

  // Overview
  html += '<div class="comparison-overview">' +
    '<div class="co-title">创作概览</div>' +
    '<div class="co-row">' +
    '<div class="co-col sc-color"><span class="co-num">' + sum['jhj-01'].total + '</span>首 <span class="co-pct">(' + sum['jhj-01'].percentage + ')</span><div class="co-label">申纯</div></div>' +
    '<div class="co-vs">VS</div>' +
    '<div class="co-col wj-color"><span class="co-num">' + sum['jhj-02'].total + '</span>首 <span class="co-pct">(' + sum['jhj-02'].percentage + ')</span><div class="co-label">王娇娘</div></div>' +
    '</div></div>';

  // Theme comparison
  html += '<div class="comparison-dual"><div class="cd-title">主题分布对比</div>';
  html += buildThemeColumn('申纯', sc, 'sc-color');
  html += buildThemeColumn('王娇娘', wj, 'wj-color');
  html += '</div>';

  // Key differences
  html += '<div class="comparison-diff"><div class="cd-title">关键差异</div>';
  for (var k in diff) {
    html += '<div class="diff-item"><span class="diff-label">' + k + '</span><span class="diff-text">' + diff[k] + '</span></div>';
  }
  html += '</div>';

  // Emotion comparison
  html += '<div class="comparison-dual"><div class="cd-title">情感倾向对比</div>';
  html += buildEmotionColumn('申纯', scEmo, 'sc-color');
  html += buildEmotionColumn('王娇娘', wjEmo, 'wj-color');
  html += '</div>';

  // Emotion trajectory
  var traj = data.emotion_comparison.emotion_trajectory;
  html += '<div class="comparison-trajectory"><div class="cd-title">情感轨迹</div>' +
    '<div class="traj-row"><span class="traj-name">申纯</span><span class="traj-path">' + traj['申纯'] + '</span></div>' +
    '<div class="traj-row"><span class="traj-name">娇娘</span><span class="traj-path">' + traj['娇娘'] + '</span></div></div>';

  // Imagery comparison
  html += '<div class="comparison-dual"><div class="cd-title">意象使用对比</div>';
  html += buildImageryColumn('申纯', scImg, 'sc-color');
  html += buildImageryColumn('王娇娘', wjImg, 'wj-color');
  html += '</div>';

  // Imagery differences
  var imgDiff = data.imagery_comparison.imagery_differences;
  html += '<div class="comparison-diff">';
  for (var d in imgDiff) {
    html += '<div class="diff-item"><span class="diff-label">' + d + '</span><span class="diff-text">' + imgDiff[d] + '</span></div>';
  }
  html += '</div>';

  // Academic insights
  html += '<div class="comparison-insights"><div class="cd-title">学术洞察</div>';
  var insights = data.academic_insights;
  for (var ins in insights) {
    html += '<div class="insight-item"><span class="insight-label">' + ins + '</span><span class="insight-text">' + insights[ins] + '</span></div>';
  }
  html += '</div>';

  // Form comparison
  var form = data.form_comparison;
  html += '<div class="comparison-dual"><div class="cd-title">词牌/诗体偏好</div>';
  html += buildFormColumn('申纯', form["jhj-01_forms"], 'sc-color');
  html += buildFormColumn('王娇娘', form["jhj-02_forms"], 'wj-color');
  html += '</div>';

  html += '</div>';
  container.innerHTML = html;

  // Bind theme click → popup poems
  container.querySelectorAll('.theme-item').forEach(function(el) {
    el.addEventListener('click', function() {
      var themeName = this.dataset.theme;
      var person = this.dataset.person;
      var themeData = person === '申纯' ? sc[themeName] : wj[themeName];
      if (!themeData || !themeData.poems || themeData.poems.length === 0) return;
      showThemePoemsPopup(themeName, person, themeData);
    });
  });
}

function buildThemeColumn(person, themes, colorClass) {
  var html = '<div class="comparison-column"><div class="cc-header ' + colorClass + '">' + person + '</div>';
  for (var t in themes) {
    var td = themes[t];
    if (!td.count || td.count === 0) continue;
    html += '<div class="theme-item" data-person="' + person + '" data-theme="' + t + '">' +
      '<div class="theme-name">' + t + '</div>' +
      '<div class="theme-bar-track"><div class="theme-bar-fill ' + colorClass + '" style="width:' + td.percentage + '"></div></div>' +
      '<div class="theme-pct">' + td.percentage + '</div>' +
      '<div class="theme-char">' + td.characteristics + '</div>' +
      '</div>';
  }
  html += '</div>';
  return html;
}

function buildEmotionColumn(person, emotions, colorClass) {
  var html = '<div class="comparison-column"><div class="cc-header ' + colorClass + '">' + person + '</div>';
  var maxPct = 1;
  for (var e in emotions) { var p = parseFloat(emotions[e].percentage); if (p > maxPct) maxPct = p; }
  for (var em in emotions) {
    var ed = emotions[em];
    var barW = (parseFloat(ed.percentage) / maxPct) * 100;
    html += '<div class="emotion-row"><span class="emotion-label">' + em + '</span>' +
      '<div class="emotion-bar-track"><div class="emotion-bar-fill ' + colorClass + '" style="width:' + barW + '%"></div></div>' +
      '<span class="emotion-pct">' + ed.percentage + '</span>' +
      '<span class="emotion-ctx">' + ed.context + '</span></div>';
  }
  html += '</div>';
  return html;
}

function buildImageryColumn(person, imgData, colorClass) {
  var html = '<div class="comparison-column"><div class="cc-header ' + colorClass + '">' + person + '</div>';
  var maxC = 1;
  imgData['高频意象'].forEach(function(i) { if (i.count > maxC) maxC = i.count; });
  imgData['高频意象'].forEach(function(i) {
    var barW = (i.count / maxC) * 100;
    html += '<div class="imagery-comp-row"><span class="ic-word">' + i['意象'] + '</span>' +
      '<div class="ic-bar-track"><div class="ic-bar-fill ' + colorClass + '" style="width:' + barW + '%"></div></div>' +
      '<span class="ic-count">' + i.count + '</span></div>' +
      '<div class="ic-usage">' + i.usage + '</div>';
  });
  html += '<div class="ic-note">' + imgData['意象特点'] + '</div></div>';
  return html;
}

function buildFormColumn(person, formData, colorClass) {
  var html = '<div class="comparison-column"><div class="cc-header ' + colorClass + '">' + person + '</div>';
  html += '<div class="form-row"><span class="form-label">词</span><span class="form-val">' + formData['词'].count + '首 (' + formData['词'].percentage + ')</span></div>';
  html += '<div class="form-detail">常用词牌：' + formData['词'].preferred.join('、') + '</div>';
  html += '<div class="form-row"><span class="form-label">诗</span><span class="form-val">' + formData['诗'].count + '首 (' + formData['诗'].percentage + ')</span></div>';
  html += '<div class="form-detail">形式：' + formData['诗'].type + '</div>';
  html += '</div>';
  return html;
}

function showThemePoemsPopup(themeName, person, themeData) {
  var poems = getPoems();
  var html = '<div class="theme-popup-overlay" id="theme-popup">' +
    '<div class="theme-popup-card">' +
    '<button class="theme-popup-close">&times;</button>' +
    '<div class="theme-popup-title">' + person + ' — ' + themeName + '</div>';
  if (themeData.characteristics) {
    html += '<div class="theme-popup-char">' + themeData.characteristics + '</div>';
  }
  html += '<div class="theme-popup-list">';
  themeData.poems.forEach(function(pid) {
    var poem = poems.find(function(p) { return p.id === pid; });
    var title = poem ? (poem.title || '(无题)') : pid;
    var author = poem ? (poem.author || '') : '';
    html += '<div class="theme-popup-item" data-poem-id="' + pid + '"><span class="tpi-title">' + title + '</span><span class="tpi-author">' + author + '</span></div>';
  });
  html += '</div></div></div>';

  var existing = document.getElementById('theme-popup');
  if (existing) existing.remove();

  var div = document.createElement('div');
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild);

  document.querySelector('.theme-popup-close').addEventListener('click', function() {
    document.getElementById('theme-popup').remove();
  });
  document.querySelector('.theme-popup-overlay').addEventListener('click', function(e) {
    if (e.target === this) this.remove();
  });
  document.querySelectorAll('.theme-popup-item').forEach(function(el) {
    el.addEventListener('click', function() {
      var pid = this.dataset.poemId;
      var poem = poems.find(function(p) { return p.id === pid; });
      if (poem) showPoemNote(poem);
    });
  });
}

/* ---------- 意象流变 ---------- */
var flowState = { currentStage: 0, totalStages: 0, isDragging: false, dragStartX: 0 };

function renderImageryFlowView() {
  var container = document.getElementById('flow-container');
  if (!container) return;
  var data = getData('人物诗词对比分析');
  if (!data || !data.stage_analysis || !data.stage_analysis.stages) {
    container.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-brown);">暂无流变数据</p>';
    return;
  }
  var stages = data.stage_analysis.stages;
  flowState.totalStages = stages.length;
  flowState.currentStage = 0;

  var html = '<div class="flow-view">';

  // Flow track
  html += '<div class="flow-track" id="flow-track">';
  stages.forEach(function(s, i) {
    html += '<div class="flow-track-stage' + (i === 0 ? ' active' : '') + '" data-idx="' + i + '">' +
      '<div class="fts-label">' + s.stage + '</div>' +
      '<div class="fts-paras">' + s.paragraphs + '</div>';
    if (i < stages.length - 1) {
      html += '<div class="fts-connector"></div>';
    }
    html += '</div>';
  });
  html += '<div class="flow-slider" id="flow-slider"></div>';
  html += '</div>';

  // Detail panel
  html += '<div class="flow-detail" id="flow-detail">';
  html += buildFlowStageHtml(stages, 0);
  html += '</div>';

  // Stage dots
  html += '<div class="flow-dots">';
  stages.forEach(function(s, i) {
    html += '<div class="flow-dot' + (i === 0 ? ' active' : '') + '" data-idx="' + i + '"></div>';
  });
  html += '</div>';

  html += '</div>';
  container.innerHTML = html;

  // Bind track stage clicks
  container.querySelectorAll('.flow-track-stage').forEach(function(el) {
    el.addEventListener('click', function() {
      var idx = parseInt(this.dataset.idx);
      showFlowStage(idx, container);
    });
  });

  // Bind dot clicks
  container.querySelectorAll('.flow-dot').forEach(function(dot) {
    dot.addEventListener('click', function() {
      var idx = parseInt(this.dataset.idx);
      showFlowStage(idx, container);
    });
  });

  // Drag slider on track
  var track = document.getElementById('flow-track');
  var slider = document.getElementById('flow-slider');
  if (track && slider) {
    track.addEventListener('mousedown', function(e) {
      if (e.target.closest('.flow-track-stage')) return;
      flowState.isDragging = true;
      flowState.dragStartX = e.clientX;
      updateSliderPosition(e, track, slider);
    });
    document.addEventListener('mousemove', function(e) {
      if (!flowState.isDragging) return;
      updateSliderPosition(e, track, slider);
    });
    document.addEventListener('mouseup', function(e) {
      if (!flowState.isDragging) return;
      flowState.isDragging = false;
      snapSliderToStage(track, slider, container);
    });

    // Touch events
    track.addEventListener('touchstart', function(e) {
      if (e.target.closest('.flow-track-stage')) return;
      flowState.isDragging = true;
      flowState.dragStartX = e.touches[0].clientX;
    }, { passive: true });
    track.addEventListener('touchmove', function(e) {
      if (!flowState.isDragging) return;
      updateSliderPosition({ clientX: e.touches[0].clientX }, track, slider);
    }, { passive: true });
    track.addEventListener('touchend', function() {
      if (!flowState.isDragging) return;
      flowState.isDragging = false;
      snapSliderToStage(track, slider, container);
    });
  }

  // Swipe on detail panel
  var detail = document.getElementById('flow-detail');
  if (detail) {
    var swipeStartX = 0, swipeStartY = 0;
    detail.addEventListener('mousedown', function(e) {
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
    });
    detail.addEventListener('mouseup', function(e) {
      var dx = e.clientX - swipeStartX;
      var dy = e.clientY - swipeStartY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0 && flowState.currentStage < flowState.totalStages - 1) {
          showFlowStage(flowState.currentStage + 1, container);
        } else if (dx > 0 && flowState.currentStage > 0) {
          showFlowStage(flowState.currentStage - 1, container);
        }
      }
    });
    detail.addEventListener('touchstart', function(e) {
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
    }, { passive: true });
    detail.addEventListener('touchend', function(e) {
      var dx = e.changedTouches[0].clientX - swipeStartX;
      var dy = e.changedTouches[0].clientY - swipeStartY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0 && flowState.currentStage < flowState.totalStages - 1) {
          showFlowStage(flowState.currentStage + 1, container);
        } else if (dx > 0 && flowState.currentStage > 0) {
          showFlowStage(flowState.currentStage - 1, container);
        }
      }
    }, { passive: true });
  }
}

function buildFlowStageHtml(stages, idx) {
  var s = stages[idx];
  var poems = getPoems();

  // Compute imagery words for this stage
  var paraRange = s.paragraphs.split('-');
  var pStart = parseInt(paraRange[0]);
  var pEnd = parseInt(paraRange[1]);
  var stagePoems = poems.filter(function(p) {
    return p.paragraph_start >= pStart && p.paragraph_end <= pEnd;
  });
  var imageryWords = ['花', '春', '月', '风', '雨', '窗', '灯', '烛', '镜', '心', '泪'];
  var imageCounts = {};
  imageryWords.forEach(function(w) { imageCounts[w] = 0; });
  stagePoems.forEach(function(p) {
    imageryWords.forEach(function(w) {
      var re = new RegExp(w, 'g');
      var matches = p.content.match(re);
      if (matches) imageCounts[w] += matches.length;
    });
  });
  var sortedImagery = Object.keys(imageCounts).filter(function(w) { return imageCounts[w] > 0; }).sort(function(a, b) { return imageCounts[b] - imageCounts[a]; }).slice(0, 5);

  var html = '<div class="fd-header">' +
    '<div class="fd-stage-name">' + s.stage + '</div>' +
    '<div class="fd-stage-paras">第 ' + s.paragraphs + ' 段</div>' +
    '<div class="fd-stage-count">共 ' + stagePoems.length + ' 首诗词</div>' +
    '</div>';

  // Dual column
  html += '<div class="fd-dual">';

  // Shen Chun column
  var scInfo = s["jhj-01"];
  html += '<div class="fd-column sc-color-bg">' +
    '<div class="fd-col-header">申纯</div>' +
    '<div class="fd-col-row"><span class="fdr-label">创作</span><span class="fdr-val">' + scInfo.count + '首</span></div>' +
    '<div class="fd-col-row"><span class="fdr-label">主题</span><span class="fdr-val">' + scInfo.themes.join('、') + '</span></div>' +
    '<div class="fd-col-row"><span class="fdr-label">情感</span><span class="fdr-val emo-' + scInfo.emotion + '">' + scInfo.emotion + '</span></div>' +
    '</div>';

  // Wang Jiaoniang column
  var wjInfo = s["jhj-02"];
  html += '<div class="fd-column wj-color-bg">' +
    '<div class="fd-col-header">王娇娘</div>' +
    '<div class="fd-col-row"><span class="fdr-label">创作</span><span class="fdr-val">' + wjInfo.count + '首</span></div>' +
    '<div class="fd-col-row"><span class="fdr-label">主题</span><span class="fdr-val">' + wjInfo.themes.join('、') + '</span></div>' +
    '<div class="fd-col-row"><span class="fdr-label">情感</span><span class="fdr-val emo-' + wjInfo.emotion + '">' + wjInfo.emotion + '</span></div>' +
    '</div>';

  html += '</div>';

  // Analysis
  html += '<div class="fd-analysis">' + s.analysis + '</div>';

  // Stage imagery tags (only if computed)
  if (sortedImagery.length > 0) {
    html += '<div class="fd-imagery"><span class="fdi-label">意象词</span>';
    sortedImagery.forEach(function(w) {
      html += '<span class="fdi-tag">' + w + ' (' + imageCounts[w] + ')</span>';
    });
    html += '</div>';
  }

  return html;
}

function showFlowStage(idx, container) {
  if (idx < 0 || idx >= flowState.totalStages || idx === flowState.currentStage) return;
  flowState.currentStage = idx;
  var data = getData('人物诗词对比分析');
  var stages = data.stage_analysis.stages;

  // Update detail panel
  var detail = document.getElementById('flow-detail');
  if (detail) {
    detail.style.transform = 'translateX(' + (idx > flowState.currentStage ? '20px' : '-20px') + ')';
    detail.style.opacity = '0.3';
    setTimeout(function() {
      detail.innerHTML = buildFlowStageHtml(stages, idx);
      detail.style.transform = 'translateX(0)';
      detail.style.opacity = '1';
      detail.style.transition = 'all 0.3s ease';
    }, 150);
  }

  // Update track stages
  container.querySelectorAll('.flow-track-stage').forEach(function(el) {
    el.classList.toggle('active', parseInt(el.dataset.idx) === idx);
  });

  // Update slider position
  var track = document.getElementById('flow-track');
  var slider = document.getElementById('flow-slider');
  if (track && slider) {
    var stageEls = track.querySelectorAll('.flow-track-stage');
    if (stageEls[idx]) {
      var pos = stageEls[idx].offsetLeft + stageEls[idx].offsetWidth / 2 - slider.offsetWidth / 2;
      slider.style.left = pos + 'px';
    }
  }

  // Update dots
  container.querySelectorAll('.flow-dot').forEach(function(dot) {
    dot.classList.toggle('active', parseInt(dot.dataset.idx) === idx);
  });
}

function updateSliderPosition(e, track, slider) {
  var rect = track.getBoundingClientRect();
  var x = e.clientX - rect.left - slider.offsetWidth / 2;
  if (x < 0) x = 0;
  if (x > rect.width - slider.offsetWidth) x = rect.width - slider.offsetWidth;
  slider.style.left = x + 'px';
}

function snapSliderToStage(track, slider, container) {
  var stageEls = track.querySelectorAll('.flow-track-stage');
  var sliderCenter = slider.offsetLeft + slider.offsetWidth / 2;
  var closestIdx = 0;
  var closestDist = Infinity;
  stageEls.forEach(function(el, i) {
    var elCenter = el.offsetLeft + el.offsetWidth / 2;
    var dist = Math.abs(sliderCenter - elCenter);
    if (dist < closestDist) {
      closestDist = dist;
      closestIdx = i;
    }
  });
  showFlowStage(closestIdx, container);
}

/* ==================== 意象共现网络 ==================== */
let imageryNetworkInited = false;

function buildImageryVocabulary() {
  var data = getData('诗词词频');
  var imagery = data && data.expanded_analysis && data.expanded_analysis.imagery_system;
  if (!imagery) return [];
  var vocab = [];
  var seen = {};
  var sections = ['natural_imagery', 'object_imagery', 'body_imagery'];
  var sectionNames = { natural_imagery: '自然', object_imagery: '器物', body_imagery: '身体' };
  sections.forEach(function(key) {
    var sec = imagery[key];
    if (!sec || !sec.categories) return;
    sec.categories.forEach(function(cat) {
      var word = cat.image && cat.image.trim();
      if (word && !seen[word]) {
        seen[word] = true;
        vocab.push({
          word: word,
          frequency: cat.frequency || 1,
          category: sectionNames[key] || key,
          symbolism: cat.symbolism || '',
          emotional: cat.emotional_connotation || '',
          examples: cat.examples || [],
        });
      }
    });
  });
  vocab.sort(function(a, b) { return b.frequency - a.frequency; });
  return vocab;
}

function buildCoOccurrenceMatrix(poems, vocab, stageFilterFn) {
  var n = vocab.length;
  if (n === 0) return null;
  var coCount = {};
  var wordCount = {};
  vocab.forEach(function(v) { wordCount[v.word] = 0; });
  for (var i = 0; i < n; i++) {
    coCount[vocab[i].word] = {};
    for (var j = 0; j < n; j++) {
      coCount[vocab[i].word][vocab[j].word] = 0;
    }
  }
  var totalPoems = 0;
  poems.forEach(function(p) {
    if (stageFilterFn && !stageFilterFn(p)) return;
    totalPoems++;
    var text = p.content || '';
    var found = [];
    vocab.forEach(function(v) {
      if (text.indexOf(v.word) !== -1) {
        found.push(v.word);
        wordCount[v.word]++;
      }
    });
    for (var a = 0; a < found.length; a++) {
      for (var b = a + 1; b < found.length; b++) {
        coCount[found[a]][found[b]]++;
        coCount[found[b]][found[a]]++;
      }
    }
  });
  // Jaccard similarity: |A ∩ B| / |A ∪ B|
  var jaccard = {};
  var pmi = {};
  var maxJaccard = 0;
  for (var i = 0; i < n; i++) {
    jaccard[vocab[i].word] = {};
    pmi[vocab[i].word] = {};
    for (var j = i + 1; j < n; j++) {
      var w1 = vocab[i].word, w2 = vocab[j].word;
      var intersect = coCount[w1][w2];
      var union = wordCount[w1] + wordCount[w2] - intersect;
      var jac = union > 0 ? intersect / union : 0;
      jaccard[w1][w2] = jac;
      jaccard[w2][w1] = jac;
      if (jac > maxJaccard) maxJaccard = jac;
      // PMI: log(P(w1,w2) / (P(w1)*P(w2)))
      var pW1 = wordCount[w1] / Math.max(totalPoems, 1);
      var pW2 = wordCount[w2] / Math.max(totalPoems, 1);
      var pBoth = intersect / Math.max(totalPoems, 1);
      var pmiVal = (pBoth > 0 && pW1 > 0 && pW2 > 0) ? Math.log(pBoth / (pW1 * pW2)) / Math.log(2) : 0;
      pmi[w1][w2] = pmiVal;
      pmi[w2][w1] = pmiVal;
    }
    jaccard[vocab[i].word][vocab[i].word] = 0;
    pmi[vocab[i].word][vocab[i].word] = 0;
  }
  return {
    jaccard: jaccard,
    pmi: pmi,
    wordCount: wordCount,
    totalPoems: totalPoems,
    maxJaccard: maxJaccard || 1,
    n: n,
  };
}

function assignImageryCommunities(vocab, matrix) {
  var n = vocab.length;
  if (n === 0) return {};
  var community = {};
  vocab.forEach(function(v) { community[v.word] = v.word; });
  var totalWeight = 0;
  var edgeWeight = {};
  vocab.forEach(function(v) {
    edgeWeight[v.word] = {};
    vocab.forEach(function(u) { edgeWeight[v.word][u.word] = 0; });
  });
  for (var i = 0; i < n; i++) {
    for (var j = i + 1; j < n; j++) {
      var w = matrix.jaccard[vocab[i].word][vocab[j].word] || 0;
      if (w > 0) {
        edgeWeight[vocab[i].word][vocab[j].word] = w;
        edgeWeight[vocab[j].word][vocab[i].word] = w;
        totalWeight += w;
      }
    }
  }
  totalWeight = totalWeight || 1;
  function computeModularity() {
    var mod = 0;
    for (var i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        var w1 = vocab[i].word, w2 = vocab[j].word;
        var A = edgeWeight[w1][w2] || 0;
        var ki = 0, kj = 0;
        vocab.forEach(function(x) { ki += edgeWeight[w1][x.word] || 0; kj += edgeWeight[w2][x.word] || 0; });
        var expected = (ki * kj) / (2 * totalWeight);
        var delta = community[w1] === community[w2] ? 1 : 0;
        mod += (A - expected) * delta;
      }
    }
    return mod / (2 * totalWeight);
  }
  var improved = true;
  var iter = 0;
  while (improved && iter < 15) {
    improved = false;
    iter++;
    var currentMod = computeModularity();
    vocab.forEach(function(v) {
      var bestComm = community[v.word];
      var bestDelta = 0;
      var neighbors = {};
      Object.keys(edgeWeight[v.word]).forEach(function(nb) {
        if (edgeWeight[v.word][nb] > 0) {
          neighbors[community[nb]] = (neighbors[community[nb]] || 0) + edgeWeight[v.word][nb];
        }
      });
      Object.keys(neighbors).forEach(function(c) {
        var old = community[v.word];
        community[v.word] = c;
        var newMod = computeModularity();
        var delta = newMod - currentMod;
        if (delta > bestDelta) { bestDelta = delta; bestComm = c; }
        community[v.word] = old;
      });
      if (bestComm !== community[v.word]) {
        community[v.word] = bestComm;
        improved = true;
      }
    });
  }
  var commIds = {};
  var counter = 0;
  var result = {};
  vocab.forEach(function(v) {
    if (commIds[community[v.word]] === undefined) commIds[community[v.word]] = counter++;
    result[v.word] = commIds[community[v.word]];
  });
  return result;
}

function identifyBridgeNodes(vocab, matrix) {
  var n = vocab.length;
  if (n < 3) return [];
  var adj = {};
  vocab.forEach(function(v) { adj[v.word] = {}; });
  for (var i = 0; i < n; i++) {
    for (var j = i + 1; j < n; j++) {
      var w = matrix.jaccard[vocab[i].word][vocab[j].word] || 0;
      if (w > 0) {
        adj[vocab[i].word][vocab[j].word] = 1;
        adj[vocab[j].word][vocab[i].word] = 1;
      }
    }
  }
  var betweenness = {};
  vocab.forEach(function(v) { betweenness[v.word] = 0; });
  // Brandes BFS for betweenness on unweighted graph
  vocab.forEach(function(s) {
    var stack = [];
    var pred = {}; vocab.forEach(function(t) { pred[t.word] = []; });
    var sigma = {}; vocab.forEach(function(t) { sigma[t.word] = 0; });
    sigma[s.word] = 1;
    var dist = {}; vocab.forEach(function(t) { dist[t.word] = -1; });
    dist[s.word] = 0;
    var queue = [s.word];
    while (queue.length > 0) {
      var v = queue.shift();
      stack.push(v);
      Object.keys(adj[v]).forEach(function(w) {
        if (dist[w] < 0) { dist[w] = dist[v] + 1; queue.push(w); }
        if (dist[w] === dist[v] + 1) { sigma[w] += sigma[v]; pred[w].push(v); }
      });
    }
    var delta = {}; vocab.forEach(function(t) { delta[t.word] = 0; });
    while (stack.length > 0) {
      var w = stack.pop();
      pred[w].forEach(function(v) { delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]); });
      if (w !== s.word) betweenness[w] += delta[w];
    }
  });
  var maxBet = 1;
  Object.keys(betweenness).forEach(function(k) { if (betweenness[k] > maxBet) maxBet = betweenness[k]; });
  var bridges = vocab.map(function(v) {
    return { word: v.word, betweenness: betweenness[v.word] / maxBet, frequency: v.frequency };
  });
  bridges.sort(function(a, b) { return b.betweenness - a.betweenness; });
  return bridges.slice(0, 5); // top 5
}

function renderImageryNetwork(container, vocab, matrix, communities, threshold, bridges) {
  if (!container || typeof d3 === 'undefined' || vocab.length === 0) {
    container.innerHTML = '<div class="im-net-placeholder">数据不足，无法渲染网络</div>';
    return;
  }
  if (!matrix || matrix.n < 2) {
    container.innerHTML = '<div class="im-net-placeholder">共现数据不足</div>';
    return;
  }

  var communityColors = ['#8B2635', '#2F4F4F', '#B8860B', '#6B4C3B', '#4A6B6B', '#8B5A2B', '#5D4037', '#3E5A5A'];
  var bridgeWords = {};
  bridges.forEach(function(b) { bridgeWords[b.word] = true; });

  // Build D3 data
  var nodeMap = {};
  var nodes = [];
  vocab.forEach(function(v) {
    var cid = communities[v.word] !== undefined ? communities[v.word] : 0;
    nodeMap[v.word] = nodes.length;
    nodes.push({
      id: v.word,
      name: v.word,
      frequency: v.frequency,
      category: v.category,
      community: cid,
      isBridge: !!bridgeWords[v.word],
    });
  });

  var maxFreq = 1;
  nodes.forEach(function(n) { if (n.frequency > maxFreq) maxFreq = n.frequency; });

  var links = [];
  for (var i = 0; i < vocab.length; i++) {
    for (var j = i + 1; j < vocab.length; j++) {
      var w1 = vocab[i].word, w2 = vocab[j].word;
      var jac = matrix.jaccard[w1][w2] || 0;
      if (jac >= threshold) {
        links.push({
          source: w1,
          target: w2,
          weight: jac,
          pmi: matrix.pmi[w1][w2] || 0,
        });
      }
    }
  }

  var width = container.offsetWidth || 700;
  var height = container.offsetHeight || 450;
  container.innerHTML = '<div class="im-net-tooltip"></div>';

  var svg = d3.select(container).append('svg').attr('width', width).attr('height', height);
  var tooltip = container.querySelector('.im-net-tooltip');
  var g = svg.append('g');

  var zoom = d3.zoom().scaleExtent([0.3, 3]).on('zoom', function(event) { g.attr('transform', event.transform); });
  svg.call(zoom);

  var simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(function(d) { return d.id; }).distance(80).strength(function(d) { return d.weight * 3; }))
    .force('charge', d3.forceManyBody().strength(-120))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide(function(d) { return 10 + (d.frequency / maxFreq) * 20; }));

  var link = g.append('g').selectAll('line')
    .data(links).join('line')
    .attr('stroke', '#B8860B')
    .attr('stroke-width', function(d) { return 0.3 + d.weight * 3; })
    .attr('opacity', 0.35);

  var node = g.append('g').selectAll('g')
    .data(nodes).join('g')
    .call(d3.drag()
      .on('start', function(event, d) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on('drag', function(event, d) { d.fx = event.x; d.fy = event.y; })
      .on('end', function(event, d) {
        if (!event.active) simulation.alphaTarget(0);
        setTimeout(function() { d.fx = null; d.fy = null; }, 200);
      }));

  node.append('circle')
    .attr('r', function(d) { return 5 + (d.frequency / maxFreq) * 16; })
    .attr('fill', function(d) { return communityColors[d.community % communityColors.length] || '#999'; })
    .attr('stroke', function(d) { return d.isBridge ? '#B8860B' : '#fff'; })
    .attr('stroke-width', function(d) { return d.isBridge ? 3 : 1.5; })
    .attr('opacity', 0.85);

  node.append('text')
    .text(function(d) { return d.name; })
    .attr('class', 'im-node-label')
    .attr('dy', function(d) { return 6 + (d.frequency / maxFreq) * 16 + 12; })
    .attr('fill', function(d) { return d.isBridge ? '#8B2635' : '#4A4A4A'; })
    .style('font-weight', function(d) { return d.isBridge ? 'bold' : 'normal'; });

  node.on('mouseenter', function(event, d) {
    var sel = d3.select(this);
    sel.select('circle').transition().duration(200).attr('opacity', 1);
    var connected = new Set(); connected.add(d.id);
    link.attr('opacity', function(l) {
      if (l.source.id === d.id || l.target.id === d.id) {
        connected.add(l.source.id); connected.add(l.target.id);
        return 0.7;
      }
      return 0.04;
    }).attr('stroke', function(l) {
      if (l.source.id === d.id || l.target.id === d.id) return communityColors[d.community % communityColors.length];
      return '#B8860B';
    });
    node.attr('opacity', function(n) { return connected.has(n.id) ? 1 : 0.15; });
    sel.select('text').attr('class', 'im-node-label highlight');
    tooltip.innerHTML = '<div class="tt-imagery">' + d.name + '</div>' +
      '<div class="tt-detail">频次：' + d.frequency + ' ｜ 类别：' + d.category +
      (d.isBridge ? ' ｜ ★核心桥梁' : '') + '</div>';
    tooltip.classList.add('show');
  });

  node.on('mousemove', function(event) {
    var rect = container.getBoundingClientRect();
    tooltip.style.left = (event.clientX - rect.left + 12) + 'px';
    tooltip.style.top = (event.clientY - rect.top - 12) + 'px';
  });

  node.on('mouseleave', function() {
    link.attr('opacity', 0.35).attr('stroke', '#B8860B');
    node.attr('opacity', 0.85);
    this.querySelector('text') && d3.select(this).select('text').attr('class', 'im-node-label');
    tooltip.classList.remove('show');
  });

  simulation.on('tick', function() {
    link.attr('x1', function(d) { return d.source.x; }).attr('y1', function(d) { return d.source.y; })
        .attr('x2', function(d) { return d.target.x; }).attr('y2', function(d) { return d.target.y; });
    node.attr('transform', function(d) { return 'translate(' + d.x + ',' + d.y + ')'; });
  });

  // Auto zoom to fit
  var initialTransform = d3.zoomIdentity.translate(40, 20).scale(0.7);
  svg.transition().duration(400).call(zoom.transform, initialTransform);
}

function initImageryNetworkView() {
  var container = document.getElementById('im-network-container');
  if (!container) return;
  var vocab = buildImageryVocabulary();
  if (vocab.length === 0) {
    container.innerHTML = '<div class="im-net-placeholder">无意象数据可用</div>';
    return;
  }
  var poems = getPoems();
  var allPoems = poems || [];

  // Stage mapping
  var stageNames = ['全部阶段', '初遇期(1-10)', '热恋期(11-40)', '分离期(41-73)', '重逢期(74-123)', '危机期(124-163)', '殉情期(164-206)'];
  var stageRanges = [
    null,
    [0, 9], [10, 39], [40, 72], [73, 122], [123, 162], [163, 205],
  ];

  function getStageFilter(stageIdx) {
    if (stageIdx === 0) return null;
    var range = stageRanges[stageIdx];
    if (!range) return null;
    return function(p) {
      var start = p.paragraph_start !== undefined ? p.paragraph_start : 0;
      var end = p.paragraph_end !== undefined ? p.paragraph_end : start;
      return start >= range[0] && end <= range[1];
    };
  }

  function stageName(stageIdx) {
    return stageNames[stageIdx] || '全部阶段';
  }

  function rebuild(thresholdVal, stageIdx) {
    var stageFilter = getStageFilter(stageIdx);
    var matrix = buildCoOccurrenceMatrix(allPoems, vocab, stageFilter);
    if (!matrix || matrix.n < 2) {
      container.innerHTML = '<div class="im-net-placeholder">该阶段共现数据不足</div>';
      return;
    }
    var communities = assignImageryCommunities(vocab, matrix);
    var bridges = identifyBridgeNodes(vocab, matrix);
    renderImageryNetwork(container, vocab, matrix, communities, thresholdVal, bridges);

    // Update legend
    var legendEl = document.getElementById('im-legend');
    if (legendEl) {
      var communityColors = ['#8B2635', '#2F4F4F', '#B8860B', '#6B4C3B', '#4A6B6B', '#8B5A2B', '#5D4037', '#3E5A5A'];
      var commNames = {};
      vocab.forEach(function(v) {
        var cid = communities[v.word];
        var label = commNames[cid];
        if (!label) {
          var cats = vocab.filter(function(x) { return communities[x.word] === cid; }).map(function(x) { return x.category; });
          var uniq = [];
          cats.forEach(function(c) { if (uniq.indexOf(c) === -1) uniq.push(c); });
          commNames[cid] = uniq.join('/') || '群组' + (cid + 1);
        }
      });
      var html = '';
      Object.keys(commNames).forEach(function(cid) {
        var color = communityColors[parseInt(cid) % communityColors.length];
        html += '<span class="im-legend-item"><span class="im-legend-dot" style="background:' + color + '"></span>' + commNames[cid] + '</span>';
      });
      legendEl.innerHTML = html;
    }

    // Update insights
    var insightsBody = document.getElementById('im-insights-body');
    if (insightsBody) {
      var stageStr = stageName(stageIdx);
      var html = '<div class="im-insight-item"><span class="im-insight-label">分析阶段：</span>' + stageStr + '（' + matrix.totalPoems + '首诗词）</div>';

      // Community statistics
      var commCounts = {};
      vocab.forEach(function(v) {
        var cid = communities[v.word];
        commCounts[cid] = (commCounts[cid] || 0) + 1;
      });
      html += '<div class="im-insight-item"><span class="im-insight-label">意象群落：</span>' +
        Object.keys(commCounts).length + ' 个 · ' +
        Object.keys(commCounts).map(function(cid) {
          var color = communityColors[parseInt(cid) % communityColors.length];
          return '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + color + ';margin:0 2px;"></span> ' + commCounts[cid] + ' 词';
        }).join(' · ') + '</div>';

      // Bridge nodes
      html += '<div class="im-insight-item"><span class="im-insight-label">核心意象桥：</span>';
      bridges.slice(0, 3).forEach(function(b, i) {
        html += '<span class="im-bridge-tag">' + b.word + '</span>';
        if (i < 2 && i < bridges.length - 1) html += ' → ';
      });
      html += ' — 连接多个意象群落的关键节点</div>';

      insightsBody.innerHTML = html;
    }
  }

  // Threshold slider
  var thresholdSlider = document.getElementById('im-threshold');
  var thresholdVal = document.getElementById('im-threshold-val');
  var stageSlider = document.getElementById('im-stage-slider');
  var stageLabel = document.getElementById('im-stage-label');

  function updateView() {
    var t = parseFloat(thresholdSlider.value);
    var s = parseInt(stageSlider.value);
    if (thresholdVal) thresholdVal.textContent = t.toFixed(2);
    if (stageLabel) stageLabel.textContent = stageName(s);
    rebuild(t, s);
  }

  // Remove old listeners to avoid duplicates
  if (thresholdSlider._imListener) thresholdSlider.removeEventListener('input', thresholdSlider._imListener);
  if (stageSlider._imListener) stageSlider.removeEventListener('input', stageSlider._imListener);

  thresholdSlider._imListener = updateView;
  stageSlider._imListener = updateView;
  thresholdSlider.addEventListener('input', updateView);
  stageSlider.addEventListener('input', updateView);

  // Initial render
  updateView();
}

/* ==================== 研究发现模块 ==================== */
let findingsModuleInited = false;

function initFindingsModule() {
  if (findingsModuleInited) return;
  try {
    renderFindingsCards();
    findingsModuleInited = true;
  } catch (e) {
    console.error('[研究发现] 初始化失败:', e);
  }
}

function renderFindingsCards() {
  var chars = getCharacters();
  var poems = getPoems();
  var events = getData('事件因果图谱');
  var emotion = getData('情感心理分析');
  var structure = getData('文本结构分析');
  var comparison = getData('人物诗词对比分析');

  var charCount = chars ? chars.length : '—';
  var poemCount = poems ? poems.length : '—';
  var poemSC = '—', poemWJ = '—';
  if (comparison && comparison.comparison_summary) {
    poemSC = comparison.comparison_summary["jhj-01"].total;
    poemWJ = comparison.comparison_summary["jhj-02"].total;
  }
  var eventCount = '—';
  if (events && events.events) eventCount = events.events.length;
  else if (events && events.chains) {
    var total = 0;
    events.chains.forEach(function(c) { if (c.events) total += c.events.length; });
    eventCount = total;
  }

  var emotionTone = '由喜转悲，悲剧底色';
  if (emotion && emotion.overall_trajectory) {
    var traj = emotion.overall_trajectory;
    emotionTone = traj.main_tone || traj.description || emotionTone;
  }

  var coreImagery = '鸳鸯、红笺、并蒂莲';
  if (comparison && comparison.imagery_comparison) {
    var sc = comparison.imagery_comparison["jhj-01_imagery"];
    var wj = comparison.imagery_comparison["jhj-02_imagery"];
    if (sc && wj) {
      var all = [];
      sc.slice(0, 3).forEach(function(i) { all.push(i.image); });
      wj.slice(0, 2).forEach(function(i) { if (!all.includes(i.image)) all.push(i.image); });
      if (all.length > 0) coreImagery = all.join('、');
    }
  }

  var structType = '线性叙事，三段式结构';
  if (structure && structure.narrative_structure) {
    structType = structure.narrative_structure.type || structure.narrative_structure.description || structType;
  }

  var cards = [
    { key: 'characters', stat: charCount, label: '登场人物', detail: '含核心人物与配角' },
    { key: 'poems', stat: poemCount, label: '诗词总数', detail: '申纯 ' + poemSC + ' 首 · 娇娘 ' + poemWJ + ' 首' },
    { key: 'events', stat: eventCount, label: '关键事件', detail: '主线支线合计' },
    { key: 'emotion', stat: '', label: '情感基调', detail: emotionTone },
    { key: 'imagery', stat: '', label: '核心意象', detail: coreImagery },
    { key: 'structure', stat: '', label: '叙事结构', detail: structType }
  ];

  var html = '<div class="findings-grid">';
  cards.forEach(function(c) {
    html += '<div class="finding-card" data-key="' + c.key + '">' +
      '<div class="finding-stat">' + c.stat + '</div>' +
      '<div class="finding-label">' + c.label + '</div>' +
      '<div class="finding-detail">' + c.detail + '</div>' +
      '</div>';
  });
  html += '</div>';

  var container = document.getElementById('findings-container');
  if (container) container.innerHTML = html;
}

/* ==================== 颜色与情感关联分析 ==================== */
var ceColorLexicon = {
  '红色系': ['红', '朱', '丹', '赤', '绛', '血', '胭脂', '绯', '彤'],
  '青色系': ['青', '碧', '翠', '绿', '苍', '蓝', '黛', '葱'],
  '黄色系': ['黄', '金', '橙', '蜡'],
  '白色系': ['白', '素', '雪', '皓', '银', '玉', '霜', '粉'],
  '黑色系': ['黑', '玄', '墨', '乌', '暗', '昏'],
  '灰色系': ['灰', '苍茫', '朦胧', '黯'],
  '紫色系': ['紫'],
  '粉色系': ['粉', '桃'],
};
var ceColorOrder = ['红色系', '青色系', '黄色系', '白色系', '黑色系', '灰色系', '紫色系', '粉色系'];
var ceColorMap = { '红色系':'#C04040', '青色系':'#2C3E50', '黄色系':'#B8860B', '白色系':'#E8DCC4', '黑色系':'#3E2723', '灰色系':'#999', '紫色系':'#9B59B6', '粉色系':'#E8A0BF' };
var ceEmotionTypes = ['开心', '平淡', '难过'];
var ceEmotionColors = { '开心':'#B8860B', '平淡':'#2F4F4F', '难过':'#8B2635' };

function buildColorLexicon() {
  return ceColorLexicon;
}

function annotateParagraphs(paragraphs) {
  var result = [];
  paragraphs.forEach(function(p, idx) {
    var text = p.text || '';
    var colors = {};
    var total = 0;
    ceColorOrder.forEach(function(family) {
      var count = 0;
      ceColorLexicon[family].forEach(function(word) {
        var regex = new RegExp(word, 'g');
        var matches = text.match(regex);
        if (matches) count += matches.length;
      });
      if (count > 0) {
        colors[family] = count;
        total += count;
      }
    });
    result.push({
      paragraphIndex: idx,
      text: text,
      colors: colors,
      totalColorWords: total,
      hasColor: total > 0,
    });
  });
  return result;
}

function matchEmotionUnits(annotated, emotionUnits) {
  var emotionByPara = {};
  emotionUnits.forEach(function(u) {
    var rangeStr = u.段落范围 || '';
    var parts = rangeStr.split('-');
    var start = parseInt(parts[0]) || 0;
    var end = parseInt(parts[1]) || 0;
    if (end === 0) end = start;
    for (var pi = start; pi <= end; pi++) {
      emotionByPara[pi] = {
        emotionValue: u.情感值 || 0,
        emotionType: u.情感基调 || '平淡',
        happyCount: u.开心词数 || 0,
        sadCount: u.难过词数 || 0,
      };
    }
  });

  annotated.forEach(function(a) {
    var emo = emotionByPara[a.paragraphIndex];
    if (emo) {
      a.emotionValue = emo.emotionValue;
      a.emotionType = emo.emotionType;
      a.happyCount = emo.happyCount;
      a.sadCount = emo.sadCount;
    } else {
      a.emotionValue = 0;
      a.emotionType = '平淡';
      a.happyCount = 0;
      a.sadCount = 0;
    }
  });
  return annotated;
}

function computeColorEmotionMatrix(annotated) {
  var matrix = {};
  var colorTotals = {};
  ceColorOrder.forEach(function(f) { matrix[f] = {}; colorTotals[f] = 0; ceEmotionTypes.forEach(function(e) { matrix[f][e] = 0; }); });
  var emotionTotals = {};
  ceEmotionTypes.forEach(function(e) { emotionTotals[e] = 0; });

  annotated.forEach(function(a) {
    if (!a.hasColor) return;
    ceColorOrder.forEach(function(f) {
      if (a.colors[f]) {
        matrix[f][a.emotionType] += a.colors[f];
        colorTotals[f] += a.colors[f];
        emotionTotals[a.emotionType] += a.colors[f];
      }
    });
  });

  // Normalize to Jaccard-like: for each color family, percentage across emotion types
  var normalized = {};
  ceColorOrder.forEach(function(f) {
    normalized[f] = {};
    var total = colorTotals[f] || 1;
    ceEmotionTypes.forEach(function(e) {
      normalized[f][e] = matrix[f][e] / total;
    });
  });
  return { raw: matrix, normalized: normalized, colorTotals: colorTotals, emotionTotals: emotionTotals };
}

function computeTimeline(annotated, windowSize) {
  windowSize = windowSize || 20;
  var n = annotated.length;
  if (n === 0) return [];
  var result = [];
  var step = Math.max(1, Math.floor(windowSize / 2));
  for (var start = 0; start < n; start += step) {
    var end = Math.min(start + windowSize, n);
    var slice = annotated.slice(start, end);
    var colorCounts = {};
    ceColorOrder.forEach(function(f) { colorCounts[f] = 0; });
    var totalEmotion = 0, count = 0, totalColorInSlice = 0;
    slice.forEach(function(a) {
      if (a.hasColor) {
        ceColorOrder.forEach(function(f) {
          if (a.colors[f]) { colorCounts[f] += a.colors[f]; totalColorInSlice += a.colors[f]; }
        });
        totalEmotion += a.emotionValue;
        count++;
      }
    });
    var avgEmotion = count > 0 ? totalEmotion / count : 0;
    // Normalize color counts to percentages
    var normalized = {};
    ceColorOrder.forEach(function(f) {
      normalized[f] = totalColorInSlice > 0 ? colorCounts[f] / totalColorInSlice : 0;
    });
    result.push({
      paraStart: start,
      paraEnd: end - 1,
      midPara: Math.floor((start + end) / 2),
      colors: normalized,
      colorCounts: colorCounts,
      totalColorWords: totalColorInSlice,
      avgEmotion: avgEmotion,
      segmentParas: slice.length,
    });
  }
  return result;
}

function generateColorInsights(matrix, timeline, annotated) {
  var insights = [];

  // Insight 1: Red decline in tragic phase
  var firstHalf = timeline.slice(0, Math.floor(timeline.length / 2));
  var secondHalf = timeline.slice(Math.floor(timeline.length / 2));
  var redFirst = 0, redSecond = 0, grayFirst = 0, graySecond = 0;
  var totalFirst = 0, totalSecond = 0;
  firstHalf.forEach(function(t) { redFirst += t.colorCounts['红色系'] || 0; grayFirst += t.colorCounts['灰色系'] || 0; totalFirst += t.totalColorWords || 1; });
  secondHalf.forEach(function(t) { redSecond += t.colorCounts['红色系'] || 0; graySecond += t.colorCounts['灰色系'] || 0; totalSecond += t.totalColorWords || 1; });
  var redPctFirst = totalFirst > 0 ? (redFirst / totalFirst * 100) : 0;
  var redPctSecond = totalSecond > 0 ? (redSecond / totalSecond * 100) : 0;
  var grayPctFirst = totalFirst > 0 ? (grayFirst / totalFirst * 100) : 0;
  var grayPctSecond = totalSecond > 0 ? (graySecond / totalSecond * 100) : 0;
  var redDiff = ((redPctSecond - redPctFirst) / (redPctFirst || 1) * 100).toFixed(0);
  var grayDiff = ((grayPctSecond - grayPctFirst) / (grayPctFirst || 1) * 100).toFixed(0);
  insights.push({
    stat: (redPctFirst > 0 ? Math.abs(redDiff) : '—') + '%',
    label: '红色系占比变化',
    body: '故事前半段红色系占 <span class="ce-insight-tag">' + redPctFirst.toFixed(0) + '%</span>，后半段占 <span class="ce-insight-tag">' + redPctSecond.toFixed(0) + '%</span>' +
      (redDiff < 0 ? '，下降 <strong>' + Math.abs(redDiff) + '%</strong>' : '，上升 <strong>' + redDiff + '%</strong>') +
      '。灰色系占比从 <span class="ce-insight-tag">' + grayPctFirst.toFixed(1) + '%</span> 升至 <span class="ce-insight-tag">' + grayPctSecond.toFixed(1) + '%</span>。',
  });

  // Insight 2: Red-happy vs Blue-sad correlation
  var redHappy = matrix.normalized['红色系']['开心'] || 0;
  var redSad = matrix.normalized['红色系']['难过'] || 0;
  var blueHappy = matrix.normalized['青色系']['开心'] || 0;
  var blueSad = matrix.normalized['青色系']['难过'] || 0;
  var ratioRed = redHappy > 0 ? (redSad / redHappy).toFixed(1) : '—';
  var ratioBlue = blueHappy > 0 ? (blueSad / blueHappy).toFixed(1) : '—';
  insights.push({
    stat: redHappy > redSad ? '暖>冷' : '冷>暖',
    label: '暖/冷色情感极性',
    body: '红色系在开心场景中占比 <span class="ce-insight-tag">' + (redHappy * 100).toFixed(0) + '%</span>，难过场景 <span class="ce-insight-tag">' + (redSad * 100).toFixed(0) + '%</span>（悲/喜比 ' + ratioRed + '）。' +
      '青色系在开心场景占 <span class="ce-insight-tag">' + (blueHappy * 100).toFixed(0) + '%</span>，难过场景 <span class="ce-insight-tag">' + (blueSad * 100).toFixed(0) + '%</span>（悲/喜比 ' + ratioBlue + '）。',
  });

  // Insight 3: Emotion-color correlation extremum
  var maxColorFamily = '', maxEmotion = '';
  var maxVal = 0;
  ceColorOrder.forEach(function(f) {
    ceEmotionTypes.forEach(function(e) {
      var v = matrix.normalized[f][e];
      if (v > maxVal) { maxVal = v; maxColorFamily = f; maxEmotion = e; }
    });
  });
  insights.push({
    stat: maxColorFamily,
    label: '最强关联对',
    body: '颜色系「<span class="ce-insight-tag">' + maxColorFamily + '</span>」与情感「<span class="ce-insight-tag">' + maxEmotion + '</span>」关联最强（' + (maxVal * 100).toFixed(0) + '% 分布占比），反映该色系在特定情感场景中的集中使用。',
  });

  // Insight 4: Warm/cold ratio change
  var warmFamilies = ['红色系', '黄色系', '粉色系'];
  var coldFamilies = ['青色系', '黑色系', '灰色系'];
  var warmFirst = 0, coldFirst = 0, warmSecond = 0, coldSecond = 0;
  var tFirst = 0, tSecond = 0;
  firstHalf.forEach(function(t) {
    warmFamilies.forEach(function(f) { warmFirst += t.colorCounts[f] || 0; });
    coldFamilies.forEach(function(f) { coldFirst += t.colorCounts[f] || 0; });
    tFirst += t.totalColorWords || 1;
  });
  secondHalf.forEach(function(t) {
    warmFamilies.forEach(function(f) { warmSecond += t.colorCounts[f] || 0; });
    coldFamilies.forEach(function(f) { coldSecond += t.colorCounts[f] || 0; });
    tSecond += t.totalColorWords || 1;
  });
  var warmPctFirst = tFirst > 0 ? (warmFirst / tFirst * 100) : 0;
  var warmPctSecond = tSecond > 0 ? (warmSecond / tSecond * 100) : 0;
  var coldPctFirst = tFirst > 0 ? (coldFirst / tFirst * 100) : 0;
  var coldPctSecond = tSecond > 0 ? (coldSecond / tSecond * 100) : 0;
  insights.push({
    stat: (warmPctFirst - warmPctSecond).toFixed(0) + '%',
    label: '暖色占比变化',
    body: '暖色系（红/黄/粉）占比较前半段 <span class="ce-insight-tag">' + warmPctFirst.toFixed(0) + '%</span> → 后半段 <span class="ce-insight-tag">' + warmPctSecond.toFixed(0) + '%</span>；冷色系（青/黑/灰）占比 ' + coldPctFirst.toFixed(0) + '% → ' + coldPctSecond.toFixed(0) + '%。叙事基调随暖色衰减而转向悲凉。',
  });

  return insights;
}

function renderTimelineChart(container, timeline) {
  if (!container || typeof d3 === 'undefined' || timeline.length === 0) {
    if (container) container.innerHTML = '<div class="ce-placeholder" style="text-align:center;padding:60px 20px;color:var(--text-brown);opacity:0.5;">数据不足</div>';
    return;
  }
  var width = container.offsetWidth || 700;
  var height = container.offsetHeight || 360;
  container.innerHTML = '<div class="ce-tooltip"></div>';

  var margin = { top: 30, right: 60, bottom: 40, left: 50 };
  var innerW = width - margin.left - margin.right;
  var innerH = height - margin.top - margin.bottom;

  var svg = d3.select(container).append('svg').attr('width', width).attr('height', height);
  var tooltip = container.querySelector('.ce-tooltip');
  var g = svg.append('g').attr('transform', 'translate(' + margin.left + ',' + margin.top + ')');

  var families = ceColorOrder.filter(function(f) {
    return timeline.some(function(t) { return (t.colors[f] || 0) > 0; });
  });
  if (families.length === 0) families = ceColorOrder.slice(0, 4);

  // Stack the data
  var stackData = timeline.map(function(t) {
    var d = { para: t.midPara, avgEmotion: t.avgEmotion };
    families.forEach(function(f) { d[f] = t.colors[f] || 0; });
    return d;
  });

  var stack = d3.stack().keys(families);
  var series = stack(stackData);

  var xScale = d3.scaleLinear().domain([0, timeline.length - 1]).range([0, innerW]);
  var yScale = d3.scaleLinear().domain([0, 1]).range([innerH, 0]);

  var area = d3.area()
    .x(function(d, i) { return xScale(i); })
    .y0(function(d) { return yScale(d[0]); })
    .y1(function(d) { return yScale(d[1]); })
    .curve(d3.curveMonotoneX);

  // Stacked areas
  families.forEach(function(f, i) {
    g.append('path')
      .datum(series[i])
      .attr('d', area)
      .attr('fill', ceColorMap[f] || '#999')
      .attr('opacity', 0.6)
      .attr('stroke', 'none');
  });

  // Emotion curve overlay
  var emotionLine = d3.line()
    .x(function(d, i) { return xScale(i); })
    .y(function(d) { return yScale((d.avgEmotion + 2) / 4); }) // Normalize emotion to 0-1
    .curve(d3.curveMonotoneX);

  g.append('path')
    .datum(timeline)
    .attr('d', emotionLine)
    .attr('fill', 'none')
    .attr('stroke', '#3E2723')
    .attr('stroke-width', 2)
    .attr('stroke-dasharray', '4,3')
    .attr('opacity', 0.7);

  // X axis
  var xAxis = d3.axisBottom(xScale).tickValues(
    d3.range(0, timeline.length, Math.max(1, Math.floor(timeline.length / 8)))
  ).tickFormat(function(d) {
    return '第' + (timeline[d] ? timeline[d].paraStart * 5 + 1 : '') + '段';
  });
  g.append('g').attr('transform', 'translate(0,' + innerH + ')').call(xAxis)
    .selectAll('text').attr('class', 'ce-axis-label').attr('transform', 'rotate(-30)').style('text-anchor', 'end');

  // Y axis
  var yAxis = d3.axisLeft(yScale).ticks(5).tickFormat(function(d) { return (d * 100).toFixed(0) + '%'; });
  g.append('g').call(yAxis).selectAll('text').attr('class', 'ce-axis-label');

  // Y axis label
  g.append('text').attr('class', 'ce-axis-title')
    .attr('x', -30).attr('y', 10).attr('transform', 'rotate(-90)').attr('text-anchor', 'end')
    .text('颜色占比');

  // Hover interaction
  var hoverLine = g.append('line')
    .attr('y1', 0).attr('y2', innerH)
    .attr('stroke', '#999').attr('stroke-width', 1).attr('opacity', 0);

  var hoverDot = g.append('circle').attr('r', 4).attr('fill', '#3E2723').attr('opacity', 0);

  // Overlay rect for mouse tracking
  g.append('rect')
    .attr('width', innerW).attr('height', innerH)
    .attr('fill', 'none').attr('pointer-events', 'all')
    .on('mousemove', function(event) {
      var mx = d3.pointer(event)[0];
      var idx = Math.round(xScale.invert(mx));
      idx = Math.max(0, Math.min(timeline.length - 1, idx));
      var d = timeline[idx];
      if (!d) return;
      var xPos = xScale(idx);
      hoverLine.attr('x1', xPos).attr('x2', xPos).attr('opacity', 0.4);
      var emoNorm = (d.avgEmotion + 2) / 4;
      hoverDot.attr('cx', xPos).attr('cy', yScale(emoNorm)).attr('opacity', 1);

      var html = '<div style="font-size:0.85em;font-weight:500;color:var(--text-dark);margin-bottom:4px;">第' + (d.paraStart * 5 + 1) + '~' + (d.paraEnd * 5 + 1) + '段</div>';
      families.forEach(function(f) {
        if ((d.colors[f] || 0) > 0.01) {
          html += '<div><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + ceColorMap[f] + ';margin-right:4px;"></span>' + f + ' ' + ((d.colors[f] || 0) * 100).toFixed(1) + '%</div>';
        }
      });
      html += '<div style="margin-top:3px;border-top:1px solid rgba(0,0,0,0.06);padding-top:3px;">情感值: ' + d.avgEmotion.toFixed(2) + '</div>';
      tooltip.innerHTML = html;
      tooltip.classList.add('show');
      var rect = container.getBoundingClientRect();
      tooltip.style.left = Math.min(xPos + margin.left + 10, width - 180) + 'px';
      tooltip.style.top = '10px';
    })
    .on('mouseleave', function() {
      hoverLine.attr('opacity', 0);
      hoverDot.attr('opacity', 0);
      tooltip.classList.remove('show');
    });

  // Y = 0 baseline
  g.append('line').attr('x1', 0).attr('x2', innerW).attr('y1', innerH).attr('y2', innerH)
    .attr('stroke', 'var(--red-border)').attr('stroke-width', 1);

  // Legend
  var legendEl = document.getElementById('ce-timeline-legend');
  if (legendEl) {
    var legendHtml = '<span class="ce-legend-item"><span style="display:inline-block;width:20px;height:2px;background:#3E2723;margin-right:4px;"></span>情感曲线</span>';
    families.forEach(function(f) {
      legendHtml += '<span class="ce-legend-item"><span class="ce-legend-swatch" style="background:' + (ceColorMap[f] || '#999') + ';opacity:0.6;"></span>' + f + '</span>';
    });
    legendEl.innerHTML = legendHtml;
  }
}

function renderHeatmap(container, matrix) {
  if (!container || typeof d3 === 'undefined') {
    if (container) container.innerHTML = '<div class="ce-placeholder" style="text-align:center;padding:60px 20px;color:var(--text-brown);opacity:0.5;">数据不足</div>';
    return;
  }
  var families = ceColorOrder.filter(function(f) { return (matrix.colorTotals[f] || 0) > 0; });
  if (families.length === 0) families = ceColorOrder.slice(0, 4);
  var emotions = ceEmotionTypes;

  var width = container.offsetWidth || 700;
  var height = container.offsetHeight || 360;
  container.innerHTML = '<div class="ce-tooltip"></div>';

  var margin = { top: 60, right: 20, bottom: 40, left: 70 };
  var innerW = width - margin.left - margin.right;
  var innerH = height - margin.top - margin.bottom;

  var cellW = innerW / emotions.length;
  var cellH = innerH / families.length;

  var svg = d3.select(container).append('svg').attr('width', width).attr('height', height);
  var tooltip = container.querySelector('.ce-tooltip');
  var g = svg.append('g').attr('transform', 'translate(' + margin.left + ',' + margin.top + ')');

  var maxVal = 0;
  families.forEach(function(f) { emotions.forEach(function(e) { var v = matrix.normalized[f][e]; if (v > maxVal) maxVal = v; }); });
  maxVal = maxVal || 1;

  var colorScale = d3.scaleSequential(d3.interpolateReds).domain([0, maxVal]);

  // Cells
  families.forEach(function(f, fi) {
    emotions.forEach(function(e, ei) {
      var val = matrix.normalized[f][e] || 0;
      g.append('rect')
        .attr('x', ei * cellW).attr('y', fi * cellH)
        .attr('width', cellW - 2).attr('height', cellH - 2)
        .attr('fill', colorScale(val))
        .attr('stroke', '#fff').attr('stroke-width', 1)
        .attr('class', 'ce-heatmap-cell')
        .attr('data-family', f).attr('data-emotion', e)
        .on('mouseenter', function(event) {
          d3.select(this).attr('stroke', '#3E2723').attr('stroke-width', 2);
          tooltip.innerHTML = '<strong>' + f + '</strong> × ' + e + '<br>占比: ' + (val * 100).toFixed(1) + '%<br>频次: ' + (matrix.raw[f][e] || 0) + ' 次';
          tooltip.classList.add('show');
          var rect = container.getBoundingClientRect();
          tooltip.style.left = (event.clientX - rect.left + 12) + 'px';
          tooltip.style.top = (event.clientY - rect.top - 10) + 'px';
        })
        .on('mousemove', function(event) {
          var rect = container.getBoundingClientRect();
          tooltip.style.left = (event.clientX - rect.left + 12) + 'px';
          tooltip.style.top = (event.clientY - rect.top - 10) + 'px';
        })
        .on('mouseleave', function() {
          d3.select(this).attr('stroke', '#fff').attr('stroke-width', 1);
          tooltip.classList.remove('show');
        })
        .on('click', function() {
          showColorExamples(f, null);
        });
    });
  });

  // Emotion column labels
  emotions.forEach(function(e, ei) {
    g.append('text').attr('class', 'ce-axis-title')
      .attr('x', ei * cellW + cellW / 2).attr('y', -10)
      .attr('text-anchor', 'middle').text(e);
  });

  // Color family row labels
  families.forEach(function(f, fi) {
    g.append('text').attr('class', 'ce-axis-title')
      .attr('x', -8).attr('y', fi * cellH + cellH / 2 + 4)
      .attr('text-anchor', 'end')
      .style('cursor', 'pointer')
      .text(f)
      .on('click', function() { showColorExamples(f, null); });
  });

  // Click hint
  g.append('text').attr('class', 'ce-axis-label')
    .attr('x', innerW / 2).attr('y', innerH + 25)
    .attr('text-anchor', 'middle')
    .style('fill', '#999').style('font-size', '9px')
    .text('点击行/格查看原文例句');
}

function showColorExamples(family, annotated) {
  var paragraphs = getData('全文本') && getData('全文本').paragraphs || [];
  var matched = [];
  var lexicon = ceColorLexicon[family] || [];

  paragraphs.forEach(function(p, idx) {
    var text = p.text || '';
    var foundWords = [];
    lexicon.forEach(function(word) {
      if (text.indexOf(word) !== -1) foundWords.push(word);
    });
    if (foundWords.length > 0) {
      matched.push({ index: idx, text: text, words: foundWords });
    }
  });

  var overlay = document.getElementById('ce-example-overlay');
  var body = document.getElementById('ce-example-body');
  if (!overlay || !body) return;

  if (matched.length === 0) {
    body.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-brown);">未找到 "' + family + '" 相关例句</div>';
    overlay.classList.add('show');
    return;
  }

  // Get emotion mapping for these paragraphs
  var emotionData = getData('情感心理分析');
  var units = (emotionData && emotionData.情感曲线 && emotionData.情感曲线.分析单元) || [];
  var emoByPara = {};
  units.forEach(function(u) {
    var parts = (u.段落范围 || '').split('-');
    var s = parseInt(parts[0]) || 0, e = parseInt(parts[1]) || s;
    for (var pi = s; pi <= e; pi++) emoByPara[pi] = u.情感基调 || '平淡';
  });

  var html = '<div style="font-family:var(--font-sub);font-size:1em;color:var(--text-dark);margin-bottom:12px;letter-spacing:2px;">' + family + ' — 原文例句</div>';
  matched.slice(0, 15).forEach(function(m) {
    var emo = emoByPara[m.index] || '平淡';
    var emoClass = emo === '开心' ? 'positive' : (emo === '难过' ? 'negative' : 'neutral');
    var snippet = m.text.length > 120 ? m.text.slice(0, 120) + '…' : m.text;
    // Highlight color words
    m.words.forEach(function(w) {
      snippet = snippet.split(w).join('<strong style="color:var(--red-letter);">' + w + '</strong>');
    });
    html += '<div class="ce-example-item">' +
      '<span class="ce-example-emotion ' + emoClass + '">' + emo + '</span>' +
      '<span style="font-size:0.78em;color:var(--text-brown);margin-right:6px;">第' + (m.index + 1) + '段</span>' +
      snippet + '</div>';
  });
  if (matched.length > 15) {
    html += '<div style="text-align:center;padding:10px;color:var(--text-brown);font-size:0.78em;">共 ' + matched.length + ' 段，显示前 15 段</div>';
  }
  body.innerHTML = html;
  overlay.classList.add('show');
}

function initColorEmotionAnalysis() {
  var paragraphs = getData('全文本') && getData('全文本').paragraphs || [];
  var emotionData = getData('情感心理分析');
  var emotionUnits = (emotionData && emotionData.情感曲线 && emotionData.情感曲线.分析单元) || [];
  if (paragraphs.length === 0 || emotionUnits.length === 0) {
    var container = document.getElementById('ce-timeline-chart');
    if (container) container.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-brown);">数据不足</div>';
    return;
  }

  var annotated = annotateParagraphs(paragraphs);
  annotated = matchEmotionUnits(annotated, emotionUnits);
  var matrix = computeColorEmotionMatrix(annotated);
  var timeline = computeTimeline(annotated, 20);
  var insights = generateColorInsights(matrix, timeline, annotated);

  // Tab switching
  var tabs = document.querySelectorAll('.ce-tab');
  var views = {
    timeline: document.getElementById('ce-timeline'),
    heatmap: document.getElementById('ce-heatmap'),
    insights: document.getElementById('ce-insights'),
  };

  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      tabs.forEach(function(t) { t.classList.remove('active'); });
      this.classList.add('active');
      Object.keys(views).forEach(function(k) {
        if (views[k]) views[k].classList.remove('active');
      });
      var target = views[this.dataset.ceView];
      if (target) target.classList.add('active');

      // Lazy render
      if (this.dataset.ceView === 'timeline') {
        var chartContainer = document.getElementById('ce-timeline-chart');
        if (chartContainer && !chartContainer.querySelector('svg')) {
          renderTimelineChart(chartContainer, timeline);
        }
      } else if (this.dataset.ceView === 'heatmap') {
        var heatContainer = document.getElementById('ce-heatmap-chart');
        if (heatContainer && !heatContainer.querySelector('svg')) {
          renderHeatmap(heatContainer, matrix);
        }
      } else if (this.dataset.ceView === 'insights') {
        var insightsContainer = document.getElementById('ce-insights-content');
        if (insightsContainer && insightsContainer.children.length === 0) {
          var html = '';
          insights.forEach(function(ins) {
            html += '<div class="ce-insight-card">' +
              '<div class="ce-insight-stat">' + ins.stat + '</div>' +
              '<div style="font-size:0.78em;color:var(--text-secondary);margin-top:2px;">' + ins.label + '</div>' +
              '<div class="ce-insight-body">' + ins.body + '</div></div>';
          });
          insightsContainer.innerHTML = html;
        }
      }
    });
  });

  // Close overlay
  var closeBtn = document.getElementById('ce-example-close');
  var overlay = document.getElementById('ce-example-overlay');
  if (closeBtn && overlay) {
    closeBtn.addEventListener('click', function() { overlay.classList.remove('show'); });
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) overlay.classList.remove('show');
    });
  }

  // Initial render (timeline is active by default)
  var chartContainer = document.getElementById('ce-timeline-chart');
  if (chartContainer) renderTimelineChart(chartContainer, timeline);
}

/* ==================== 通用工具 ==================== */
function showVizTooltip(container, element, html) {
  const tooltip = container.querySelector('.viz-tooltip') || container.querySelector('.graph-tooltip');
  if (!tooltip) return;
  tooltip.innerHTML = html;
  tooltip.classList.add('show');
  const rect = container.getBoundingClientRect();
  const elRect = element.getBoundingClientRect();
  tooltip.style.left = (elRect.left - rect.left + 10) + 'px';
  tooltip.style.top = (elRect.top - rect.top - 10) + 'px';

  // Auto hide after 3s
  clearTimeout(tooltip._hideTimeout);
  tooltip._hideTimeout = setTimeout(() => { tooltip.classList.remove('show'); }, 3000);
}

/* ==================== 初始化 ==================== */
function init() {
  // 检查是否是首次访问
  const hasVisited = localStorage.getItem('hasVisited');
  const loadingOverlay = document.getElementById('loading-overlay');
  
  if (!hasVisited) {
    // 首次访问，显示加载页面
    loadingOverlay.classList.remove('hidden');
    // 标记为已访问
    localStorage.setItem('hasVisited', 'true');
  }

  // Check data ready (non-blocking: 仅警告，不阻断)
  var status = checkDataReady();
  if (!status.ready) {
    console.warn('部分数据文件缺失，相关模块将降级显示：', status.missing.join('、'));
    var banner = document.getElementById('data-warning-banner');
    if (banner) {
      banner.querySelector('.dw-msg').textContent = '数据加载警告：' + status.missing.join('、');
      banner.classList.add('show');
      var closeBtn = document.getElementById('dw-close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', function() { banner.classList.remove('show'); });
      }
    }
  }

  // Hide loading
  setTimeout(function() {
    document.getElementById('loading-overlay').classList.add('hidden');
  }, 1200);

  // Init router
  initRouter();

  // Nav section collapse (vertical)
  document.querySelectorAll('.nav-collapse-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var section = this.closest('.nav-section');
      section.classList.toggle('collapsed');
      this.textContent = section.classList.contains('collapsed') ? '▶' : '▼';
    });
  });
  // Click title to toggle collapse
  document.querySelectorAll('.nav-section-title').forEach(function(title) {
    title.addEventListener('click', function() {
      var section = this.closest('.nav-section');
      var btn = section.querySelector('.nav-collapse-btn');
      section.classList.toggle('collapsed');
      if (btn) btn.textContent = section.classList.contains('collapsed') ? '▶' : '▼';
    });
  });

  // Hero button
  document.querySelector('.hero-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    location.hash = 'close-reading';
  });

  // Home findings cards
  renderHomeFindingsCards();
}

// Start when page is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

/* ==================== 首页研究发现卡片 ==================== */
/* ---- SVG 迷你图表生成器 ---- */
function hfSparkline(data, opt) {
  opt = opt || {};
  var w = opt.width || 200, h = opt.height || 70;
  var pad = opt.pad || { t: 4, r: 4, b: 4, l: 4 };
  var vals = data.map(function(d) { return d.value; });
  var labels = data.map(function(d) { return d.label || ''; });
  var min = Math.min.apply(null, vals);
  var max = Math.max.apply(null, vals);
  var range = max - min || 1;
  var iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  var points = vals.map(function(v, i) {
    var x = pad.l + (i / (vals.length - 1 || 1)) * iw;
    var y = pad.t + ih - ((v - min) / range) * ih;
    return x + ',' + y;
  });
  var area = points.map(function(p, i) {
    var x = parseFloat(p.split(',')[0]);
    var y = parseFloat(p.split(',')[1]);
    return (i === 0 ? 'M' : 'L') + x + ',' + y;
  }).join(' ') + ' L' + (pad.l + iw) + ',' + (pad.t + ih) + ' L' + pad.l + ',' + (pad.t + ih) + ' Z';
  var color = opt.color || 'var(--red-letter)';
  var fillColor = opt.fillColor || 'rgba(139,38,53,0.08)';
  var markerIdx = opt.markerIdx >= 0 ? opt.markerIdx : -1;
  var html = '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="' + area + '" fill="' + fillColor + '" stroke="none" opacity="0.5"/>' +
    '<polyline points="' + points.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round"/>';
  if (markerIdx >= 0 && markerIdx < vals.length) {
    var mx = pad.l + (markerIdx / (vals.length - 1 || 1)) * iw;
    var my = pad.t + ih - ((vals[markerIdx] - min) / range) * ih;
    html += '<circle cx="' + mx + '" cy="' + my + '" r="3" fill="' + color + '" stroke="#fff" stroke-width="1"/>';
    if (opt.markerLabel) {
      html += '<text x="' + (mx + 5) + '" y="' + (my - 3) + '" font-size="7" fill="' + color + '">' + opt.markerLabel + '</text>';
    }
  }
  html += '</svg>';
  return html;
}

function hfBarChart(data, opt) {
  opt = opt || {};
  var w = opt.width || 200, h = opt.height || 70;
  var pad = { t: 4, r: 2, b: 14, l: 2 };
  var vals = data.map(function(d) { return d.value; });
  var labels = data.map(function(d) { return d.label || ''; });
  var maxVal = Math.max.apply(null, vals) || 1;
  var iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  var barW = Math.min(iw / vals.length * 0.7, 24);
  var gap = (iw - barW * vals.length) / (vals.length + 1);
  var posColor = opt.posColor || 'var(--red-letter)';
  var negColor = opt.negColor || 'var(--ink-green)';
  var html = '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">';
  var zeroLine = pad.t + ih;
  vals.forEach(function(v, i) {
    var barH = Math.abs(v) / maxVal * ih * 0.85;
    var x = pad.l + gap + i * (barW + gap);
    var y = v >= 0 ? zeroLine - barH : zeroLine;
    var fill = v >= 0 ? posColor : negColor;
    html += '<rect x="' + x + '" y="' + y + '" width="' + barW + '" height="' + Math.max(barH, 1) + '" fill="' + fill + '" opacity="0.7" rx="1"/>';
    if (labels[i] && i % Math.ceil(vals.length / 6) === 0) {
      html += '<text x="' + (x + barW / 2) + '" y="' + (h - 2) + '" font-size="6" fill="var(--text-secondary)" text-anchor="middle">' + labels[i] + '</text>';
    }
  });
  html += '</svg>';
  return html;
}

function hfHorizBarChart(data, opt) {
  opt = opt || {};
  var w = opt.width || 200, h = opt.height || 70;
  var pad = { t: 2, r: 4, b: 4, l: 44 };
  var vals = data.map(function(d) { return d.value; });
  var labels = data.map(function(d) { return d.label || ''; });
  var maxVal = Math.max.apply(null, vals) || 1;
  var ih = h - pad.t - pad.b;
  var iw = w - pad.l - pad.r;
  var barH = Math.min(ih / vals.length * 0.6, 12);
  var gap = (ih - barH * vals.length) / (vals.length + 1);
  var html = '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">';
  var sorted = data.map(function(d, i) { return { idx: i, val: d.value, label: d.label }; })
    .sort(function(a, b) { return b.val - a.val; })
    .slice(0, 5);
  sorted.forEach(function(d, i) {
    var barW = (d.val / maxVal) * iw * 0.85;
    var y = pad.t + gap + i * (barH + gap);
    html += '<rect x="' + pad.l + '" y="' + y + '" width="' + Math.max(barW, 1) + '" height="' + barH + '" fill="var(--red-letter)" opacity="' + (0.9 - i * 0.12) + '" rx="1"/>';
    html += '<text x="' + (pad.l - 3) + '" y="' + (y + barH * 0.7) + '" font-size="7" fill="var(--text-dark)" text-anchor="end">' + d.label + '</text>';
    html += '<text x="' + (pad.l + barW + 3) + '" y="' + (y + barH * 0.7) + '" font-size="6" fill="var(--text-secondary)">' + d.val + '</text>';
  });
  html += '</svg>';
  return html;
}

function hfDonutChart(data, opt) {
  opt = opt || {};
  var w = opt.width || 70, h = opt.height || 70;
  var r = Math.min(w, h) / 2 - 4;
  var innerR = r * 0.55;
  var total = data.reduce(function(s, d) { return s + d.value; }, 0) || 1;
  var colors = opt.colors || ['var(--red-letter)', 'var(--ink-green)', 'var(--old-gold)', 'var(--text-secondary)', 'rgba(139,38,53,0.3)'];
  var cx = w / 2, cy = h / 2;
  function polarToCart(cx, cy, r, angle) {
    return { x: cx + r * Math.cos(angle - Math.PI / 2), y: cy + r * Math.sin(angle - Math.PI / 2) };
  }
  function arcPath(cx, cy, r, start, end) {
    var s = polarToCart(cx, cy, r, start);
    var e = polarToCart(cx, cy, r, end);
    var large = (end - start > Math.PI) ? 1 : 0;
    return 'M' + cx + ',' + cy + ' L' + s.x + ',' + s.y + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + e.x + ',' + e.y + ' Z';
  }
  var html = '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">';
  var angle = 0;
  data.forEach(function(d, i) {
    var sliceAngle = (d.value / total) * 2 * Math.PI;
    var endAngle = angle + sliceAngle;
    var outer = arcPath(cx, cy, r, angle, endAngle);
    var inner = arcPath(cx, cy, innerR, angle, endAngle);
    html += '<path d="' + outer + '" fill="' + (colors[i % colors.length]) + '" opacity="0.8"/>';
    html += '<path d="' + inner + '" fill="var(--card-bg)"/>';
    angle = endAngle;
  });
  html += '</svg>';
  return html;
}

function hfGroupedBarChart(data, opt) {
  opt = opt || {};
  var w = opt.width || 200, h = opt.height || 70;
  var pad = { t: 4, r: 4, b: 16, l: 4 };
  var groups = data.groups || [];
  var series = data.series || [];
  var maxVal = 0;
  groups.forEach(function(g) {
    g.values.forEach(function(v) { if (v > maxVal) maxVal = v; });
  });
  maxVal = maxVal || 1;
  var iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  var groupW = iw / groups.length * 0.8;
  var gap = (iw - groupW * groups.length) / (groups.length + 1);
  var barW = groupW / series.length * 0.7;
  var barGap = groupW / series.length * 0.3;
  var sColors = opt.sColors || ['var(--red-letter)', 'var(--ink-green)'];
  var html = '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg">';
  var zeroY = pad.t + ih;
  groups.forEach(function(g, gi) {
    var gx = pad.l + gap + gi * (groupW + gap);
    g.values.forEach(function(v, si) {
      var barH = (v / maxVal) * ih * 0.85;
      var x = gx + si * (barW + barGap);
      html += '<rect x="' + x + '" y="' + (zeroY - barH) + '" width="' + barW + '" height="' + Math.max(barH, 1) + '" fill="' + sColors[si % sColors.length] + '" opacity="0.75" rx="1"/>';
    });
    if (gi % 2 === 0) {
      html += '<text x="' + (gx + groupW / 2) + '" y="' + (h - 2) + '" font-size="6" fill="var(--text-secondary)" text-anchor="middle">' + g.label + '</text>';
    }
  });
  if (series.length > 0) {
    var legX = pad.l;
    series.forEach(function(s, si) {
      legX += 24;
      html += '<rect x="' + (legX - 16) + '" y="2" width="6" height="6" fill="' + sColors[si % sColors.length] + '" opacity="0.75" rx="1"/>';
      html += '<text x="' + (legX - 8) + '" y="7" font-size="6" fill="var(--text-secondary)">' + s + '</text>';
    });
  }
  html += '</svg>';
  return html;
}

/* ---- 6 张卡片数据计算与渲染 ---- */
function renderHomeFindingsCards() {
  var grid = document.getElementById('hf-grid');
  if (!grid || grid.children.length > 0) return;

  var cards = buildHomeFindingsData();

  var html = '';
  cards.forEach(function(c, i) {
    html += '<div class="hf-card" data-key="' + c.key + '" draggable="true" data-order="' + i + '">' +
      '<div class="hf-card-actions">' +
        '<button class="hf-card-btn hf-bookmark-btn" title="收藏" data-key="' + c.key + '">♡</button>' +
        '<button class="hf-card-btn hf-share-btn" title="分享" data-key="' + c.key + '">↗</button>' +
      '</div>' +
      '<div class="hf-chart">' + c.chart + '</div>' +
      '<div class="hf-insight">' + c.insight + '</div>' +
      '<div class="hf-footer">' +
        '<span class="hf-source">' + c.source + '</span>' +
        '<a href="#' + c.targetPage + '" class="hf-detail-btn" data-page="' + c.targetPage + '">查看详情 →</a>' +
      '</div>' +
    '</div>';
  });
  grid.innerHTML = html;

  initHomeFindingsInteractions();
  restoreHomeFindingsBookmarks();
}

/* ---- 数据构建 ---- */
function buildHomeFindingsData() {
  var emotion = getData('情感心理分析');
  var structure = getData('文本结构分析');
  var comparison = getData('人物诗词对比分析');
  var relations = getRelations();
  var wordFreq = getData('诗词词频');
  var implicit = getData('隐性叙事线索');

  var cards = [];

  /* Card 1: 叙事节奏 */
  (function() {
    var sections = structure && structure.chapter_energy_distribution && structure.chapter_energy_distribution.sections;
    var chart = '', insight = '', source = '文本结构分析';
    var targetPage = 'narrative';
    if (sections && sections.length > 0) {
      var data = sections.map(function(s) { return { label: s.name.replace('期',''), value: s.event_density || 0 }; });
      var maxIdx = 0;
      data.forEach(function(d, i) { if (d.value > data[maxIdx].value) maxIdx = i; });
      chart = hfSparkline(data, { width: 200, height: 70, markerIdx: maxIdx, markerLabel: data[maxIdx].label, color: 'var(--red-letter)' });
      var maxSection = sections[maxIdx];
      insight = '叙事呈"前松后紧"的累积式节奏，' + maxSection.name + '事件密度最高（' + maxSection.event_density + '），是全文情感张力最集中的阶段';
    } else {
      chart = hfSparkline([{ value: 1 }]);
      insight = '叙事节奏数据暂不可用';
    }
    cards.push({ key: 'rhythm', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  /* Card 2: 情感轨迹 */
  (function() {
    var units = emotion && emotion.情感曲线 && emotion.情感曲线.分析单元;
    var chart = '', insight = '', source = '情感心理分析';
    var targetPage = 'findings';
    if (units && units.length > 0) {
      var data = units.map(function(u, i) { return { label: u.段落范围, value: u.情感值 }; });
      chart = hfBarChart(data, { width: 200, height: 70 });
      var maxHappy = units.reduce(function(a, b) { return a.情感值 > b.情感值 ? a : b; });
      var maxSad = units.reduce(function(a, b) { return a.情感值 < b.情感值 ? a : b; });
      insight = '情感从开场+' + units[0].情感值 + '降至结局' + units[units.length - 1].情感值 + '，' +
        '第' + maxSad.单元序号 + '单元（' + maxSad.段落范围 + '段）为最低谷' + maxSad.情感值 + '，悲剧转折清晰可见';
    } else {
      chart = hfBarChart([{ value: 1 }, { value: -1 }]);
      insight = '情感轨迹数据暂不可用';
    }
    cards.push({ key: 'emotion', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  /* Card 3: 人物关系 */
  (function() {
    var chart = '', insight = '', source = '娇红传数据库';
    var targetPage = 'characters';
    if (relations && relations.length > 0) {
      var relCount = {};
      relations.forEach(function(r) {
        var a = r.人物A_姓名 || '', b = r.人物B_姓名 || '';
        relCount[a] = (relCount[a] || 0) + 1;
        relCount[b] = (relCount[b] || 0) + 1;
      });
      var sorted = Object.keys(relCount).map(function(k) { return { label: k, value: relCount[k] }; })
        .sort(function(a, b) { return b.value - a.value; });
      chart = hfHorizBarChart(sorted.slice(0, 5), { width: 200, height: 70 });
      var topChar = sorted[0];
      var totalRel = relations.length;
      var loveRels = relations.filter(function(r) { return (r.关系类型 || '').indexOf('恋') >= 0 || (r.关系类型 || '').indexOf('殉') >= 0; }).length;
      var lovePct = Math.round(loveRels / totalRel * 100);
      insight = topChar.label + '是全篇关系核心（' + topChar.value + '条连接），' +
        totalRel + '条人物关系中爱情主线占' + lovePct + '%，构成叙事驱动力';
    } else {
      chart = hfHorizBarChart([{ label: '申纯', value: 10 }, { label: '王娇娘', value: 8 }]);
      insight = '人物关系数据暂不可用';
    }
    cards.push({ key: 'character', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  /* Card 4: 诗词特色 */
  (function() {
    var chart = '', insight = '', source = '人物诗词对比分析';
    var targetPage = 'intertextuality';
    var themes = comparison && comparison.theme_comparison;
    if (themes) {
      var scThemes = themes["jhj-01_themes"] || {};
      var wjThemes = themes["jhj-02_themes"] || {};
      var allThemeNames = Object.keys(scThemes).concat(Object.keys(wjThemes))
        .filter(function(v, i, a) { return a.indexOf(v) === i; });
      var groups = allThemeNames.map(function(name) {
        var scV = scThemes[name] ? scThemes[name].count : 0;
        var wjV = wjThemes[name] ? wjThemes[name].count : 0;
        return { label: name.replace('爱情追求','爱').replace('离别思念','别').replace('自然感慨','景').replace('坚守承诺','誓'), values: [scV, wjV] };
      });
      chart = hfGroupedBarChart({ groups: groups, series: ['申纯', '娇娘'] }, { width: 200, height: 70, sColors: ['var(--red-letter)', 'var(--ink-green)'] });
      var scTotal = comparison.comparison_summary && comparison.comparison_summary["jhj-01"] ? comparison.comparison_summary["jhj-01"].total : '—';
      var wjTotal = comparison.comparison_summary && comparison.comparison_summary["jhj-02"] ? comparison.comparison_summary["jhj-02"].total : '—';
      insight = '申纯' + scTotal + '首以"爱情追求"为主（' + (scThemes.爱情追求 ? scThemes.爱情追求.percentage : '—') + '），娇娘' + wjTotal + '首"离别思念"更突出（' + (wjThemes.离别思念 ? wjThemes.离别思念.percentage : '—') + '），二人风格互补';
    } else {
      chart = hfGroupedBarChart({ groups: [{ label: '爱', values: [14, 8] }, { label: '别', values: [8, 9] }], series: ['申纯', '娇娘'] });
      insight = '诗词数据暂不可用';
    }
    cards.push({ key: 'poem', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  /* Card 5: 意象系统 */
  (function() {
    var chart = '', insight = '', source = '诗词词频';
    var targetPage = 'intertextuality';
    var freq = wordFreq && wordFreq.word_frequency;
    if (freq) {
      var bigrams = freq.bigram_top30 || [];
      var topBigrams = bigrams.filter(function(w) { return w.word.length >= 2 && w.count >= 3; }).slice(0, 8);
      var data = topBigrams.map(function(w) { return { label: w.word, value: w.count }; });
      chart = hfHorizBarChart(data, { width: 200, height: 70 });
      var topWord = topBigrams[0];
      var sadWords = ['断肠', '悲欢', '无情'];
      var sadCount = 0;
      sadWords.forEach(function(sw) {
        var found = bigrams.filter(function(b) { return b.word === sw; });
        if (found.length > 0) sadCount += found[0].count;
      });
      insight = '核心意象"' + topWord.word + '"（' + topWord.count + '次），"断肠"等愁词高频出现暗示悲剧底色，比兴手法贯穿全篇';
    } else {
      chart = hfHorizBarChart([{ label: '千里', value: 6 }, { label: '春心', value: 5 }, { label: '断肠', value: 4 }]);
      insight = '意象数据暂不可用';
    }
    cards.push({ key: 'imagery', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  /* Card 6: 隐性叙事 */
  (function() {
    var chart = '', insight = '', source = '隐性叙事线索';
    var targetPage = 'narrative';
    var palette = implicit && implicit['颜色与光影谱系'] && implicit['颜色与光影谱系'].小说调色盘;
    var spaceData = implicit && implicit.时空场域;
    if (palette) {
      var colorItems = [
        { label: '红色系', value: palette.红色系 || 0 },
        { label: '青色系', value: palette.青色系 || 0 },
        { label: '黄色系', value: palette.黄色系 || 0 },
        { label: '其他', value: (palette.白色系 || 0) + (palette.黑色系 || 0) + (palette.灰色系 || 0) + (palette.紫色系 || 0) + (palette.粉色系 || 0) }
      ];
      chart += hfDonutChart(colorItems, { width: 70, height: 70, colors: ['var(--red-letter)', 'var(--ink-green)', 'var(--old-gold)', 'var(--text-secondary)'] });
      var indoor = spaceData && spaceData.空间标记 ? (spaceData.空间标记.室内空间 || 0) : 0;
      var outdoor = spaceData && spaceData.空间标记 ? (spaceData.空间标记.室外空间 || 0) : 0;
      var ratio = outdoor > 0 ? (indoor / outdoor).toFixed(1) : '—';
      var redPct = Math.round(palette.红色系 / (palette.红色系 + palette.青色系 + palette.黄色系 + palette.白色系 + palette.黑色系 + palette.灰色系 + palette.紫色系 + palette.粉色系) * 100);
      insight = '红色系占颜色总数的' + redPct + '%为叙事主调，室内空间' + indoor + '次是室外' + outdoor + '次的' + ratio + '倍，封闭空间隐喻礼教束缚';
    } else {
      chart = hfDonutChart([{ value: 60 }, { value: 20 }, { value: 10 }, { value: 10 }]);
      insight = '隐性叙事数据暂不可用';
    }
    cards.push({ key: 'implicit', chart: chart, insight: insight, source: source, targetPage: targetPage });
  })();

  return cards;
}

/* ---- 交互: 排序、收藏、分享、拖拽 ---- */
function initHomeFindingsInteractions() {
  // Sort
  var sortSelect = document.getElementById('hf-sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', function() {
      sortHomeFindings(this.value);
    });
  }

  // Reset
  var resetBtn = document.getElementById('hf-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', function() {
      document.getElementById('hf-sort-select').value = 'default';
      sortHomeFindings('default');
    });
  }

  // Bookmark
  document.querySelectorAll('.hf-bookmark-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      toggleHomeFindingsBookmark(this);
    });
  });

  // Share
  document.querySelectorAll('.hf-share-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      shareHomeFindingsCard(this);
    });
  });

  // Detail button navigation (handle hash to stay on home then navigate)
  document.querySelectorAll('.hf-detail-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      var page = this.dataset.page;
      location.hash = page;
    });
  });

  // Drag & drop
  initHomeFindingsDragDrop();
}

/* ---- 排序 ---- */
function sortHomeFindings(mode) {
  var grid = document.getElementById('hf-grid');
  var cards = Array.from(grid.querySelectorAll('.hf-card'));
  var order;
  if (mode === 'default') {
    order = ['rhythm', 'emotion', 'character', 'poem', 'imagery', 'implicit'];
  } else {
    order = cards.map(function(c) { return c.dataset.key; });
    order.sort(function(a, b) {
      if (a === mode) return -1;
      if (b === mode) return 1;
      return 0;
    });
    // Move selected to first
    order = [mode].concat(order.filter(function(k) { return k !== mode; }));
  }
  order.forEach(function(key) {
    var card = cards.find(function(c) { return c.dataset.key === key; });
    if (card) grid.appendChild(card);
  });
  showToast(mode === 'default' ? '已恢复默认排序' : '卡片已置顶');
}

/* ---- 收藏 ---- */
function toggleHomeFindingsBookmark(btn) {
  var key = btn.dataset.key;
  var bookmarks = getHomeFindingsBookmarks();
  var idx = bookmarks.indexOf(key);
  if (idx >= 0) {
    bookmarks.splice(idx, 1);
    btn.classList.remove('bookmarked');
    btn.textContent = '♡';
    showToast('已取消收藏');
  } else {
    bookmarks.push(key);
    btn.classList.add('bookmarked');
    btn.textContent = '♥';
    showToast('已收藏本卡片');
  }
  localStorage.setItem('hf_bookmarks', JSON.stringify(bookmarks));
}

function getHomeFindingsBookmarks() {
  try {
    var val = localStorage.getItem('hf_bookmarks');
    return val ? JSON.parse(val) : [];
  } catch(e) { return []; }
}

function restoreHomeFindingsBookmarks() {
  var bookmarks = getHomeFindingsBookmarks();
  bookmarks.forEach(function(key) {
    var btn = document.querySelector('.hf-bookmark-btn[data-key="' + key + '"]');
    if (btn) {
      btn.classList.add('bookmarked');
      btn.textContent = '♥';
    }
  });
}

/* ---- 分享 ---- */
function shareHomeFindingsCard(btn) {
  var key = btn.dataset.key;
  var insightEl = btn.closest('.hf-card').querySelector('.hf-insight');
  var text = insightEl ? insightEl.textContent : '《娇红传》研究发现';
  var url = location.href.split('#')[0] + '#' + btn.closest('.hf-card').querySelector('.hf-detail-btn').dataset.page;
  if (navigator.share) {
    navigator.share({ title: '《娇红传》研究发现', text: text, url: url }).catch(function() {});
  } else {
    var dummy = document.createElement('textarea');
    dummy.value = text + ' ' + url;
    dummy.style.position = 'fixed';
    dummy.style.opacity = '0';
    document.body.appendChild(dummy);
    dummy.select();
    try { document.execCommand('copy'); showToast('链接已复制'); } catch(e) {}
    document.body.removeChild(dummy);
  }
}

/* ---- 拖拽排序 ---- */
function initHomeFindingsDragDrop() {
  var grid = document.getElementById('hf-grid');
  var draggedEl = null;

  grid.addEventListener('dragstart', function(e) {
    var card = e.target.closest('.hf-card');
    if (!card) return;
    draggedEl = card;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.key);
  });

  grid.addEventListener('dragend', function(e) {
    var card = e.target.closest('.hf-card');
    if (card) card.classList.remove('dragging');
    grid.querySelectorAll('.drag-over').forEach(function(el) { el.classList.remove('drag-over'); });
  });

  grid.addEventListener('dragover', function(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    var card = e.target.closest('.hf-card');
    if (!card || card === draggedEl) return;
    grid.querySelectorAll('.drag-over').forEach(function(el) { el.classList.remove('drag-over'); });
    card.classList.add('drag-over');
  });

  grid.addEventListener('dragleave', function(e) {
    var card = e.target.closest('.hf-card');
    if (card) card.classList.remove('drag-over');
  });

  grid.addEventListener('drop', function(e) {
    e.preventDefault();
    grid.querySelectorAll('.drag-over').forEach(function(el) { el.classList.remove('drag-over'); });
    var target = e.target.closest('.hf-card');
    if (!target || !draggedEl || target === draggedEl) return;
    var rect = target.getBoundingClientRect();
    var midY = rect.top + rect.height / 2;
    if (e.clientY < midY) {
      grid.insertBefore(draggedEl, target);
    } else {
      grid.insertBefore(draggedEl, target.nextSibling);
    }
    showToast('卡片顺序已调整');
  });
}

/* ---- Toast ---- */
function showToast(msg) {
  var toast = document.getElementById('hf-toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(function() { toast.classList.remove('show'); }, 2000);
}

/* ==================== 叙事网络图 ==================== */
var narrativeNetworkRendered = false;

function renderNarrativeNetwork() {
  if (narrativeNetworkRendered) return;
  if (typeof d3 === 'undefined') return;
  var container = document.getElementById('nv-container');
  if (!container || container.querySelector('svg')) return;

  var data = buildNarrativeGraphData();
  if (!data || data.nodes.length === 0) {
    container.innerHTML = '<p style="text-align:center;padding:60px;color:var(--text-brown);">暂无叙事网络数据</p>';
    narrativeNetworkRendered = true;
    return;
  }

  var layout = computeSugiyamaLayout(data.nodes, data.links, data.chains);

  var width = container.offsetWidth || 900;
  var height = Math.max(layout.layers.length * 70 + 80, 560);

  var svg = d3.select(container).append('svg')
    .attr('width', width).attr('height', height);
  narrativeNetworkRendered = true;

  var g = svg.append('g');

  var zoom = d3.zoom().scaleExtent([0.3, 3])
    .on('zoom', function(event) { g.attr('transform', event.transform); });
  svg.call(zoom);

  var chainColors = {
    'chain_001': '#8B2635', 'chain_002': '#B8860B',
    'chain_003': '#2F4F4F', 'chain_004': '#5D4037', 'chain_005': '#C04040'
  };
  var chainNames = {};
  data.chains.forEach(function(c) { chainNames[c.id] = c.name; });

  // Grid lines
  data.layers.forEach(function(layer, li) {
    var x = li * 200 + 60;
    g.append('line').attr('class', 'nv-gridline')
      .attr('x1', x).attr('y1', 0).attr('x2', x).attr('y2', height);
  });

  // Arrow defs
  var defs = svg.append('defs');
  defs.append('marker').attr('id', 'nv-arrow-solid')
    .attr('viewBox', '0 -5 10 10').attr('refX', 16).attr('refY', 0)
    .attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto')
    .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', 'var(--red-letter)');
  defs.append('marker').attr('id', 'nv-arrow-dashed')
    .attr('viewBox', '0 -5 10 10').attr('refX', 16).attr('refY', 0)
    .attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto')
    .append('path').attr('d', 'M0,-5L10,0L0,5').attr('fill', 'var(--ink-green)');

  // Links
  var linkGroup = g.append('g').selectAll('line')
    .data(data.links).join('line')
    .attr('class', 'nv-link')
    .attr('x1', function(d) { return layout.positions[d.source].x; })
    .attr('y1', function(d) { return layout.positions[d.source].y; })
    .attr('x2', function(d) { return layout.positions[d.target].x; })
    .attr('y2', function(d) { return layout.positions[d.target].y; })
    .attr('stroke', function(d) { return d.strength >= 0.8 ? '#8B2635' : '#4A7C59'; })
    .attr('stroke-width', function(d) { return d.strength * 3 + 1; })
    .attr('stroke-dasharray', function(d) { return d.strength >= 0.8 ? 'none' : '6,4'; })
    .attr('marker-end', function(d) { return d.strength >= 0.8 ? 'url(#nv-arrow-solid)' : 'url(#nv-arrow-dashed)'; })
    .attr('opacity', 0.7);

  // Link labels
  var linkLabelGroup = g.append('g').selectAll('text')
    .data(data.links).join('text')
    .attr('class', 'nv-link-label')
    .attr('x', function(d) {
      return (layout.positions[d.source].x + layout.positions[d.target].x) / 2;
    })
    .attr('y', function(d) {
      return (layout.positions[d.source].y + layout.positions[d.target].y) / 2 - 8;
    })
    .text(function(d) { return d.type; })
    .attr('opacity', 0.6);

  // Node groups
  var nodeGroup = g.append('g').selectAll('g')
    .data(data.nodes).join('g')
    .attr('class', 'nv-node')
    .attr('transform', function(d) {
      var pos = layout.positions[d.id];
      return 'translate(' + (pos ? pos.x : 0) + ',' + (pos ? pos.y : 0) + ')';
    });

  var nodeW = function(d) { return Math.max(60 + d.importance * 60, 60); };
  var nodeH = 34;

  nodeGroup.append('rect')
    .attr('width', nodeW).attr('height', nodeH)
    .attr('x', function(d) { return -nodeW(d) / 2; })
    .attr('y', -nodeH / 2)
    .attr('rx', 4).attr('ry', 4)
    .attr('fill', function(d) {
      var c = chainColors[d.chain] || '#999';
      return c + '22';
    })
    .attr('stroke', function(d) {
      if (d.turningPoint) return 'var(--old-gold)';
      return chainColors[d.chain] || '#999';
    })
    .attr('stroke-width', function(d) { return d.turningPoint ? 2.5 : 1.5; })
    .attr('class', function(d) { return d.turningPoint ? 'turning-point' : ''; });

  nodeGroup.append('text')
    .text(function(d) { return d.name; })
    .attr('x', 0).attr('y', -3)
    .attr('font-size', function(d) { return d.name.length > 6 ? 10 : 11; });

  nodeGroup.append('text')
    .text(function(d) { return d.chain ? chainNames[d.chain] || '' : ''; })
    .attr('class', 'nv-node-sub')
    .attr('x', 0).attr('y', 13);

  // Tooltip
  var tooltip = d3.select(container).select('.viz-tooltip');
  if (tooltip.empty()) {
    tooltip = d3.select(container).append('div').attr('class', 'viz-tooltip');
  }

  nodeGroup.on('mouseenter', function(event, d) {
    d3.select(this).select('rect').transition().duration(200)
      .attr('stroke-width', 3)
      .attr('stroke', chainColors[d.chain] || '#8B2635');
    tooltip.html('<b>' + d.name + '</b><br>' + (d.description || '') +
      '<br><span style="font-size:0.75em;color:var(--text-brown);">参与: ' + (d.participants || []).join('、') + '</span>')
      .style('left', (event.offsetX + 12) + 'px')
      .style('top', (event.offsetY - 10) + 'px')
      .classed('show', true);
  }).on('mouseleave', function() {
    d3.select(this).select('rect').transition().duration(200)
      .attr('stroke-width', function(d) { return d.turningPoint ? 2.5 : 1.5; })
      .attr('stroke', function(d) {
        return d.turningPoint ? 'var(--old-gold)' : (chainColors[d.chain] || '#999');
      });
    tooltip.classed('show', false);
  }).on('click', function(event, d) {
    showNarrativeSubgraph(d, data, chainColors, chainNames);
  });

  // Chain filters
  renderNvChainFilters(data, chainColors, chainNames, g, linkGroup, linkLabelGroup, nodeGroup, data.links);

  // Legend
  var legendHtml = '<span class="nv-legend-item"><span class="nv-legend-line" style="background:#8B2635;"></span>必然因果</span>' +
    '<span class="nv-legend-item"><span class="nv-legend-line dashed" style="border-color:#4A7C59;"></span>或然因果</span>' +
    '<span class="nv-legend-item"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid var(--old-gold);"></span>转折点</span>';
  document.getElementById('nv-legend').innerHTML = legendHtml;

  // Reset button
  document.getElementById('nv-legend-toggle').addEventListener('click', function() {
    document.querySelectorAll('.nv-chain-filter').forEach(function(el) {
      el.querySelector('input').checked = true;
      el.classList.add('active');
    });
    g.selectAll('.nv-node').classed('nv-dimmed', false);
    g.selectAll('.nv-link').classed('nv-dimmed-link', false);
    g.selectAll('.nv-link-label').classed('nv-dimmed-link', false);
  });

  // Center initially
  var firstNode = data.nodes[0];
  if (firstNode && layout.positions[firstNode.id]) {
    var cx = layout.positions[firstNode.id].x;
    var cy = layout.positions[firstNode.id].y;
    var tx = width / 2 - cx;
    var ty = 40;
    g.attr('transform', 'translate(' + tx + ',' + ty + ')');
  }
}

/* ---- 构建叙事图数据 ---- */
function buildNarrativeGraphData() {
  var eventData = getData('时空叙事图谱');
  var causalData = getData('事件因果图谱');
  if (!causalData || !causalData.causal_chains) return null;

  // Event name map from 时空叙事图谱
  var eventMap = {};
  if (eventData && eventData.events) {
    eventData.events.forEach(function(ev) {
      eventMap[ev.id] = ev;
    });
  }

  // Chain info
  var chainMap = {}; // eventId → chainId
  var chainInfo = {};
  causalData.causal_chains.forEach(function(c, ci) {
    chainInfo[c.chain_id] = { name: c.name, index: ci, events: c.events };
    c.events.forEach(function(eid, ei) {
      if (!chainMap[eid]) chainMap[eid] = [];
      chainMap[eid].push({ chainId: c.chain_id, order: ei });
    });
  });

  // Turning points
  var turningSet = {};
  if (causalData.turning_points) {
    causalData.turning_points.forEach(function(tp) {
      if (tp.event_id) turningSet[tp.event_id] = tp;
    });
  }

  // Build nodes
  var allEventIds = {};
  causalData.causal_chains.forEach(function(c) {
    c.events.forEach(function(eid) { allEventIds[eid] = true; });
  });
  if (causalData.causal_relations) {
    causalData.causal_relations.forEach(function(r) {
      allEventIds[r.cause] = true;
      allEventIds[r.effect] = true;
    });
  }

  var nodes = [];
  var maxPar = 0, maxPart = 0;
  Object.keys(allEventIds).forEach(function(eid) {
    var ev = eventMap[eid];
    var par = ev ? ev.paragraph || 0 : 0;
    var parts = ev ? (ev.participants ? ev.participants.length : 0) : 0;
    if (par > maxPar) maxPar = par;
    if (parts > maxPart) maxPart = parts;
  });

  Object.keys(allEventIds).forEach(function(eid) {
    var ev = eventMap[eid];
    var par = ev ? ev.paragraph || 0 : 0;
    var parts = ev ? (ev.participants ? ev.participants.length : 0) : 0;
    var emo = ev ? Math.abs(ev.emotion_polarity || 0) : 0.5;
    var importance = (maxPart > 0 ? parts / maxPart * 0.3 : 0) +
      (maxPar > 0 ? par / maxPar * 0.4 : 0.4) + emo / 2 * 0.3;
    importance = Math.min(Math.max(importance, 0.2), 1);

    // Assign primary chain
    var chainId = 'chain_001';
    var chainOrders = chainMap[eid];
    if (chainOrders && chainOrders.length > 0) {
      chainId = chainOrders[0].chainId;
    }

    nodes.push({
      id: eid,
      name: ev ? ev.name : eid,
      chain: chainId,
      stage: '',
      paragraph: par,
      participants: ev ? (ev.participants || []) : [],
      importance: importance,
      turningPoint: !!turningSet[eid],
      emotion: ev ? (ev.emotion_polarity || 0) : 0,
      description: ev ? (ev.description || '') : ''
    });
  });

  // Build links
  var links = [];
  if (causalData.causal_relations) {
    causalData.causal_relations.forEach(function(r) {
      if (allEventIds[r.cause] && allEventIds[r.effect]) {
        links.push({
          source: r.cause,
          target: r.effect,
          type: r.relation_type || '因果',
          strength: r.strength || 0.5,
          description: r.description || ''
        });
      }
    });
  }

  // Add chain sequential links (if not already present via causal_relations)
  var existingPairs = {};
  links.forEach(function(l) {
    existingPairs[l.source + '→' + l.target] = true;
  });
  causalData.causal_chains.forEach(function(c) {
    for (var i = 0; i < c.events.length - 1; i++) {
      var pair = c.events[i] + '→' + c.events[i + 1];
      if (!existingPairs[pair]) {
        links.push({
          source: c.events[i],
          target: c.events[i + 1],
          type: '因果',
          strength: 0.7,
          description: '链内推进'
        });
      }
    }
  });

  // Chains metadata
  var chains = [];
  var chainOrder = ['chain_001', 'chain_002', 'chain_003', 'chain_004', 'chain_005'];
  chainOrder.forEach(function(cid) {
    if (chainInfo[cid]) {
      chains.push({
        id: cid,
        name: chainInfo[cid].name,
        events: chainInfo[cid].events,
        index: chainInfo[cid].index
      });
    }
  });

  return { nodes: nodes, links: links, chains: chains };
}

/* ---- Sugiyama 分层布局 ---- */
function computeSugiyamaLayout(nodes, links, chains) {
  var nodeMap = {};
  nodes.forEach(function(n) { nodeMap[n.id] = n; });

  // Build adjacency
  var inEdges = {}, outEdges = {};
  links.forEach(function(l) {
    var s = typeof l.source === 'object' ? l.source.id : l.source;
    var t = typeof l.target === 'object' ? l.target.id : l.target;
    if (!outEdges[s]) outEdges[s] = [];
    outEdges[s].push(t);
    if (!inEdges[t]) inEdges[t] = [];
    inEdges[t].push(s);
  });

  // Topological layering (longest-path algorithm)
  var layers = [];
  var nodeLayer = {};
  var assigned = {};

  function assignLayer(eid, visited) {
    if (nodeLayer[eid] !== undefined) return nodeLayer[eid];
    if (visited[eid]) return 0;
    visited[eid] = true;
    var maxPred = -1;
    var preds = inEdges[eid] || [];
    preds.forEach(function(p) {
      var pl = assignLayer(p, visited);
      if (pl > maxPred) maxPred = pl;
    });
    nodeLayer[eid] = maxPred + 1;
    return nodeLayer[eid];
  }

  nodes.forEach(function(n) {
    assignLayer(n.id, {});
  });

  // Collect nodes per layer
  var layerNodes = {};
  var maxLayer = 0;
  nodes.forEach(function(n) {
    var l = nodeLayer[n.id] || 0;
    if (!layerNodes[l]) layerNodes[l] = [];
    layerNodes[l].push(n.id);
    if (l > maxLayer) maxLayer = l;
  });

  for (var i = 0; i <= maxLayer; i++) {
    if (layerNodes[i]) layers.push(layerNodes[i]);
  }

  // Within-layer ordering: by chain, then by importance
  layers.forEach(function(layer) {
    layer.sort(function(a, b) {
      var ca = nodeMap[a].chain || '';
      var cb = nodeMap[b].chain || '';
      if (ca !== cb) return ca < cb ? -1 : 1;
      return (nodeMap[b].importance || 0) - (nodeMap[a].importance || 0);
    });
  });

  // Coordinate assignment
  var positions = {};
  var layerW = 200, layerPad = 60;
  var nodeH = 55, nodePad = 40;

  layers.forEach(function(layer, li) {
    var x = li * layerW + layerPad;
    layer.forEach(function(eid, ni) {
      positions[eid] = { x: x, y: ni * nodeH + nodePad };
    });
  });

  // Chain alignment: adjust Y to align nodes in same chain
  chains.forEach(function(c) {
    var chainNodes = c.events.filter(function(eid) { return nodeMap[eid]; });
    if (chainNodes.length < 2) return;
    var avgY = 0, count = 0;
    chainNodes.forEach(function(eid) {
      if (positions[eid]) { avgY += positions[eid].y; count++; }
    });
    if (count < 2) return;
    avgY /= count;
    chainNodes.forEach(function(eid) {
      if (positions[eid]) positions[eid].y = avgY;
    });
  });

  // Resolve overlapping nodes (if chain alignment created overlaps)
  // Simple: shift overlapping nodes vertically
  var adjusted = true;
  while (adjusted) {
    adjusted = false;
    for (var li = 0; li < layers.length; li++) {
      var layer = layers[li];
      for (var ni = 0; ni < layer.length; ni++) {
        for (var nj = ni + 1; nj < layer.length; nj++) {
          var a = positions[layer[ni]];
          var b = positions[layer[nj]];
          if (a && b && Math.abs(a.y - b.y) < 30) {
            b.y = a.y + nodeH;
            adjusted = true;
          }
        }
      }
    }
  }

  return { positions: positions, layers: layers, nodeLayer: nodeLayer };
}

/* ---- Chain filters ---- */
function renderNvChainFilters(data, chainColors, chainNames, g, linkGroup, linkLabelGroup, nodeGroup, links) {
  var filterContainer = document.getElementById('nv-chain-filters');
  if (!filterContainer) return;

  var html = '';
  data.chains.forEach(function(c) {
    var color = chainColors[c.id] || '#999';
    var eventCount = c.events.filter(function(eid) {
      return data.nodes.some(function(n) { return n.id === eid; });
    }).length;
    html += '<label class="nv-chain-filter active" data-chain="' + c.id + '">' +
      '<input type="checkbox" checked data-chain="' + c.id + '">' +
      '<span class="nv-chain-dot" style="background:' + color + ';"></span>' +
      '<span class="nv-chain-label">' + c.name + '</span>' +
      '<span class="nv-chain-count">(' + eventCount + ')</span>' +
    '</label>';
  });
  filterContainer.innerHTML = html;

  filterContainer.querySelectorAll('.nv-chain-filter').forEach(function(el) {
    el.addEventListener('click', function(e) {
      if (e.target.tagName === 'INPUT') return;
      var cb = this.querySelector('input');
      cb.checked = !cb.checked;
      this.classList.toggle('active', cb.checked);
      applyNvFilters(data, chainColors, chainNames, g, linkGroup, linkLabelGroup, nodeGroup, links);
    });
    el.querySelector('input').addEventListener('change', function() {
      el.classList.toggle('active', this.checked);
      applyNvFilters(data, chainColors, chainNames, g, linkGroup, linkLabelGroup, nodeGroup, links);
    });
  });
}

function applyNvFilters(data, chainColors, chainNames, g, linkGroup, linkLabelGroup, nodeGroup, links) {
  var activeChains = [];
  document.querySelectorAll('.nv-chain-filter.active').forEach(function(el) {
    activeChains.push(el.dataset.chain);
  });

  var visibleNodes = {};
  data.nodes.forEach(function(n) {
    if (activeChains.length === 0 || activeChains.indexOf(n.chain) >= 0) {
      visibleNodes[n.id] = true;
    }
  });

  g.selectAll('.nv-node').classed('nv-dimmed', function(d) {
    return !visibleNodes[d.id];
  });

  g.selectAll('.nv-link').classed('nv-dimmed-link', function(d) {
    var s = typeof d.source === 'object' ? d.source.id : d.source;
    var t = typeof d.target === 'object' ? d.target.id : d.target;
    return !visibleNodes[s] || !visibleNodes[t];
  });

  g.selectAll('.nv-link-label').classed('nv-dimmed-link', function(d) {
    var s = typeof d.source === 'object' ? d.source.id : d.source;
    var t = typeof d.target === 'object' ? d.target.id : d.target;
    return !visibleNodes[s] || !visibleNodes[t];
  });
}

/* ---- 前因后果子图 ---- */
function showNarrativeSubgraph(d, data, chainColors, chainNames) {
  var overlay = document.getElementById('nv-overlay');
  var titleEl = document.getElementById('nv-modal-title');
  var bodyEl = document.getElementById('nv-modal-body');
  if (!overlay || !bodyEl) return;

  // BFS 2-hop ancestors and descendants
  var ancestors = {}, descendants = {};
  var linkMap = {};
  data.links.forEach(function(l) {
    var s = typeof l.source === 'object' ? l.source.id : l.source;
    var t = typeof l.target === 'object' ? l.target.id : l.target;
    if (!linkMap[s]) linkMap[s] = [];
    linkMap[s].push(t);
    if (!linkMap._rev[t]) linkMap._rev[t] = [];
    linkMap._rev[t].push(s);
  });

  function bfs(dir, start, maxDepth, result) {
    var queue = [{ id: start, depth: 0 }];
    var visited = {};
    while (queue.length > 0) {
      var cur = queue.shift();
      if (visited[cur.id]) continue;
      visited[cur.id] = true;
      if (cur.id !== start) result[cur.id] = true;
      if (cur.depth >= maxDepth) continue;
      var neighbors = dir === 'fwd' ? (linkMap[cur.id] || []) : ((linkMap._rev && linkMap._rev[cur.id]) || []);
      neighbors.forEach(function(nid) {
        if (!visited[nid]) queue.push({ id: nid, depth: cur.depth + 1 });
      });
    }
  }

  bfs('fwd', d.id, 2, descendants);
  bfs('rev', d.id, 2, ancestors);

  // Build subgraph data
  var subNodeIds = [d.id].concat(Object.keys(ancestors)).concat(Object.keys(descendants));
  var subNodes = [], subNodeMap = {};
  subNodeIds.forEach(function(eid) {
    var found = data.nodes.filter(function(n) { return n.id === eid; });
    if (found.length > 0) {
      var n = found[0];
      var role = 'current';
      if (ancestors[eid]) role = 'cause';
      if (descendants[eid]) role = 'effect';
      var copy = { id: n.id, name: n.name, role: role, importance: n.importance,
        chain: n.chain, turningPoint: n.turningPoint, description: n.description, participants: n.participants };
      subNodes.push(copy);
      subNodeMap[eid] = copy;
    }
  });

  var subLinks = [];
  data.links.forEach(function(l) {
    var s = typeof l.source === 'object' ? l.source.id : l.source;
    var t = typeof l.target === 'object' ? l.target.id : l.target;
    if (subNodeMap[s] && subNodeMap[t]) {
      subLinks.push({ source: s, target: t, type: l.type, strength: l.strength });
    }
  });

  // Render subgraph
  titleEl.textContent = '「' + d.name + '」前因后果';
  bodyEl.innerHTML = '<div class="nv-subgraph-viz" id="nv-subgraph-viz"></div>' +
    '<div class="nv-event-desc">' + (d.description || '暂无描述') + '</div>' +
    '<div class="nv-event-meta">' +
      '<span><span class="nv-meta-label">参与人物：</span>' + (d.participants ? d.participants.join('、') : '—') + '</span>' +
      '<span><span class="nv-meta-label">所属链：</span>' + (chainNames[d.chain] || '—') + '</span>' +
      '<span><span class="nv-meta-label">重要性：</span>' + Math.round(d.importance * 100) + '%</span>' +
      (d.turningPoint ? '<span><span class="nv-meta-label">转折点</span></span>' : '') +
    '</div>';

  overlay.classList.add('show');

  // D3 subgraph
  setTimeout(function() {
    var subContainer = document.getElementById('nv-subgraph-viz');
    if (!subContainer || typeof d3 === 'undefined') return;
    var sw = subContainer.offsetWidth || 600;
    var sh = 260;

    var sSvg = d3.select(subContainer).append('svg')
      .attr('width', sw).attr('height', sh);

    var sG = sSvg.append('g');
    var sZoom = d3.zoom().scaleExtent([0.5, 3])
      .on('zoom', function(event) { sG.attr('transform', event.transform); });
    sSvg.call(sZoom);

    // Simple force layout
    var sSim = d3.forceSimulation(subNodes)
      .force('link', d3.forceLink(subLinks).id(function(n) { return n.id; }).distance(120))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(sw / 2, sh / 2))
      .force('collision', d3.forceCollide(25));

    var sLink = sG.append('g').selectAll('line')
      .data(subLinks).join('line')
      .attr('stroke', '#999').attr('stroke-width', 1).attr('opacity', 0.5)
      .attr('marker-end', 'url(#nv-arrow-solid)');

    var sNode = sG.append('g').selectAll('g')
      .data(subNodes).join('g').attr('class', 'nv-sub-node');

    var roleColors = { cause: '#B8860B', current: '#8B2635', effect: '#2F4F4F' };
    sNode.append('rect')
      .attr('width', function(n) { return Math.max(n.name.length * 10 + 20, 70); })
      .attr('height', 28)
      .attr('x', function(n) { return -Math.max(n.name.length * 10 + 20, 70) / 2; })
      .attr('y', -14)
      .attr('rx', 3).attr('ry', 3)
      .attr('fill', function(n) { return (roleColors[n.role] || '#999') + '33'; })
      .attr('stroke', function(n) { return roleColors[n.role] || '#999'; })
      .attr('stroke-width', n.role === 'current' ? 2.5 : 1.5);

    sNode.append('text')
      .text(function(n) { return n.name; })
      .attr('text-anchor', 'middle').attr('dy', '0.35em')
      .attr('fill', 'var(--text-dark)').attr('font-size', 10);

    sSim.on('tick', function() {
      sLink.attr('x1', function(l) { return l.source.x; })
        .attr('y1', function(l) { return l.source.y; })
        .attr('x2', function(l) { return l.target.x; })
        .attr('y2', function(l) { return l.target.y; });
      sNode.attr('transform', function(n) {
        return 'translate(' + n.x + ',' + n.y + ')';
      });
    });

    // Center subgraph
    sSim.alpha(0.5).restart();
  }, 50);
}

// Close subgraph
document.addEventListener('click', function(e) {
  if (e.target.id === 'nv-modal-close' || e.target.closest('#nv-modal-close') ||
      (e.target.classList.contains('nv-overlay') && e.target.id === 'nv-overlay')) {
    document.getElementById('nv-overlay').classList.remove('show');
    // Clean up old subgraph SVG
    var subViz = document.getElementById('nv-subgraph-viz');
    if (subViz) subViz.innerHTML = '';
  }
});

/* ==================== 情感弧线可视化 ==================== */
var emotionArcInited = false;

function computePerParagraphEmotion() {
  var emotionData = getData('情感心理分析');
  if (!emotionData || !emotionData.情感曲线 || !emotionData.情感曲线.分析单元) return [];
  var units = emotionData.情感曲线.分析单元;
  var paragraphs = getParagraphs();
  if (!paragraphs || paragraphs.length === 0) return [];

  var paraEmotions = [];
  for (var pi = 0; pi < paragraphs.length; pi++) {
    var matched = null;
    for (var ui = 0; ui < units.length; ui++) {
      var rangeStr = units[ui].段落范围 || '';
      var parts = rangeStr.split('-');
      var start = parseInt(parts[0]) || 0;
      var end = parseInt(parts[1]) || start;
      if (pi >= start && pi <= end) { matched = units[ui]; break; }
    }
    paraEmotions.push({
      index: pi,
      value: matched ? matched.情感值 : 0,
      tone: matched ? matched.情感基调 : '平淡',
      happyCount: matched ? matched.开心词数 : 0,
      sadCount: matched ? matched.难过词数 : 0,
      unit: matched ? matched.单元序号 : null,
    });
  }
  return paraEmotions;
}

function computeSmoothedCurve(data, windowSize) {
  if (!data || data.length === 0) return [];
  var half = Math.floor(windowSize / 2);
  var result = [];
  for (var i = 0; i < data.length; i++) {
    var sum = 0, count = 0;
    for (var j = -half; j <= half; j++) {
      var idx = i + j;
      if (idx >= 0 && idx < data.length) { sum += data[idx].value; count++; }
    }
    result.push({
      index: data[i].index,
      value: count > 0 ? sum / count : 0,
      rawValue: data[i].value,
      tone: data[i].tone,
      unit: data[i].unit,
    });
  }
  return result;
}

function extractCharacterCurve(name) {
  var paraData = computePerParagraphEmotion();
  if (paraData.length === 0) return paraData;
  var chars = getCharacters();
  var matchChar = null;
  for (var ci = 0; ci < chars.length; ci++) {
    if (chars[ci].姓名 === name) { matchChar = chars[ci]; break; }
  }
  if (!matchChar) return paraData;

  var paragraphs = getParagraphs();
  for (var pi = 0; pi < paraData.length; pi++) {
    var text = paragraphs[pi] ? paragraphs[pi].text || '' : '';
    var nameCount = 0;
    var idx = 0;
    while ((idx = text.indexOf(name, idx)) !== -1) { nameCount++; idx += name.length; }
    var alias = matchChar.别名 || matchChar.alias || '';
    if (alias) {
      idx = 0;
      while ((idx = text.indexOf(alias, idx)) !== -1) { nameCount++; idx += alias.length; }
    }
    if (nameCount === 0) paraData[pi].value = 0;
  }
  return paraData;
}

function detectNarrativePatterns(curve) {
  var patterns = [];
  if (!curve || curve.length < 10) return patterns;

  var values = curve.map(function(d) { return d.value; });
  var n = values.length;
  var third = Math.floor(n / 3);
  var firstThird = values.slice(0, third);
  var midThird = values.slice(third, 2 * third);
  var lastThird = values.slice(2 * third);

  function avg(arr) { return arr.reduce(function(s, v) { return s + v; }, 0) / arr.length; }
  function trend(arr) {
    var xSum = 0, ySum = 0, xySum = 0, x2Sum = 0;
    for (var i = 0; i < arr.length; i++) {
      xSum += i; ySum += arr[i]; xySum += i * arr[i]; x2Sum += i * i;
    }
    var denom = arr.length * x2Sum - xSum * xSum;
    if (denom === 0) return 0;
    return (arr.length * xySum - xSum * ySum) / denom;
  }

  var firstAvg = avg(firstThird);
  var lastAvg = avg(lastThird);
  var overallTrend = trend(values);
  var midTrend = trend(midThird);
  var lastTrend = trend(lastThird);

  var volatility = 0;
  for (var i = 1; i < n; i++) { volatility += Math.abs(values[i] - values[i - 1]); }
  volatility /= n;

  var dropCount = 0;
  for (var i = 1; i < n; i++) { if (values[i] < values[i - 1] - 0.15) dropCount++; }
  var dropRatio = dropCount / n;

  var zeroCrossings = 0;
  for (var i = 1; i < n; i++) {
    if ((values[i] >= 0 && values[i - 1] < 0) || (values[i] < 0 && values[i - 1] >= 0)) zeroCrossings++;
  }

  // Pattern 1: 先扬后抑 (Rise then fall)
  if (firstAvg > 0.3 && overallTrend < -0.005 && lastAvg < firstAvg * 0.5) {
    patterns.push({
      id: 'rise-fall',
      label: '先扬后抑',
      icon: '↗↘',
      color: '#B8860B',
      desc: '情感从高点持续下滑，前半段积极情绪占主导，后半段逐渐走低，呈现倒V型轨迹。',
      detail: '前半段均值 ' + firstAvg.toFixed(2) + ' → 后半段均值 ' + lastAvg.toFixed(2),
    });
  }

  // Pattern 2: 持续下跌 (Continuous decline)
  if (overallTrend < -0.008 && lastAvg < -0.2 && dropRatio > 0.25) {
    patterns.push({
      id: 'decline',
      label: '持续下跌',
      icon: '⬇',
      color: '#8B2635',
      desc: '全篇情感整体呈下行趋势，后期深陷低谷，悲剧色彩浓厚。',
      detail: '整体斜率 ' + overallTrend.toFixed(4) + '，下跌段占比 ' + (dropRatio * 100).toFixed(0) + '%',
    });
  }

  // Pattern 3: 多次波动 (Multiple fluctuations)
  if (volatility > 0.25 && zeroCrossings >= 3) {
    patterns.push({
      id: 'fluctuation',
      label: '多次波动',
      icon: '〰',
      color: '#2F4F4F',
      desc: '情感频繁在正负值之间震荡，反映情节的反复与人物心理的拉扯。',
      detail: '波动率 ' + volatility.toFixed(2) + '，零轴穿越 ' + zeroCrossings + ' 次',
    });
  }

  // Pattern 4: 悲剧闭环 (Tragic closure)
  if (firstAvg > 0 && lastAvg < -0.3 && lastTrend < -0.01) {
    patterns.push({
      id: 'tragic-closure',
      label: '悲剧闭环',
      icon: '◉',
      color: '#5D4037',
      desc: '以积极开端、悲剧收场，结尾段情感加速下跌，符合经典悲剧叙事结构。',
      detail: '结尾段斜率 ' + lastTrend.toFixed(4) + '，结尾均值 ' + lastAvg.toFixed(2),
    });
  }

  return patterns;
}

function computeMetrics(curve) {
  if (!curve || curve.length === 0) return {};
  var values = curve.map(function(d) { return d.value; });
  var max = Math.max.apply(null, values);
  var min = Math.min.apply(null, values);
  var sum = values.reduce(function(s, v) { return s + v; }, 0);
  var mean = sum / values.length;
  var range = max - min;
  var positiveRatio = values.filter(function(v) { return v > 0; }).length / values.length;
  var negativeRatio = values.filter(function(v) { return v < 0; }).length / values.length;
  var neutralRatio = values.filter(function(v) { return v === 0; }).length / values.length;
  var std = Math.sqrt(values.reduce(function(s, v) { return s + (v - mean) * (v - mean); }, 0) / values.length);
  return {
    max: max, min: min, range: range, mean: mean, std: std,
    positiveRatio: positiveRatio, negativeRatio: negativeRatio, neutralRatio: neutralRatio,
  };
}

function renderEmotionArc(container, curve, options) {
  if (!container || !curve || curve.length === 0 || typeof d3 === 'undefined') {
    if (container) container.innerHTML = '<div class="ev-placeholder">数据不足，无法渲染情感弧线</div>';
    return false;
  }

  options = options || {};
  var width = container.offsetWidth || 860;
  var height = options.height || 340;
  var margin = { top: 20, right: 30, bottom: 45, left: 50 };
  var innerWidth = width - margin.left - margin.right;
  var innerHeight = height - margin.top - margin.bottom;
  var showArea = options.showArea !== false;

  container.innerHTML = '<div class="ev-tooltip" id="ev-tooltip"></div>';
  var svg = d3.select(container).append('svg')
    .attr('width', width).attr('height', height);

  var tooltip = container.querySelector('.ev-tooltip');

  var xScale = d3.scaleLinear()
    .domain([0, curve.length - 1])
    .range([0, innerWidth]);

  var yMin = d3.min(curve, function(d) { return d.value; });
  var yMax = d3.max(curve, function(d) { return d.value; });
  var yPad = Math.max(Math.abs(yMax - yMin) * 0.1, 0.2);
  var yScale = d3.scaleLinear()
    .domain([yMin - yPad, yMax + yPad])
    .range([innerHeight, 0]);

  var g = svg.append('g').attr('transform', 'translate(' + margin.left + ',' + margin.top + ')');

  // Zero line
  g.append('line')
    .attr('x1', 0).attr('x2', innerWidth)
    .attr('y1', yScale(0)).attr('y2', yScale(0))
    .attr('stroke', 'var(--ink-green)').attr('stroke-width', 1)
    .attr('stroke-dasharray', '4,4').attr('opacity', 0.4);

  // Gradient for area
  var gradId = 'ev-gradient-' + Math.random().toString(36).slice(2);
  var defs = svg.append('defs');
  var grad = defs.append('linearGradient').attr('id', gradId)
    .attr('x1', '0%').attr('y1', '0%').attr('x2', '0%').attr('y2', '100%');
  grad.append('stop').attr('offset', '0%').attr('stop-color', '#8B2635').attr('stop-opacity', 0.4);
  grad.append('stop').attr('offset', '50%').attr('stop-color', '#8B2635').attr('stop-opacity', 0.08);
  grad.append('stop').attr('offset', '100%').attr('stop-color', '#8B2635').attr('stop-opacity', 0.02);

  var lineGen = d3.line()
    .x(function(d) { return xScale(d.index); })
    .y(function(d) { return yScale(d.value); })
    .curve(d3.curveMonotoneX);

  var areaGen = d3.area()
    .x(function(d) { return xScale(d.index); })
    .y0(yScale(0))
    .y1(function(d) { return yScale(d.value); })
    .curve(d3.curveMonotoneX);

  // Area fill
  if (showArea) {
    g.append('path')
      .datum(curve)
      .attr('class', 'ev-area')
      .attr('d', areaGen)
      .attr('fill', 'url(#' + gradId + ')');
  }

  // Line
  g.append('path')
    .datum(curve)
    .attr('class', 'ev-line')
    .attr('d', lineGen)
    .attr('fill', 'none')
    .attr('stroke', '#8B2635')
    .attr('stroke-width', 2.5)
    .attr('opacity', 0.9);

  // Axes
  g.append('g')
    .attr('transform', 'translate(0,' + innerHeight + ')')
    .call(d3.axisBottom(xScale).ticks(Math.min(curve.length, 12)).tickFormat(function(d) { return '第' + (d + 1) + '段'; }))
    .selectAll('text')
    .attr('transform', 'rotate(-30)')
    .style('text-anchor', 'end')
    .attr('font-size', '9px')
    .attr('fill', 'var(--text-brown)');

  g.append('g')
    .call(d3.axisLeft(yScale).ticks(6))
    .selectAll('text')
    .attr('font-size', '9px')
    .attr('fill', 'var(--text-brown)');

  // Y-axis label
  g.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -innerHeight / 2)
    .attr('y', -38)
    .attr('text-anchor', 'middle')
    .attr('fill', 'var(--text-brown)')
    .attr('font-size', '11px')
    .style('font-family', 'var(--font-sub)')
    .text('情感值');

  // Turning points (significant changes)
  var turningPoints = [];
  for (var i = 2; i < curve.length - 2; i++) {
    var prevDelta = curve[i].value - curve[i - 1].value;
    var nextDelta = curve[i + 1].value - curve[i].value;
    var prevAvg = (curve[i - 2].value + curve[i - 1].value + curve[i].value) / 3;
    var nextAvg = (curve[i + 1].value + curve[i + 2].value + curve[i].value) / 3;
    if ((prevDelta * nextDelta < 0 && Math.abs(prevDelta - nextDelta) > 0.3) ||
        (curve[i].unit !== null && curve[i].unit !== curve[i - 1].unit)) {
      turningPoints.push(curve[i]);
    }
  }

  // Only keep top turning points (filter to max ~8)
  if (turningPoints.length > 8) {
    turningPoints.sort(function(a, b) { return Math.abs(b.value - (curve[b.index] ? curve[b.index].value : 0)) - Math.abs(a.value - (curve[a.index] ? curve[a.index].value : 0)); });
    turningPoints = turningPoints.slice(0, 8);
  }

  var tpGroup = g.append('g').attr('class', 'ev-turning-points');
  turningPoints.forEach(function(tp) {
    var isHigh = tp.value >= yScale.domain()[0] + (yScale.domain()[1] - yScale.domain()[0]) * 0.6;
    tpGroup.append('circle')
      .attr('cx', xScale(tp.index))
      .attr('cy', yScale(tp.value))
      .attr('r', 4)
      .attr('fill', isHigh ? '#B8860B' : '#8B2635')
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5)
      .attr('opacity', 0.85);

    tpGroup.append('text')
      .attr('x', xScale(tp.index))
      .attr('y', yScale(tp.value) + (isHigh ? -10 : 14))
      .attr('text-anchor', 'middle')
      .attr('font-size', '8px')
      .attr('fill', 'var(--text-brown)')
      .text(tp.value.toFixed(1));
  });

  // Overlay for tooltip
  var overlay = g.append('rect')
    .attr('width', innerWidth).attr('height', innerHeight)
    .attr('fill', 'none').attr('pointer-events', 'all');

  var focusLine = g.append('line')
    .attr('class', 'ev-focus-line')
    .attr('y1', 0).attr('y2', innerHeight)
    .attr('stroke', '#8B2635').attr('stroke-width', 1)
    .attr('opacity', 0);

  overlay.on('mousemove', function(event) {
    var rect = container.getBoundingClientRect();
    var mx = event.clientX - rect.left - margin.left;
    var idx = Math.round(xScale.invert(mx));
    idx = Math.max(0, Math.min(curve.length - 1, idx));
    var d = curve[idx];
    focusLine.attr('x1', xScale(d.index)).attr('x2', xScale(d.index)).attr('opacity', 0.5);
    tooltip.innerHTML = '<div class="ev-tt-title">第 ' + (d.index + 1) + ' 段</div>' +
      '<div class="ev-tt-row"><span class="ev-tt-label">情感值：</span>' + d.value.toFixed(2) + '</div>' +
      '<div class="ev-tt-row"><span class="ev-tt-label">基调：</span>' + d.tone + '</div>' +
      (d.unit ? '<div class="ev-tt-row"><span class="ev-tt-label">单元：</span>第 ' + d.unit + ' 单元</div>' : '');
    tooltip.style.left = (event.clientX - rect.left + 12) + 'px';
    tooltip.style.top = (event.clientY - rect.top - 12) + 'px';
    tooltip.classList.add('show');
  });

  overlay.on('mouseleave', function() {
    focusLine.attr('opacity', 0);
    tooltip.classList.remove('show');
  });

  return true;
}

function renderPatternCards(container, patterns) {
  if (!container) return;
  if (!patterns || patterns.length === 0) {
    container.innerHTML = '';
    return;
  }
  var html = '<div class="ev-patterns-header">模式识别</div><div class="ev-patterns-grid">';
  patterns.forEach(function(p) {
    html += '<div class="ev-pattern-card" style="border-left: 3px solid ' + p.color + ';">' +
      '<div class="ev-pattern-icon" style="color:' + p.color + ';">' + p.icon + '</div>' +
      '<div class="ev-pattern-body">' +
      '<div class="ev-pattern-label" style="color:' + p.color + ';">' + p.label + '</div>' +
      '<div class="ev-pattern-desc">' + p.desc + '</div>' +
      '<div class="ev-pattern-detail">' + p.detail + '</div>' +
      '</div></div>';
  });
  html += '</div>';
  container.innerHTML = html;
}

function renderMetrics(container, metrics) {
  if (!container) return;
  if (!metrics || Object.keys(metrics).length === 0) {
    container.innerHTML = '';
    return;
  }
  var items = [
    { label: '情感峰值', value: metrics.max.toFixed(2), color: '#B8860B' },
    { label: '情感谷值', value: metrics.min.toFixed(2), color: '#8B2635' },
    { label: '情感跨度', value: metrics.range.toFixed(2), color: '#2F4F4F' },
    { label: '情感均值', value: metrics.mean.toFixed(2), color: '#5D4037' },
    { label: '标准差', value: metrics.std.toFixed(2), color: '#6B4C3B' },
    { label: '正向占比', value: (metrics.positiveRatio * 100).toFixed(0) + '%', color: '#B8860B' },
    { label: '负向占比', value: (metrics.negativeRatio * 100).toFixed(0) + '%', color: '#8B2635' },
    { label: '中性占比', value: (metrics.neutralRatio * 100).toFixed(0) + '%', color: '#2F4F4F' },
  ];
  var html = '<div class="ev-metrics-header">量化指标</div><div class="ev-metrics-grid">';
  items.forEach(function(item) {
    html += '<div class="ev-metric-item"><div class="ev-metric-stat" style="color:' + item.color + ';">' + item.value + '</div><div class="ev-metric-label">' + item.label + '</div></div>';
  });
  html += '</div>';
  container.innerHTML = html;
}

function renderEmotionView() {
  if (emotionArcInited) return;
  emotionArcInited = true;
  var container = document.getElementById('ev-chart-container');
  if (!container) return;

  var paraData = computePerParagraphEmotion();
  if (paraData.length === 0) {
    container.innerHTML = '<div class="ev-placeholder">暂无情感分析数据</div>';
    return;
  }

  var windowSlider = document.getElementById('ev-smooth-window');
  var windowVal = document.getElementById('ev-smooth-val');
  var charSelect = document.getElementById('ev-character-select');
  var resetBtn = document.getElementById('ev-reset-btn');

  function updateView() {
    container.innerHTML = '';
    var w = parseInt(windowSlider.value);
    if (windowVal) windowVal.textContent = w;
    var name = charSelect ? charSelect.value : 'all';

    var rawData;
    if (name === 'all') rawData = paraData;
    else rawData = extractCharacterCurve(name);

    var curve = computeSmoothedCurve(rawData, w);
    renderEmotionArc(container, curve, { showArea: true });

    var patterns = detectNarrativePatterns(curve);
    renderPatternCards(document.getElementById('ev-patterns'), patterns);

    var metrics = computeMetrics(curve);
    renderMetrics(document.getElementById('ev-metrics'), metrics);
  }

  if (windowSlider._evListener) windowSlider.removeEventListener('input', windowSlider._evListener);
  windowSlider._evListener = updateView;
  windowSlider.addEventListener('input', updateView);

  if (charSelect) {
    if (charSelect._evListener) charSelect.removeEventListener('change', charSelect._evListener);
    charSelect._evListener = updateView;
    charSelect.addEventListener('change', updateView);
  }

  if (resetBtn) {
    if (resetBtn._evListener) resetBtn.removeEventListener('click', resetBtn._evListener);
    resetBtn._evListener = function() {
      windowSlider.value = 5;
      if (charSelect) charSelect.value = 'all';
      updateView();
    };
    resetBtn.addEventListener('click', resetBtn._evListener);
  }

  updateView();
}

/* ==================== 模块重入支持 ==================== */
// Expose for re-init when switching pages
window.reinitTextModule = function() { textModuleInited = false; };
window.reinitCharactersModule = function() { charactersModuleInited = false; pathFinderInited = false; };
window.reinitNarrativeModule = function() { narrativeModuleInited = false; emotionArcInited = false; };
window.reinitIntertextualityModule = function() { intertextualityModuleInited = false; };
window.reinitFindingsModule = function() { findingsModuleInited = false; };
