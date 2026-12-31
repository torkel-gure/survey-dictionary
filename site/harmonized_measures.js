"use strict";
/* Harmonized variables tab: change over time and differences between regions (Torkel, 2026-12-30).
   - The national share in every wave. Two waves are joined only when they ask the same question and nothing changes
     between them that can move the share: a region recode or a change in how finely nonresponse is recorded does not stop
     the line (Torkel, 2026-12-30), but the tooltip names it. Questions Torkel approved as
     the same (H1) count as one (`item`; Torkel, 2026-12-30). Which waves join is decided in the data (`joined`).
   - Each region against the national share: on the map ("Against the nation") and as a grid of regions by waves. Regions
     that cannot be told apart from the national share are faded, never left out, and every number stays.
   - How much regions differ with sampling error taken out, and the highest minus the lowest region, which is shown only
     beside the range that chance alone gives.
   - Linked values (Torkel, 2026-12-30: "Yes, add linked values"): for waves that did not ask the question, an estimate from
     another question. They come with the country's file (`linked`; R/linked.R), not with the measures. The reader has to
     choose them. They are drawn beside the observed shares, join no line and enter no other number, chart or map.
   Every number is calculated and tested in the harmonization project (R/measures.R) and read from
   data/harmonized/measures/<variable>_<ISO3>.json.gz. Nothing is estimated here. */

const HM_LIM = 0.2;   // deviations of 20 points and more take the full color, on every map and grid
const HM_NO_LIMIT = 0.495;   // an interval that reaches the largest possible value has no upper limit
const HM_NATION = "all respondents with a coded answer, unweighted";

const hmOf = t => HV.meas && t ? hvList(HV.meas.timelines).find(x => x.id === t.id) || null : null;
const hmNow = () => hmOf(HV.tl);
const hmNum = x => (100 * Math.abs(x)).toFixed(1);
const hmPts = x => { const v = hmNum(x); return `${v === "0.0" ? "" : x < 0 ? "−" : "+"}${v}`; };
const hmWhole = x => { const r = Math.round(100 * x); return r === 0 ? "0" : `${r < 0 ? "−" : "+"}${Math.abs(r)}`; };
const hmPct = x => x == null ? "–" : `${(100 * x).toFixed(1)}%`;
const hmTo = (lo, hi) => hi >= HM_NO_LIMIT ? `${hmNum(lo)} or more` : `${hmNum(lo)} to ${hmNum(hi)}`;
const hmMargin = se => hmNum(1.96 * (se || 0));
const hmVerdict = x => x.mark ? "Differs from the national share" : "Cannot be told apart from the national share";

/* ---------- a region against the nation ---------- */
// Region -> its deviation in the wave on screen, or averaged over all waves of the timeline.
function hmDeviations() {
  const m = hmNow(), out = new Map();
  if (!m) return out;
  if (hvIsAll()) {
    const o = m.overall, dev = hvList(o.dev), se = hvList(o.se), mark = hvList(o.mark), n = hvList(o.n), waves = hvList(o.waves);
    hvList(o.unit).forEach((u, i) => out.set(u, { dev: dev[i], se: se[i], mark: mark[i], n: n[i], waves: waves[i] }));
    return out;
  }
  const w = hvList(m.waves).findIndex(x => x.wave === HV.wave);
  for (const c of hmCells(m)) if (c.wave === w) out.set(c.unit, c);
  return out;
}
function hmCells(m) {
  if (m._cells) return m._cells;
  const c = m.cells, units = hvList(c.units), unit = hvList(c.unit), n = hvList(c.n), dev = hvList(c.dev), se = hvList(c.se), mark = hvList(c.mark);
  return m._cells = hvList(c.wave).map((w, i) => ({ wave: w, unit: units[unit[i]], n: n[i], dev: dev[i], se: se[i], mark: !!mark[i] }));
}
// Strong color where the region differs, a trace of it where chance could explain the deviation.
function hmColor(x) {
  const t = Math.min(1, Math.abs(x.dev) / HM_LIM), f = Math.round(100 * (x.mark ? 0.35 + 0.65 * t : 0.18 * t));
  return `color-mix(in oklab, var(--hm-${x.dev >= 0 ? "up" : "down"}) ${f}%, var(--hm-mid))`;
}
const hmPaint = x => x ? { cls: `hm-r ${x.mark ? (x.dev >= 0 ? "hm-up" : "hm-down") : "hm-mid"}`, style: ` style="fill: ${hmColor(x)}"` } : { cls: "hv-no", style: "" };
const hmDevText = x => `${hmPts(x.dev)} points (± ${hmMargin(x.se)}) against the national share`;
const hmTip = (head, lines) => esc(`<b>${esc(head)}</b>${lines.filter(Boolean).map(esc).join("<br>")}`);

function hmLegend() {
  return `<div class="hv-legend" aria-label="Legend: points above or below the national share"><span class="hv-legend-title">Against the national share</span>
    <span class="hv-grad" aria-hidden="true"><span class="hm-bar"></span><span class="hv-grad-ticks"><span style="left:0">−20 points</span><span style="left:50%">0</span><span style="left:100%">+20</span></span></span>
    <span class="hv-key"><i class="hv-sw hm-sw-mid"></i>Faded: cannot be told apart</span><span class="hv-key"><i class="hv-sw hv-none"></i>No answers coded 1 or 0</span></div>`;
}
function hmMapNote(national) {
  return `<p class="hv-avg-note">${hvIsAll() ? "Each region's deviation from the national share, averaged over all waves in view" : "Each region's deviation from the national share in this wave"}. The national share is that of ${HM_NATION}: <b>${hvPct(hvShare(national.pro, national.bin))}</b>${hvIsAll() ? " over all waves" : ""}. Strong colors differ by more than chance explains.</p>`;
}
// One line in a region's panel.
function hmRegionNote(region) {
  const x = hmDeviations().get(region);
  return x ? `<p>Against the national share: <b>${hmPts(x.dev)} points</b>, ± ${hmMargin(x.se)}${hvIsAll() ? `, averaged over ${hvWavesText(x.waves)}` : ""}. ${hmVerdict(x)}.</p>` : "";
}

/* ---------- the section on a country page ---------- */
const HM_W = 1080, HM_L = 44, HM_R = 14;
const hmX = date => HM_L + (HM_W - HM_L - HM_R) * hvAxisPct(date) / 100;
const hmDate = w => (hvWave(w.wave) || {}).date;
const hmLabel = key => { const w = hvWave(key); return w ? `${hvWaveLabel(w)}, ${hvMonth(w)}` : key; };
// Years below, percentages or points at the side (at both sides on a narrow screen, where the chart scrolls); the years
// are those of every timeline.
function hmFrame(h, top, unit, bottom = 24) {
  const y = v => 16 + (h - 16 - bottom) * (1 - v / top);
  let s = "";
  for (let v = 0; v <= top + 1e-9; v += top > 0.5 ? 0.25 : 0.1) s += `<line class="hm-grid-line" x1="${HM_L}" x2="${HM_W - HM_R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"></line><text class="hm-t" x="${HM_L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${Math.round(100 * v)}${unit}</text><text class="hm-t hm-narrow" x="${HM_W - 2}" y="${(y(v) - 4).toFixed(1)}" text-anchor="end">${Math.round(100 * v)}${unit}</text>`;
  for (let yr = HV_Y0; yr <= HV_Y1; yr += 5) s += `<text class="hm-t" x="${hmX(`${yr}-01-01`).toFixed(1)}" y="${h - 6}" text-anchor="middle">${yr}</text>`;
  return { y, s };
}
// The question behind a wave: versions approved as the same share one `item`. A build from before that has none.
const hmItem = w => w.item || w.question;
const hmKinds = w => hvChangeTexts(hvList(w.kinds));

/* ---------- linked values ---------- */
const hmLinked = () => hvList(HV.d && HV.d.linked).filter(l => l.form === "linked");
// Chosen for one question at a time, and not kept in the address: a shared link shows observed values only.
const hmLinkedOn = () => HV.linkedFor === HV.varId && hmLinked().length > 0;
const hmQuestionName = id => (hvList(HV.index.variables).find(v => v.id === id) || {}).name || id;
const hmLinkedLabel = l => `${l.wave.replace(":", " ")}, ${hvMonth(l)}`;
const hmSurveys = n => `${n} ${n === 1 ? "survey" : "surveys"}`;
const hmRangeText = l => `${hmPct(l.linked_share_low)} to ${hmPct(l.linked_share_high)}`;
// How far a wave lies from the surveys that asked both questions.
function hmAway(l) {
  const y = l.years_outside_overlaps;
  if (String(l.date) < String(l.first_overlap)) return `${y.toFixed(1)} years before the first of them`;
  if (String(l.date) > String(l.last_overlap)) return `${y.toFixed(1)} years after the last of them`;
  return "Between the first and the last of them";
}
// Under the lines, so that a line between observed waves visibly passes a linked value and does not stop at it.
function hmLinkedMarks(y) {
  return hmLinked().map(l => {
    const x = hmX(l.date).toFixed(1), at = y(l.linked_share).toFixed(1);
    const lines = ["Linked value: an estimate, not an answer to this question", `${hmPct(l.linked_share)} protectionist, 95% margin ${hmRangeText(l)}`, `Estimated from another question: ${hmQuestionName(l.linked_from)} (${fmt(l.respondents)} answers)`, `Linked through ${hmSurveys(l.overlaps)} that asked both`, hmAway(l)];
    return `<g class="hm-linked" tabindex="0" role="img" aria-label="${esc(`${hmLinkedLabel(l)}. ${lines.join(". ")}`)}" data-hmtip="${hmTip(hmLinkedLabel(l), lines)}">
      <rect class="hm-hit" x="${(x - 7).toFixed(1)}" y="${y(1).toFixed(1)}" width="14" height="${(y(0) - y(1)).toFixed(1)}"></rect>
      <line x1="${x}" x2="${x}" y1="${y(l.linked_share_high).toFixed(1)}" y2="${y(l.linked_share_low).toFixed(1)}"></line><path d="M${(x - 4.5).toFixed(1)} ${(at - 4.5).toFixed(1)}h9v9h-9z"></path></g>`;
  }).join("");
}
// The choice, and once chosen what the values are and a table of them. Nothing where a country has none.
function hmLinkedNote() {
  const list = hmLinked();
  if (!list.length) return "";
  const from = [...new Set(list.map(l => `"${hmQuestionName(l.linked_from)}"`))].join("; "), n = list.length;
  const pick = `<p class="hm-linked-pick"><label class="hx-check"><input type="checkbox" id="hmLinked"${hmLinkedOn() ? " checked" : ""}> Show ${n} linked ${n === 1 ? "value" : "values"}: estimates from another question, for waves that did not ask this one</label></p>`;
  if (!hmLinkedOn()) return pick;
  const l0 = list[0], far = Math.max(...list.map(l => l.years_outside_overlaps));
  const rows = list.map(l => `<tr><td>${esc(hmLinkedLabel(l))}</td><td class="num">${hmPct(l.linked_share)}</td><td class="num">${hmRangeText(l)}</td><td>${esc(hmQuestionName(l.linked_from))}</td><td class="num">${fmt(l.respondents)}</td><td class="num">${l.overlaps}</td><td>${esc(hmAway(l))}</td></tr>`).join("");
  return `${pick}
    <p><b>Linked values are estimates, not answers to this question.</b> ${n === 1 ? "This wave" : `These ${n} waves`} asked another question instead: ${esc(from)}. In ${esc(hvCountryName(HV.iso))}, ${hmSurveys(l0.overlaps)} asked both questions to the same people, from ${esc(hvMonth({ date: l0.first_overlap }))} to ${esc(hvMonth({ date: l0.last_overlap }))}, and give the link between them.${far > 0 ? ` Linked values lie up to ${far.toFixed(1)} years outside that period, and the margin grows with the distance.` : ""} No line joins them to observed waves. They are left out of the stated change, the regional figures and the map.</p>
    <details class="hv-more hm-table" id="hmLinkedTable"${HV.linkedOpen ? " open" : ""}><summary>The linked values as a table</summary>
      <div class="hv-scroll"><table class="occ"><thead><tr><th>Wave</th><th class="num">Linked value</th><th class="num">95% margin</th><th>Estimated from</th><th class="num">Answers to that question</th><th class="num">Surveys that asked both</th><th>Distance from those surveys</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
function hmOnChange(el) {
  if (el.id !== "hmLinked") return false;
  HV.linkedFor = el.checked ? HV.varId : null;
  tipAt(null, null);
  hvRedrawBody("#hmLinked");
  return true;
}

function hmNational(m) {
  const waves = hvList(m.waves), by = new Map(waves.map(w => [w.wave, w])), main = m.change ? m.change.question : hmItem(waves[0] || {});
  const { y, s } = hmFrame(300, 1, "%");
  const several = new Set(waves.map(hmItem)).size > 1;
  const lines = waves.filter(w => w.joined).map(w => { const a = by.get(w.before);
    return `<line class="hm-line${hmItem(w) === main ? "" : " other"}" x1="${hmX(hmDate(a)).toFixed(1)}" y1="${y(a.share).toFixed(1)}" x2="${hmX(hmDate(w)).toFixed(1)}" y2="${y(w.share).toFixed(1)}"></line>`; }).join("");
  const points = waves.map(w => {
    const x = hmX(hmDate(w)).toFixed(1), e = 1.96 * (w.se || 0), mine = hmItem(w) === main, kinds = hmKinds(w);
    const why = !w.before || !kinds.length ? "" : `${w.joined ? "Changed since" : "Not joined to"} ${String(w.before).replace(":", " ")}: ${kinds.join("; ")}`;
    return `<g class="hm-pt${mine ? "" : " other"}${w.wave === HV.wave ? " cur" : ""}" data-qwave="${esc(w.wave)}" tabindex="0" role="button" aria-label="${esc(hmLabel(w.wave))}: ${hmPct(w.share)}, plus or minus ${hmNum(e)} points"
      data-hmtip="${hmTip(hmLabel(w.wave), [`${hmPct(w.share)} ± ${hmNum(e)} points protectionist`, `${fmt(w.n)} answers coded 1 or 0`, several ? (mine ? "The question asked in most waves" : "A different version of the question") : "", why])}">
      <rect class="hm-hit" x="${(x - 7).toFixed(1)}" y="${y(1).toFixed(1)}" width="14" height="${(y(0) - y(1)).toFixed(1)}"></rect>
      <line x1="${x}" x2="${x}" y1="${y(Math.min(1, w.share + e)).toFixed(1)}" y2="${y(Math.max(0, w.share - e)).toFixed(1)}"></line><circle cx="${x}" cy="${y(w.share).toFixed(1)}" r="3.5"></circle></g>`;
  }).join("");
  const c = m.change;
  // Region recodes in a few words here: they do not touch the national share. Tooltips have the full text.
  const kinds = c ? hvList(c.kinds) : [], known = kinds.filter(k => HV_CHANGES[k]);
  const along = [...hvChangeTexts(known), ...(known.length < kinds.length ? ["The region coding changes"] : [])];
  const text = c ? `${several ? `The question asked in most waves (${c.waves})` : "The same question in every wave"}, from ${hmLabel(c.first)} to ${hmLabel(c.last)}: <b>${hmPts(c.change)} points</b>, ± ${hmNum(c.margin)}.${along.length ? ` Along the way: ${along.map(t => t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, "")).join("; ")}.` : ""}`
    : "No question here was asked in two waves, so no change can be stated without mixing it with the wording.";
  return `<h4>The national share, wave by wave</h4>
    <p class="muted">Share protectionist among ${HM_NATION}. A line joins two waves only when they ask the same question and nothing about the question, the interview or who is sampled changes between them. A part of the population that gets an extra sample of its own, or loses it, is such a change. Questions count as the same when their wording and answers were compared and approved as the same. New region codes, or a change in how finely nonresponse is recorded, do not stop it, since they do not move the share by themselves.</p>
    <div class="hm-scroll" tabindex="0" role="region" aria-label="Chart: the national share in each wave"><svg class="hm-svg" viewBox="0 0 ${HM_W} 300" width="${HM_W}" height="300" role="group">${s}${hmLinkedOn() ? hmLinkedMarks(y) : ""}${lines}${points}</svg></div>
    <div class="hv-legend"><span class="hv-key"><i class="hm-key"></i>${several ? "Question asked in most waves" : "One wave"}</span>${several ? `<span class="hv-key"><i class="hm-key other"></i>A different version of the question</span>` : ""}${hmLinkedOn() ? `<span class="hv-key"><i class="hm-key-linked"></i>Linked value, estimated from another question</span>` : ""}<span class="hv-key">Bars: 95% margin</span></div>
    <p>${text}</p>${hmLinkedNote()}`;
}

function hmSpread(m) {
  const l = m.lasting, w = hvIsAll() ? null : hvList(m.waves).find(x => x.wave === HV.wave);
  const none = l.waves < 2 ? "This needs two waves." : `This needs three regions covered in every wave; ${l.regions === 0 ? "none is" : l.regions === 1 ? "one is" : "two are"} here.`;
  const lasting = l.sd == null ? `<div class="hm-stat"><b class="hm-big">–</b><span>Lasting differences. ${none}</span></div>`
    : `<div class="hm-stat"><b class="hm-big">${hmNum(l.sd)} points</b><span>Lasting differences: how far a region typically lies from the average, wave after wave. 95% interval ${hmTo(l.lo, l.hi)}, from the ${hvRegionsText(l.regions)} covered in all ${l.waves} waves${l.regions < 10 ? ". So few regions give a wide interval" : ""}.</span></div>`;
  const one = !w || w.sd == null ? "" : `<div class="hm-stat"><b class="hm-big">${hmNum(w.sd)} points</b><span>In ${esc(hmLabel(w.wave))} alone: 95% interval ${hmTo(w.sd_lo, w.sd_hi)}, from ${hvRegionsText(w.regions)}. One wave can be too high when interviews are clustered in a few places.</span></div>`;
  return `<h4>How much regions differ</h4>
    <p class="muted">The standard deviation between regions with sampling error taken out.</p>
    <div class="hm-stats">${lasting}${one}</div>`;
}

function hmRange(m) {
  const waves = hvList(m.waves).filter(w => w.range != null);
  if (!waves.length) return "";
  const { y, s } = hmFrame(210, 1, "");
  const more = k => k > 0 ? ` and ${k} more` : "";
  const bars = waves.map(w => {
    const x = hmX(hmDate(w)), out = w.range > w.noise_limit;
    return `<g class="hm-rg${out ? " out" : ""}${w.wave === HV.wave ? " cur" : ""}" data-hmtip="${hmTip(hmLabel(w.wave), [`${hmNum(w.range)} points between the highest and the lowest of ${w.regions} regions`, `Highest: ${hvName(w.highest)}${more(w.highest_ties)}, ${hmPct(w.highest_share)}`, `Lowest: ${hvName(w.lowest)}${more(w.lowest_ties)}, ${hmPct(w.lowest_share)}`, `Chance alone: typically ${hmNum(w.noise)}, up to ${hmNum(w.noise_limit)}`, out ? "Wider than chance gives" : "Within what chance gives"])}">
      <rect class="hm-hit" x="${(x - 7).toFixed(1)}" y="${y(1).toFixed(1)}" width="14" height="${(y(0) - y(1)).toFixed(1)}"></rect>
      <rect class="hm-noise" x="${(x - 4).toFixed(1)}" y="${y(w.noise_limit).toFixed(1)}" width="8" height="${(y(0) - y(w.noise_limit)).toFixed(1)}"></rect>
      <circle cx="${x.toFixed(1)}" cy="${y(w.range).toFixed(1)}" r="4.5"></circle></g>`;
  }).join("");
  const n = waves.filter(w => w.range > w.noise_limit).length;
  return `<h4>Highest minus lowest region, beside chance</h4>
    <p class="muted">Percentage points. The gray bar is the range that sampling error alone gives when every region has the same share (up to its 95% limit). It grows as samples shrink and regions are added.</p>
    <div class="hm-scroll" tabindex="0" role="region" aria-label="Chart: highest minus lowest region in each wave"><svg class="hm-svg" viewBox="0 0 ${HM_W} 210" width="${HM_W}" height="210" role="img" aria-label="The range is wider than chance gives in ${n} of ${waves.length} waves">${s}${bars}</svg></div>
    <div class="hv-legend"><span class="hv-key"><i class="hm-key"></i>Wider than chance gives</span><span class="hv-key"><i class="hm-key open"></i>Within chance</span><span class="hv-key"><i class="hv-sw hm-noise-key"></i>Chance alone</span></div>
    <p>The range is wider than chance gives in <b>${n} of ${hvWavesText(waves.length)}</b>.</p>`;
}

function hmGrid(m) {
  const cells = hmCells(m);
  if (!cells.length) return "";
  const waves = hvList(m.waves), used = waves.map((w, i) => ({ ...w, i })).filter(w => w.regions > 0);
  const rows = new Map();
  for (const c of cells) {
    const r = rows.get(c.unit) || { unit: c.unit, sum: 0, n: 0, at: new Map() };
    r.sum += c.dev * c.n; r.n += c.n; r.at.set(c.wave, c);
    rows.set(c.unit, r);
  }
  const o = m.overall, odev = hvList(o.dev), ose = hvList(o.se), omark = hvList(o.mark), ow = hvList(o.waves);
  const all = new Map(hvList(o.unit).map((u, i) => [u, { dev: odev[i], se: ose[i], mark: omark[i], waves: ow[i] }]));
  const td = (x, head, extra) => `<td class="${x.mark ? "hm-sig" : ""}" style="background: ${hmColor(x)}" data-hmtip="${hmTip(head, [`${hmPts(x.dev)} points ± ${hmMargin(x.se)}`, extra, hmVerdict(x)])}">${hmWhole(x.dev)}</td>`;
  const list = [...rows.values()].sort((a, b) => b.sum / b.n - a.sum / a.n || hvName(a.unit).localeCompare(hvName(b.unit)));
  // Whole points in the cells; one decimal and the margin in the tooltip and in the table of regions.
  const body = list.map(r => {
    const a = all.get(r.unit);
    return `<tr><th scope="row">${esc(hvName(r.unit))}</th>${a ? td(a, hvName(r.unit), `Averaged over ${hvWavesText(a.waves)}`) : `<td class="none" title="Joined with other regions when all waves are taken together"></td>`}${used.map(w => {
      const c = r.at.get(w.i);
      return c ? td(c, `${hvName(r.unit)}, ${hmLabel(w.wave)}`, `${fmt(c.n)} answers`) : `<td class="none"></td>`;
    }).join("")}</tr>`;
  }).join("");
  const marked = cells.filter(c => c.mark).length;
  const head = used.map(w => { const d = String(hmDate(w)); return `<th scope="col"><button type="button" data-qwave="${esc(w.wave)}" aria-label="Show ${esc(hmLabel(w.wave))}" title="${esc(hmLabel(w.wave))}"${w.wave === HV.wave ? ` aria-current="true"` : ""}>${esc(d.slice(0, 4))}<span>${esc(new Date(d + "T00:00:00Z").toLocaleString("en", { month: "short", timeZone: "UTC" }))}</span></button></th>`; }).join("");
  return `<h4>Every region against the national share, wave by wave</h4>
    <p class="muted">Points above (orange) or below (blue) the national share of the same wave. Faded: chance could explain it. Blank: the region was not coded in that wave, or nobody there gave an answer coded 1 or 0. Click a wave to see it on the map.</p>
    <div class="hm-box" tabindex="0" role="region" aria-label="Regions by waves"><table class="hm-grid"><thead><tr><th scope="col">Region</th><th scope="col">All waves</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
    ${hmLegend()}
    <p><b>${fmt(marked)} of ${fmt(cells.length)}</b> regions in single waves differ from the national share by more than chance explains.</p>`;
}

function hmTable(m) {
  const rows = hvList(m.waves).map(w => `<tr><td>${esc(hmLabel(w.wave))}</td><td><code>${esc(w.question)}</code></td><td class="num">${fmt(w.n)}</td><td class="num">${hmPct(w.share)} ± ${hmMargin(w.se)}</td><td class="num">${w.regions}</td>
    <td class="num">${w.range == null ? "–" : hmNum(w.range)}</td><td class="num">${w.noise == null ? "–" : `${hmNum(w.noise)}, up to ${hmNum(w.noise_limit)}`}</td><td class="num">${w.sd == null ? "–" : `${hmNum(w.sd)} (${hmTo(w.sd_lo, w.sd_hi)})`}</td></tr>`).join("");
  return `<details class="hv-more hm-table"${HV.hmOpen ? " open" : ""} id="hmTable"><summary>The numbers as a table</summary>
    <div class="hv-scroll"><table class="occ"><thead><tr><th>Wave</th><th>Question</th><th class="num">Answers coded 1 or 0</th><th class="num">National share</th><th class="num">Regions</th><th class="num">Highest minus lowest</th><th class="num">Chance alone</th><th class="num">Difference between regions</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

function hmSection() {
  if (!hvHasAverage()) return "";
  const m = hmNow();
  if (!m) return HV.meas ? `<section class="card hm"><h3>Change and regional differences</h3><p class="muted">No answer in this timeline is coded 1 or 0.</p></section>` : "";
  return `<section class="card hm" id="hmSection"><h3>Change and regional differences</h3>
    <p class="muted">For the timeline selected above: ${esc(HV.tl.all ? "all observations" : `${hvTlTitle(HV.tl)}, ${hvTlYears(HV.tl)}`)}. The margins count the sampling error of a simple random sample only, so the real ones are wider.</p>
    ${hmNational(m)}${hmSpread(m)}${hmRange(m)}${hmGrid(m)}${hmTable(m)}</section>`;
}

/* ---------- scrolling ---------- */
const hmBoxes = () => [...document.querySelectorAll("#hmSection .hm-scroll, #hmSection .hm-box")];
const hmScrolls = () => hmBoxes().map(b => [b.scrollLeft, b.scrollTop]);
// A redraw keeps the place in each chart. At first a chart too wide for the screen shows its latest waves, not empty years.
function hmPlace(at) {
  hmBoxes().forEach((b, i) => {
    if (at && at[i]) { [b.scrollLeft, b.scrollTop] = at[i]; return; }
    const last = [...b.querySelectorAll("circle")].reduce((m, c) => Math.max(m, c.getBoundingClientRect().right), -Infinity);
    if (Number.isFinite(last)) b.scrollLeft += Math.max(0, last - b.getBoundingClientRect().right + 24);
  });
}
// A wave picked down here shows on the map, which is further up.
function hmToMap() {
  tipAt(null, null);
  const map = document.querySelector("#hvBody .hv-map"), close = document.getElementById("hvCloseWave");
  if (map) window.scrollTo(0, window.scrollY + map.getBoundingClientRect().top - (document.querySelector(".top") || map).getBoundingClientRect().height - 12);
  if (close) close.focus({ preventScroll: true });
}
