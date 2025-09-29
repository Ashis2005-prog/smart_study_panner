/* =====================
   Data model + helpers
   ===================== */
const LS_KEY = "ssp_tasks_v1";
let tasks = [];
const $ = (id) => document.getElementById(id);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tasks = [];
  }
}
function save() {
  localStorage.setItem(LS_KEY, JSON.stringify(tasks));
  render();
}

/* =====================
   Render UI
   ===================== */
function render() {
  const list = $("tasksList");
  list.innerHTML = "";
  const now = new Date();
  let total = tasks.length;
  let pending = tasks.filter((t) => !t.done).length;
  $("totalCount").textContent = total;
  $("pendingCount").textContent = pending;

  // order by due asc, priority desc
  tasks.sort((a, b) => {
    if (!a.due && !b.due) return b.priority.localeCompare(a.priority);
    if (!a.due) return 1;
    if (!b.due) return -1;
    return new Date(a.due) - new Date(b.due);
  });

  for (const t of tasks) {
    const el = document.createElement("div");
    el.className = "task";
    el.innerHTML = `
      <div class="meta">
        <input type="checkbox" ${t.done ? "checked" : ""} data-id="${
      t.id
    }" class="chk"/>
        <div>
          <div style="font-weight:700">${escapeHtml(t.title)}</div>
          <div class="small">${t.due ? formatDate(t.due) : "No due"} • ${
      t.duration
    }m • ${t.priority}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button data-id="${t.id}" class="edit ghost">Edit</button>
        <button data-id="${t.id}" class="del ghost">Delete</button>
      </div>
    `;
    list.appendChild(el);
  }

  updateTimeline();
  updateProgress();
}

function updateTimeline() {
  const container = $("timeline");
  container.innerHTML = "";
  const now = new Date();
  const view = window.viewMode || "day";
  const start = new Date();
  if (view === "week") {
    start.setDate(start.getDate() - 3);
  }
  const viewTasks = tasks.filter((t) => {
    if (!t.due) return false;
    const d = new Date(t.due);
    if (view === "day") return sameDay(d, new Date());
    if (view === "week") {
      const diff = (d - start) / (24 * 3600 * 1000);
      return diff >= 0 && diff <= 10;
    }
    return true;
  });
  if (viewTasks.length === 0) {
    container.innerHTML =
      '<div class="small">No scheduled tasks for this view.</div>';
    return;
  }
  for (const t of viewTasks) {
    const item = document.createElement("div");
    item.style.borderLeft = "3px solid rgba(255,255,255,0.04)";
    item.style.padding = "8px";
    item.style.marginBottom = "8px";
    item.innerHTML = `<div style="display:flex;justify-content:space-between"><div><strong>${escapeHtml(
      t.title
    )}</strong></div><div class="small">${formatDate(t.due)}</div></div>
    <div class="small">${t.duration} minutes • ${t.priority} • ${
      t.done ? "Done" : "Pending"
    }</div>`;
    container.appendChild(item);
  }
}

function updateProgress() {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const completedToday = tasks.filter((t) => {
    if (!t.done || !t.completedAt) return false;
    return sameDay(new Date(t.completedAt), new Date());
  }).length;
  const totalMinutes = tasks.reduce((s, t) => s + (t.duration || 0), 0);
  $("progressText").textContent = `${done} / ${total} done`;
  $("completedToday").textContent = completedToday;
  $("totalMinutes").textContent = totalMinutes;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  $("progressBar").style.width = pct + "%";
  $("streak").textContent = (localStorage.getItem("ssp_streak") || 0) + " 🔥";
}

/* =====================
   Utilities
   ===================== */
function formatDate(d) {
  const dt = new Date(d);
  return dt.toLocaleString();
}
function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function escapeHtml(s) {
  return (s + "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        c
      ])
  );
}

/* =====================
   Task CRUD
   ===================== */
function addTask(task) {
  tasks.push(task);
  save();
}
function updateTask(id, patch) {
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx > -1) {
    tasks[idx] = { ...tasks[idx], ...patch };
    save();
  }
}
function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  save();
}
function clearDone() {
  tasks = tasks.filter((t) => !t.done);
  save();
}
function resetAll() {
  tasks = [];
  save();
  localStorage.removeItem("ssp_streak");
  render();
}

/* =====================
   Events
   ===================== */
document.addEventListener("click", (ev) => {
  const tgt = ev.target;
  if (tgt.matches(".chk")) {
    const id = tgt.dataset.id;
    const done = tgt.checked;
    updateTask(id, {
      done,
      completedAt: done ? new Date().toISOString() : null,
    });
    // update streak if completed today
    if (done && sameDay(new Date(), new Date())) {
      let s = parseInt(localStorage.getItem("ssp_streak") || "0", 10);
      s = s + 1;
      localStorage.setItem("ssp_streak", s);
    }
  } else if (tgt.matches(".del")) {
    if (confirm("Delete this task?")) deleteTask(tgt.dataset.id);
  } else if (tgt.matches(".edit")) {
    const id = tgt.dataset.id;
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    $("title").value = t.title;
    $("due").value = t.due ? new Date(t.due).toISOString().slice(0, 16) : "";
    $("duration").value = t.duration || 30;
    $("priority").value = t.priority || "med";
    $("addBtn").textContent = "Update";
    $("addBtn").dataset.editing = id;
  }
});

$("addBtn").addEventListener("click", () => {
  const editing = $("addBtn").dataset.editing;
  const title = $("title").value.trim();
  if (!title) {
    alert("Title required");
    return;
  }
  const dueRaw = $("due").value;
  const due = dueRaw ? new Date(dueRaw).toISOString() : null;
  const duration = parseInt($("duration").value) || 30;
  const priority = $("priority").value;
  if (editing) {
    updateTask(editing, { title, due, duration, priority });
    delete $("addBtn").dataset.editing;
    $("addBtn").textContent = "Add";
  } else {
    addTask({
      id: uid(),
      title,
      due,
      duration,
      priority,
      done: false,
      createdAt: new Date().toISOString(),
    });
  }
  $("title").value = "";
  $("due").value = "";
  $("duration").value = "30";
  $("priority").value = "med";
});

$("clearDone").addEventListener("click", () => {
  if (confirm("Clear all done tasks?")) clearDone();
});
$("clearAll").addEventListener("click", () => {
  if (confirm("Reset all data?")) resetAll();
});

$("viewDay").addEventListener("click", () => {
  window.viewMode = "day";
  render();
});
$("viewWeek").addEventListener("click", () => {
  window.viewMode = "week";
  render();
});

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ssp-export.json";
  a.click();
  URL.revokeObjectURL(url);
});

$("importBtn").addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = () => {
    const f = input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (Array.isArray(data)) {
          tasks = data;
          save();
          alert("Imported");
        } else alert("Invalid file");
      } catch (e) {
        alert("Invalid JSON");
      }
    };
    r.readAsText(f);
  };
  input.click();
});

/* =====================
   Auto-scheduler (simple greedy)
   ===================== */
$("autoSchedule").addEventListener("click", () => {
  // Greedy: sort pending tasks by priority+due, allocate slots from now.
  const pending = tasks
    .filter((t) => !t.done)
    .sort((a, b) => {
      const pmap = { low: 0, med: 1, high: 2 };
      if (a.due && b.due) return new Date(a.due) - new Date(b.due);
      if (a.due) return -1;
      if (b.due) return 1;
      return pmap[b.priority] - pmap[a.priority];
    });
  if (pending.length === 0) {
    $("suggestions").textContent = "No pending tasks to schedule.";
    return;
  }
  let cursor = new Date(); // now
  const schedule = [];
  for (const t of pending) {
    const start = new Date(cursor);
    const end = new Date(start.getTime() + (t.duration || 30) * 60000);
    schedule.push({
      title: t.title,
      start: start.toISOString(),
      end: end.toISOString(),
    });
    cursor = new Date(end.getTime() + 5 * 60000); // 5 min break
  }
  // show suggestion
  $("suggestions").innerHTML = schedule
    .map(
      (s) =>
        `• <strong>${escapeHtml(s.title)}</strong> — ${new Date(
          s.start
        ).toLocaleTimeString()} to ${new Date(s.end).toLocaleTimeString()}`
    )
    .join("<br>");
});

/* =====================
   AI Suggest (calls optional backend)
   ===================== */
$("aiSuggest").addEventListener("click", async () => {
  $("aiSuggest").textContent = "Thinking...";
  try {
    // Simple offline fallback: if no server, make an inference locally
    if (!location.hostname || location.hostname === "localhost") {
      // try to call backend if exists
      const resp = await fetch("/api/ai/suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tasks }),
      });
      if (resp.ok) {
        const j = await resp.json();
        $("suggestions").innerHTML = j.suggestions
          .map(
            (s) =>
              `• <strong>${escapeHtml(s.title)}</strong> — ${escapeHtml(
                s.note
              )}`
          )
          .join("<br>");
      } else {
        throw new Error("No AI server");
      }
    } else {
      // fallback local heuristic
      const urgent = tasks
        .filter((t) => !t.done && t.priority === "high")
        .slice(0, 3);
      if (urgent.length === 0) {
        $("suggestions").textContent =
          "Try focusing on oldest pending tasks or make smaller subtasks.";
      } else {
        $("suggestions").innerHTML = urgent
          .map(
            (u) =>
              `• <strong>${escapeHtml(
                u.title
              )}</strong> — Suggested: focus next 45 minutes`
          )
          .join("<br>");
      }
    }
  } catch (e) {
    // offline suggestion fallback
    const urgent = tasks.filter((t) => !t.done).slice(0, 3);
    $("suggestions").innerHTML = urgent.length
      ? urgent
          .map((u) => `• <strong>${escapeHtml(u.title)}</strong>`)
          .join("<br>")
      : "No pending tasks.";
  } finally {
    $("aiSuggest").textContent = "AI Suggest";
  }
});

/* =====================
   Reminders (Notifications)
   ===================== */
$("notifyPermBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("Notifications not supported");
    return;
  }
  const res = await Notification.requestPermission();
  if (res === "granted") alert("Reminders enabled (browser notifications)");
  else alert("Permission not granted");
});

// basic background check for upcoming tasks (runs every minute)
setInterval(() => {
  const now = Date.now();
  for (const t of tasks) {
    if (t.done || !t.due || t.notified) continue;
    const msBefore = new Date(t.due).getTime() - now;
    if (msBefore <= 5 * 60 * 1000 && msBefore > -60 * 1000) {
      // within 5 minutes
      if (Notification.permission === "granted") {
        new Notification("Upcoming task: " + t.title, {
          body: `Due at ${new Date(t.due).toLocaleTimeString()}`,
        });
      }
      t.notified = true;
      save();
    }
  }
}, 60 * 1000);

/* =====================
   Init
   ===================== */
function init() {
  load();
  render();
  $("todayDate").textContent = new Date().toLocaleDateString();
  window.viewMode = "day";
  // compute time left (sum durations pending)
  const timeLeft = tasks
    .filter((t) => !t.done)
    .reduce((s, t) => s + (t.duration || 0), 0);
  $("timeLeft").textContent = timeLeft + "m";
}
init();
