"use strict";
/* How to cite PAD: The protectionist attitudes database (Torkel, 2026-11-30).
   One builder, padCitation(), makes every format from the part and its build date. The box at the bottom right of
   every page and the citation.txt in every download both use it, so they never disagree.
   The site has two parts with their own builds: the survey questions (the dictionary tabs and its Word export,
   built by build_data.R: meta.built) and the harmonized variables (built by the survey harmonization project:
   data/harmonized/version.json.gz, written by install_site_data()). */

const PAD = {
  title: "PAD: The protectionist attitudes database",
  titleHeadline: "PAD: The Protectionist Attitudes Database",   // Chicago capitalizes titles headline-style
  family: "Gure", given: "Torkel", initials: "T.",
  url: "https://torkel-gure.github.io/survey-dictionary/",
  parts: { questions: "Survey questions", harmonized: "Harmonized variables" },
};
const CITE_STYLES = [["apa", "APA", "APA (7th edition)"], ["chicago", "Chicago", "Chicago (author-date)"], ["harvard", "Harvard", "Harvard"], ["bibtex", "BibTeX", "BibTeX"]];
const CITE = { built: { questions: null, harmonized: null }, part: "questions", style: "apa", harmonized: null, el: null };

/* ---------- the builder ---------- */
// part: "questions" or "harmonized"; built: the build stamp ("2026-11-27 14:08"), or null when unknown.
// Returns each style as { before, title, after, text }: the title is set in italics where the style wants it.
function padCitation({ part, built, accessed = new Date() }) {
  const partName = PAD.parts[part];
  const stamp = built ? String(built) : null;
  const date = stamp ? stamp.slice(0, 10) : null;                 // the version is the build date
  const year = date ? date.slice(0, 4) : null;
  const url = PAD.url;
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const longDay = accessed.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });  // Harvard: 30 November 2026
  const style = (before, title, after) => ({ before, title, after, text: before + title + after });

  const apa = style(`${PAD.family}, ${PAD.initials} (${year || "n.d."}). `, PAD.title,
    ` (${partName}${date ? `, Version ${date}` : ""}) [Data set]. ${url}`);
  const chicago = style(`${PAD.family}, ${PAD.given}. ${year || "n.d."}. `, PAD.titleHeadline,
    `. ${partName}${date ? `, version ${date}` : ""}. ${url}.`);
  const harvard = style(`${PAD.family}, ${PAD.initials} (${year || "no date"}) `, PAD.title,
    ` (${partName}${date ? `, Version ${date}` : ""}) [Dataset]. Available at: ${url} (Accessed: ${longDay}).`);
  // No "@" in the comment line: BibTeX reads any "@" outside an entry as the start of one.
  const field = (k, v) => `  ${k.padEnd(12)} = {${v}}`;
  const bibtex = style([
    "% biblatex users can change the entry type from misc to dataset.",
    `@misc{gure${year || ""}pad_${part},`,
    [field("author", `${PAD.family}, ${PAD.given}`),
      field("title", "{PAD}: The protectionist attitudes database"),
      ...(year ? [field("year", year)] : []),
      ...(date ? [field("version", date)] : []),
      field("note", `${partName}${date ? `, version ${date}` : ""}`),
      field("howpublished", `\\url{${url}}`),
      field("url", url),
      field("urldate", isoDay(accessed))].join(",\n"),
    "}",
  ].join("\n"), "", "");

  const txt = [
    "How to cite",
    "",
    PAD.title,
    `Part: ${partName}`,
    `Build: ${stamp || "unknown"}`,
    `Author: ${PAD.given} ${PAD.family}`,
    `Website: ${url}`,
    "",
    ...[["APA (7th edition)", apa], ["Chicago (author-date)", chicago], ["Harvard", harvard], ["BibTeX", bibtex]].flatMap(([h, s]) => [h, s.text, ""]),
    "In APA, Chicago and Harvard the title is set in italics, which plain text cannot show.",
    "",
  ].join("\n");
  return { part, partName, built: stamp, version: date, year, apa, chicago, harvard, bibtex, txt };
}

// The citation of a part as it stands now, and the text of its citation.txt.
const padCitationNow = part => padCitation({ part, built: CITE.built[part] });

// citation.txt for a download. The harmonized build date is read once; a download waits for it.
async function citeFile(part) {
  if (part === "harmonized") await citeLoadHarmonized();
  return padCitationNow(part).txt;
}

function citeLoadHarmonized() {
  if (!CITE.harmonized) {
    CITE.harmonized = loadGz("harmonized/version.json.gz", { cache: "no-cache" })
      .then(v => citeSetBuild("harmonized", v && v.built))
      .catch(e => console.warn(`The harmonized build date could not be read (${e.message}); the citation carries none.`));
  }
  return CITE.harmonized;
}

function citeSetBuild(part, built) {
  CITE.built[part] = built || null;
  if (part === CITE.part) citeRender();
}

/* ---------- the box ---------- */
const CITE_KEY = "pad-cite";
const citeRemember = open => { try { sessionStorage.setItem(CITE_KEY, open ? "open" : "closed"); } catch (e) { /* not remembered */ } };
const citeRemembered = () => { try { return sessionStorage.getItem(CITE_KEY); } catch (e) { return null; } };

function citeInit(questionsBuilt) {
  CITE.built.questions = questionsBuilt || null;
  const el = document.createElement("aside");
  el.className = "cite";
  el.setAttribute("aria-label", "How to cite");
  el.innerHTML = `<button type="button" class="cite-pill" id="citePill" aria-expanded="false" aria-controls="citeCard">Cite</button>
    <div class="cite-card" id="citeCard">
      <div class="cite-head"><span class="cite-lbl">How to cite · <b id="citePart"></b></span>
        <button type="button" class="cite-x" id="citeHide" aria-label="Hide the citation" title="Hide (the Cite button brings it back)">×</button></div>
      <div class="cite-body" id="citeText"></div>
      <div class="cite-foot">
        <div class="cite-styles" role="group" aria-label="Citation style">${CITE_STYLES.map(([id, label, full]) => `<button type="button" data-cite="${id}" title="${esc(full)}">${label}</button>`).join("")}</div>
        <button type="button" class="btn small" id="citeCopy">Copy</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  CITE.el = el;
  const remembered = citeRemembered();
  citeOpen(remembered ? remembered === "open" : matchMedia("(min-width: 700px)").matches, false);
  el.addEventListener("click", e => {
    if (e.target.closest("#citePill")) return citeOpen(true);
    if (e.target.closest("#citeHide")) return citeOpen(false);
    if (e.target.closest("#citeCopy")) return citeCopy(e.target.closest("#citeCopy"));
    const s = e.target.closest("[data-cite]");
    if (s) { CITE.style = s.dataset.cite; citeRender(); }
  });
  // Keep the end of every page reachable above the box.
  new ResizeObserver(() => document.documentElement.style.setProperty("--cite-space", `${el.offsetHeight + 24}px`)).observe(el);
  citeRender();
  citeLoadHarmonized();
}

function citeOpen(open, remember = true) {
  if (!CITE.el) return;
  CITE.el.classList.toggle("open", open);
  CITE.el.querySelector("#citePill").setAttribute("aria-expanded", open);
  if (remember) {
    citeRemember(open);
    CITE.el.querySelector(open ? "#citeHide" : "#citePill").focus({ preventScroll: true });
  }
}

// The part in view: the Harmonized variables tab (with its Timelines and Export data) or the survey questions.
function citeShow(part) {
  CITE.part = part;
  citeRender();
}

function citeRender() {
  if (!CITE.el) return;
  const c = padCitationNow(CITE.part), s = c[CITE.style];
  CITE.el.querySelector("#citePart").textContent = c.partName;
  CITE.el.querySelector("#citeText").innerHTML = CITE.style === "bibtex"
    ? `<pre class="cite-bib">${esc(s.text)}</pre>`
    : `<p>${esc(s.before)}<i>${esc(s.title)}</i>${esc(s.after)}</p>`;
  CITE.el.querySelectorAll("[data-cite]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cite === CITE.style));
}

// Copies the style in view; with the title in italics where the clipboard takes formatted text (Word, Google Docs).
async function citeCopy(button) {
  const c = padCitationNow(CITE.part), s = c[CITE.style];
  const html = CITE.style === "bibtex" ? null : `${esc(s.before)}<i>${esc(s.title)}</i>${esc(s.after)}`;
  let ok = false;
  try {
    if (html && window.ClipboardItem && navigator.clipboard.write) {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([s.text], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]);
    } else await navigator.clipboard.writeText(s.text);
    ok = true;
  } catch (e) {
    // Older browsers, or a page without clipboard access: copy from a hidden text field.
    const t = document.createElement("textarea");
    t.value = s.text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    t.remove();
  }
  button.textContent = ok ? "Copied" : "Select and copy the text";
  clearTimeout(button._t);
  button._t = setTimeout(() => { button.textContent = "Copy"; }, 1800);
}
