const path = require("path");
const express = require("express");
const { spawn } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

let currentRun = null;
const clients = new Set();

function broadcast(event) {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of clients) {
    res.write(data);
  }
}

app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  clients.add(res);
  res.write(`data: ${JSON.stringify({ type: "status", status: currentRun ? "running" : "idle" })}\n\n`);

  req.on("close", () => {
    clients.delete(res);
  });
});

app.post("/run", (req, res) => {
  if (currentRun) {
    return res.status(409).json({ error: "A run is already in progress." });
  }

  const url = String(req.body?.url || "").trim();
  const answers = String(req.body?.answers || "random").toLowerCase();

  if (!url) {
    return res.status(400).json({ error: "URL is required." });
  }

  const args = ["runner.js", "--url", url, "--answers", answers, "--headless"];
  currentRun = spawn(process.execPath, args, { cwd: __dirname });

  broadcast({ type: "status", status: "running" });
  broadcast({ type: "log", level: "info", message: `Started run for ${url}` });

  currentRun.stdout.on("data", (data) => {
    data.toString().split("\n").filter(Boolean).forEach((line) => {
      if (line.startsWith("__PREVIEW__")) {
        try {
          const payload = JSON.parse(line.replace("__PREVIEW__", ""));
          broadcast({
            type: "preview",
            image: `data:image/jpeg;base64,${payload.image}`,
            note: payload.note || ""
          });
        } catch (error) {
          broadcast({ type: "log", level: "error", message: "Preview decode failed." });
        }
        return;
      }
      broadcast({ type: "log", level: "info", message: line });
    });
  });

  currentRun.stderr.on("data", (data) => {
    data.toString().split("\n").filter(Boolean).forEach((line) => {
      broadcast({ type: "log", level: "error", message: line });
    });
  });

  currentRun.on("close", (code) => {
    broadcast({ type: "status", status: "idle" });
    broadcast({ type: "log", level: code === 0 ? "success" : "error", message: `Run finished with code ${code}.` });
    currentRun = null;
  });

  return res.json({ ok: true });
});

app.post("/clear", (_req, res) => {
  broadcast({ type: "clear" });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`GreenShield UI running at http://localhost:${PORT}`);
});
