const statusEl = document.getElementById("status");
const logsEl = document.getElementById("logs");
const submitBtn = document.getElementById("submit");
const clearBtn = document.getElementById("clear");
const previewEl = document.getElementById("preview");
const previewNoteEl = document.getElementById("preview-note");

function appendLog(level, message) {
  const line = document.createElement("div");
  line.className = "log-line";

  const levelSpan = document.createElement("span");
  levelSpan.className = `level-${level}`;
  levelSpan.textContent = `[${level.toUpperCase()}]`;

  const msgSpan = document.createElement("span");
  msgSpan.textContent = message;

  line.appendChild(levelSpan);
  line.appendChild(msgSpan);
  logsEl.appendChild(line);
  logsEl.scrollTop = logsEl.scrollHeight;
}

function setStatus(text) {
  statusEl.textContent = `Status: ${text}`;
}

const events = new EventSource("/events");

events.onmessage = (event) => {
  const payload = JSON.parse(event.data);
  if (payload.type === "status") {
    setStatus(payload.status === "running" ? "Running" : "Idle");
    submitBtn.disabled = payload.status === "running";
  }
  if (payload.type === "log") {
    appendLog(payload.level, payload.message);
  }
  if (payload.type === "clear") {
    logsEl.innerHTML = "";
  }
  if (payload.type === "preview") {
    previewEl.src = payload.image;
    previewNoteEl.textContent = payload.note || "Running...";
  }
};

submitBtn.addEventListener("click", async () => {
  const url = document.getElementById("url").value.trim();
  const answers = document.getElementById("answers").value;

  if (!url) {
    appendLog("error", "Please provide a URL.");
    return;
  }

  const response = await fetch("/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, answers })
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    appendLog("error", data.error || "Failed to start run.");
  }
});

clearBtn.addEventListener("click", async () => {
  await fetch("/clear", { method: "POST" });
  previewEl.removeAttribute("src");
  previewNoteEl.textContent = "Preview cleared.";
});
