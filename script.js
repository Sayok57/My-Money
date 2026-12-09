/* =========================================================
   Состояние
   ========================================================= */
const state = {
  sources: [],            // { id, name, rate, hours }
  expenses: [],           // { id, name, amount, date }
  currentScreen: 'sources',
  selectedIndex: 0,
};

const SCREENS = ['sources', 'expenses', 'summary'];
const STORAGE_KEY = 'work-money-tracker-v2';

/* =========================================================
   Storage
   ========================================================= */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('work-money-tracker-v1');
    if (!raw) return;
    const data = JSON.parse(raw);

    state.sources = (Array.isArray(data.sources) ? data.sources : []).map(src => {
      const rate = Number(src.rate) || 0;
      const hoursNum = Number(src.hours);
      const balanceNum = Number(src.balance);
      let h = isFinite(hoursNum) ? hoursNum : 0;

      // миграция: если раньше баланс задавался вручную и не сходится с hours*rate,
      // пересчитываем часы из старого баланса
      if (isFinite(balanceNum) && balanceNum > 0 && rate > 0) {
        const expected = h * rate;
        if (Math.abs(balanceNum - expected) > 0.01) {
          h = balanceNum / rate;
        }
      }

      return {
        id: src.id || uid(),
        name: src.name || 'Без названия',
        rate,
        hours: h,
      };
    });

    state.expenses = Array.isArray(data.expenses) ? data.expenses : [];
  } catch (e) {
    console.warn('Ошибка загрузки:', e);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      sources: state.sources,
      expenses: state.expenses,
    }));
  } catch (e) {
    console.warn('Ошибка сохранения:', e);
  }
}

/* =========================================================
   Утилиты
   ========================================================= */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function fmt(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';
}

function fmtHours(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ч';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getBalance(src) {
  return (Number(src.hours) || 0) * (Number(src.rate) || 0);
}

function totalIncome() {
  return state.sources.reduce((sum, x) => sum + getBalance(x), 0);
}

function totalExpenses() {
  return state.expenses.reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
}

function totalHours() {
  return state.sources.reduce((sum, x) => sum + (Number(x.hours) || 0), 0);
}

/* =========================================================
   Рендер
   ========================================================= */
function render() {
  renderNav();
  renderSources();
  renderExpenses();
  renderSummary();

  document.getElementById('totalBalance').textContent =
    fmt(totalIncome() - totalExpenses());
  document.getElementById('totalExpenses').textContent = fmt(totalExpenses());
}

function renderNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === state.currentScreen);
  });
  document.querySelectorAll('.screen').forEach(sec => {
    sec.classList.toggle('active', sec.id === 'screen-' + state.currentScreen);
  });
}

function renderSources() {
  const list = document.getElementById('sourcesList');
  list.innerHTML = '';

  if (!state.sources.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Нет источников. Нажмите «+ Добавить» или Enter';
    list.appendChild(li);
    return;
  }

  state.sources.forEach((src, i) => {
    const isSel = state.currentScreen === 'sources' && i === state.selectedIndex;
    const li = document.createElement('li');
    li.className = 'list-item' + (isSel ? ' selected' : '');
    li.dataset.id = src.id;

    li.innerHTML = `
      <div class="item-main">
        <div class="item-info">
          <div class="item-name">${escapeHtml(src.name)}</div>
          <div class="item-meta">${fmt(src.rate)} / ч · ${fmtHours(src.hours)}</div>
        </div>
        <div class="item-balance">${fmt(getBalance(src))}</div>
      </div>
      <div class="item-actions">
        <button class="icon-btn primary" data-action="hours">+Часы</button>
        <button class="icon-btn" data-action="edit" title="Имя и ставка">✎</button>
        <button class="icon-btn" data-action="delete" title="Удалить">✕</button>
      </div>
    `;

    li.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      state.selectedIndex = i;
      openHours(src);
    });

    list.appendChild(li);
  });
}

function renderExpenses() {
  const list = document.getElementById('expensesList');
  list.innerHTML = '';

  if (!state.expenses.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Нет расходов. Нажмите «+ Добавить»';
    list.appendChild(li);
    return;
  }

  state.expenses.forEach((exp, i) => {
    const isSel = state.currentScreen === 'expenses' && i === state.selectedIndex;
    const li = document.createElement('li');
    li.className = 'list-item' + (isSel ? ' selected' : '');
    li.dataset.id = exp.id;

    li.innerHTML = `
      <div class="item-main">
        <div class="item-info">
          <div class="item-name">${escapeHtml(exp.name)}</div>
          <div class="item-meta">${escapeHtml(exp.date || '')}</div>
        </div>
        <div class="item-balance">−${fmt(exp.amount)}</div>
      </div>
      <div class="item-actions">
        <button class="icon-btn" data-action="edit" title="Редактировать">✎</button>
        <button class="icon-btn" data-action="delete" title="Удалить">✕</button>
      </div>
    `;

    li.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      state.selectedIndex = i;
      openEditExpense(exp);
    });

    list.appendChild(li);
  });
}

function renderSummary() {
  document.getElementById('sumIncome').textContent = fmt(totalIncome());
  document.getElementById('sumExpense').textContent = fmt(totalExpenses());
  document.getElementById('sumNet').textContent =
    fmt(totalIncome() - totalExpenses());
  document.getElementById('sumHours').textContent = fmtHours(totalHours());
}

/* =========================================================
   Модальное окно
   ========================================================= */
const modalOverlay = document.getElementById('modalOverlay');
const modal = document.getElementById('modal');

function openModal(html, onSubmit) {
  modal.innerHTML = html;
  modalOverlay.classList.add('open');

  const form = modal.querySelector('form');
  if (form && onSubmit) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const result = onSubmit(data, form);
      if (result !== false) closeModal();
    });
  }

  const cancelBtn = modal.querySelector('[data-cancel]');
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  const firstInput = modal.querySelector('input, textarea, select');
  if (firstInput) {
    setTimeout(() => {
      firstInput.focus();
      if (firstInput.select && firstInput.type === 'text') firstInput.select();
    }, 60);
  }
}

function closeModal() {
  modalOverlay.classList.remove('open');
  modal.innerHTML = '';
}

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

/* =========================================================
   Диалоги
   ========================================================= */
function openAddSource() {
  openModal(`
    <h3>Новый источник дохода</h3>
    <form>
      <div class="field">
        <label>Название</label>
        <input name="name" type="text" required autocomplete="off" placeholder="Например: Фриланс">
      </div>
      <div class="field">
        <label>Ставка (₽ за час)</label>
        <input name="rate" type="number" step="any" min="0" value="700" required>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Создать</button>
      </div>
    </form>
  `, (data) => {
    const name = String(data.get('name') || '').trim();
    const rate = Number(data.get('rate'));
    if (!name || !(rate >= 0)) return false;

    state.sources.push({
      id: uid(),
      name,
      rate,
      hours: 0,
    });
    state.selectedIndex = state.sources.length - 1;
    saveState();
    render();
  });
}

function openEditSource(src) {
  openModal(`
    <h3>Редактировать источник</h3>
    <form>
      <div class="field">
        <label>Название</label>
        <input name="name" type="text" required value="${escapeAttr(src.name)}">
      </div>
      <div class="field">
        <label>Ставка (₽ за час)</label>
        <input name="rate" type="number" step="any" min="0" value="${src.rate}" required>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Сохранить</button>
      </div>
    </form>
  `, (data) => {
    const name = String(data.get('name') || '').trim();
    const rate = Number(data.get('rate'));
    if (!name || !(rate >= 0)) return false;

    src.name = name;
    src.rate = rate;
    saveState();
    render();
  });
}

function openHours(src) {
  openModal(`
    <h3>Часы: ${escapeHtml(src.name)}</h3>
    <form>
      <div class="field">
        <label>Отработано часов</label>
        <input name="hours" type="text" value="${escapeAttr(src.hours)}" inputmode="decimal" autocomplete="off">
        <div class="hint">Число — установить. Или <b>+=2</b> — прибавить, <b>-=1</b> — вычесть.</div>
        <div class="preview" id="hoursPreview">= ${fmt(getBalance(src))}</div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Сохранить</button>
      </div>
    </form>
  `, (data) => {
    const raw = String(data.get('hours') || '').trim();
    if (raw === '') return false;

    if (raw.startsWith('+=')) {
      const delta = Number(raw.slice(2).replace(',', '.'));
      if (!isNaN(delta)) {
        src.hours = Math.max(0, (Number(src.hours) || 0) + delta);
      }
    } else if (raw.startsWith('-=')) {
      const delta = Number(raw.slice(2).replace(',', '.'));
      if (!isNaN(delta)) {
        src.hours = Math.max(0, (Number(src.hours) || 0) - delta);
      }
    } else {
      const v = Number(raw.replace(',', '.'));
      if (!isNaN(v) && v >= 0) src.hours = v;
    }

    saveState();
    render();
  });

  const hoursInput = modal.querySelector('[name="hours"]');
  const preview = modal.querySelector('#hoursPreview');
  if (hoursInput && preview) {
    hoursInput.addEventListener('input', () => {
      const raw = hoursInput.value.trim().replace(',', '.');
      let h = Number(src.hours) || 0;
      if (raw.startsWith('+=')) {
        const d = Number(raw.slice(2));
        if (!isNaN(d)) h += d;
      } else if (raw.startsWith('-=')) {
        const d = Number(raw.slice(2));
        if (!isNaN(d)) h -= d;
      } else {
        const v = Number(raw);
        if (!isNaN(v)) h = v;
      }
      preview.textContent = '= ' + fmt(Math.max(0, h) * Number(src.rate));
    });
  }
}

function openAddHours(src) {
  openModal(`
    <h3>Добавить часы: ${escapeHtml(src.name)}</h3>
    <form>
      <div class="field">
        <label>Количество часов</label>
        <input name="hours" type="number" step="any" min="0" required autocomplete="off" inputmode="decimal">
        <div class="hint">Ставка: ${fmt(src.rate)}/ч</div>
        <div class="preview" id="hoursPreview">+0 ₽</div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Добавить</button>
      </div>
    </form>
  `, (data) => {
    const h = Number(data.get('hours'));
    if (!(h > 0)) return false;

    src.hours = (Number(src.hours) || 0) + h;
    saveState();
    render();
  });

  const hoursInput = modal.querySelector('[name="hours"]');
  const preview = modal.querySelector('#hoursPreview');
  if (hoursInput && preview) {
    hoursInput.addEventListener('input', () => {
      const h = Number(hoursInput.value) || 0;
      preview.textContent = '+' + fmt(h * Number(src.rate));
    });
  }
}

function openAddExpense() {
  const today = new Date().toISOString().slice(0, 10);
  openModal(`
    <h3>Новый расход</h3>
    <form>
      <div class="field">
        <label>Название</label>
        <input name="name" type="text" required autocomplete="off" placeholder="Например: Продукты">
      </div>
      <div class="field">
        <label>Сумма (₽)</label>
        <input name="amount" type="number" step="any" min="0" required>
      </div>
      <div class="field">
        <label>Дата</label>
        <input name="date" type="date" value="${today}">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Добавить</button>
      </div>
    </form>
  `, (data) => {
    const name = String(data.get('name') || '').trim();
    const amount = Number(data.get('amount'));
    const date = String(data.get('date') || '');
    if (!name || !(amount >= 0)) return false;

    state.expenses.push({ id: uid(), name, amount, date });
    state.selectedIndex = state.expenses.length - 1;
    saveState();
    render();
  });
}

function openEditExpense(exp) {
  openModal(`
    <h3>Редактировать расход</h3>
    <form>
      <div class="field">
        <label>Название</label>
        <input name="name" type="text" required value="${escapeAttr(exp.name)}">
      </div>
      <div class="field">
        <label>Сумма (₽)</label>
        <input name="amount" type="number" step="any" min="0" value="${exp.amount}" required>
      </div>
      <div class="field">
        <label>Дата</label>
        <input name="date" type="date" value="${escapeAttr(exp.date || '')}">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-cancel>Отмена</button>
        <button type="submit" class="btn primary">Сохранить</button>
      </div>
    </form>
  `, (data) => {
    const name = String(data.get('name') || '').trim();
    const amount = Number(data.get('amount'));
    const date = String(data.get('date') || '');
    if (!name || !(amount >= 0)) return false;

    exp.name = name;
    exp.amount = amount;
    exp.date = date;
    saveState();
    render();
  });
}

/* =========================================================
   Действия со списком
   ========================================================= */
function deleteSelected() {
  if (state.currentScreen === 'sources') {
    if (!state.sources.length) return;
    state.sources.splice(state.selectedIndex, 1);
    state.selectedIndex = Math.min(
      state.selectedIndex,
      Math.max(0, state.sources.length - 1)
    );
    saveState();
    render();
  } else if (state.currentScreen === 'expenses') {
    if (!state.expenses.length) return;
    state.expenses.splice(state.selectedIndex, 1);
    state.selectedIndex = Math.min(
      state.selectedIndex,
      Math.max(0, state.expenses.length - 1)
    );
    saveState();
    render();
  }
}

function addNew() {
  if (state.currentScreen === 'sources') openAddSource();
  else if (state.currentScreen === 'expenses') openAddExpense();
}

/* =========================================================
   Навигация по экранам
   ========================================================= */
function goToScreen(name) {
  if (!SCREENS.includes(name)) return;
  state.currentScreen = name;
  state.selectedIndex = 0;
  render();
}

function prevScreen() {
  const i = SCREENS.indexOf(state.currentScreen);
  goToScreen(SCREENS[(i - 1 + SCREENS.length) % SCREENS.length]);
}

function nextScreen() {
  const i = SCREENS.indexOf(state.currentScreen);
  goToScreen(SCREENS[(i + 1) % SCREENS.length]);
}

function moveSelection(dir) {
  let len = 0;
  if (state.currentScreen === 'sources') len = state.sources.length;
  else if (state.currentScreen === 'expenses') len = state.expenses.length;

  if (!len) return;
  state.selectedIndex = (state.selectedIndex + dir + len) % len;
  render();
}

/* =========================================================
   Enter / стрелки
   ========================================================= */
function handleEnter() {
  if (state.currentScreen === 'sources') {
    if (!state.sources.length) {
      openAddSource();
      return;
    }
    const src = state.sources[state.selectedIndex];
    if (src) openHours(src);
  } else if (state.currentScreen === 'expenses') {
    if (!state.expenses.length) {
      openAddExpense();
      return;
    }
    const exp = state.expenses[state.selectedIndex];
    if (exp) openEditExpense(exp);
  }
}

/* =========================================================
   Обработчики кнопок
   ========================================================= */
document.getElementById('addSource').addEventListener('click', openAddSource);
document.getElementById('addExpense').addEventListener('click', openAddExpense);

document.getElementById('hotkeysToggle').addEventListener('click', () => {
  document.getElementById('hotkeysPanel').classList.toggle('open');
});

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => goToScreen(btn.dataset.screen));
});

document.getElementById('sourcesList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const li = btn.closest('.list-item');
  if (!li) return;
  const src = state.sources.find(s => s.id === li.dataset.id);
  if (!src) return;

  const action = btn.dataset.action;
  if (action === 'edit') openEditSource(src);
  else if (action === 'hours') openAddHours(src);
  else if (action === 'delete') {
    state.sources = state.sources.filter(s => s.id !== src.id);
    state.selectedIndex = Math.max(0, Math.min(state.selectedIndex, state.sources.length - 1));
    saveState();
    render();
  }
});

document.getElementById('expensesList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const li = btn.closest('.list-item');
  if (!li) return;
  const exp = state.expenses.find(s => s.id === li.dataset.id);
  if (!exp) return;

  const action = btn.dataset.action;
  if (action === 'edit') openEditExpense(exp);
  else if (action === 'delete') {
    state.expenses = state.expenses.filter(s => s.id !== exp.id);
    state.selectedIndex = Math.max(0, Math.min(state.selectedIndex, state.expenses.length - 1));
    saveState();
    render();
  }
});

/* =========================================================
   Клавиатура
   ========================================================= */
document.addEventListener('keydown', (e) => {
  const inInput = e.target.matches('input, textarea, select');
  const modalOpen = modalOverlay.classList.contains('open');

  // В поле ввода — только Escape закрывает модалку
  if (inInput) {
    if (e.key === 'Escape' && modalOpen) {
      e.preventDefault();
      closeModal();
    }
    return;
  }

  // Модалка открыта (фокус не в поле): ← отмена, → подтвердить, Esc закрыть
  if (modalOpen) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const form = modal.querySelector('form');
      if (form) form.requestSubmit();
      return;
    }
    return;
  }

  // Ctrl + Enter — добавить
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    addNew();
    return;
  }

  // Tab — открыть / закрыть панель горячих клавиш
  if (e.key === 'Tab') {
    e.preventDefault();
    document.getElementById('hotkeysPanel').classList.toggle('open');
    return;
  }

  // ← / → — переключение экранов
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    prevScreen();
    return;
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    nextScreen();
    return;
  }

  // ↑ / ↓ — выбор в списке
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    moveSelection(-1);
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    moveSelection(1);
    return;
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    handleEnter();
    return;
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    deleteSelected();
    return;
  }
});

/* =========================================================
   Запуск
   ========================================================= */
loadState();
render();