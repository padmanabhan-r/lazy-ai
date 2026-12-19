// The phone in the browser: sends each text to the same engine a real phone reaches, and shows the OpenUI Lang
// behind every reply beside the texts it became.

const $ = (id) => document.getElementById(id);
const thread = $("thread");
const chips = $("chips");
const input = $("input");
const compose = $("compose");
const langBox = $("lang");
const hoodStatus = $("hood-status");
const cost = $("cost");
const why = $("why");

let mode = "sample";
let info = { live: false, script: [], reach: {} };
let busy = false;
let watching = false;
let ids = { sample: newId(), live: newId() };

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function add(kind, text, meta) {
  const li = document.createElement("li");
  li.className = kind;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  li.append(bubble);
  if (meta) {
    const m = document.createElement("span");
    m.className = "meta";
    m.textContent = meta;
    li.append(m);
  }
  thread.append(li);
  thread.scrollTop = thread.scrollHeight;
  return li;
}

function addNote(text) {
  const li = document.createElement("li");
  li.className = "note";
  li.textContent = text;
  thread.append(li);
  thread.scrollTop = thread.scrollHeight;
}

function segWords(s) {
  return `${s.segments} segment${s.segments === 1 ? "" : "s"}, ${s.encoding}`;
}

// A light highlight for OpenUI Lang: statement names, strings, @actions and @functions.
function highlight(src) {
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return src
    .split("\n")
    .map((line) => {
      const m = line.match(/^(\s*[\w$]+)(\s*=\s*)(.*)$/);
      const paint = (rest) =>
        esc(rest)
          .replace(/(&quot;|")((?:[^"\\]|\\.)*)(")/g, '<span class="s">"$2"</span>')
          .replace(/(@\w+)/g, '<span class="a">$1</span>');
      return m ? `<span class="k">${esc(m[1])}</span>${esc(m[2])}${paint(m[3])}` : paint(line);
    })
    .join("\n");
}

function showHood(out) {
  if (out.lang) {
    langBox.innerHTML = highlight(out.lang);
    hoodStatus.textContent = out.valid ? "OpenUI Lang, parsed cleanly" : "OpenUI Lang, with problems";
    hoodStatus.className = `status ${out.valid ? "good" : "bad"}`;
  } else {
    hoodStatus.textContent = out.source === "form" ? "No AI call: the form asked this" : "No AI call";
    hoodStatus.className = "status";
  }
  const segs = (out.segments ?? []).reduce((n, s) => n + s.segments, 0);
  const texts = out.messages.length;
  cost.textContent = texts ? `${texts} text${texts === 1 ? "" : "s"}, ${segs} segment${segs === 1 ? "" : "s"}${out.ms != null ? `, ${out.ms} ms` : ""}` : "";
  if (out.source === "form") why.textContent = "This question came from the Form component, asked one field per text. The AI sees every answer at once when the last one is in.";
  else if (out.lang) why.textContent = "Lazy AI's renderer turned that OpenUI Lang into the text on the phone: the title in capitals, the choices numbered, the sums worked out by OpenUI.";
  else why.textContent = "Lazy AI answered this one itself, without the AI.";
}

function setChips(buttons) {
  chips.replaceChildren();
  for (const b of buttons ?? []) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = b;
    // A chip sends what a person would type: the number, or YES and NO.
    const reply = /^\d+\s/.test(b) ? b.split(" ")[0] : b;
    btn.addEventListener("click", () => send(reply));
    chips.append(btn);
  }
}

async function send(text) {
  const t = text.trim();
  if (!t || busy) return;
  busy = true;
  add("out", t);
  const typing = add("in typing", "");
  try {
    const res = await fetch("/api/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ids[mode], text: t, mode }),
    });
    const out = await res.json();
    typing.remove();
    if (!res.ok) {
      addNote(out.error ?? "Something went wrong.");
      return;
    }
    if (out.source === "screen" || out.source === "form") await sleep(mode === "sample" ? 350 : 0);
    out.messages.forEach((m, i) => add("in", m, out.segments?.[i] ? segWords(out.segments[i]) : ""));
    if (out.note) addNote(out.note);
    setChips(out.buttons);
    showHood(out);
  } catch {
    typing.remove();
    addNote("Couldn't reach the Lazy AI server.");
  } finally {
    busy = false;
  }
}

async function typeOut(text) {
  input.value = "";
  for (const ch of text) {
    input.value += ch;
    await sleep(45 + Math.random() * 60);
  }
  await sleep(250);
  input.value = "";
}

async function watch() {
  if (watching) {
    watching = false;
    return;
  }
  setMode("sample");
  restart();
  watching = true;
  $("watch").textContent = "Stop";
  for (const step of info.script) {
    if (!watching) break;
    await typeOut(step);
    if (!watching) break;
    await send(step);
    await sleep(1600);
  }
  watching = false;
  $("watch").textContent = "Watch the sample";
}

function restart() {
  ids[mode] = newId();
  thread.replaceChildren();
  setChips([]);
  langBox.textContent = "Send a text to see the OpenUI Lang behind the reply.";
  hoodStatus.textContent = "OpenUI Lang";
  hoodStatus.className = "status";
  cost.textContent = "";
  addNote(mode === "sample" ? "The sample conversation. Text hi to begin." : "Live: the AI writes every screen. Text hi, or what you need.");
  $("thread-sub").textContent = mode === "sample" ? "Text message, sample" : "Text message, live";
}

function setMode(m) {
  if (m === "live" && !info.live) return;
  mode = m;
  document.querySelector(`input[name=mode][value=${m}]`).checked = true;
  restart();
}

function showReach(reach) {
  const box = $("reach");
  const parts = [];
  if (reach.telegram) parts.push(`<p>Telegram: message <code>@${reach.telegram}</code></p>`);
  if (reach.whatsapp) parts.push(`<p>WhatsApp: text <code>${reach.whatsapp.join}</code> to <code>${reach.whatsapp.number}</code>, then hi</p>`);
  if (reach.sms) parts.push(`<p>Text message: <code>${reach.sms}</code></p>`);
  if (!parts.length) return;
  box.innerHTML = `<h3>From your own phone</h3>${parts.join("")}`;
  box.hidden = false;
}

compose.addEventListener("submit", (e) => {
  e.preventDefault();
  const t = input.value;
  input.value = "";
  send(t);
});
$("watch").addEventListener("click", watch);
$("restart").addEventListener("click", () => {
  watching = false;
  restart();
});
document.querySelectorAll("input[name=mode]").forEach((r) => r.addEventListener("change", () => setMode(r.value)));

(async () => {
  try {
    info = await (await fetch("/api/info")).json();
  } catch {}
  if (info.live) {
    $("live-note").textContent = info.model ? `writes each screen with ${info.model.split("/").pop()}` : "writes each screen";
  } else {
    $("live-option").classList.add("off");
    document.querySelector("input[value=live]").disabled = true;
  }
  showReach(info.reach ?? {});
  restart();
})();
