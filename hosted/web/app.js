// The chat page: a session's chat beside its embedded viewer. Plain JavaScript, no build step.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sessionId = params.get("s");

const api = async (path, init) => {
  const r = await fetch(path, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error ?? `request failed (${r.status})`);
  return body;
};

// ---- start screen ----

async function startScreen() {
  $("start").hidden = false;
  $("new").onclick = async () => {
    $("new").disabled = true;
    $("new").textContent = "Setting up…";
    try {
      const { id } = await api("/api/sessions", { method: "POST" });
      location.search = `?s=${id}`;
    } catch (e) {
      $("new").disabled = false;
      $("new").textContent = "Start a new sketch";
      alert(e.message);
    }
  };
  const list = await api("/api/sessions");
  if (!list.length) return;
  $("earlier").hidden = false;
  for (const s of list) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `?s=${s.id}`;
    a.textContent = `${s.title ?? "New sketch"} — ${new Date(s.created).toLocaleString()}`;
    li.append(a);
    $("sessions").append(li);
  }
}

// ---- messages ----

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A little Markdown: paragraphs, bullet lists, **bold** and *italic*. Escaped first. */
function render(text) {
  const blocks = escape(text).split(/\n{2,}/);
  return blocks
    .map((b) => {
      const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
      const lines = b.split("\n");
      if (lines.every((l) => /^\s*([-*]|\d+\.)\s/.test(l)))
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*([-*]|\d+\.)\s/, ""))}</li>`).join("")}</ul>`;
      return `<p>${inline(b).replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

const bubbles = new Map();

function addMessage(role, text, id) {
  $("messages").querySelector(".invite")?.remove();
  let li = id ? bubbles.get(id) : undefined;
  if (!li) {
    li = document.createElement("li");
    li.className = role;
    $("messages").append(li);
    if (id) bubbles.set(id, li);
  }
  if (role === "assistant") li.innerHTML = render(text);
  else li.textContent = text;
  li.scrollIntoView({ block: "end" });
}

function invite() {
  const li = document.createElement("li");
  li.className = "invite";
  li.innerHTML = render(
    "Tell me about your home and what you'd like to change. Any of these help:\n\n" +
      "- a link to an estate agent listing or floor plan\n- photos or floor plans (Add files)\n" +
      "- the rooms on each floor and rough sizes\n- measurements you've taken",
  );
  $("messages").append(li);
}

// ---- working state ----

let busy = false;

function setBusy(on, step) {
  busy = on;
  $("working").hidden = !on;
  if (step) $("step").textContent = step;
  else if (on) $("step").textContent = "Thinking";
  $("send").disabled = on;
  $("stop").hidden = !on;
}

function showStatus(status) {
  $("status").replaceChildren(
    ...status.map((s) => {
      const div = document.createElement("div");
      div.textContent = s.line;
      if (!s.passed) div.className = "bad";
      return div;
    }),
  );
}

// ---- the viewer and its toggle ----

let viewerUrl = "";
let models = [];
let shown = "";
let diffOn = false;
let viewerHeard = false;

const viewer = () => $("viewer");
const baseOf = (name) => name.split("@")[0];

function showInViewer(model, diff) {
  viewer().contentWindow?.postMessage({ type: "elmstead:show", model, diff }, "*");
}

function updateToggle() {
  const base = baseOf(shown);
  const ideas = models.filter((m) => m.startsWith(`${base}@`));
  const select = $("ideas");
  const current = shown.includes("@")
    ? shown
    : select.value && ideas.includes(select.value)
      ? select.value
      : ideas.at(-1);
  select.replaceChildren(
    ...ideas.map((m) => {
      const o = document.createElement("option");
      o.value = m;
      o.textContent = m
        .slice(base.length + 1)
        .replaceAll("@", " › ")
        .replaceAll("-", " ");
      return o;
    }),
  );
  if (current) select.value = current;
  select.hidden = ideas.length < 2;
  const [asIs, idea, diff] = $("toggle").querySelectorAll("button");
  idea.disabled = diff.disabled = ideas.length === 0;
  asIs.disabled = !models.includes(base);
  asIs.setAttribute("aria-pressed", String(!shown.includes("@")));
  idea.setAttribute("aria-pressed", String(shown.includes("@") && !diffOn));
  diff.setAttribute("aria-pressed", String(shown.includes("@") && diffOn));
}

function wireToggle() {
  $("toggle").addEventListener("click", (e) => {
    const which = e.target.closest("button")?.dataset.show;
    if (!which) return;
    const base = baseOf(shown);
    const idea = $("ideas").value || models.filter((m) => m.startsWith(`${base}@`)).at(-1);
    if (which === "base") showInViewer(base, false);
    else if (idea) showInViewer(idea, which === "diff");
  });
  $("ideas").addEventListener("change", () => showInViewer($("ideas").value, diffOn));
  window.addEventListener("message", (e) => {
    if (e.source !== viewer().contentWindow || e.data?.type !== "elmstead:models") return;
    viewerHeard = true;
    ({ models, shown, diff: diffOn } = e.data);
    updateToggle();
  });
}

/** After a turn built something: show it, reloading the viewer if it had nothing to show before. */
function showBuilt(touched) {
  const name = touched.at(-1);
  if (!name) return;
  if (!viewerHeard) viewer().src = `${viewerUrl}&model=${encodeURIComponent(name)}`;
  else showInViewer(name, false);
}

// ---- the session ----

let uploads = [];

async function upload(files) {
  for (const f of files) {
    try {
      const { name } = await api(`/api/sessions/${sessionId}/uploads?name=${encodeURIComponent(f.name)}`, {
        method: "POST",
        body: f,
      });
      uploads.push(name);
      const chip = document.createElement("span");
      chip.textContent = name;
      $("attached").append(chip);
    } catch (e) {
      addMessage("error", `Couldn't add ${f.name}: ${e.message}`);
    }
  }
}

async function sessionScreen() {
  $("app").hidden = false;
  wireToggle();
  let info;
  try {
    info = await api(`/api/sessions/${sessionId}`);
  } catch (e) {
    $("starting").textContent = `Couldn't open this sketch: ${e.message}`;
    return;
  }
  viewerUrl = info.viewerUrl;
  const built = info.status.filter((s) => s.passed).at(-1)?.name;
  viewer().src = built ? `${viewerUrl}&model=${encodeURIComponent(built)}` : viewerUrl;
  viewer().addEventListener("load", () => ($("starting").hidden = true), { once: true });
  showStatus(info.status);
  for (const m of info.history) addMessage(m.role, m.text);
  if (!info.history.length) invite();
  if (!info.readsImages) $("file").accept = ".pdf,.txt,.csv";
  setBusy(info.busy);

  const events = new EventSource(`/api/sessions/${sessionId}/events`);
  events.onmessage = (msg) => {
    const e = JSON.parse(msg.data);
    if (e.type === "reply") addMessage("assistant", e.text, e.id);
    else if (e.type === "step") setBusy(true, e.text);
    else if (e.type === "turn-start") setBusy(true);
    else if (e.type === "error") {
      addMessage("error", e.text);
      setBusy(false);
    } else if (e.type === "status") {
      showStatus(e.status);
      showBuilt(e.touched);
      setBusy(false);
    }
  };

  $("file").addEventListener("change", (e) => void upload([...e.target.files]).then(() => (e.target.value = "")));
  $("text").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      $("composer").requestSubmit();
    }
  });
  $("stop").onclick = () => void api(`/api/sessions/${sessionId}/stop`, { method: "POST" });
  $("composer").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("text").value.trim();
    if (!text || busy) return;
    addMessage("user", text);
    $("text").value = "";
    setBusy(true);
    try {
      await api(`/api/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, uploads }),
      });
      uploads = [];
      $("attached").replaceChildren();
    } catch (err) {
      addMessage("error", err.message);
      setBusy(false);
    }
  });
}

if (sessionId) void sessionScreen();
else void startScreen();
