/* Задачи — логика и хранение.
   Модель: массив { id, text, done, createdAt } в localStorage (ключ todo-list:v1).
   Пользовательский текст выводится только через textContent. */

(() => {
  'use strict';

  const STORAGE_KEY = 'todo-list:v1';
  const MAX_LENGTH = 200;

  const ICONS = {
    pen: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    check: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 6 9 17l-5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const EMPTY_STATES = {
    all: { icon: 'pen', title: 'Пока нет задач', sub: 'Добавьте первую в поле выше' },
    active: { icon: 'check', title: 'Активных задач нет', sub: 'Все задачи выполнены' },
    done: { icon: 'check', title: 'Выполненных нет', sub: 'Отметьте задачу, когда закончите её' },
  };

  /* Хранилище с запасом в памяти для приватного режима */

  const storage = (() => {
    try {
      const probe = '__todo-probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return {
        load: () => window.localStorage.getItem(STORAGE_KEY),
        save: (raw) => window.localStorage.setItem(STORAGE_KEY, raw),
      };
    } catch (error) {
      console.info('localStorage недоступен: список не сохранится после перезагрузки.');
      let memory = null;
      return {
        load: () => memory,
        save: (raw) => {
          memory = raw;
        },
      };
    }
  })();

  const uid = () =>
    window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const normalize = (value) => ({
    id: typeof value.id === 'string' && value.id ? value.id : uid(),
    text: String(value.text).slice(0, MAX_LENGTH),
    done: Boolean(value.done),
    createdAt: Number(value.createdAt) || Date.now(),
  });

  function loadTasks() {
    let raw = null;
    try {
      raw = storage.load();
    } catch (error) {
      raw = null;
    }

    if (raw === null || raw === undefined) {
      const seeded = [
        { id: uid(), text: 'Купить кофе', done: false, createdAt: Date.now() },
        { id: uid(), text: 'Ответить на письмо', done: true, createdAt: Date.now() },
        { id: uid(), text: 'Позвонить в банк', done: false, createdAt: Date.now() },
      ];
      storage.save(JSON.stringify(seeded));
      return seeded;
    }

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((task) => task && typeof task.text === 'string' && task.text.trim())
        .map(normalize);
    } catch (error) {
      return [];
    }
  }

  const els = {
    form: document.getElementById('add-form'),
    input: document.getElementById('new-task'),
    list: document.getElementById('list'),
    empty: document.getElementById('empty'),
    emptyIcon: document.getElementById('empty-icon'),
    emptyTitle: document.getElementById('empty-title'),
    emptySub: document.getElementById('empty-sub'),
    toolbar: document.getElementById('card-toolbar'),
    clear: document.getElementById('clear-done'),
    footer: document.getElementById('card-footer'),
    progressCount: document.getElementById('progress-count'),
    barFill: document.getElementById('bar-fill'),
    date: document.getElementById('date'),
    rowTemplate: document.getElementById('row-template'),
  };

  let tasks = loadTasks();
  let filter = 'all';

  const persist = () => storage.save(JSON.stringify(tasks));
  const byId = (id) => tasks.find((task) => task.id === id);

  function visible() {
    if (filter === 'active') return tasks.filter((task) => !task.done);
    if (filter === 'done') return tasks.filter((task) => task.done);
    return tasks;
  }

  function setFilter(next) {
    filter = next;
    for (const button of document.querySelectorAll('.filter')) {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    render();
  }

  function render(animateId) {
    els.list.textContent = '';

    const items = visible();
    for (const task of items) {
      const row = els.rowTemplate.content.firstElementChild.cloneNode(true);
      row.dataset.id = task.id;

      const checkbox = row.querySelector('input');
      checkbox.checked = task.done;
      checkbox.setAttribute(
        'aria-label',
        (task.done ? 'Снять отметку: ' : 'Отметить выполненной: ') + task.text
      );
      checkbox.addEventListener('change', () => toggle(task.id));

      if (task.done && task.id === animateId) {
        row.querySelector('.box svg').classList.add('draw');
      }

      const text = row.querySelector('.task-text');
      text.textContent = task.text;
      text.classList.toggle('is-done', task.done);

      row.querySelector('.delete').addEventListener('click', () => removeTask(task.id));

      els.list.appendChild(row);
    }

    const total = tasks.length;
    const done = tasks.filter((task) => task.done).length;

    const isEmpty = total === 0 || items.length === 0;
    els.empty.hidden = !isEmpty;
    if (isEmpty) {
      const state = EMPTY_STATES[total === 0 ? 'all' : filter];
      els.emptyIcon.innerHTML = ICONS[state.icon];
      els.emptyTitle.textContent = state.title;
      els.emptySub.textContent = state.sub;
    }

    els.toolbar.hidden = total === 0;
    els.clear.hidden = done === 0;

    els.footer.hidden = total === 0;
    els.progressCount.textContent = done + ' из ' + total;
    els.barFill.style.transform = 'scaleX(' + (total ? done / total : 0) + ')';
    els.barFill.classList.toggle('is-complete', total > 0 && done === total);
  }

  function toggle(id) {
    const task = byId(id);
    if (!task) return;
    task.done = !task.done;
    persist();
    render(task.done ? id : null);
  }

  function removeTask(id) {
    const commit = () => {
      tasks = tasks.filter((task) => task.id !== id);
      persist();
      render();
    };

    const row = els.list.querySelector('.row[data-id="' + CSS.escape(id) + '"]');
    if (row) {
      row.classList.add('is-leaving');
      window.setTimeout(commit, 150);
    } else {
      commit();
    }
  }

  function clearDone() {
    tasks = tasks.filter((task) => !task.done);
    persist();
    if (filter === 'done') {
      setFilter('all');
    } else {
      render();
    }
  }

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = els.input.value.trim();
    if (!text) return;

    tasks.push({ id: uid(), text: text.slice(0, MAX_LENGTH), done: false, createdAt: Date.now() });
    persist();
    els.input.value = '';
    els.input.focus();

    if (filter === 'done') {
      setFilter('all');
    } else {
      render();
    }
  });

  for (const button of document.querySelectorAll('.filter')) {
    button.addEventListener('click', () => setFilter(button.dataset.filter));
  }

  els.clear.addEventListener('click', clearDone);

  const formatted = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  els.date.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);

  render();
})();
