const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const PORT = 3000;
const DATA_FILE = path.join(__dirname, "tasks.json");

// Initialize tasks file if not exists
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

function readTasks() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

function writeTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function serveStatic(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}

function sendError(res, statusCode, message) {
  sendJSON(res, statusCode, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const method = req.method;

  // CORS preflight
  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  // Serve static files
  if (pathname === "/" || pathname === "/index.html") {
    return serveStatic(res, path.join(__dirname, "index.html"), "text/html");
  }
  if (pathname === "/style.css") {
    return serveStatic(res, path.join(__dirname, "style.css"), "text/css");
  }
  if (pathname === "/app.js") {
    return serveStatic(
      res,
      path.join(__dirname, "app.js"),
      "application/javascript"
    );
  }

  // API Routes
  if (pathname === "/api/tasks" || pathname === "/api/tasks/") {
    if (method === "GET") {
      const tasks = readTasks();
      const { status, priority, search } = parsed.query;

      let filtered = tasks;
      if (status && status !== "all")
        filtered = filtered.filter((t) => t.status === status);
      if (priority && priority !== "all")
        filtered = filtered.filter((t) => t.priority === priority);
      if (search)
        filtered = filtered.filter(
          (t) =>
            t.title.toLowerCase().includes(search.toLowerCase()) ||
            (t.description &&
              t.description.toLowerCase().includes(search.toLowerCase()))
        );

      return sendJSON(res, 200, filtered);
    }

    if (method === "POST") {
      try {
        const body = await parseBody(req);
        if (!body.title || !body.title.trim()) {
          return sendJSON(res, 400, { error: "Title is required" });
        }
        const task = {
          id: generateId(),
          title: body.title.trim(),
          description: body.description || "",
          priority: body.priority || "medium",
          status: "todo",
          category: body.category || "general",
          dueDate: body.dueDate || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const tasks = readTasks();
        tasks.unshift(task);
        writeTasks(tasks);
        return sendJSON(res, 201, task);
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }
  }

  // Single task routes
  const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskMatch) {
    const taskId = taskMatch[1];
    const tasks = readTasks();
    const taskIndex = tasks.findIndex((t) => t.id === taskId);

    if (method === "PUT") {
      try {
        if (taskIndex === -1)
          return sendJSON(res, 404, { error: "Task not found" });
        const body = await parseBody(req);
        tasks[taskIndex] = {
          ...tasks[taskIndex],
          ...body,
          id: taskId,
          updatedAt: new Date().toISOString(),
        };
        writeTasks(tasks);
        return sendJSON(res, 200, tasks[taskIndex]);
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    if (method === "DELETE") {
      if (taskIndex === -1)
        return sendJSON(res, 404, { error: "Task not found" });
      const [deleted] = tasks.splice(taskIndex, 1);
      writeTasks(tasks);
      return sendJSON(res, 200, deleted);
    }
  }

  // 404
  if (pathname.startsWith("/api/")) {
    return sendError(res, 404, "Not Found");
  }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`\n🚀 Task Manager running at http://localhost:${PORT}\n`);
});
