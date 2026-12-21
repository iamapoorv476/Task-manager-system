/* ============================================================
   Dashboard: list, filter, create, edit, toggle, delete
   ============================================================ */

(function dashboard() {
  'use strict';

  // No token? requireLogin() has already started the redirect — bail out
  // quietly rather than firing API calls at a page that is going away.
  if (!Auth.requireLogin()) return;

  const { CATEGORIES, PRIORITIES } = window.APP_CONFIG;

  const el = {
    who: document.getElementById('who'),
    logout: document.getElementById('logout-btn'),
    list: document.getElementById('task-list'),
    search: document.getElementById('search-input'),
    statusFilter: document.getElementById('status-filter'),
    sort: document.getElementById('sort-select'),
    catChips: document.getElementById('category-chips'),
    prioChips: document.getElementById('priority-chips'),
    newBtn: document.getElementById('new-task-btn'),
    modal: document.getElementById('task-modal'),
    modalTitle: document.getElementById('modal-title'),
    form: document.getElementById('task-form'),
    formAlert: document.getElementById('form-alert'),
    saveBtn: document.getElementById('save-btn'),
    toast: document.getElementById('toast'),
    stats: {
      total: document.getElementById('stat-total'),
      active: document.getElementById('stat-active'),
      completed: document.getElementById('stat-completed'),
      overdue: document.getElementById('stat-overdue'),
    },
  };

  const state = {
    tasks: [],
    filters: { status: 'all', category: 'all', priority: 'all', search: '', sort: 'created' },
  };

  /* ---------- small helpers ---------- */

  /** Escape anything that came from a user before putting it in innerHTML. */
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  }

  let toastTimer;
  function toast(message, isError = false) {
    el.toast.textContent = message;
    el.toast.classList.toggle('is-error', isError);
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
  }

  function debounce(fn, wait = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /** "Overdue · 2 Dec", "Due today", "Due 5 Dec" */
  function dueLabel(task) {
    if (!task.dueDate) return null;
    const due = new Date(task.dueDate);
    const dueDay = new Date(due); dueDay.setHours(0, 0, 0, 0);
    const diffDays = Math.round((dueDay.getTime() - startOfToday()) / 86400000);
    const pretty = due.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

    if (task.completed) return { text: `Due ${pretty}`, cls: '' };
    if (diffDays < 0) return { text: `Overdue · ${pretty}`, cls: 'badge-due-over' };
    if (diffDays === 0) return { text: 'Due today', cls: 'badge-due-today' };
    if (diffDays === 1) return { text: 'Due tomorrow', cls: 'badge-due-today' };
    return { text: `Due ${pretty}`, cls: '' };
  }

  /** yyyy-mm-dd for the <input type="date"> value. */
  function toDateInput(value) {
    if (!value) return '';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }

  /* Inline SVG icons — crisper than emoji and they inherit currentColor. */
  const ICON = {
    edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  };

  /* ---------- rendering ---------- */

  function renderChips() {
    const counts = state.counts || {};
    const catHtml = ['all', ...CATEGORIES].map((cat) => {
      const active = state.filters.category === cat ? ' is-active' : '';
      const n = cat === 'all' ? state.counts?.total : counts[cat];
      const label = cat === 'all' ? 'All' : cat;
      return `<button class="chip${active}" data-category="${esc(cat)}">${esc(label)}${
        n ? ` <span class="chip-count">${n}</span>` : ''
      }</button>`;
    }).join('');
    el.catChips.innerHTML = catHtml;

    el.prioChips.innerHTML = ['all', ...PRIORITIES].map((p) => {
      const active = state.filters.priority === p ? ' is-active' : '';
      const label = p === 'all' ? 'All' : p[0].toUpperCase() + p.slice(1);
      return `<button class="chip${active}" data-priority="${esc(p)}">${esc(label)}</button>`;
    }).join('');
  }

  function taskCard(task) {
    const due = dueLabel(task);
    const overdue = due && due.cls === 'badge-due-over';

    return `
      <article class="task ${task.completed ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''}" data-id="${esc(task.id)}">
        <input type="checkbox" class="check" data-action="toggle" ${task.completed ? 'checked' : ''}
               aria-label="Mark &quot;${esc(task.title)}&quot; ${task.completed ? 'incomplete' : 'complete'}" />
        <div class="task-main">
          <h3 class="task-title">${esc(task.title)}</h3>
          ${task.description ? `<p class="task-desc">${esc(task.description)}</p>` : ''}
          <div class="task-meta">
            <span class="badge badge-cat">${esc(task.category)}</span>
            <span class="badge badge-${esc(task.priority)}">${esc(task.priority)}</span>
            ${due ? `<span class="badge ${due.cls}">${esc(due.text)}</span>` : ''}
          </div>
        </div>
        <div class="task-actions">
          <button class="icon-btn" data-action="edit" title="Edit" aria-label="Edit task">${ICON.edit}</button>
          <button class="icon-btn is-danger" data-action="delete" title="Delete" aria-label="Delete task">${ICON.trash}</button>
        </div>
      </article>`;
  }

  function renderTasks() {
    if (!state.tasks.length) {
      const filtering =
        state.filters.search || state.filters.status !== 'all' ||
        state.filters.category !== 'all' || state.filters.priority !== 'all';
      el.list.innerHTML = `<p class="empty"><strong>${
        filtering ? 'Nothing matches those filters' : 'No tasks yet'
      }</strong>${filtering ? 'Try clearing the search or filters.' : 'Hit “+ New task” to add your first one.'}</p>`;
      return;
    }
    el.list.innerHTML = state.tasks.map(taskCard).join('');
  }

  function renderStats(stats) {
    el.stats.total.textContent = stats.total;
    el.stats.active.textContent = stats.active;
    el.stats.completed.textContent = stats.completed;
    el.stats.overdue.textContent = stats.overdue;
    state.counts = { ...stats.byCategory, total: stats.total };
  }

  /* ---------- data loading ---------- */

  async function loadTasks() {
    try {
      const data = await API.listTasks(state.filters);
      state.tasks = data.tasks;
      renderTasks();
    } catch (err) {
      el.list.innerHTML = `<p class="empty"><strong>Could not load tasks</strong>${esc(err.message)}</p>`;
    }
  }

  async function loadStats() {
    try {
      const { stats } = await API.stats();
      renderStats(stats);
      renderChips();
    } catch {
      /* stats are decoration — a failure here shouldn't block the list */
    }
  }

  const refresh = () => Promise.all([loadTasks(), loadStats()]);

  /* ---------- modal ---------- */

  function openModal(task = null) {
    el.form.reset();
    el.formAlert.hidden = true;
    el.modalTitle.textContent = task ? 'Edit task' : 'New task';
    el.saveBtn.textContent = task ? 'Save changes' : 'Create task';

    el.form.elements.id.value = task?.id || '';
    if (task) {
      el.form.elements.title.value = task.title;
      el.form.elements.description.value = task.description || '';
      el.form.elements.category.value = task.category;
      el.form.elements.priority.value = task.priority;
      el.form.elements.dueDate.value = toDateInput(task.dueDate);
    }

    el.modal.hidden = false;
    el.form.elements.title.focus();
  }

  function closeModal() {
    el.modal.hidden = true;
  }

  el.modal.addEventListener('click', (e) => {
    if (e.target.hasAttribute('data-close')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.modal.hidden) closeModal();
  });

  el.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    el.formAlert.hidden = true;

    const data = Object.fromEntries(new FormData(el.form).entries());
    const id = data.id;

    if (!data.title.trim()) {
      el.formAlert.textContent = 'Title is required.';
      el.formAlert.hidden = false;
      return;
    }

    const payload = {
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.category,
      priority: data.priority,
      // '' would fail ISO validation, so send null to clear the date
      dueDate: data.dueDate ? new Date(`${data.dueDate}T12:00:00`).toISOString() : null,
    };

    el.saveBtn.disabled = true;
    const label = el.saveBtn.textContent;
    el.saveBtn.textContent = 'Saving…';

    try {
      if (id) await API.updateTask(id, payload);
      else await API.createTask(payload);
      closeModal();
      toast(id ? 'Task updated' : 'Task created');
      await refresh();
    } catch (err) {
      el.formAlert.textContent = err.message;
      el.formAlert.hidden = false;
    } finally {
      el.saveBtn.disabled = false;
      el.saveBtn.textContent = label;
    }
  });

  /* ---------- list interactions (one delegated listener) ---------- */

  el.list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    const card = button.closest('.task');
    const id = card.dataset.id;
    const task = state.tasks.find((t) => String(t.id) === id);
    const action = button.dataset.action;

    if (action === 'edit') return openModal(task);

    if (action === 'toggle') {
      try {
        await API.toggleTask(id);
        await refresh();
      } catch (err) {
        toast(err.message, true);
        button.checked = !button.checked; // put the checkbox back
      }
      return;
    }

    if (action === 'delete') {
      if (!window.confirm(`Delete “${task?.title || 'this task'}”? This cannot be undone.`)) return;
      try {
        await API.deleteTask(id);
        toast('Task deleted');
        await refresh();
      } catch (err) {
        toast(err.message, true);
      }
    }
  });

  /* ---------- filters ---------- */

  el.statusFilter.addEventListener('click', (e) => {
    const button = e.target.closest('[data-status]');
    if (!button) return;
    state.filters.status = button.dataset.status;
    el.statusFilter.querySelectorAll('.seg').forEach((b) => b.classList.toggle('is-active', b === button));
    loadTasks();
  });

  el.catChips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-category]');
    if (!chip) return;
    state.filters.category = chip.dataset.category;
    renderChips();
    loadTasks();
  });

  el.prioChips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-priority]');
    if (!chip) return;
    state.filters.priority = chip.dataset.priority;
    renderChips();
    loadTasks();
  });

  el.search.addEventListener('input', debounce((e) => {
    state.filters.search = e.target.value;
    loadTasks();
  }, 320));

  el.sort.addEventListener('change', (e) => {
    state.filters.sort = e.target.value;
    loadTasks();
  });

  el.newBtn.addEventListener('click', () => openModal());
  el.logout.addEventListener('click', () => Auth.logout());

  /* ---------- boot ---------- */

  (async function init() {
    const cached = Auth.user;
    if (cached) el.who.textContent = cached.name;

    renderChips();
    await refresh();

    // Confirm the token is still good and refresh the cached name.
    try {
      const { user } = await API.me();
      el.who.textContent = user.name;
      Auth.save(Auth.token, user);
    } catch {
      /* api.js already redirects on a 401 */
    }
  })();

})();
