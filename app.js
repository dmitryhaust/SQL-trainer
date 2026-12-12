let SQL = null;
let db = null;
let currentTask = null;
let currentModule = null;
let bannerBriefVisible = false;
let peekVisible = false;
let currentPeekTable = 'orders';
let selectedErTable = null;
let activeWeekFilter = 'all';
let collapsedBriefs = new Set();
let solvedSet = new Set(JSON.parse(localStorage.getItem('be_solved_tasks_v2') || '[]'));

// --- SQL Syntax Highlighting Engine ---
const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE', 'ILIKE',
  'IS', 'NULL', 'AS', 'DISTINCT', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
  'GROUP', 'HAVING', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'ON',
  'UNION', 'ALL', 'WITH', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'OVER', 'PARTITION',
  'CREATE', 'TABLE', 'DROP', 'ALTER', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'PRIMARY', 'KEY', 'REFERENCES', 'INTEGER', 'TEXT', 'NUMERIC', 'REAL',
  'BOOLEAN', 'TRUE', 'FALSE', 'EXISTS', 'IF', 'PRAGMA', 'EXPLAIN'
]);

const SQL_FUNCTIONS = new Set([
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROW_NUMBER', 'RANK', 'DENSE_RANK',
  'COALESCE', 'NULLIF', 'ROUND', 'LOWER', 'UPPER', 'LENGTH', 'SUBSTR', 'TRIM', 'DATE', 'DATETIME'
]);

function highlightSQLText(raw) {
  let out = '';
  let i = 0;
  const n = raw.length;
  while (i < n) {
    if (raw[i] === '-' && raw[i + 1] === '-') {
      let end = raw.indexOf('\n', i);
      if (end === -1) end = n;
      out += `<span class="tok-com">${esc(raw.slice(i, end))}</span>`;
      i = end;
      continue;
    }
    if (raw[i] === "'") {
      let j = i + 1;
      while (j < n) {
        if (raw[j] === "'" && raw[j + 1] === "'") { j += 2; continue; }
        if (raw[j] === "'") { j++; break; }
        j++;
      }
      out += `<span class="tok-str">${esc(raw.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(raw[i])) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_]/.test(raw[j])) j++;
      const word = raw.slice(i, j);
      const upper = word.toUpperCase();
      if (SQL_KEYWORDS.has(upper)) {
        out += `<span class="tok-kw">${esc(word)}</span>`;
      } else if (SQL_FUNCTIONS.has(upper)) {
        out += `<span class="tok-fn">${esc(word)}</span>`;
      } else {
        out += esc(word);
      }
      i = j;
      continue;
    }
    if (/[0-9]/.test(raw[i]) && (i === 0 || !/[a-zA-Z_]/.test(raw[i - 1]))) {
      let j = i;
      while (j < n && /[0-9.]/.test(raw[j])) j++;
      out += `<span class="tok-num">${esc(raw.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    out += esc(raw[i]);
    i++;
  }
  if (raw.endsWith('\n')) out += ' ';
  return out;
}

function updateSyntaxHighlight() {
  const editor = document.getElementById('sqlEditor');
  const layer = document.getElementById('sqlHighlight');
  layer.innerHTML = highlightSQLText(editor.value);
  layer.scrollTop = editor.scrollTop;
  layer.scrollLeft = editor.scrollLeft;
}

const sqlEditorEl = document.getElementById('sqlEditor');
sqlEditorEl.addEventListener('input', updateSyntaxHighlight);
sqlEditorEl.addEventListener('scroll', () => {
  const layer = document.getElementById('sqlHighlight');
  layer.scrollTop = sqlEditorEl.scrollTop;
  layer.scrollLeft = sqlEditorEl.scrollLeft;
});

// Изменение высоты окна редактора перетаскиванием нижней границы
(function initEditorResizer() {
  const resizer = document.getElementById('editorResizer');
  const wrapper = document.getElementById('codeWrapper');
  if (!resizer || !wrapper) return;

  let isResizing = false;
  let startY = 0;
  let startHeight = 0;

  resizer.addEventListener('pointerdown', (e) => {
    isResizing = true;
    startY = e.clientY;
    startHeight = wrapper.offsetHeight;
    resizer.classList.add('active');
    document.body.style.cursor = 'ns-resize';
    e.preventDefault();
  });

  window.addEventListener('pointermove', (e) => {
    if (!isResizing) return;
    const newHeight = Math.max(90, Math.min(520, startHeight + (e.clientY - startY)));
    wrapper.style.height = newHeight + 'px';
  });

  window.addEventListener('pointerup', () => {
    if (!isResizing) return;
    isResizing = false;
    resizer.classList.remove('active');
    document.body.style.cursor = '';
  });
})();

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-tab');
    activateTab(target);
  });
});

function activateTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tabName);
  });
  document.querySelectorAll('.view').forEach(v => {
    v.classList.toggle('active', v.id === 'view-' + tabName);
  });
  if (tabName === 'schema') renderSchemaView();
  if (tabName === 'tasks') renderTasksView();
  if (tabName === 'data') loadSupabaseConfigToUI();
  if (tabName === 'editor') {
    renderPeekDrawer();
    updateSyntaxHighlight();
  }
}

document.getElementById('peekToggleBtn').addEventListener('click', () => {
  peekVisible = !peekVisible;
  document.getElementById('peekDrawer').classList.toggle('open', peekVisible);
  document.getElementById('peekArrow').textContent = peekVisible ? '▾' : '▸';
  document.getElementById('peekStateText').textContent = peekVisible ? 'Скрыть' : 'Открыть';
  if (peekVisible) renderPeekDrawer();
});

async function bootstrapSQLite() {
  updateSyntaxHighlight();
  loadSupabaseConfigToUI();
  try {
    SQL = await initSqlJs({
      locateFile: file => `./${file}`
    });

    const savedB64 = localStorage.getItem('be_sqlite_b64');
    if (savedB64) {
      const bin = Uint8Array.from(atob(savedB64), c => c.charCodeAt(0));
      db = new SQL.Database(bin);
    } else {
      db = new SQL.Database();
      db.run(BYSTROEDA_SEED);
      persistDB();
    }
    document.getElementById('engineBadge').textContent = 'SQLite 3';
    renderPeekDrawer();
    renderSchemaView();
    renderTasksView();
    syncProgressWithSupabase(false);
  } catch (e) {
    document.getElementById('engineBadge').textContent = 'Ошибка БД';
    document.getElementById('engineBadge').style.color = 'var(--red)';
    setStatus('Не удалось загрузить движок SQLite: ' + e.message, false, 0);
  }
}

function persistDB() {
  if (!db) return;
  try {
    const data = db.export();
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < data.length; i += chunk) {
      binary += String.fromCharCode.apply(null, data.subarray(i, i + chunk));
    }
    localStorage.setItem('be_sqlite_b64', btoa(binary));
  } catch (e) {}
}

function resetToDefaultDB() {
  if (!SQL) return;
  if (!confirm('Сбросить базу данных к исходным таблицам БыстроЕды?')) return;
  db = new SQL.Database();
  db.run(BYSTROEDA_SEED);
  persistDB();
  currentPeekTable = 'orders';
  renderPeekDrawer();
  renderSchemaView();
  setStatus('База БыстроЕды восстановлена', true, 0);
}

function getTableNames() {
  if (!db) return [];
  const res = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid;");
  if (!res.length) return [];
  return res[0].values.map(v => v[0]);
}

function renderPeekDrawer() {
  const names = getTableNames();
  const chipsEl = document.getElementById('peekChips');
  const labelEl = document.getElementById('peekLabelName');
  const statsEl = document.getElementById('peekStats');
  const wrapEl = document.getElementById('peekTableWrap');

  if (!names.length) {
    labelEl.textContent = '';
    chipsEl.innerHTML = '';
    wrapEl.innerHTML = '<div style="padding:10px; font-size:12px; color:var(--text-dim);">Нет таблиц</div>';
    return;
  }
  if (!names.includes(currentPeekTable)) currentPeekTable = names[0];
  labelEl.textContent = `(${currentPeekTable})`;

  chipsEl.innerHTML = names.map(n =>
    `<button class="chip ${n === currentPeekTable ? 'active' : ''}" onclick="selectPeek('${n}')">${esc(n)}</button>`
  ).join('');

  try {
    const res = db.exec(`SELECT * FROM "${currentPeekTable}" LIMIT 30;`);
    const cntRes = db.exec(`SELECT COUNT(*) FROM "${currentPeekTable}";`);
    const totalRows = cntRes[0].values[0][0];
    statsEl.textContent = `Таблица: ${currentPeekTable} · строк: ${totalRows}`;

    if (!res.length) {
      const info = db.exec(`PRAGMA table_info("${currentPeekTable}");`);
      const cols = info.length ? info[0].values.map(r => r[1]).join(', ') : '';
      wrapEl.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--text-dim);">Пустая таблица (${esc(cols)})</div>`;
      return;
    }
    wrapEl.innerHTML = buildHtmlTable(res[0].columns, res[0].values);
  } catch (e) {
    wrapEl.innerHTML = `<div style="padding:10px; color:var(--red); font-size:12px;">${esc(e.message)}</div>`;
  }
}

function selectPeek(name) {
  currentPeekTable = name;
  renderPeekDrawer();
}

function insertCurrentPeekName() {
  if (currentPeekTable) ins(currentPeekTable + ' ');
}

function ins(txt) {
  const el = document.getElementById('sqlEditor');
  const s = el.selectionStart, e = el.selectionEnd;
  el.value = el.value.slice(0, s) + txt + el.value.slice(e);
  el.selectionStart = el.selectionEnd = s + txt.length;
  updateSyntaxHighlight();
  el.focus();
}

function clearEditorSQL() {
  const el = document.getElementById('sqlEditor');
  el.value = '';
  updateSyntaxHighlight();
  el.focus();
}

function formatEditorSQL() {
  const el = document.getElementById('sqlEditor');
  if (!el || !el.value.trim()) return;

  const raw = el.value;

  // 1. Токенизатор: разбивает SQL на слова, строки, комментарии, скобки и знаки без потери смысла
  const tokens = [];
  let i = 0;
  const n = raw.length;
  while (i < n) {
    if (/\s/.test(raw[i])) {
      while (i < n && /\s/.test(raw[i])) i++;
      tokens.push({ type: 'ws', val: ' ' });
      continue;
    }
    if (raw[i] === '-' && raw[i + 1] === '-') {
      let end = raw.indexOf('\n', i);
      if (end === -1) end = n;
      tokens.push({ type: 'com', val: raw.slice(i, end) });
      i = end;
      continue;
    }
    if (raw[i] === "'") {
      let j = i + 1;
      while (j < n) {
        if (raw[j] === "'" && raw[j + 1] === "'") { j += 2; continue; }
        if (raw[j] === "'") { j++; break; }
        j++;
      }
      tokens.push({ type: 'str', val: raw.slice(i, j) });
      i = j;
      continue;
    }
    if (raw[i] === '(' || raw[i] === ')') {
      tokens.push({ type: 'paren', val: raw[i] });
      i++;
      continue;
    }
    if (raw[i] === ',' || raw[i] === ';') {
      tokens.push({ type: 'punct', val: raw[i] });
      i++;
      continue;
    }
    // Составные операторы сравнения и JSONB (->>, ->, !=, <>, <=, >=)
    const twoChar = raw.slice(i, i + 2);
    const threeChar = raw.slice(i, i + 3);
    if (threeChar === '->>') {
      tokens.push({ type: 'op', val: '->>' });
      i += 3;
      continue;
    }
    if (['!=', '<>', '<=', '>=', '->', '||'].includes(twoChar)) {
      tokens.push({ type: 'op', val: twoChar });
      i += 2;
      continue;
    }
    if (['=', '<', '>', '+', '-', '*', '/'].includes(raw[i])) {
      tokens.push({ type: 'op', val: raw[i] });
      i++;
      continue;
    }
    if (/[a-zA-Z0-9_.]/.test(raw[i])) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_.]/.test(raw[j])) j++;
      tokens.push({ type: 'word', val: raw.slice(i, j) });
      i = j;
      continue;
    }
    tokens.push({ type: 'other', val: raw[i] });
    i++;
  }

  // 2. Словарь ключевых слов и функций (приводим к UPPERCASE)
  const UPPER_SET = new Set([
    'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC',
    'LIMIT', 'OFFSET', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'ON', 'USING',
    'AND', 'OR', 'NOT', 'IN', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE', 'IS', 'NULL', 'TRUE', 'FALSE',
    'AS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'WITH', 'RECURSIVE', 'UNION', 'ALL', 'INTERSECT', 'EXCEPT',
    'OVER', 'PARTITION', 'ROWS', 'RANGE', 'UNBOUNDED', 'PRECEDING', 'FOLLOWING', 'CURRENT', 'ROW',
    'CAST', 'FILTER', 'NULLS', 'FIRST', 'LAST', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'INSERT', 'INTO',
    'VALUES', 'UPDATE', 'SET', 'DELETE', 'PRIMARY', 'KEY', 'REFERENCES', 'PRAGMA', 'EXPLAIN',
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'ABS', 'CEIL', 'FLOOR', 'COALESCE', 'NULLIF',
    'IFNULL', 'IIF', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD',
    'LOWER', 'UPPER', 'TRIM', 'LENGTH', 'SUBSTR', 'SUBSTRING', 'REPLACE', 'CONCAT',
    'DATE', 'TIME', 'DATETIME', 'STRFTIME', 'EXTRACT', 'DATE_TRUNC', 'NOW',
    'INTEGER', 'INT', 'BIGINT', 'NUMERIC', 'DECIMAL', 'REAL', 'FLOAT', 'TEXT', 'VARCHAR', 'BOOLEAN', 'TIMESTAMP', 'JSONB'
  ]);

  // Убираем пробелы и склеиваем составные ключевые слова
  const clean = tokens.filter(t => t.type !== 'ws');
  const merged = [];
  const COMPOUNDS = [
    ['LEFT', 'OUTER', 'JOIN'], ['RIGHT', 'OUTER', 'JOIN'], ['FULL', 'OUTER', 'JOIN'],
    ['IS', 'NOT', 'NULL'], ['UNION', 'ALL'],
    ['LEFT', 'JOIN'], ['RIGHT', 'JOIN'], ['INNER', 'JOIN'], ['FULL', 'JOIN'], ['CROSS', 'JOIN'],
    ['GROUP', 'BY'], ['ORDER', 'BY'], ['PARTITION', 'BY'], ['IS', 'NULL'], ['NOT', 'IN'], ['NOT', 'LIKE']
  ];

  for (let k = 0; k < clean.length; k++) {
    let matched = false;
    for (const seq of COMPOUNDS) {
      if (k + seq.length <= clean.length) {
        const ok = seq.every((w, idx) => clean[k + idx].type === 'word' && clean[k + idx].val.toUpperCase() === w);
        if (ok) {
          merged.push({ type: 'kw', val: seq.join(' ') });
          k += seq.length - 1;
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      const tok = clean[k];
      if (tok.type === 'word') {
        const up = tok.val.toUpperCase();
        if (!tok.val.includes('.') && UPPER_SET.has(up)) {
          merged.push({ type: 'kw', val: up });
        } else {
          merged.push({ type: 'id', val: tok.val });
        }
      } else {
        merged.push(tok);
      }
    }
  }

  // 3. Построение отформатированного текста со стеком вложенности
  let out = '';
  let indent = 0;
  let inSelectCols = false;
  const parenStack = [];
  let caseDepth = 0;

  const nl = (extra = 0) => '\n' + '  '.repeat(Math.max(0, indent + extra));
  const ensureSpace = () => {
    if (out.length > 0 && !/[\s(]$/.test(out)) out += ' ';
  };

  const TOP_CLAUSES = new Set([
    'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
    'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN',
    'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'JOIN',
    'UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT'
  ]);

  for (let idx = 0; idx < merged.length; idx++) {
    const t = merged[idx];
    const prev = merged[idx - 1];
    const next = merged[idx + 1];

    if (t.type === 'com') {
      ensureSpace();
      out += t.val + nl();
      continue;
    }

    if (t.type === 'kw') {
      const v = t.val;

      if (v === 'WITH') {
        if (out.length > 0) out += nl();
        out += 'WITH';
        inSelectCols = false;
        continue;
      }

      if (TOP_CLAUSES.has(v)) {
        inSelectCols = (v === 'SELECT');
        if (out.length > 0) out += nl();
        out += v;
        if (v === 'SELECT' && next && next.val !== 'DISTINCT') {
          out += nl(1);
        }
        continue;
      }

      if (v === 'DISTINCT' && prev && prev.val === 'SELECT') {
        out += ' DISTINCT' + nl(1);
        continue;
      }

      if (v === 'ON' && parenStack[parenStack.length - 1] !== 'func') {
        out += nl(2) + 'ON';
        continue;
      }

      if ((v === 'AND' || v === 'OR') && parenStack[parenStack.length - 1] !== 'func' && caseDepth === 0) {
        const isBetweenAnd = prev && merged[idx - 2] && merged[idx - 3] && merged[idx - 3].val === 'BETWEEN';
        if (!isBetweenAnd) {
          out += nl(1) + v;
          continue;
        }
      }

      if (v === 'CASE') {
        ensureSpace();
        out += 'CASE';
        caseDepth++;
        indent++;
        continue;
      }

      if (v === 'WHEN' || v === 'ELSE') {
        out += nl() + v;
        continue;
      }

      if (v === 'END') {
        indent = Math.max(0, indent - 1);
        caseDepth = Math.max(0, caseDepth - 1);
        out += nl() + 'END';
        continue;
      }

      ensureSpace();
      out += v;
      continue;
    }

    if (t.type === 'paren') {
      if (t.val === '(') {
        const isSubquery = next && (next.val === 'SELECT' || next.val === 'WITH');
        const isCte = prev && prev.val === 'AS' && isSubquery;
        if (isSubquery) {
          ensureSpace();
          out += '(';
          indent++;
          parenStack.push(isCte ? 'cte' : 'subquery');
        } else {
          if (prev && (prev.type === 'kw' || prev.type === 'id')) {
            if (['WHERE', 'AND', 'OR', 'ON', 'WHEN', 'THEN', 'ELSE'].includes(prev.val)) ensureSpace();
          } else {
            ensureSpace();
          }
          out += '(';
          parenStack.push('func');
        }
      } else {
        const kind = parenStack.pop();
        if (kind === 'subquery' || kind === 'cte') {
          indent = Math.max(0, indent - 1);
          out += nl() + ')';
        } else {
          out += ')';
        }
      }
      continue;
    }

    if (t.type === 'punct') {
      if (t.val === ',') {
        out += ',';
        const topParen = parenStack[parenStack.length - 1];
        if ((inSelectCols && !topParen && caseDepth === 0) || (topParen === 'cte' && next && next.type === 'id')) {
          out += nl(inSelectCols ? 1 : 0);
        } else {
          out += ' ';
        }
      } else if (t.val === ';') {
        out += ';';
        inSelectCols = false;
      }
      continue;
    }

    if (t.type === 'op') {
      if (t.val === '->' || t.val === '->>') {
        out += t.val;
      } else if (t.val === '-' && prev && (prev.type === 'op' || prev.val === '(' || prev.type === 'kw')) {
        ensureSpace();
        out += '-';
      } else {
        ensureSpace();
        out += t.val;
      }
      continue;
    }

    ensureSpace();
    out += t.val;
  }

  el.value = out.trim();
  if (typeof updateSyntaxHighlight === 'function') {
    updateSyntaxHighlight();
  }

  // Авто-подстройка высоты окна под длинный запрос
  const wrapper = document.getElementById('codeWrapper');
  if (wrapper) {
    const lines = el.value.split('\n').length;
    const needed = Math.min(360, Math.max(wrapper.offsetHeight, lines * 21 + 24));
    wrapper.style.height = needed + 'px';
  }
}

function setStatus(text, isOk, ms) {
  const bar = document.getElementById('statusBar');
  bar.className = 'status ' + (isOk ? 'ok' : 'err');
  document.getElementById('statusMsg').textContent = text;
  document.getElementById('statusTime').textContent = ms + ' мс';
}

function executeEditorSQL() {
  if (!db) return;
  const query = document.getElementById('sqlEditor').value.trim();
  if (!query) return;
  const t0 = performance.now();
  try {
    const results = db.exec(query);
    const ms = Math.round(performance.now() - t0);
    persistDB();
    renderPeekDrawer();
    if (!results.length) {
      const changed = db.getRowsModified();
      setStatus(`Выполнено успешно (изменено строк: ${changed})`, true, ms);
      document.getElementById('resultBox').innerHTML =
        `<div style="padding:16px; color:var(--green); font-size:13px;">Команда выполнена. Изменено строк: ${changed}.</div>`;
    } else {
      const last = results[results.length - 1];
      setStatus(`Найдено строк: ${last.values.length}`, true, ms);
      document.getElementById('resultBox').innerHTML = buildHtmlTable(last.columns, last.values);
    }
  } catch (err) {
    const ms = Math.round(performance.now() - t0);
    setStatus('Ошибка SQL: ' + err.message, false, ms);
    document.getElementById('resultBox').innerHTML =
      `<div style="padding:14px; color:var(--red); font-family:var(--mono); font-size:12.5px;">${esc(err.message)}</div>`;
  }
}

function buildHtmlTable(cols, rows) {
  if (!rows.length) {
    return '<div style="padding:14px; color:var(--text-dim); font-size:12.5px;">Запрос вернул 0 строк.</div>';
  }
  let h = '<table><thead><tr>';
  cols.forEach(c => h += `<th>${esc(c)}</th>`);
  h += '</tr></thead><tbody>';
  rows.forEach(r => {
    h += '<tr>';
    r.forEach(val => {
      if (val === null || val === undefined) h += '<td class="null-cell">NULL</td>';
      else h += `<td>${esc(String(val))}</td>`;
    });
    h += '</tr>';
  });
  h += '</tbody></table>';
  return h;
}

// --- INTERACTIVE ER DIAGRAM RENDERER (PAN, DRAG & ZOOM) ---
let currentErRelations = [];
let erInteractionsBound = false;
let erZoom = 1;

const DEFAULT_ER_POSITIONS = {
  'users':       { x: 36,  y: 32 },
  'products':    { x: 36,  y: 250 },
  'orders':      { x: 340, y: 110 },
  'payments':    { x: 650, y: 32 },
  'order_items': { x: 650, y: 250 }
};

function getSavedErPositions() {
  try {
    return JSON.parse(localStorage.getItem('be_er_positions_v1') || '{}');
  } catch (e) {
    return {};
  }
}

function saveErPosition(name, x, y) {
  const saved = getSavedErPositions();
  saved[name] = { x: Math.round(x), y: Math.round(y) };
  localStorage.setItem('be_er_positions_v1', JSON.stringify(saved));
}

function applyErZoom() {
  const board = document.getElementById('erBoard');
  const stage = document.getElementById('erStage');
  const label = document.getElementById('erZoomLabel');
  if (!board) return;

  board.style.transform = `scale(${erZoom})`;
  if (stage) {
    stage.style.width = Math.round(1500 * erZoom) + 'px';
    stage.style.height = Math.round(950 * erZoom) + 'px';
  }
  if (label) label.textContent = Math.round(erZoom * 100) + '%';

  requestAnimationFrame(() => drawErLines(currentErRelations));
}

function changeErZoom(delta) {
  erZoom = Math.max(0.5, Math.min(1.6, +(erZoom + delta).toFixed(2)));
  applyErZoom();
}

function resetErZoom() {
  erZoom = 1;
  applyErZoom();
}

function resetErLayout() {
  localStorage.removeItem('be_er_positions_v1');
  erZoom = 1;
  const vp = document.getElementById('erViewport');
  if (vp) {
    vp.scrollLeft = 0;
    vp.scrollTop = 0;
  }
  renderSchemaView();
}

function initErCanvasInteractions() {
  if (erInteractionsBound) return;
  const vp = document.getElementById('erViewport');
  const board = document.getElementById('erBoard');
  if (!vp || !board) return;
  erInteractionsBound = true;

  let mode = null;
  let startX = 0, startY = 0;
  let origScrollLeft = 0, origScrollTop = 0;
  let dragBox = null, dragTableName = null;
  let origBoxLeft = 0, origBoxTop = 0;
  let hasMoved = false;

  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.08 : -0.08;
    changeErZoom(step);
  }, { passive: false });

  board.addEventListener('pointerdown', (e) => {
    const header = e.target.closest('.er-box-header');
    if (!header || e.target.closest('.er-box-actions')) return;

    const box = header.closest('.er-box');
    if (!box) return;

    mode = 'drag';
    dragBox = box;
    dragTableName = box.dataset.table;
    startX = e.clientX;
    startY = e.clientY;
    origBoxLeft = parseFloat(box.style.left) || 0;
    origBoxTop = parseFloat(box.style.top) || 0;
    hasMoved = false;

    box.classList.add('dragging');
    e.stopPropagation();
  });

  vp.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.er-box')) return;
    mode = 'pan';
    startX = e.clientX;
    startY = e.clientY;
    origScrollLeft = vp.scrollLeft;
    origScrollTop = vp.scrollTop;
    hasMoved = false;
    vp.classList.add('panning');
  });

  window.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;

    if (mode === 'pan') {
      vp.scrollLeft = origScrollLeft - dx;
      vp.scrollTop = origScrollTop - dy;
    } else if (mode === 'drag' && dragBox) {
      const maxX = board.offsetWidth - dragBox.offsetWidth - 10;
      const maxY = board.offsetHeight - dragBox.offsetHeight - 10;
      const nx = Math.max(10, Math.min(maxX, origBoxLeft + dx / erZoom));
      const ny = Math.max(10, Math.min(maxY, origBoxTop + dy / erZoom));
      dragBox.style.left = nx + 'px';
      dragBox.style.top = ny + 'px';
      drawErLines(currentErRelations);
    }
  });

  window.addEventListener('pointerup', () => {
    if (mode === 'pan') {
      vp.classList.remove('panning');
    } else if (mode === 'drag' && dragBox) {
      dragBox.classList.remove('dragging');
      if (hasMoved && dragTableName) {
        saveErPosition(dragTableName, parseFloat(dragBox.style.left), parseFloat(dragBox.style.top));
      } else if (!hasMoved && dragTableName) {
        toggleSelectErTable(dragTableName);
      }
      dragBox = null;
      dragTableName = null;
    }
    mode = null;
  });
}

function renderSchemaView() {
  if (!db) return;
  initErCanvasInteractions();

  const names = getTableNames();
  const board = document.getElementById('erBoard');
  const savedPos = getSavedErPositions();
  currentErRelations = [];

  let boxesHtml = '';
  names.forEach((name, idx) => {
    const info = db.exec(`PRAGMA table_info("${name}");`);
    const fkInfo = db.exec(`PRAGMA foreign_key_list("${name}");`);
    const fkCols = new Set();
    if (fkInfo.length) {
      fkInfo[0].values.forEach(row => {
        fkCols.add(row[3]);
        currentErRelations.push({
          fromTable: name,
          fromCol: row[3],
          toTable: row[2],
          toCol: row[4] || 'id'
        });
      });
    }

    const pos = savedPos[name] || DEFAULT_ER_POSITIONS[name] || {
      x: 40 + (idx % 3) * 280,
      y: 40 + Math.floor(idx / 3) * 230
    };

    const isSelected = selectedErTable === name;

    const rowsHtml = info.length ? info[0].values.map(col => {
      const colName = col[1];
      const colType = (col[2] || 'ANY').replace(/\(.*\)/, '');
      const isPk = col[5] > 0;
      const isFk = fkCols.has(colName);
      return `
        <div class="er-field-row" data-er-row="${esc(name)}.${esc(colName)}">
          <div class="er-field-left">
            ${isPk ? '<span class="key-badge key-pk">PK</span>' : ''}
            ${isFk ? '<span class="key-badge key-fk">FK</span>' : ''}
            <span>${esc(colName)}</span>
          </div>
          <span class="er-field-type">${esc(colType)}</span>
        </div>
      `;
    }).join('') : '';

    boxesHtml += `
      <div class="er-box ${isSelected ? 'selected' : ''}" id="er-box-${esc(name)}" data-table="${esc(name)}" style="left:${pos.x}px; top:${pos.y}px;">
        <div class="er-box-header">
          <span class="er-box-title">${esc(name)}</span>
          <div class="er-box-actions" onpointerdown="event.stopPropagation()">
            <button class="er-mini-btn" title="Открыть данные" onclick="openTableInEditor('${esc(name)}')">Данные</button>
            <button class="er-mini-del" title="Удалить таблицу" onclick="dropTable('${esc(name)}')">✕</button>
          </div>
        </div>
        <div>${rowsHtml}</div>
      </div>
    `;
  });

  board.innerHTML = `<svg id="erSvgOverlay"></svg>` + boxesHtml;
  applyErZoom();
}

function toggleSelectErTable(name) {
  selectedErTable = (selectedErTable === name) ? null : name;
  renderSchemaView();
}

function drawErLines(relations) {
  const board = document.getElementById('erBoard');
  const svg = document.getElementById('erSvgOverlay');
  if (!board || !svg) return;

  svg.setAttribute('width', board.offsetWidth);
  svg.setAttribute('height', board.offsetHeight);

  document.querySelectorAll('.er-field-row').forEach(el => el.classList.remove('hl-row'));

  let svgContent = '';
  relations.forEach((rel, idx) => {
    const fromEl = board.querySelector(`[data-er-row="${rel.fromTable}.${rel.fromCol}"]`);
    const toEl = board.querySelector(`[data-er-row="${rel.toTable}.${rel.toCol}"]`);
    const fromBox = document.getElementById(`er-box-${rel.fromTable}`);
    const toBox = document.getElementById(`er-box-${rel.toTable}`);
    if (!fromEl || !toEl || !fromBox || !toBox) return;

    const isHighlighted = selectedErTable &&
      (selectedErTable === rel.fromTable || selectedErTable === rel.toTable);

    if (isHighlighted) {
      fromEl.classList.add('hl-row');
      toEl.classList.add('hl-row');
    }

    const fLeft = fromBox.offsetLeft;
    const fRight = fLeft + fromBox.offsetWidth;
    const fY = fromBox.offsetTop + fromEl.offsetTop + fromEl.offsetHeight / 2;

    const tLeft = toBox.offsetLeft;
    const tRight = tLeft + toBox.offsetWidth;
    const tY = toBox.offsetTop + toEl.offsetTop + toEl.offsetHeight / 2;

    let x1, x2, dir1, dir2;
    const stub = 18 + (idx % 4) * 6;

    if (fLeft > tRight + 24) {
      x1 = fLeft;
      dir1 = -1;
      x2 = tRight;
      dir2 = 1;
    } else if (fRight + 24 < tLeft) {
      x1 = fRight;
      dir1 = 1;
      x2 = tLeft;
      dir2 = -1;
    } else {
      const goRight = (fRight + tRight) / 2 < board.offsetWidth / 2;
      if (goRight) {
        x1 = fRight;
        dir1 = 1;
        x2 = tRight;
        dir2 = 1;
      } else {
        x1 = fLeft;
        dir1 = -1;
        x2 = tLeft;
        dir2 = -1;
      }
    }

    let pathD = '';
    if (dir1 !== dir2) {
      const midX = (x1 + x2) / 2 + ((idx % 3) - 1) * 8;
      pathD = `M ${x1} ${fY} L ${midX} ${fY} L ${midX} ${tY} L ${x2} ${tY}`;
    } else {
      const outerX = dir1 === 1
        ? Math.max(x1, x2) + stub
        : Math.min(x1, x2) - stub;
      pathD = `M ${x1} ${fY} L ${outerX} ${fY} L ${outerX} ${tY} L ${x2} ${tY}`;
    }

    const strokeColor = isHighlighted ? '#d9be75' : '#8f72b5';
    const strokeWidth = isHighlighted ? '2.2' : '1.6';
    const labelColor = isHighlighted ? '#d9be75' : '#b392d6';

    svgContent += `<path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`;
    svgContent += `<circle cx="${x1}" cy="${fY}" r="3" fill="${strokeColor}" />`;
    svgContent += `<circle cx="${x2}" cy="${tY}" r="3" fill="${strokeColor}" />`;

    const fkLabelX = x1 + dir1 * 11;
    const pkLabelX = x2 + dir2 * 10;
    svgContent += `<text x="${fkLabelX}" y="${fY - 5}" fill="${labelColor}" font-family="monospace" font-size="12" font-weight="bold" text-anchor="middle">∞</text>`;
    svgContent += `<text x="${pkLabelX}" y="${tY - 5}" fill="${labelColor}" font-family="monospace" font-size="11" font-weight="bold" text-anchor="middle">1</text>`;
  });

  svg.innerHTML = svgContent;
}

window.addEventListener('resize', () => {
  if (document.getElementById('view-schema').classList.contains('active')) {
    renderSchemaView();
  }
});

function openTableInEditor(name) {
  currentPeekTable = name;
  peekVisible = true;
  document.getElementById('peekDrawer').classList.add('open');
  document.getElementById('peekArrow').textContent = '▾';
  document.getElementById('peekStateText').textContent = 'Скрыть';
  activateTab('editor');
}

function dropTable(name) {
  if (!confirm(`Удалить таблицу "${name}"?`)) return;
  db.run(`DROP TABLE "${name}";`);
  persistDB();
  renderSchemaView();
}

function createTableFromUI() {
  const name = document.getElementById('newTblName').value.trim();
  const cols = document.getElementById('newTblCols').value.trim();
  if (!name || !cols) return alert('Заполните имя таблицы и столбцы');
  try {
    db.run(`CREATE TABLE "${name}" (${cols});`);
    persistDB();
    document.getElementById('newTblName').value = '';
    document.getElementById('newTblCols').value = '';
    renderSchemaView();
    alert(`Таблица "${name}" создана!`);
  } catch (e) {
    alert('Ошибка: ' + e.message);
  }
}

// --- TASKS & BRIEFS RENDERER ---
function setWeekFilter(wk) {
  activeWeekFilter = wk;
  renderTasksView();
}

function toggleBriefCard(topicId) {
  if (collapsedBriefs.has(topicId)) collapsedBriefs.delete(topicId);
  else collapsedBriefs.add(topicId);
  renderTasksView();
}

function renderTasksView() {
  const weeks = [
    { key: 'all', label: 'Все темы' },
    { key: 'w2', label: 'Неделя 2' },
    { key: 'w3', label: 'Неделя 3' },
    { key: 'w4', label: 'Неделя 4' },
    { key: 'w5', label: 'Неделя 5' }
  ];

  const chipsContainer = document.getElementById('weekFilterChips');
  chipsContainer.innerHTML = weeks.map(w =>
    `<button class="chip ${activeWeekFilter === w.key ? 'active' : ''}" onclick="setWeekFilter('${w.key}')">${esc(w.label)}</button>`
  ).join('');

  let totalCount = 0;
  let solvedCount = 0;
  TOPIC_MODULES.forEach(m => {
    m.tasks.forEach(t => {
      totalCount++;
      if (solvedSet.has(t.id)) solvedCount++;
    });
  });
  document.getElementById('progressCounter').textContent = `Решено: ${solvedCount}/${totalCount}`;

  const filteredModules = activeWeekFilter === 'all'
    ? TOPIC_MODULES
    : TOPIC_MODULES.filter(m => m.weekKey === activeWeekFilter);

  const list = document.getElementById('taskListContainer');
  list.innerHTML = filteredModules.map(mod => {
    const isCollapsed = collapsedBriefs.has(mod.topicId);
    const modDoneCount = mod.tasks.filter(t => solvedSet.has(t.id)).length;

    const tasksHtml = mod.tasks.map((t, idx) => {
      const done = solvedSet.has(t.id);
      return `
        <div class="task-card ${done ? 'done' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <span style="font-size:11px; color:var(--text-dim); font-family:var(--mono);">Задача #${idx + 1}</span>
            <span class="task-pill ${done ? 'done' : ''}">${done ? '✓ Решено' : 'Практика'}</span>
          </div>
          <strong style="font-size:13.5px; color:var(--yellow);">${esc(t.title)}</strong>
          <p style="font-size:12.5px; color:var(--text-main); line-height:1.4;">${esc(t.desc)}</p>
          <button class="btn btn-primary btn-sm" onclick="launchTask('${mod.topicId}', '${t.id}')">Решить в редакторе</button>
        </div>
      `;
    }).join('');

    return `
      <div class="topic-section">
        <div class="brief-card">
          <div class="brief-head" onclick="toggleBriefCard('${mod.topicId}')">
            <div>
              <div style="font-size:10.5px; color:var(--purple); font-weight:600; text-transform:uppercase; letter-spacing:0.4px;">${esc(mod.weekLabel)} · Брифинг (${modDoneCount}/${mod.tasks.length})</div>
              <div class="brief-title">${esc(mod.topicTitle)}</div>
            </div>
            <span style="font-size:11.5px; color:var(--yellow); font-family:var(--mono);">${isCollapsed ? '▸ Теория' : '▾ Свернуть'}</span>
          </div>
          <div class="brief-body ${isCollapsed ? 'collapsed' : ''}">
            <p>${esc(mod.briefSummary)}</p>
            <div class="brief-code">${esc(mod.briefSyntax)}</div>
            <div class="brief-trap">${esc(mod.briefTrap)}</div>
          </div>
        </div>
        ${tasksHtml}
      </div>
    `;
  }).join('');
}

function launchTask(topicId, taskId) {
  const mod = TOPIC_MODULES.find(m => m.topicId === topicId);
  if (!mod) return;
  const t = mod.tasks.find(x => x.id === taskId);
  if (!t) return;
  const nextBtn = document.getElementById('nextTaskBtn');
  if (nextBtn) nextBtn.style.display = 'none';

  currentModule = mod;
  currentTask = t;
  bannerBriefVisible = false;

  document.getElementById('taskBannerTitle').textContent = `${mod.weekLabel}: ${t.title}`;
  document.getElementById('taskBannerDesc').textContent = t.desc;
  document.getElementById('taskBannerBriefText').textContent = `${mod.briefSummary} (${mod.briefTrap})`;
  document.getElementById('taskBannerBriefCode').textContent = mod.briefSyntax;
  document.getElementById('taskBannerBrief').classList.remove('show');
  document.getElementById('toggleBriefBtn').style.display = 'inline-flex';
  document.getElementById('toggleBriefBtn').textContent = 'Шпаргалка';
  document.getElementById('nextTaskBtn').style.display = 'none';

  document.getElementById('taskBanner').classList.add('show');
  activateTab('editor');
  document.getElementById('sqlEditor').focus();
}

function toggleBannerBrief() {
  if (!currentModule) return;
  bannerBriefVisible = !bannerBriefVisible;
  document.getElementById('taskBannerBrief').classList.toggle('show', bannerBriefVisible);
  document.getElementById('toggleBriefBtn').textContent = bannerBriefVisible ? 'Скрыть шпаргалку' : 'Шпаргалка';
}

function startCustomVerification() {
  const ref = document.getElementById('customRefInput').value.trim();
  if (!ref) return alert('Введите эталонный SELECT-запрос');
  currentModule = null;
  currentTask = {
    id: 'custom',
    title: 'Пользовательская проверка',
    desc: 'Результат вашего запроса сравнивается с заданным эталоном.',
    hint: 'Проверьте имена столбцов, условия фильтрации и сортировку.',
    solution: ref
  };
  document.getElementById('taskBannerTitle').textContent = currentTask.title;
  document.getElementById('taskBannerDesc').textContent = currentTask.desc;
  document.getElementById('taskBannerBrief').classList.remove('show');
  document.getElementById('toggleBriefBtn').style.display = 'none';
  document.getElementById('nextTaskBtn').style.display = 'none';
  document.getElementById('taskBanner').classList.add('show');
  activateTab('editor');
  document.getElementById('sqlEditor').focus();
}

function closeTaskBanner() {
  currentTask = null;
  currentModule = null;
  document.getElementById('taskBanner').classList.remove('show');
  document.getElementById('nextTaskBtn').style.display = 'none';
  const nextBtn = document.getElementById('nextTaskBtn');
  if (nextBtn) nextBtn.style.display = 'none';
}

function showTaskHint() {
  if (currentTask && currentTask.hint) {
    alert('Подсказка: ' + currentTask.hint);
  }
}

function verifyCurrentTask() {
  if (!currentTask || !db) return;
  const userSql = document.getElementById('sqlEditor').value.trim();
  try {
    const uRes = db.exec(userSql);
    const rRes = db.exec(currentTask.solution);
    if (!uRes.length) {
      setStatus('Ваш запрос не вернул таблицу с данными', false, 0);
      return;
    }
    const uLast = uRes[uRes.length - 1];
    const rLast = rRes[rRes.length - 1];
    document.getElementById('resultBox').innerHTML = buildHtmlTable(uLast.columns, uLast.values);

    if (uLast.values.length !== rLast.values.length) {
      setStatus(`Неверно: ожидалось строк ${rLast.values.length}, получено ${uLast.values.length}`, false, 0);
      return;
    }
    if (uLast.columns.length !== rLast.columns.length) {
      setStatus(`Неверно: ожидалось столбцов ${rLast.columns.length}, получено ${uLast.columns.length}`, false, 0);
      return;
    }
    if (JSON.stringify(uLast.values) === JSON.stringify(rLast.values)) {
      setStatus('Верно! Результат полностью совпадает с эталоном.', true, 0);
      if (currentTask.id !== 'custom') {
        solvedSet.add(currentTask.id);
        localStorage.setItem('be_solved_tasks_v2', JSON.stringify([...solvedSet]));
        syncProgressWithSupabase(false);

        const nextBtn = document.getElementById('nextTaskBtn');
        if (nextBtn && getNextTaskInfo()) {
          nextBtn.style.display = 'inline-flex';
        }
      }
    } else {
      setStatus('Данные не совпадают с эталоном. Проверьте фильтры, округление или сортировку.', false, 0);
    }
  } catch (e) {
    setStatus('Ошибка в запросе: ' + e.message, false, 0);
  }
}

function downloadSQLiteFile() {
  if (!db) return;
  const data = db.export();
  const blob = new Blob([data], { type: 'application/x-sqlite3' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'bystroeda.db';
  a.click();
}

function uploadSQLiteFile(event) {
  const file = event.target.files[0];
  if (!file || !SQL) return;
  const reader = new FileReader();
  reader.onload = function() {
    try {
      const u8 = new Uint8Array(reader.result);
      db = new SQL.Database(u8);
      persistDB();
      renderPeekDrawer();
      renderSchemaView();
      alert(`База "${file.name}" успешно загружена!`);
      activateTab('schema');
    } catch (e) {
      alert('Ошибка чтения файла БД: ' + e.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

function importCsvTable() {
  const tbl = document.getElementById('csvNameInput').value.trim().toLowerCase();
  const raw = document.getElementById('csvDataInput').value.trim();
  if (!tbl || !raw) return alert('Укажите имя таблицы и CSV-текст');
  const lines = raw.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return alert('Нужна строка заголовков и минимум 1 строка данных');

  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map(h => h.trim().replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase());
  const sample = lines[1].split(sep).map(v => v.trim());
  const colsDef = headers.map((h, i) => `${h} ${sample[i] !== '' && !isNaN(Number(sample[i])) ? 'REAL' : 'TEXT'}`).join(', ');

  try {
    db.run(`DROP TABLE IF EXISTS "${tbl}";`);
    db.run(`CREATE TABLE "${tbl}" (${colsDef});`);
    for (let i = 1; i < lines.length; i++) {
      const vals = lines[i].split(sep).map(v => {
        const t = v.trim();
        if (t === '') return 'NULL';
        if (!isNaN(Number(t))) return t;
        return `'${t.replace(/'/g, "''")}'`;
      });
      db.run(`INSERT INTO "${tbl}" VALUES (${vals.join(', ')});`);
    }
    persistDB();
    alert(`Импортировано строк: ${lines.length - 1} в таблицу "${tbl}"`);
    activateTab('schema');
  } catch (e) {
    alert('Ошибка импорта CSV: ' + e.message);
  }
}

function executeBatchScript() {
  const sql = document.getElementById('batchScriptInput').value.trim();
  if (!sql) return;
  try {
    db.run(sql);
    persistDB();
    alert('Пакетный скрипт выполнен!');
    activateTab('schema');
  } catch (e) {
    alert('Ошибка скрипта: ' + e.message);
  }
}

function generateSqlExport() {
  if (!db) return;
  const names = getTableNames();
  const out = [];
  names.forEach(name => {
    const schemaRow = db.exec(`SELECT sql FROM sqlite_master WHERE type='table' AND name='${name}';`);
    if (schemaRow.length) out.push(schemaRow[0].values[0][0] + ';');
    const dataRes = db.exec(`SELECT * FROM "${name}";`);
    if (dataRes.length) {
      dataRes[0].values.forEach(row => {
        const vals = row.map(v => v === null ? 'NULL' : (typeof v === 'number' ? v : `'${String(v).replace(/'/g, "''")}'`));
        out.push(`INSERT INTO ${name} VALUES (${vals.join(', ')});`);
      });
    }
    out.push('');
  });
  const area = document.getElementById('sqlExportArea');
  area.value = out.join('\n');
  area.style.display = 'block';
}

function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getNextTaskInfo() {
  if (!currentModule || !currentTask) return null;
  const modIdx = TOPIC_MODULES.findIndex(m => m.topicId === currentModule.topicId);
  if (modIdx === -1) return null;
  
  const taskIdx = currentModule.tasks.findIndex(t => t.id === currentTask.id);
  if (taskIdx !== -1 && taskIdx + 1 < currentModule.tasks.length) {
    return { topicId: currentModule.topicId, taskId: currentModule.tasks[taskIdx + 1].id };
  }
  
  if (modIdx + 1 < TOPIC_MODULES.length && TOPIC_MODULES[modIdx + 1].tasks.length > 0) {
    const nextMod = TOPIC_MODULES[modIdx + 1];
    return { topicId: nextMod.topicId, taskId: nextMod.tasks[0].id };
  }
  
  return null;
}

function goToNextTask() {
  const next = getNextTaskInfo();
  if (!next) {
    setStatus('Поздравляю! Все задачи в тренажере пройдены.', true, 0);
    document.getElementById('nextTaskBtn').style.display = 'none';
    return;
  }
  clearEditorSQL();
  document.getElementById('resultBox').innerHTML =
    '<div style="padding:20px; text-align:center; color:var(--text-dim); font-size:13px;">Нажмите «Выполнить», чтобы увидеть результат запроса</div>';
  setStatus('Новая задача загружена', true, 0);
  launchTask(next.topicId, next.taskId);
}

bootstrapSQLite();
