// The landing page: the real app runs in the phone, and the paper beside it shows the OpenUI Lang the AI wrote for
// the screen on it. The app tells this page about each screen with a message; nothing here calls the AI itself.

const lang = document.getElementById("lang");
const meta = document.getElementById("meta");
const frame = document.getElementById("app");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Names on the left of `=` in ink, quoted words a shade lighter, component names in bold. */
function highlight(src) {
  return src
    .split("\n")
    .map((line) => {
      const m = line.match(/^(\s*[\w$]+)(\s*=\s*)(.*)$/);
      const paint = (rest) =>
        esc(rest)
          .replace(/"((?:[^"\\]|\\.)*)"/g, '<span class="s">"$1"</span>')
          .replace(/\b([A-Z][A-Za-z]+)(?=\()/g, '<span class="c">$1</span>');
      return m ? `<span class="k">${esc(m[1])}</span>${esc(m[2])}${paint(m[3])}` : paint(line);
    })
    .join("\n");
}

function show(data) {
  if (data.lang) {
    lang.innerHTML = `<code>${highlight(String(data.lang).trim())}</code>`;
    // Ease the new lines in, so the eye goes to what changed.
    lang.classList.remove("fresh");
    void lang.offsetWidth;
    lang.classList.add("fresh");
    const bits = [];
    if (data.ms != null) bits.push(`written in ${(data.ms / 1000).toFixed(1)} s`);
    if (data.lookups?.length) bits.push(`looked up first: ${data.lookups.join(", ").toLowerCase()}`);
    meta.textContent = bits.length ? `OpenUI Lang, ${bits.join(", ")}` : "OpenUI Lang, for the screen on the phone";
  } else {
    meta.textContent =
      data.source === "form"
        ? "No AI call for this one: the form is asking its next question"
        : "No AI call for this one: Lazy AI answered it itself";
  }
}

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
  if (e.data && e.data.lazy === "screen") show(e.data);
});

// "Try it here" brings the phone into view and puts the first choice under the person's finger.
document.getElementById("try").addEventListener("click", (e) => {
  e.preventDefault();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("phone").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  frame.focus();
});
