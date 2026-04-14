/* ── Taskflow — app.js ─────────────────────────
   Connects to the Node.js backend at /api/tasks
   ──────────────────────────────────────────── */

const API = (() => {
  const origin = window.location.origin;
  if (origin && origin !== "null" && window.location.port === "3000") {
    return `${origin}/api/tasks`;
  }
  return "http://localhost:3000/api/tasks";
})();

// ── State ──────────────────────────────────────
const state = {
  tasks: [],
  filter: { type: "status", value: "all" },
  search: "",
  sort: "createdAt-desc",
  view: "list",
};

// ── DOM refs ───────────────────────────────────
const board      = document.getElementById("task-board");
const emptyState = document.getElementById("empty-state");
const modal      = document.getElementById("modal-overlay");
const form       = document.getElementById("task-form");
const toast      = document.getElementById("toast");

// ── API helpers ────────────────────────────────
async function apiFetch(path, options = {}) {
  let res;
  try {
    res = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      mode: "cors",
      ...options,
    });
  } catch (error) {
    throw new Error(
      "Unable to reach the backend. Start the Node server and open the app via http://localhost:3000"
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let message = `Request failed (${res.status})`;
    try {
      const err = text ? JSON.parse(text) : {};
      message = err.error || message;
    } catch {
      if (text) message = `${message}: ${text}`;
    }
    throw new Error(message);
  }

  return res.json();
}

async function fetchTasks() {
  const params = new URLSearchParams();
  if (state.filter.type === "status"   && state.filter.value !== "all")
    params.set("status",   state.filter.value);
  if (state.filter.type === "priority" && state.filter.value !== "all")
    params.set("priority", state.filter.value);
  if (state.search) params.set("search", state.search);

  const url = params.toString() ? `${API}?${params}` : API;
  return apiFetch(url);
}

async function createTask(data) {
  return apiFetch(API, { method: "POST", body: JSON.stringify(data) });
}

async function updateTask(id, data) {
  return apiFetch(`${API}/${id}`, { method: "PUT", body: JSON.stringify(data) });
}

async function deleteTask(id) {
  return apiFetch(`${API}/${id}`, { method: "DELETE" });
}

// ── Render ─────────────────────────────────────
function sortTasks(tasks) {
  const [field, dir] = state.sort.split("-");
  const sorted = [...tasks].sort((a, b) => {
    let va = a[field] || "";
    let vb = b[field] || "";

    if (field === "priority") {
      const rank = { high: 3, medium: 2, low: 1 };
      va = rank[va] || 0;
      vb = rank[vb] || 0;
    }

    if (va < vb) return dir === "asc" ? -1 : 1;
    if (va > vb) return dir === "asc" ? 1 : -1;
    return 0;
  });
  return sorted;
}

function formatDueDate(dateStr) {
  if (!dateStr) return null;
  const date  = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date - today) / 86400000);

  if (diff < 0)  return { text: "Overdue",    overdue: true };
  if (diff === 0) return { text: "Today",     overdue: false };
  if (diff === 1) return { text: "Tomorrow",  overdue: false };
  return {
    text: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    overdue: false,
  };
}

function renderCard(task) {
  const due     = formatDueDate(task.dueDate);
  const isGrid  = state.view === "grid";
  const statusLabel = { todo: "To Do", "in-progress": "In Progress", done: "Done" };

  const card = document.createElement("div");
  card.className = `task-card priority-${task.priority} status-${task.status}`;
  card.dataset.id = task.id;

  if (isGrid) {
    card.innerHTML = `
      <div class="task-header-row">
        <div class="task-check" data-action="toggle" title="Toggle status"></div>
        <div class="task-content">
          <div class="task-title">${escHtml(task.title)}</div>
          ${task.description ? `<div class="task-desc">${escHtml(task.description)}</div>` : ""}
        </div>
      </div>
      <div class="task-meta">
        <span class="tag tag-priority-${task.priority}">${task.priority}</span>
        <span class="tag tag-status-${task.status}">${statusLabel[task.status]}</span>
        ${due ? `<span class="task-due${due.overdue ? " overdue" : ""}">${due.text}</span>` : ""}
      </div>
      <div class="task-actions">
        <button class="action-btn" data-action="edit" title="Edit">✎</button>
        <button class="action-btn delete" data-action="delete" title="Delete">✕</button>
      </div>`;
  } else {
    card.innerHTML = `
      <div class="task-check" data-action="toggle" title="Toggle status"></div>
      <div class="task-content">
        <div class="task-header">
          <span class="task-title">${escHtml(task.title)}</span>
        </div>
        ${task.description ? `<div class="task-desc">${escHtml(task.description)}</div>` : ""}
        <div class="task-meta">
          <span class="tag tag-priority-${task.priority}">${task.priority}</span>
          <span class="tag tag-status-${task.status}">${statusLabel[task.status]}</span>
          ${task.category !== "general" ? `<span class="tag" style="color:var(--text-dim);border-color:var(--border2)">${task.category}</span>` : ""}
          ${due ? `<span class="task-due${due.overdue ? " overdue" : ""}">${due.text}</span>` : ""}
        </div>
      </div>
      <div class="task-actions">
        <button class="action-btn" data-action="edit" title="Edit">✎</button>
        <button class="action-btn delete" data-action="delete" title="Delete">✕</button>
      </div>`;
  }

  // Delegate clicks
  card.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "toggle") toggleTask(task);
    else if (action === "edit")   openEditModal(task);
    else if (action === "delete") confirmDelete(task);
  });

  return card;
}

async function renderBoard() {
  try {
    state.tasks = await fetchTasks();
  } catch (err) {
    showToast("Failed to load tasks: " + err.message, "error");
    return;
  }

  const sorted = sortTasks(state.tasks);

  // Clear old cards (keep empty state)
  Array.from(board.children).forEach((c) => {
    if (c !== emptyState) c.remove();
  });

  if (sorted.length === 0) {
    emptyState.style.display = "flex";
  } else {
    emptyState.style.display = "none";
    sorted.forEach((t, i) => {
      const card = renderCard(t);
      card.style.animationDelay = `${i * 30}ms`;
      board.appendChild(card);
    });
  }

  board.className = `task-board${state.view === "grid" ? " grid-view" : ""}`;
  updateCounts();
}

// ── Counts & progress ──────────────────────────
async function updateCounts() {
  // Fetch all tasks for counts (unfiltered)
  let all;
  try { all = await apiFetch(API); } catch { return; }

  document.getElementById("count-all").textContent = all.length;
  document.getElementById("count-todo").textContent      = all.filter(t => t.status === "todo").length;
  document.getElementById("count-inprogress").textContent = all.filter(t => t.status === "in-progress").length;
  document.getElementById("count-done").textContent      = all.filter(t => t.status === "done").length;

  const done = all.filter(t => t.status === "done").length;
  const pct  = all.length ? Math.round((done / all.length) * 100) : 0;
  document.getElementById("progress-pct").textContent = `${pct}%`;

  const circumference = 2 * Math.PI * 24; // r=24
  const offset = circumference * (1 - pct / 100);
  document.getElementById("progress-circle").style.strokeDashoffset = offset;
}

// ── Task actions ───────────────────────────────
async function toggleTask(task) {
  const cycle = { todo: "in-progress", "in-progress": "done", done: "todo" };
  const next  = cycle[task.status];
  try {
    await updateTask(task.id, { status: next });
    showToast(`Moved to ${next.replace("-", " ")}`, "success");
    renderBoard();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function confirmDelete(task) {
  if (!confirm(`Delete "${task.title}"?`)) return;
  try {
    await deleteTask(task.id);
    showToast("Task deleted", "success");
    renderBoard();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ── Modal ──────────────────────────────────────
function openCreateModal() {
  document.getElementById("modal-title").textContent = "New Task";
  document.getElementById("btn-save").textContent    = "Create Task";
  document.getElementById("task-id").value           = "";
  document.getElementById("status-group").style.display = "none";
  form.reset();
  modal.classList.add("open");
  document.getElementById("task-title").focus();
}

function openEditModal(task) {
  document.getElementById("modal-title").textContent = "Edit Task";
  document.getElementById("btn-save").textContent    = "Save Changes";
  document.getElementById("task-id").value           = task.id;
  document.getElementById("task-title").value        = task.title;
  document.getElementById("task-desc").value         = task.description || "";
  document.getElementById("task-priority").value     = task.priority;
  document.getElementById("task-category").value     = task.category || "general";
  document.getElementById("task-due").value          = task.dueDate || "";
  document.getElementById("task-status").value       = task.status;
  document.getElementById("status-group").style.display = "block";
  modal.classList.add("open");
  document.getElementById("task-title").focus();
}

function closeModal() {
  modal.classList.remove("open");
  form.reset();
}

// ── Form submit ────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id       = document.getElementById("task-id").value;
  const payload  = {
    title:       document.getElementById("task-title").value.trim(),
    description: document.getElementById("task-desc").value.trim(),
    priority:    document.getElementById("task-priority").value,
    category:    document.getElementById("task-category").value,
    dueDate:     document.getElementById("task-due").value || null,
  };
  if (id) payload.status = document.getElementById("task-status").value;

  const saveBtn = document.getElementById("btn-save");
  saveBtn.disabled = true;
  saveBtn.textContent = id ? "Saving…" : "Creating…";

  try {
    if (id) {
      await updateTask(id, payload);
      showToast("Task updated", "success");
    } else {
      await createTask(payload);
      showToast("Task created!", "success");
    }
    closeModal();
    renderBoard();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = id ? "Save Changes" : "Create Task";
  }
});

// ── Sidebar nav ────────────────────────────────
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    state.filter = {
      type:  btn.dataset.filter,
      value: btn.dataset.value,
    };

    const titles = {
      all: "All Tasks", todo: "To Do", "in-progress": "In Progress", done: "Completed",
      high: "High Priority", medium: "Medium Priority", low: "Low Priority",
    };
    document.getElementById("page-title").textContent = titles[state.filter.value] || "Tasks";
    document.getElementById("page-sub").textContent =
      state.filter.value === "all"
        ? "Showing all tasks"
        : `Filtered by ${state.filter.type}: ${state.filter.value}`;

    renderBoard();
  });
});

// ── Search ─────────────────────────────────────
let searchTimer;
document.getElementById("search-input").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  state.search = e.target.value.trim();
  searchTimer = setTimeout(renderBoard, 300);
});

// ── Sort ───────────────────────────────────────
document.getElementById("sort-select").addEventListener("change", (e) => {
  state.sort = e.target.value;
  renderBoard();
});

// ── View toggle ────────────────────────────────
document.getElementById("view-list").addEventListener("click", () => {
  state.view = "list";
  document.getElementById("view-list").classList.add("active");
  document.getElementById("view-grid").classList.remove("active");
  renderBoard();
});
document.getElementById("view-grid").addEventListener("click", () => {
  state.view = "grid";
  document.getElementById("view-grid").classList.add("active");
  document.getElementById("view-list").classList.remove("active");
  renderBoard();
});

// ── Modal controls ─────────────────────────────
document.getElementById("btn-add-task").addEventListener("click", openCreateModal);
document.getElementById("modal-close").addEventListener("click",  closeModal);
document.getElementById("btn-cancel").addEventListener("click",   closeModal);
document.getElementById("modal-overlay").addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// ── Toast ──────────────────────────────────────
let toastTimer;
function showToast(msg, type = "") {
  toast.textContent = msg;
  toast.className   = `toast${type ? " " + type : ""} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

// ── Utilities ──────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Init ───────────────────────────────────────
renderBoard();
