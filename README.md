# Taskflow — Task Manager

A full-stack task manager with a Node.js backend and a vanilla HTML/CSS/JS frontend. No external dependencies required.

## Project Structure

```
task-manager/
├── server.js       ← Node.js HTTP server + REST API
├── index.html      ← Frontend markup
├── style.css       ← All styles (dark editorial theme)
├── app.js          ← Frontend JS (fetch-based API client)
├── tasks.json      ← Auto-created data file (JSON persistence)
└── package.json
```

## Getting Started

```bash
# No install needed — zero dependencies!
node server.js
```

Then open **http://localhost:3000** in your browser.

> If you are using a separate frontend server such as Live Server on port `5500`, the backend still must run on port `3000`. Open the app through the frontend URL, but keep the Node backend running at `http://localhost:3000`.

For auto-restart on file changes (Node 18+):
```bash
node --watch server.js
```

---

## REST API

| Method | Endpoint             | Description              |
|--------|----------------------|--------------------------|
| GET    | `/api/tasks`         | List all tasks           |
| GET    | `/api/tasks?status=todo&priority=high&search=fix` | Filtered tasks |
| POST   | `/api/tasks`         | Create a task            |
| PUT    | `/api/tasks/:id`     | Update a task            |
| DELETE | `/api/tasks/:id`     | Delete a task            |

### Task Schema

```json
{
  "id":          "string (auto-generated)",
  "title":       "string (required)",
  "description": "string",
  "priority":    "low | medium | high",
  "status":      "todo | in-progress | done",
  "category":    "general | work | personal | health | learning",
  "dueDate":     "YYYY-MM-DD | null",
  "createdAt":   "ISO 8601",
  "updatedAt":   "ISO 8601"
}
```

---

## Features

- **Create, edit, delete** tasks with a polished modal form
- **Priority levels** — Low, Medium, High (color-coded)
- **Status flow** — click the circle on any card to cycle: To Do → In Progress → Done
- **Filter** by status or priority via the sidebar
- **Search** tasks by title or description
- **Sort** by date, priority, title, or due date
- **List / Grid** view toggle
- **Progress ring** showing % of tasks completed
- **Due date** tracking (highlights overdue tasks in red)
- **Persistent storage** via `tasks.json` — no database needed
