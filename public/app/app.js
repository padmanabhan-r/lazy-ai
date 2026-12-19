// Lazy AI, the app: one screen at a time. It asks, you tap; typing is always there if you want it.

const LANGS = [
  ["en", "English", "English"],
  ["hi", "हिन्दी", "Hindi"],
  ["kn", "ಕನ್ನಡ", "Kannada"],
  ["ta", "தமிழ்", "Tamil"],
  ["te", "తెలుగు", "Telugu"],
  ["bn", "বাংলা", "Bengali"],
  ["mr", "मराठी", "Marathi"],
];

const WORDS = {
  en: { readAloud: "Read it to me", stopReading: "Stop reading", startOver: "Start over", typeInstead: "Type instead", thinking: "Thinking…", failed: "That didn't work.", retry: "Try again", youPicked: "You picked", step: "Step {n} of {m}", next: "Next", back: "Back", skip: "Skip", yes: "Yes", no: "No", send: "Send", typeHere: "Type here", cancel: "Cancel", install: "Add Lazy AI to your home screen", add: "Add", ios: "Tap Share, then Add to Home Screen", close: "Close", previous: "Previous screen", copy: "Copy", copied: "Copied", share: "Share", showPhoto: "Show a photo", sayIt: "Say it", listening: "Listening…", yourPhoto: "A photo", lookedUp: "Looked up", offline: "No internet. Check your connection and tap Try again.", noVoice: "This phone has no voice for this language." , installWhy: "It opens like an app, one tap from your home screen.", notNow: "Not now", menuSteps: "Open the browser menu (⋮), then tap Add to Home screen or Install app." },
  hi: { readAloud: "पढ़कर सुनाओ", stopReading: "पढ़ना रोकें", startOver: "फिर से शुरू", typeInstead: "लिखकर बताएँ", thinking: "सोच रहा है…", failed: "यह नहीं हो पाया।", retry: "फिर कोशिश करें", youPicked: "आपने चुना", step: "चरण {n} / {m}", next: "आगे", back: "पीछे", skip: "छोड़ें", yes: "हाँ", no: "नहीं", send: "भेजें", typeHere: "यहाँ लिखें", cancel: "रद्द करें", install: "Lazy AI को होम स्क्रीन पर जोड़ें", add: "जोड़ें", ios: "शेयर दबाएँ, फिर Add to Home Screen", close: "बंद करें", previous: "पिछली स्क्रीन", copy: "कॉपी", copied: "कॉपी हो गया", share: "शेयर", showPhoto: "फ़ोटो दिखाएँ", sayIt: "बोलकर बताएँ", listening: "सुन रहा है…", yourPhoto: "एक फ़ोटो", lookedUp: "जाँच की", offline: "इंटरनेट नहीं है। कनेक्शन देखें और फिर कोशिश करें दबाएँ।", noVoice: "इस फ़ोन में इस भाषा की आवाज़ नहीं है।" , installWhy: "यह ऐप की तरह खुलेगा, होम स्क्रीन से एक टैप में।", notNow: "अभी नहीं", menuSteps: "ब्राउज़र का मेनू (⋮) खोलें, फिर Add to Home screen या Install app दबाएँ।" },
  kn: { readAloud: "ಓದಿ ಹೇಳಿ", stopReading: "ಓದುವುದು ನಿಲ್ಲಿಸಿ", startOver: "ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ", typeInstead: "ಟೈಪ್ ಮಾಡಿ", thinking: "ಯೋಚಿಸುತ್ತಿದೆ…", failed: "ಅದು ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", youPicked: "ನೀವು ಆರಿಸಿದ್ದು", step: "ಹಂತ {n} / {m}", next: "ಮುಂದೆ", back: "ಹಿಂದೆ", skip: "ಬಿಟ್ಟುಬಿಡಿ", yes: "ಹೌದು", no: "ಇಲ್ಲ", send: "ಕಳುಹಿಸಿ", typeHere: "ಇಲ್ಲಿ ಬರೆಯಿರಿ", cancel: "ರದ್ದುಮಾಡಿ", install: "Lazy AI ಅನ್ನು ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ", add: "ಸೇರಿಸಿ", ios: "Share ಒತ್ತಿ, ನಂತರ Add to Home Screen", close: "ಮುಚ್ಚಿ", previous: "ಹಿಂದಿನ ಪರದೆ", copy: "ಕಾಪಿ", copied: "ಕಾಪಿ ಆಯಿತು", share: "ಹಂಚಿ", showPhoto: "ಫೋಟೋ ತೋರಿಸಿ", sayIt: "ಹೇಳಿ", listening: "ಕೇಳುತ್ತಿದೆ…", yourPhoto: "ಒಂದು ಫೋಟೋ", lookedUp: "ಪರಿಶೀಲಿಸಿದ್ದು", offline: "ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ಸಂಪರ್ಕ ನೋಡಿ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಒತ್ತಿ.", noVoice: "ಈ ಫೋನ್‌ನಲ್ಲಿ ಈ ಭಾಷೆಯ ಧ್ವನಿ ಇಲ್ಲ." , installWhy: "ಇದು ಆಪ್‌ನಂತೆ ತೆರೆಯುತ್ತದೆ, ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ.", notNow: "ಈಗ ಬೇಡ", menuSteps: "ಬ್ರೌಸರ್ ಮೆನು (⋮) ತೆರೆಯಿರಿ, ನಂತರ Add to Home screen ಅಥವಾ Install app ಒತ್ತಿ." },
  ta: { readAloud: "படித்துக் காட்டு", stopReading: "நிறுத்து", startOver: "மீண்டும் தொடங்கு", typeInstead: "தட்டச்சு செய்", thinking: "யோசிக்கிறது…", failed: "அது நடக்கவில்லை.", retry: "மீண்டும் முயல்க", youPicked: "நீங்கள் தேர்ந்தது", step: "படி {n} / {m}", next: "அடுத்து", back: "பின்", skip: "தவிர்", yes: "ஆம்", no: "இல்லை", send: "அனுப்பு", typeHere: "இங்கே எழுதுங்கள்", cancel: "ரத்து", install: "Lazy AI-ஐ முகப்புத் திரையில் சேர்க்கவும்", add: "சேர்", ios: "Share அழுத்தி, பிறகு Add to Home Screen", close: "மூடு", previous: "முந்தைய திரை", copy: "நகலெடு", copied: "நகலெடுத்தது", share: "பகிர்", showPhoto: "புகைப்படம் காட்டு", sayIt: "சொல்லுங்கள்", listening: "கேட்கிறது…", yourPhoto: "ஒரு புகைப்படம்", lookedUp: "சரிபார்த்தது", offline: "இணையம் இல்லை. இணைப்பைப் பார்த்து மீண்டும் முயல்க அழுத்துங்கள்.", noVoice: "இந்த போனில் இந்த மொழிக்குக் குரல் இல்லை." , installWhy: "இது ஒரு ஆப் போல் திறக்கும், முகப்புத் திரையில் ஒரே தட்டலில்.", notNow: "இப்போது வேண்டாம்", menuSteps: "உலாவியின் மெனுவை (⋮) திறந்து, Add to Home screen அல்லது Install app அழுத்துங்கள்." },
  te: { readAloud: "చదివి వినిపించు", stopReading: "ఆపు", startOver: "మళ్ళీ మొదలుపెట్టు", typeInstead: "టైప్ చేయండి", thinking: "ఆలోచిస్తోంది…", failed: "అది కుదరలేదు.", retry: "మళ్ళీ ప్రయత్నించండి", youPicked: "మీరు ఎంచుకున్నది", step: "దశ {n} / {m}", next: "తర్వాత", back: "వెనక్కి", skip: "వదిలేయండి", yes: "అవును", no: "కాదు", send: "పంపు", typeHere: "ఇక్కడ రాయండి", cancel: "రద్దు", install: "Lazy AIని హోమ్ స్క్రీన్‌కు జోడించండి", add: "జోడించు", ios: "Share నొక్కి, తర్వాత Add to Home Screen", close: "మూసివేయి", previous: "మునుపటి తెర", copy: "కాపీ", copied: "కాపీ అయింది", share: "షేర్", showPhoto: "ఫోటో చూపించు", sayIt: "చెప్పండి", listening: "వింటోంది…", yourPhoto: "ఒక ఫోటో", lookedUp: "చూసింది", offline: "ఇంటర్నెట్ లేదు. కనెక్షన్ చూసి మళ్ళీ ప్రయత్నించండి నొక్కండి.", noVoice: "ఈ ఫోన్‌లో ఈ భాషకు గొంతు లేదు." , installWhy: "ఇది యాప్‌లా తెరుచుకుంటుంది, హోమ్ స్క్రీన్ నుంచి ఒక్క ట్యాప్‌తో.", notNow: "ఇప్పుడు వద్దు", menuSteps: "బ్రౌజర్ మెనూ (⋮) తెరిచి, Add to Home screen లేదా Install app నొక్కండి." },
  bn: { readAloud: "পড়ে শোনাও", stopReading: "থামাও", startOver: "আবার শুরু", typeInstead: "টাইপ করুন", thinking: "ভাবছে…", failed: "এটা হলো না।", retry: "আবার চেষ্টা করুন", youPicked: "আপনি বেছেছেন", step: "ধাপ {n} / {m}", next: "পরের", back: "পিছনে", skip: "বাদ দিন", yes: "হ্যাঁ", no: "না", send: "পাঠান", typeHere: "এখানে লিখুন", cancel: "বাতিল", install: "Lazy AI হোম স্ক্রিনে যোগ করুন", add: "যোগ করুন", ios: "Share চাপুন, তারপর Add to Home Screen", close: "বন্ধ করুন", previous: "আগের স্ক্রিন", copy: "কপি", copied: "কপি হয়েছে", share: "শেয়ার", showPhoto: "ছবি দেখান", sayIt: "বলে দিন", listening: "শুনছে…", yourPhoto: "একটি ছবি", lookedUp: "দেখে নেওয়া", offline: "ইন্টারনেট নেই। সংযোগ দেখে আবার চেষ্টা করুন চাপুন।", noVoice: "এই ফোনে এই ভাষার কণ্ঠ নেই।" , installWhy: "এটা অ্যাপের মতো খুলবে, হোম স্ক্রিন থেকে এক ট্যাপে।", notNow: "এখন না", menuSteps: "ব্রাউজারের মেনু (⋮) খুলুন, তারপর Add to Home screen বা Install app চাপুন।" },
  mr: { readAloud: "वाचून दाखवा", stopReading: "थांबवा", startOver: "पुन्हा सुरू करा", typeInstead: "टाइप करा", thinking: "विचार करत आहे…", failed: "हे जमलं नाही.", retry: "पुन्हा प्रयत्न करा", youPicked: "तुम्ही निवडलं", step: "पायरी {n} / {m}", next: "पुढे", back: "मागे", skip: "वगळा", yes: "हो", no: "नाही", send: "पाठवा", typeHere: "इथे लिहा", cancel: "रद्द करा", install: "Lazy AI होम स्क्रीनवर जोडा", add: "जोडा", ios: "Share दाबा, मग Add to Home Screen", close: "बंद करा", previous: "मागील स्क्रीन", copy: "कॉपी", copied: "कॉपी झालं", share: "शेअर", showPhoto: "फोटो दाखवा", sayIt: "बोलून सांगा", listening: "ऐकत आहे…", yourPhoto: "एक फोटो", lookedUp: "तपासलं", offline: "इंटरनेट नाही. कनेक्शन तपासा आणि पुन्हा प्रयत्न करा दाबा.", noVoice: "या फोनमध्ये या भाषेचा आवाज नाही." , installWhy: "हे ॲपसारखं उघडेल, होम स्क्रीनवरून एका टॅपमध्ये.", notNow: "आता नको", menuSteps: "ब्राउझरचा मेनू (⋮) उघडा, मग Add to Home screen किंवा Install app दाबा." },
};

const keep = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: nothing to keep */ } },
};

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return "app" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const state = {
  lang: keep.get("lazy-ai:lang"),
  id: keep.get("lazy-ai:id") || newId(),
  mode: "sample",
  busy: false,
  page: null,
  history: [],
  viewingPast: false,
  typing: false,
  error: null,
  last: null,
  install: null,
  installOffered: false,
  installSeen: 0,
  photos: false,
  behind: null,
  topic: null,
  inflight: null,
};
keep.set("lazy-ai:id", state.id);

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const status = $("status");

const t = (key) => (WORDS[state.lang] ?? WORDS.en)[key] ?? WORDS.en[key];

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) node.append(kid);
  return node;
}

function icon(name) {
  return document.getElementById("icons").content.querySelector(`[data-icon="${name}"]`).cloneNode(true);
}

function applyLang() {
  document.documentElement.lang = state.lang || "en";
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
}

// ---------------------------------------------------------------- talking to the server

async function info() {
  try {
    const res = await fetch("/api/info");
    const data = await res.json();
    state.mode = data.live ? "live" : "sample";
    state.photos = !!data.photos && data.live;
  } catch {
    state.mode = "sample";
  }
}

async function send(text, opts = {}) {
  if (state.busy) return;
  state.busy = true;
  state.error = null;
  state.last = { text, opts };
  stopSpeaking();
  showBusy(opts);
  announce(t("thinking"));
  const control = new AbortController();
  state.inflight = control;
  // A photo is read before the answer is written, so it gets longer.
  const timer = setTimeout(() => control.abort(), opts.image ? 45_000 : 25_000);
  try {
    const body = { id: state.id, text, mode: state.mode, locale: state.lang || "en", tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
    if (opts.image) body.image = opts.image;
    if (opts.retry) body.retry = true;
    const res = await fetch("/api/phone", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: control.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(String(res.status));
    state.busy = false;
    take(data, opts);
  } catch (err) {
    state.busy = false;
    if (opts.cancelled) return;
    // Never the browser's own words: a person sees their language only.
    state.error = err instanceof TypeError || err?.name === "AbortError" ? "offline" : "failed";
    render(false);
  } finally {
    clearTimeout(timer);
    if (state.inflight === control) state.inflight = null;
  }
}

/** Start over always works, even while an answer is on its way. */
function cancel() {
  if (!state.inflight) return;
  if (state.last) state.last.opts.cancelled = true;
  state.inflight.abort();
  state.inflight = null;
  state.busy = false;
}

function take(out, opts) {
  // Inside the landing page, show the page beside it what the AI wrote for this screen.
  if (window.parent !== window) {
    window.parent.postMessage({ lazy: "screen", lang: out.lang ?? null, source: out.source ?? null, ms: out.ms ?? null, lookups: out.lookups ?? [] }, location.origin);
  }
  const messages = Array.isArray(out.messages) ? out.messages : [];
  const drawn = Array.isArray(out.screen) || out.ask || (out.choices && out.choices.length) || out.confirm;

  if (!drawn) {
    // A short local answer ("There's no 7 on this one"): it belongs on the screen already showing.
    const words = messages.join("\n").trim();
    if (state.page) {
      state.page = { ...state.page, notice: words || null };
      state.typing = false;
      render(false);
    } else {
      show({ blocks: [{ kind: "text", text: words }], choices: [], picked: null }, opts);
    }
    return;
  }

  let notice = null;
  if (out.ask) {
    const first = (messages.join("\n").split("\n")[0] ?? "").trim();
    if (first && !first.includes(out.ask.question)) notice = first;
  }
  show({
    blocks: out.screen ?? [],
    choices: out.choices ?? [],
    confirm: out.confirm ?? null,
    ask: out.ask ?? null,
    picked: opts.picked ?? null,
    photo: opts.thumb ?? null,
    lookups: Array.isArray(out.lookups) ? out.lookups : [],
    home: !!opts.reset,
    asked: !out.ask,
    notice,
  }, opts);
}

function show(page, opts) {
  if (opts.reset) { state.history = []; state.topic = null; }
  else if (opts.retry) { /* a fresh answer to the same question takes the old one's place */ }
  else if (state.page ?? state.behind) state.history.push(state.page ?? state.behind);
  state.behind = null;
  if (state.history.length > 30) state.history.shift();
  page.topic = state.topic;
  state.page = page;
  state.viewingPast = false;
  state.typing = false;
  render(true);
  arrive();
  announce(spoken(page).split("\n").slice(0, 2).join(". "));
  moveOnFromInstall();
  offerInstall();
}

/** A new pass starts at its top, and keyboard and screen-reader focus starts there too. */
function arrive() {
  window.scrollTo(0, 0);
  const head = stage.querySelector(".pass h1, .pass h2");
  if (!head) return;
  head.setAttribute("tabindex", "-1");
  head.focus({ preventScroll: true });
}

/** Another answer to the same question. */
function again() {
  if (!state.page) return;
  send("", { retry: true, picked: state.page.picked, thumb: state.page.photo, button: null });
}

function retry() {
  if (state.last) send(state.last.text, { ...state.last.opts, cancelled: false });
  else start();
}

function start() {
  cancel();
  send("menu", { reset: true });
}

// ---------------------------------------------------------------- drawing a screen

function split(page) {
  const blocks = [...(page.blocks ?? [])];
  let title = null;
  if (blocks[0]?.kind === "title") title = blocks.shift().text;
  let question = null;
  if (page.ask) question = page.ask.question;
  else if (page.confirm) question = page.confirm.question;
  else if (page.choices?.length) {
    const tail = blocks.at(-1);
    if (tail?.kind === "text" && tail.text.length <= 90) question = blocks.pop().text;
  }
  return { title, question, blocks };
}

function drawBlock(block) {
  switch (block.kind) {
    case "title":
      return el("h3", { class: "label", text: block.text });
    case "text":
      return el("p", { text: block.text });
    case "facts":
      return el("dl", { class: "facts" }, block.items.map((f) => el("div", {}, el("dt", { text: f.label }), el("dd", { text: f.value }))));
    case "list":
      return el(block.numbered ? "ol" : "ul", { class: "list" }, block.items.map((item) => el("li", { text: item })));
    case "card":
      return el("div", { class: "sub" }, el("h3", { class: "label", text: block.title }), block.blocks.map(drawBlock));
    case "meter": {
      const share = block.max > 0 ? Math.max(0, Math.min(1, block.value / block.max)) : 0;
      return el("div", { class: "meter", role: "meter", "aria-valuenow": block.value, "aria-valuemin": 0, "aria-valuemax": block.max, "aria-label": block.label },
        el("div", { class: "meter-head" }, el("span", { text: block.label }), el("b", { text: `${block.value} / ${block.max}` })),
        el("div", { class: "meter-track" }, el("div", { class: "meter-fill", style: `width:${(share * 100).toFixed(1)}%` })));
    }
    case "link":
      return el("a", { class: "link", href: block.url, target: "_blank", rel: "noopener" }, block.label, icon("link"));
    case "divider":
      return el("hr", { class: "perf" });
    default:
      return null;
  }
}

function render(prints) {
  applyLang();
  $("restart").hidden = !state.lang;
  $("speak").hidden = !state.lang || !state.page || !canSpeak();
  $("back").hidden = !state.history.length || state.busy;
  stage.replaceChildren();

  if (!state.lang) return renderLangs();
  if (!state.page) {
    stage.append(state.error ? errorPass() : skeleton());
    return;
  }

  const page = state.page;
  const { title, question, blocks } = split(page);
  const segs = [];

  if (page.picked) {
    // The envelope belongs to the message flow only (the first thing on the home menu); a photo shows itself.
    const mark = page.photo
      ? el("img", { class: "thumb", src: page.photo, alt: "" })
      : page.topic === 1 ? el("img", { src: "/app/img/envelope.png", alt: "", width: 22, height: 19 }) : null;
    segs.push(el("div", { class: "seg picked" },
      el("p", { class: "label", text: `${t("youPicked")}: ${page.picked}` }), mark));
  }

  const step = page.ask && page.ask.total > 1 ? t("step").replace("{n}", page.ask.step).replace("{m}", page.ask.total) : null;
  if (title || step) {
    segs.push(el("div", { class: "seg" },
      step ? el("p", { class: "label", text: step }) : null,
      title ? el("h1", { class: "title", text: title }) : null));
  }

  if (blocks.length) {
    const body = el("div", { class: "seg body" }, blocks.map(drawBlock));
    const lead = body.querySelector(":scope > p:first-child");
    if (lead && !question && lead.textContent.length < 120 && blocks.length > 1) lead.classList.add("lead");
    if (page.lookups?.length) {
      body.append(el("p", { class: "label sourced" }, icon("search"), `${t("lookedUp")}: ${page.lookups.join(" · ")}`));
    }
    const words = writtenText(blocks);
    const kit = tools(words.length > 160 ? words : null, page.asked && !page.home && state.mode === "live" && !state.viewingPast);
    if (kit) body.append(kit);
    segs.push(body);
  }

  if (question) {
    segs.push(el("div", { class: "seg ask" },
      el(title ? "h2" : "h1", { class: "question", text: question }),
      page.ask?.hint ? el("p", { class: "hint", text: page.ask.hint }) : null));
  }

  const pass = el("section", { class: `pass${prints ? " prints" : ""}`, "aria-live": "off" });
  segs.forEach((seg, i) => {
    if (i > 0) pass.append(el("hr", { class: "perf", "aria-hidden": "true" }));
    pass.append(seg);
  });
  if (!segs.length) pass.append(el("div", { class: "seg" }));

  if (page.notice) pass.append(el("p", { class: "notice", role: "alert", text: page.notice }));
  if (state.error !== null) pass.append(errorBlock());

  pass.append(state.typing ? typeBox() : interaction(page));
  stage.append(pass);

  const asksForText = page.ask && !["pick", "yesno"].includes(page.ask.kind);
  if (!state.typing && !asksForText) {
    stage.append(el("div", { class: "foot" },
      state.photos ? el("button", { class: "type-instead", type: "button", disabled: state.busy, onclick: pickPhoto }, icon("camera"), t("showPhoto")) : null,
      hearing() ? el("button", { class: "type-instead", type: "button", disabled: state.busy, onclick: () => { state.typing = "voice"; render(false); } }, icon("mic"), t("sayIt")) : null,
      el("button", { class: "type-instead", type: "button", disabled: state.busy, onclick: () => { state.typing = true; render(false); } }, icon("keyboard"), t("typeInstead"))));
  }
  if (state.install) stage.prepend(state.install);
}

function rows(items) {
  const list = el("ul", { class: "rows" });
  for (const item of items) {
    const button = el("button", { class: `row${item.primary ? " primary" : ""}`, type: "button", disabled: state.busy },
      el("span", { class: "n", "aria-hidden": "true", text: String(item.n) }),
      el("span", { class: "t", text: item.label }),
      icon("chevron"));
    button.addEventListener("click", () => item.go(button));
    list.append(el("li", {}, button));
  }
  return list;
}

function interaction(page) {
  const ask = page.ask;
  if (ask) {
    if (ask.kind === "pick" && ask.options?.length) {
      return withAskButtons(rows(ask.options.map((label, i) => ({ n: i + 1, label, go: (row) => send(String(i + 1), { picked: label, row }) }))), ask);
    }
    if (ask.kind === "yesno") {
      return withAskButtons(rows([
        { n: 1, label: t("yes"), go: (row) => send("yes", { picked: t("yes"), row }) },
        { n: 2, label: t("no"), go: (row) => send("no", { picked: t("no"), row }) },
      ]), ask);
    }
    return answerBox(ask);
  }
  if (page.confirm) {
    return rows([
      { n: 1, label: t("yes"), go: (row) => send("yes", { picked: t("yes"), row }) },
      { n: 2, label: t("no"), go: (row) => send("no", { picked: t("no"), row }) },
    ]);
  }
  if (page.choices?.length) {
    return rows(page.choices.map((c) => ({
      n: c.n,
      label: c.label,
      // On a screen brought back from earlier, the words travel instead of the number: the AI reads them in context.
      go: (row) => {
        if (page.home) state.topic = c.n;
        send(state.viewingPast ? c.label : String(c.n), { picked: c.label, row });
      },
    })));
  }
  return el("div");
}

function withAskButtons(list, ask) {
  const extra = [];
  if (ask.optional) extra.push(el("button", { class: "button quiet", type: "button", disabled: state.busy, onclick: () => send("skip", { picked: t("skip") }) }, t("skip")));
  if (ask.canGoBack) extra.push(el("button", { class: "button quiet", type: "button", disabled: state.busy, onclick: () => send("back") }, t("back")));
  if (!extra.length) return list;
  return el("div", {}, list, el("div", { class: "field" }, el("div", { class: "actions" }, extra)));
}

const INPUTS = {
  number: { type: "text", inputmode: "decimal" },
  money: { type: "text", inputmode: "decimal" },
  percent: { type: "text", inputmode: "decimal" },
  date: { type: "date" },
  time: { type: "time" },
};

function answerBox(ask) {
  const spec = INPUTS[ask.kind];
  const input = spec
    ? el("input", { ...spec, enterkeyhint: "next", "aria-label": ask.question, autocomplete: "off" })
    : el("textarea", { rows: 3, "aria-label": ask.question, placeholder: t("typeHere"), enterkeyhint: "next" });
  const go = el("button", { class: "button go", type: "submit", disabled: state.busy }, state.busy ? t("thinking") : t("next"));
  const form = el("form", { class: "field" }, input, el("div", { class: "actions" },
    go,
    !spec ? micButton(input) : null,
    ask.optional ? el("button", { class: "button", type: "button", disabled: state.busy, onclick: () => send("skip", { picked: t("skip") }) }, t("skip")) : null,
    ask.canGoBack ? el("button", { class: "button quiet", type: "button", disabled: state.busy, onclick: () => send("back") }, t("back")) : null));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    send(value, { picked: value, button: go });
  });
  queueMicrotask(() => { if (!matchMedia("(pointer: coarse)").matches) input.focus(); });
  return form;
}

function typeBox() {
  const input = el("textarea", { rows: 3, placeholder: t("typeHere"), "aria-label": t("typeInstead"), enterkeyhint: "send" });
  const go = el("button", { class: "button go", type: "submit", disabled: state.busy }, t("send"));
  const mic = micButton(input);
  const form = el("form", { class: "field" }, input, el("div", { class: "actions" },
    go,
    mic,
    el("button", { class: "button quiet", type: "button", onclick: () => { stopHearing(); state.typing = false; render(false); } }, t("cancel"))));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    stopHearing();
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    send(value, { picked: value, button: go });
  });
  const voice = state.typing === "voice";
  queueMicrotask(() => (voice && mic ? mic.click() : input.focus()));
  return form;
}

// ---------------------------------------------------------------- say it: the phone's own speech recognition

const SPEECH_LANG = { en: "en-IN", hi: "hi-IN", kn: "kn-IN", ta: "ta-IN", te: "te-IN", bn: "bn-IN", mr: "mr-IN" };
let hearer = null;

function hearing() {
  return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
}

function stopHearing() {
  if (hearer) { try { hearer.stop(); } catch { /* already stopped */ } }
  hearer = null;
}

function micButton(input) {
  if (!hearing()) return null;
  const button = el("button", { class: "button", type: "button", "aria-pressed": "false" }, icon("mic"), el("span", { text: t("sayIt") }));
  button.addEventListener("click", () => {
    if (hearer) { stopHearing(); return; }
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Rec();
    rec.lang = SPEECH_LANG[state.lang] ?? "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    const before = input.value ? input.value.trimEnd() + " " : "";
    rec.onresult = (event) => {
      input.value = before + Array.from(event.results, (r) => r[0].transcript).join("");
    };
    rec.onend = () => {
      hearer = null;
      button.setAttribute("aria-pressed", "false");
      button.lastChild.textContent = t("sayIt");
      input.focus();
    };
    rec.onerror = rec.onend;
    hearer = rec;
    button.setAttribute("aria-pressed", "true");
    button.lastChild.textContent = t("listening");
    announce(t("listening"));
    try { rec.start(); } catch { rec.onend(); }
  });
  return button;
}

// ---------------------------------------------------------------- show a photo

const picker = el("input", { type: "file", accept: "image/*", capture: "environment", hidden: true });
document.body.append(picker);
picker.addEventListener("change", async () => {
  const file = picker.files?.[0];
  picker.value = "";
  if (!file) return;
  try {
    const { full, thumb } = await shrink(file);
    send("", { image: full, thumb, picked: t("yourPhoto"), button: null });
  } catch {
    state.error = "failed";
    render(false);
  }
});

function pickPhoto() {
  if (!state.busy) picker.click();
}

/** Photos leave the phone small: 1280 px on the long side for reading, 160 px for the pass. */
async function shrink(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const draw = (edge, quality) => {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  };
  const out = { full: draw(1280, 0.8), thumb: draw(160, 0.7) };
  bitmap.close?.();
  return out;
}

function writtenText(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.kind === "text") out.push(b.text);
    else if (b.kind === "list") out.push(b.items.map((x, i) => (b.numbered ? `${i + 1}. ${x}` : `• ${x}`)).join("\n"));
    else if (b.kind === "facts") out.push(b.items.map((f) => `${f.label}: ${f.value}`).join("\n"));
    else if (b.kind === "card") out.push([b.title, writtenText(b.blocks)].join("\n"));
  }
  return out.join("\n\n").trim();
}

function tools(words, canAgain) {
  if (!words && !canAgain) return null;
  const box = el("div", { class: "tools" });
  if (canAgain) box.append(el("button", { class: "pill", type: "button", disabled: state.busy, onclick: again }, icon("again"), t("retry")));
  if (!words) return box;
  const copy = el("button", { class: "pill", type: "button" }, icon("copy"), t("copy"));
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(words);
      copy.lastChild.textContent = t("copied");
      announce(t("copied"));
      setTimeout(() => { copy.lastChild.textContent = t("copy"); }, 1600);
    } catch { /* the clipboard was refused; the text is still on screen to select */ }
  });
  box.prepend(copy);
  if (navigator.share) {
    copy.after(el("button", { class: "pill", type: "button", onclick: () => navigator.share({ text: words }).catch(() => {}) }, icon("share"), t("share")));
  }
  return box;
}

function errorBlock() {
  return el("div", { class: "notice", role: "alert" },
    el("p", { style: "margin:0 0 0.75rem", text: state.error === "offline" ? t("offline") : t("failed") }),
    el("button", { class: "button go", type: "button", onclick: retry }, t("retry")));
}

function errorPass() {
  return el("section", { class: "pass" }, el("div", { class: "seg" }, el("h1", { class: "title", text: "Lazy AI" })), errorBlock());
}

function skeleton() {
  return el("section", { class: "pass", "aria-busy": "true" },
    el("div", { class: "seg skeleton" }, el("p", { class: "label", text: t("thinking") }), el("i", { class: "big" }), el("i"), el("i", { class: "short" })),
    el("ul", { class: "rows" }, [1, 2, 3, 4].map((n) => el("li", {}, el("div", { class: "row" }, el("span", { class: "n", text: String(n), style: "opacity:.2" }), el("span", { class: "skeleton" }, el("i")))))));
}

function renderLangs() {
  const pass = el("section", { class: "pass prints" },
    el("div", { class: "seg" }, el("h1", { class: "title", text: "Lazy AI" })),
    el("hr", { class: "perf", "aria-hidden": "true" }),
    el("div", { class: "seg" }, el("h2", { class: "question", text: "Choose your language" }), el("p", { class: "hint", lang: "hi", text: "अपनी भाषा चुनें" })),
    el("div", { class: "langs" }, LANGS.map(([code, name, english]) =>
      el("button", { class: "lang", type: "button", lang: code, onclick: () => pickLang(code) }, code === "en" ? null : el("small", { lang: "en", text: english }), name))));
  stage.append(pass);
}

function pickLang(code) {
  state.lang = code;
  keep.set("lazy-ai:lang", code);
  render(false);
  start();
}

function showBusy(opts) {
  $("back").hidden = true;
  for (const b of stage.querySelectorAll("button")) b.disabled = true;
  if (opts.row) {
    opts.row.setAttribute("aria-current", "true");
    opts.row.closest(".rows")?.classList.add("waiting");
    opts.row.querySelector("svg")?.replaceWith(el("span", { class: "busy", text: t("thinking") }));
  } else if (opts.button) {
    opts.button.textContent = t("thinking");
  } else if (!state.page || opts.image || opts.retry) {
    // The pass being replaced waits behind the skeleton, so Back still finds it.
    if (opts.image || opts.retry) { state.behind = state.page ?? state.behind; state.page = null; state.typing = false; }
    render(false);
  }
}

function announce(words) {
  status.textContent = "";
  requestAnimationFrame(() => { status.textContent = words; });
}

// ---------------------------------------------------------------- read it to me

function spoken(page) {
  const { title, question, blocks } = split(page);
  const lines = [title, writtenText(blocks), question];
  if (page.ask?.options) page.ask.options.forEach((o, i) => lines.push(`${i + 1}. ${o}`));
  if (page.choices) page.choices.forEach((c) => lines.push(`${c.n}. ${c.label}`));
  if (page.confirm || page.ask?.kind === "yesno") lines.push(`${t("yes")}. ${t("no")}.`);
  return lines.filter(Boolean).join("\n");
}

let voices = [];
if ("speechSynthesis" in window) {
  voices = speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.("voiceschanged", () => { voices = speechSynthesis.getVoices(); render(false); });
}

function canSpeak() {
  if (!("speechSynthesis" in window)) return false;
  const lang = state.lang || "en";
  return lang === "en" || !!voiceFor(lang);
}

function voiceFor(lang) {
  return voices.find((v) => v.lang.toLowerCase() === `${lang}-in`) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
}

function stopSpeaking() {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  $("speak").classList.remove("on");
  $("speak").querySelector("[data-t]").dataset.t = "readAloud";
}

function speak() {
  if (!state.page) return;
  if (speechSynthesis.speaking) { stopSpeaking(); applyLang(); return; }
  const lang = state.lang || "en";
  const voice = voiceFor(lang);
  if (!voice && lang !== "en") { announce(t("noVoice")); return; } // never mispronounce a language with an English voice
  const utter = new SpeechSynthesisUtterance(spoken(state.page));
  utter.lang = voice?.lang ?? "en-IN";
  if (voice) utter.voice = voice;
  utter.rate = 0.95;
  utter.onend = utter.onerror = () => { stopSpeaking(); applyLang(); };
  $("speak").classList.add("on");
  $("speak").querySelector("[data-t]").dataset.t = "stopReading";
  applyLang();
  speechSynthesis.speak(utter);
}

// ---------------------------------------------------------------- install

// On a phone, the first screen opens with an offer to add Lazy AI to the home screen. Android's Chrome hands us
// its own install dialog; everywhere else (an iPhone, Samsung Internet, Firefox) the card shows the steps instead.

let deferredInstall = null;
const LATER_MS = 3 * 24 * 60 * 60 * 1000;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstall = event;
  // Chrome can say so after the first screen is already up: redraw the card with the real Add button.
  if (state.install) {
    const old = state.install;
    state.install = null;
    offerInstall(true);
    old.replaceWith(state.install);
  }
});

window.addEventListener("appinstalled", () => {
  deferredInstall = null;
  state.install?.remove();
  state.install = null;
});

function installed() {
  return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function offerInstall(again = false) {
  if (state.install || (state.installOffered && !again) || installed()) return;
  // Not on a laptop, and not inside the landing page's phone, where installing can't work.
  if (!matchMedia("(pointer: coarse)").matches || window.parent !== window) return;
  const later = Number(keep.get("lazy-ai:install-later") || 0);
  if (keep.get("lazy-ai:install-dismissed") && !later) keep.set("lazy-ai:install-later", String(Date.now()));
  if (later && Date.now() - later < LATER_MS) return;
  state.installOffered = true;

  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const why = el("p", { class: "why", text: t("installWhy") });
  const card = el("section", { class: "install", "aria-labelledby": "install-title" });
  const add = el("button", { class: "button go", type: "button", onclick: async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      const choice = await deferredInstall.userChoice.catch(() => null);
      deferredInstall = null;
      if (choice?.outcome === "accepted") { card.remove(); state.install = null; }
      return;
    }
    // No dialog to open: show the steps in place, in large type.
    why.textContent = ios ? t("ios") : t("menuSteps");
    why.classList.add("steps");
    add.remove();
  } }, t("add"));
  const notNow = el("button", { class: "button", type: "button", onclick: () => {
    keep.set("lazy-ai:install-later", String(Date.now()));
    card.remove();
    state.install = null;
  } }, t("notNow"));
  card.append(
    el("img", { src: "/app/icons/192.png", alt: "", width: 48, height: 48 }),
    el("div", { class: "words" }, el("h2", { id: "install-title", text: t("install") }), why),
    el("div", { class: "acts" }, add, notNow));
  state.install = card;
  if (!again) stage.prepend(card);
}

/** The offer belongs to the first screen of a visit; once they tap on, it steps aside until next time. */
function moveOnFromInstall() {
  if (!state.install || !state.installOffered) return;
  state.installSeen = (state.installSeen ?? 0) + 1;
  if (state.installSeen >= 1) { state.install.remove(); state.install = null; }
}

// ---------------------------------------------------------------- the frame

$("restart").addEventListener("click", () => { stopHearing(); start(); });
$("speak").addEventListener("click", () => speak());
$("back").addEventListener("click", () => {
  if (state.busy || !state.history.length) return;
  stopSpeaking();
  state.page = state.history.pop();
  state.viewingPast = true;
  state.typing = false;
  state.error = null;
  render(true);
  arrive();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }).catch(() => {});
}

render(false);
await info();
if (state.lang) start();
