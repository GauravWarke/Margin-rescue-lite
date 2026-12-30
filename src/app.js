import {suite} from './suite.js'
import {profiles,directory,reviewHistory,reviewSchedule} from './workspace.js'
import {overview,showReport} from "./report.js"
import {deviceHistory} from './history.js';
import {receive,creditTimeline,reconcile,revise,analyse,stats,reference,clean,cents,snapshot,validate,withEvent,stages,kinds} from './monitor.js';
import { quoteVariance, offerCheck,photoLine,rankedRises,focusDraft,followupRate,parseCSV,suggestRoles,csvRoles,translateCSV,basketPlan,agreementCheck,dishMargin,compareMatch, recipeCost, orderCheck, checkQuote, parseInvoice, compareInvoices, summarise, isCounted, rowKey, weeklyImpact, supplierDraft, toCSV, money, unitMoney, pctText } from "./core.js";
import { SAMPLE_OLD, SAMPLE_NEW, SAMPLE_WEEKLY_USAGE } from "./samples.js";

const $ = (id) => document.getElementById(id);
$("resetView").addEventListener("click", () => {
  if (confirm("Reset this tab? Unsaved invoices, shift data and drafts will be lost.")) location.reload();
});
const reportMark="Margin Rescue Lite™ · © 2026 report design";
const state = { texts: { a: null, b: null }, result: null, decisions: {}, usage: {}, filter: "all", open: new Set(), sample: false };

const TEMPLATE = "item,pack_size,unit,pack_count,pack_price\nButter unsalted,5,kg,1,50.00\nMilk full cream,2,L,6,19.80\nFree range eggs,15,dozen,1,66.00\n";
$("dl-template").href = "data:text/csv;charset=utf-8," + encodeURIComponent(TEMPLATE);

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) n.append(kid.nodeType ? kid : document.createTextNode(kid));
  return n;
}

const reads={a:0,b:0};
function readFile(file, slot) {
  if(slot==='a'&&$('priorPrices').value){$('priorPrices').value='';usePrior()}
  resetSlot(slot);
  const token=reads[slot];
  if(!/\.csv$/i.test(file.name)||file.size>1000000){$("name-"+slot).textContent="Choose a CSV under 1 MB";return} 
  const rd = new FileReader();
  rd.onload = () => {
    if(token!==reads[slot])return;
    state.texts[slot] = null;
    mapFile(slot,String(rd.result));
    $("name-" + slot).textContent = file.name;
    $("file-" + slot).closest(".drop").classList.add("has");
    $("btn-compare").disabled = !(state.texts.a && state.texts.b);
  };
  rd.onerror=()=>{if(token===reads[slot])$("name-"+slot).textContent="Could not read file. Choose again."};
  rd.readAsText(file);
}
$("file-a").addEventListener("change", (e) => e.target.files[0] && readFile(e.target.files[0], "a"));
$("file-b").addEventListener("change", (e) => e.target.files[0] && readFile(e.target.files[0], "b"));

function run(a, b, sample, jump=true, manualTax=null) {
  clearQuote();
  for(const id of ['sale','other','serves','linkStatus']){$(id).value='';$(id).textContent=''}
  $("draft").value="";
  if(globalThis.matchMedia&&sample)trackOnce('example');
  state.sample = sample; state.decisions = {}; state.usage = {}; state.open = new Set(); state.filter = "all";
  const tax=sample?"example":manualTax??$("gst-a").value;state.tax=tax;
  if(!sample&&(!tax||tax!==(manualTax??$("gst-b").value))){
    $("results").hidden=true;clearQuote();$("errors").hidden=false;
    $("errors").textContent="Verify both GST settings. Use the same basis on both invoices.";return;
  }
  state.prior=Array.isArray(a)?records.find(x=>x.id===$('priorPrices').value):null;
  $('watchRef').value='';$('when').value='';
  $('vendor').value=state.prior?.vendor||'';
  $('venue').value=state.prior?.venue||(sample?'':$('defaultVenue').defaultValue);
  const res = compareInvoices(a,b,sample?null:[tax,tax],false);
  if(sample){
    for(const line of res.A.lines)line.invoiceDate='2026-12-11'
    for(const line of res.B.lines)line.invoiceDate='2026-12-18'
  }
  if(!sample) for(const [invoice,k] of [[res.A,"a"],[res.B,"b"]])invoice.lines.forEach((line,i)=>{
    line.raw=(manualTax!==null&&$(k+"_scan").dataset.line?"Photo OCR: "+$(k+"_scan").dataset.line+" | Reviewed: ":manualTax===null&&evidence[k][i]?evidence[k][i]+" | Reviewed: ":"")+line.raw+" | "+line.kind+" | GST "+tax;
  });
  const errs = $("errors");
  if (res.errors.length) { errs.hidden = false; errs.replaceChildren(...res.errors.map((e) => el("div", { text: e }))); }
  else errs.hidden = true;
  if (!res.rows.length && !res.onlyA.length && !res.onlyB.length) { $("results").hidden = true; return; }
  $('offsetItem').value=sample?'latte':'';
  $('offsetUnits').value=sample?'500':'';
  $('singleItem').open=false;
  state.result = res; state.byCost=true; state.notes=new Map(); $('focusItem').value='';
  $("sales").value=sample?"5000":"";$("cost").value=sample?"2000":"";$("reverse").value="0";
  if (sample) {
    for (const invoice of [res.A,res.B]) for (const line of invoice.lines) line.raw = "DEMO · " + line.raw;
    for (const row of res.rows) {
      if (row.status !== "auto" || !row.reliable) continue;
      const key = rowKey(row);
      state.decisions[key] = "confirmed";
      if (row.direction === "up" && Object.hasOwn(SAMPLE_WEEKLY_USAGE, row.b.item)) {
        state.usage[key] = SAMPLE_WEEKLY_USAGE[row.b.item];
      }
    }
  }
  $("results").hidden = false;
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.f === "all"));
  render();
  if(globalThis.matchMedia&&jump)stage(sample?"insights":"reviewPane");
  
  animateGroup("#cards .card");
}

$('askStart').onclick=()=>$('askGuide').click();
$('newGuide').onclick=()=>$('startGuide').showModal();
$('openGuide').onclick=()=>{$('coach').close();$('startGuide').showModal()};
$('startGuide').onclick=event=>{
  if(event.target.closest('a'))$('startGuide').close();
};
function allowSample(){
 if($('results').hidden||state.sample)return true
 $('safeExample').querySelector('a').href='./?start=example#home'
 $('safeExample').querySelector('a').textContent='Open example in a new tab ↗'
 $('safeExample').showModal()
 return false
}
$("btn-sample").addEventListener("click", () => allowSample()&&run(SAMPLE_OLD, SAMPLE_NEW, true));
$("btn-compare").addEventListener("click", () => run(state.texts.a, state.texts.b, false));
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
  state.filter = t.dataset.f;
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === t));
  renderTable(); animateGroup("#table .item");
}));

function statusOf(r) {
  if(!r.reliable)return "unrel";
  if (state.decisions[rowKey(r)] === undefined) return "check";
  if (!isCounted(r, state.decisions)) return "rejected";
  if (!r.reliable) return "unrel";
  return r.direction;
}

function render() {
  setUsageEditor(false);
  $("calculation").open = false;
  $("banner").hidden = !state.sample;
  renderSummary();
  renderTable();
  renderUnmatched();
  renderOutputs();
  syncQuotes();
  if(globalThis.matchMedia)refreshTools();
}

function invoiceDay(date){
 return new Date(date+'T00:00:00Z').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
}
function comparisonPeriod(){
 const dates=lines=>new Set(lines.map(p=>p.invoiceDate))
 const old=dates(state.result.A.lines),now=dates(state.result.B.lines)
 const a=[...old][0],b=[...now][0]
 const date=now.size===1&&b?' on '+invoiceDay(b):''
 if(state.prior)return 'Invoice'+date+' vs the last saved purchase of each item. Check the maths for individual dates.'
 if(old.size>1||now.size>1)return 'Prices by invoice row. Dates vary across items. Check the maths for individual dates.'
 if(a&&b&&a>b)return 'Check the order of your files. The first invoice is dated later than the second.'
 if(a&&b)return (state.sample?'Example invoices · ':'')+'Unit prices on '+invoiceDay(b)+' compared with '+invoiceDay(a)+'.'
 return 'Unit prices on the newer invoice'+date+' compared with the older invoice'+(a?' from '+invoiceDay(a):'')+'.'
}
function nextStep(r){
 if(r.a.invoiceDate&&r.b.invoiceDate&&r.a.invoiceDate>r.b.invoiceDate)return 'Check the invoice dates and compare the older invoice first before acting.'
 if(r.direction==='same')return r.sizeChanged||r.a.count!==r.b.count?'Check the new pack size before reordering. The unit price is unchanged.':'No price action needed. Keep this rate for your next check.'
 if(r.direction==='down')return 'Check whether '+unitMoney(r.unitB)+'/'+r.displayUnit+' is a temporary discount before updating your costs.'
 const target=unitMoney(r.a.price*r.baseQtyB/r.baseQtyA)
 const pack=r.b.count+' × '+r.b.size+' '+r.b.unit
 if(r.baseQtyB<r.baseQtyA)return 'Check the smaller pack. Ask for '+target+' for '+pack+' to keep the previous unit price.'
 if(r.sizeChanged||r.a.count!==r.b.count)return 'Confirm the new pack contents. At the previous rate, '+pack+' would cost '+target+'.'
 return 'Check your quote. Ask whether the supplier can restore '+target+' for '+pack+'.'
}
function renderSummary() {
  const s = summarise(state.result.rows, state.decisions, state.usage);
  const card = (cls, n, l) => el("div", { class: "card " + cls }, el("span", { class: "n", text: n }), el("span", { class: "l", text: l }));
  $('comparisonPeriod').textContent=comparisonPeriod()
  $('averageNote').hidden=!s.compared
  $("cards").replaceChildren(
    card("", String(s.compared), "items compared"),
    card("up", String(s.up), "went up"),
    card("down", String(s.down), "went down"),
    card("", s.compared ? pctText(s.avgPct) : "n/a", "average price change per item"),
  );
  const nb = $("needs");
  const parts = [];
  if (s.needsCheck) parts.push(`${s.needsCheck} possible match${s.needsCheck > 1 ? "es need" : " needs"} your check before they are counted.`);
  if (s.unreliable) parts.push(`${s.unreliable} item${s.unreliable > 1 ? "s" : ""} cannot be compared reliably and ${s.unreliable > 1 ? "are" : "is"} left out of the totals.`);
  nb.hidden = !parts.length;
  nb.textContent = parts.join(" ");
}

function matchesFilter(r) {
  const st = statusOf(r);
  if (state.filter === "all") return true;
  if (state.filter === "check") return st === "check" || st === "unrel";
  return st === state.filter;
}

function renderTable() {
  const rows = state.result.rows.filter(matchesFilter).sort((x, y) => {
    const ax = x.reliable && isCounted(x, state.decisions) ? Math.abs(x.pct) : -1;
    const ay = y.reliable && isCounted(y, state.decisions) ? Math.abs(y.pct) : -1;
    return ay - ax;
  });
  const box = $("table");
  if (!rows.length) { box.replaceChildren(el("div", { class: "empty", text: "Nothing in this view." })); return; }
  const head = el("div", { class: "thead" }, ...["Item", "Old unit price", "New unit price", "Change", "Weekly impact"].map((t) => el("span", { text: t })));
  box.replaceChildren(head, ...rows.map(buildRow));
}

function usageSource(row) {
  const usage = state.usage[rowKey(row)];
  if (!state.sample || !usage) return '';
  return usage === SAMPLE_WEEKLY_USAGE[row.b.item] ? 'Example' : 'Edited';
}

function impactLabel(row, impact) {
  if (impact === null) return "—";
  const usage = state.usage[rowKey(row)];
  const label = impact > 0 ? "extra" : impact < 0 ? "less" : "change";
  return money(Math.abs(impact)) + " " + label + " per week at " + usage + " " + row.displayUnit + (state.sample ? " · " + usageSource(row) : "");
}

function buildRow(r) {
  const key = rowKey(r), st = statusOf(r), open = state.open.has(key);
  const w = isCounted(r,state.decisions) ? weeklyImpact(r, state.usage) : null;
  let chip;
  if (st === "check") chip = el("span", { class: "chip warn", text: "Check match" });
  else if (st === "rejected") chip = el("span", { class: "chip same", text: "Rejected" });
  else if (st === "unrel") chip = el("span", { class: "chip warn", text: "Cannot compare" });
  else chip = el("span", { class: "chip " + (r.direction === "same" ? "same" : r.direction), text: r.direction === "same" ? "No change" : pctText(r.pct) });
  const showNums = r.reliable && (st === "up" || st === "down" || st === "same");
  const sameName = r.a.item.toLowerCase() === r.b.item.toLowerCase();
  const trow = el("button", { class: "trow", "aria-expanded": String(open), onclick: () => toggleEvidence(trow,r,st) },
    el("span", { class: "name" }, r.b.item+(r.b.grade?" · "+r.b.grade:""), el("small", { text: sameName ? `${r.a.size}${r.a.count > 1 ? " x" + r.a.count : ""} ${r.a.unit}` : `was: ${r.a.item}` })),
    el("span", { class: "num", text: showNums ? `${unitMoney(r.unitA)} / ${r.displayUnit}` : "-" }),
    el("span", { class: "num", text: showNums ? `${unitMoney(r.unitB)} / ${r.displayUnit}` : "-" }),
    chip,
    el("span", { class: "num impact-cell", text: impactLabel(r, w) }),
  );
  trow.dataset.key = key;
  const item = el("div", { class: "item " + (st === "check" ? "check" : st) }, trow);
  if (open) item.append(buildDetail(r, st));
  return item;
}

function buildDetail(r, st) {
  const d = el("div", { class: "detail" });
  d.append(el("div", { class: "ev" },
    el("div", {}, el("b", { text: `Old invoice, row ${r.a.row}` }), r.a.raw),
    el("div", {}, el("b", { text: `New invoice, row ${r.b.row}` }), r.b.raw)));
  if (r.reliable) {
    const f = (x) => `${money(x.price)} for ${x.size}${x.count > 1 ? " x " + x.count : ""} ${x.unit}`;
    d.append(el("p", { class: "maths", text: `Old: ${f(r.a)} = ${unitMoney(r.unitA)} per ${r.displayUnit}. New: ${f(r.b)} = ${unitMoney(r.unitB)} per ${r.displayUnit}. Change: ${pctText(r.pct)}.` }));
    if (r.flags.length) d.append(el("div", { class: "flags" }, ...r.flags.map((x) => el("span", { class: "chip warn", text: x }))));
  } else {
    d.append(el("p", { class: "maths", text: "Not compared: " + r.reason }));
  }
  if (!r.reliable)return d;
  if (r.reliable) {
    d.append(el("p", { class: "maths", text: `${r.status==="auto"?"Matching product names.":"Similar wording. Check the variant."} Verify the amounts and pack contents. Are these the same product?` }));
    const dec = state.decisions[rowKey(r)];
    d.append(el("div", { class: "decide" },
      el("button", { class: "btn sm primary", onclick: () => decide(r, "confirmed"), text: dec === "confirmed" ? "Confirmed" : "Yes, same product" }),
      el("button", { class: "btn sm ghost", onclick: () => decide(r, "rejected"), text: dec === "rejected" ? "Rejected" : "No, different" })));
  }
  if (r.reliable && isCounted(r, state.decisions)) {
    const inp = usageInput(r);
    d.append(el("label", { class: "use" }, "I use about", inp, `${r.displayUnit} per week`));
  }
  return d;
}

function decide(r,v){
  if(v==='confirmed')trackOnce('review');state.decisions[rowKey(r)]=v;
  if(v==="rejected")delete state.usage[rowKey(r)];
  render();
  animateGroup("#cards .n");
  (document.querySelector('[data-key="'+rowKey(r)+'"]')||$("cards")).focus();
}

function renderUnmatched() {
  if(globalThis.matchMedia)for(const [k,rows] of [['Old',state.result.A.lines],['New',state.result.B.lines]]){
    $('link'+k).replaceChildren(new Option('Choose row',''),...rows.map(l=>new Option(l.row+' · '+l.item,l.id)));
  }
  const mk = (title, list, note) => el("div", { class: "panel" }, el("h3", { text: title }),
    list.length ? el("ul", {}, ...list.map((l) => el("li", { text: `Row ${l.row} · ${l.raw}` }))) : el("p", { class: "muted", text: note }));
  $("unmatched").replaceChildren(
    mk("Only on the old invoice", state.result.onlyA, "Everything on the old invoice was matched."),
    mk("Only on the new invoice", state.result.onlyB, "Everything on the new invoice was matched."));
}

function usageInput(r, inline = false) {
    const key = rowKey(r);
    const inp = el("input", { type: "number", min: "0", step: "any", inputmode: "decimal", "aria-label": `Weekly usage of ${r.b.item} in ${r.displayUnit}`, value: state.usage[rowKey(r)] ?? "" });
    inp.addEventListener("input", () => {
      const v = /^\d{1,9}(?:\.\d{1,6})?$/.test(inp.value)?Number(inp.value):NaN;
      inp.setCustomValidity(inp.value&&!(v>0)?"Enter a positive decimal quantity.":"");
      if(!inp.validity.valid)inp.reportValidity();
      if (Number.isFinite(v) && v > 0 && v <= 1e9) state.usage[rowKey(r)] = v; else delete state.usage[rowKey(r)];
      renderImpactOnly();
      if($("qItem").value===key){$("qUse").value=state.usage[key]??"";$("qOutput").hidden=true;$("qVerify").checked=false}
      if (inline) {
        renderTable();
        inp.closest("label").querySelector("small").textContent = usageSource(r);
      } else {
        inp.closest(".item").querySelector(".impact-cell").textContent = impactLabel(r, weeklyImpact(r, state.usage));
      }
    });
    return inp;
}

function setUsageEditor(open) {
  $("usageEditor").hidden = !open;
  $("editUsage").setAttribute("aria-expanded", String(open));
  $("editUsage").textContent = open ? "Close quantities" : "Use my actual quantities";
  $("usageFields").replaceChildren();
  if (!open) return;
  $("usageHelp").textContent = (state.sample ? "Prices still come from sample invoices. " : "") +
    "Totals update as you type. Clear a field to exclude it.";
  const rows = eligible().sort((a,b) => Number(!!state.usage[rowKey(b)]) - Number(!!state.usage[rowKey(a)]));
  $("usageFields").replaceChildren(...rows.map(r =>
    el("label", {}, el("span", {}, r.b.item + " · " + r.displayUnit, el("small", {text:usageSource(r)})), usageInput(r,true))));
  $("usageFields").querySelector("input")?.focus();
}
$("editUsage").onclick = () => setUsageEditor($("usageEditor").hidden);
$("finishUsage").onclick = () => {
  setUsageEditor(false);
  $("editUsage").focus({preventScroll:true});
  $("costSource").scrollIntoView({block:"center"});
};

function updateOffset(summary){
  const {impactRows,weeklyImpact:weekly}=summary;
  $('offsetSource').textContent=$('costSource').textContent+' · '+$('estimate').textContent;
  $('offsetTotal').textContent=$('weeklyTotal').textContent;
  $('offsetBasis').textContent=$('annual').textContent || 'Enter weekly quantities in Invoice Results to calculate a price adjustment.';
  const cents=Math.round(weekly*100);
  $('offsetFields').hidden=!impactRows || cents<=0 || !Number.isSafeInteger(cents);
  const action=$('offsetAction');
  action.textContent='';
  if(!impactRows)return;
  if(cents<=0){
    $('offsetBasis').textContent+=' No price increase needed for this comparison.';
    return;
  }
  const units=$('offsetUnits').value.trim(),item=$('offsetItem').value.trim() || 'item';
  if(!/^[1-9]\d{0,6}$/.test(units)){
    action.textContent='Enter a positive whole number of units sold per week.';
    return;
  }
  // Round up to a whole cent so that the weekly amount is fully covered.
  const step=Math.ceil(cents/Number(units));
  action.textContent=(state.sample?'Example · ':'')+'Raise the price per '+item+' by A$'+(step/100).toFixed(2)+' to cover the increase at '+units+' sales a week.';
}
$('offsetFields').oninput=()=>{
  if(state.result)updateOffset(summarise(state.result.rows,state.decisions,state.usage));
};

function renderImpactOnly() {
  if(globalThis.matchMedia)activeImpact()
  const s = summarise(state.result.rows, state.decisions, state.usage);
  const box = $("impact");
  $("costSource").textContent = state.sample ? "Sample invoices · AUD" : "Your invoices · AUD";
  $("editUsage").hidden = !s.compared;
  const change = s.weeklyImpact > 0 ? "extra" : s.weeklyImpact < 0 ? "less" : "change";
  const cost = amount => "A$" + Math.abs(amount).toLocaleString("en-AU", {minimumFractionDigits:2,maximumFractionDigits:2}) + " " + change;
  $("weeklyTotal").textContent = s.impactRows ? cost(s.weeklyImpact) + " per week" : "Add weekly usage";
  $("annual").textContent = s.impactRows ? "Estimated " + cost(s.weeklyImpact * 52) + " per year" : "";
  $("costLines").replaceChildren(...eligible().filter(r => weeklyImpact(r,state.usage)!==null).map(r =>
    el("li", {text:r.b.item + " · " + impactLabel(r,weeklyImpact(r,state.usage))})));
  const examples = state.sample ? state.result.rows.filter(row =>
    isCounted(row, state.decisions) && weeklyImpact(row, state.usage) !== null && usageSource(row) === 'Example'
  ).length : 0;
  const breakdown = state.sample
    ? examples + ' of ' + s.impactRows + ' use example quantities' + (s.impactRows > examples ? ' · ' + (s.impactRows - examples) + ' edited' : '')
    : s.impactRows + " of " + s.compared + " items have weekly usage";
  $("estimate").textContent = s.impactRows ? breakdown : "Only confirmed items with weekly use count towards the estimate.";
  updateOffset(s);
  rankActions();
  scenario();
  box.textContent = s.impactRows ? "Includes " + s.impactRows + " of " + s.compared + " compared items. Items without weekly use are excluded." : "Enter weekly quantities to rank costs.";

}

function renderOutputs() {
  renderImpactOnly();
  $("draft").value = supplierDraft(state.result.rows, state.decisions);
}

$("btn-copy").addEventListener("click", async () => {
  const b = $("btn-copy");
  try { await navigator.clipboard.writeText($("draft").value); b.textContent = "Copied"; }
  catch { $("draft").select(); b.textContent = "Select and copy"; }
  setTimeout(() => (b.textContent = "Copy message"), 1800);
});
$("btn-export").addEventListener("click", () => {
  const csv = toCSV(state.result, state.decisions, state.usage);
  const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "margin-rescue-report.csv" });
  trackOnce("report");document.body.append(a); a.click(); a.remove();
  const exportBtn=$('btn-export');
  exportBtn.textContent='CSV prepared';enter(exportBtn,0,3);
  clearTimeout(exportBtn.resetTimer);
  exportBtn.resetTimer=setTimeout(()=>{exportBtn.textContent='Download report (CSV)'},1800); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});

const evidence={a:[],b:[]};
const columnMaps = {};
function refreshMapping(){
  const {a,b}=columnMaps;
  $('mapStatus').textContent='';
  $('sharedMapping').hidden=!(a && b && a.names.every(n=>n.trim()) &&
    new Set(a.names).size===a.names.length && JSON.stringify(a.names)===JSON.stringify(b.names) &&
    !a.missing.size && !b.missing.size && a.controls.every((c,i)=>c.value===b.controls[i].value)) ||
    Boolean(state.texts.a && state.texts.b);
}
$('applyBoth').onclick=()=>{
  refreshMapping();
  if($('sharedMapping').hidden)return;
  columnMaps.a.apply.click();
  columnMaps.b.apply.click();
  if(!state.texts.a || !state.texts.b) $('mapStatus').textContent='Check the highlighted file messages below.';
  else $('btn-compare').focus();
};
function resetSlot(k,keep=false){
  delete columnMaps[k];refreshMapping();
  $("map"+k).replaceChildren();
  reads[k]++;
  state.texts[k]=null;
  evidence[k]=[];
  $("gst-"+k).value="";
  if(!keep){$("results").hidden=true;clearQuote()}
  $("btn-compare").disabled=true;
}
for(const k of ["a","b"]){
  const label=document.createElement("label");
  label.textContent=k==="a"?"Previous GST ":"Current GST ";
  const select=document.createElement("select");
  select.id="gst-"+k;
  for(const [v,t] of [["","Verify basis"],["inc","Including GST"],["ex","Excluding GST"],["free","GST-free"]])select.add(new Option(t,v));
  label.append(select);$("tax").append(label);
  select.onchange=()=>{$("results").hidden=true;clearQuote()};
}
function rankActions(){
  const list=$("priority");list.replaceChildren();
  const increases=rankedRises(state.result.rows,state.decisions,state.usage);
  const impact=r=>weeklyImpact(r,state.usage);

  for(const r of increases.slice(0,3))list.append(el("li",{text:r.b.item+" · "+(impact(r)===null?"enter usage":money(impact(r))+"/week"+(state.sample?" · "+usageSource(r):""))+" · "+(r.sizeChanged?"Verify pack contents":"Check agreed pricing")}));
}
const hosted=false;
async function request(endpoint,body){
  if(hosted&&endpoint==="extract")body=$("slot").value;
  const response=await fetch("/api/"+endpoint,{method:"POST",headers:{"Content-Type":"application/octet-stream","X-Review":"1","X-Consent":"yes"},body});
  if(response.status===429)throw Error("Requests limited. Allow five seconds between attempts. After four attempts use CSV or manual entry.");
  if(!response.ok)throw Error(response.status===422?"No usable text or rows. Try a text PDF or CSV.":"Service unavailable. Check the companion server and model configuration or use CSV.");
  return response.json();
}
let version=0, raw=[], fields=[];
const keys=["item","pack_size","unit","pack_count","pack_price"];
let receipt=null;
$("fillDemo").onclick=()=>{
  invalidate();
  const pack=$("slot").value==='a'?'1 kg':'900 g';
  $("source").value='Espresso beans | '+pack+' | pack count 1 | pack price AUD 34.00';
};
$("receipt").onclick=()=>{
 if(!receipt)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify({...receipt,reportMark},null,2)],{type:'application/json'}));
 el('a',{href:url,download:'nebius-usage.json'}).click();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
};
function invalidate(){$("consent").checked=false;$("receipt").hidden=true;receipt=null;$("timing").textContent="";version++;fields=[];$("proof").replaceChildren();$("review").hidden=true;$("msg").textContent="";raw=[]}
$("slot").onchange=()=>{invalidate();$("source").value="";$("pdf").value=""};
$("pdf").onchange=()=>{invalidate();$("source").value=""};
$("source").oninput=invalidate;
for(const id of ["read","extract","practice"])$(id).onclick=async()=>{
  const practice=id==="practice";
  if(practice)$("fillDemo").click();
  if(id==="extract"&&!$("consent").checked){$("msg").textContent="Review the text and approve one request first.";return}
  if(id==="extract"&&new TextEncoder().encode($("source").value.trim()).length>6000){$("msg").textContent="Limit the request to 6,000 bytes.";return}
  invalidate();const current=version;
  const pdf=id==="read",body=pdf?$("pdf").files[0]:$("source").value.trim();
  if(!body||body.size>4000000){$("msg").textContent="Provide text or select a PDF up to 4 MB.";return}
  $("msg").textContent="Processing…";
  try{
    const old=$("slot").value==="a";
    const data=practice?{lines:[{item:"Espresso beans",unit:old?"kg":"g",pack_size:old?1:900,pack_count:1,pack_price:34,raw:body}]}:await request(pdf?"pdf":"extract",body);
    if(current!==version)return;
    if(pdf){$("source").value=data.text;$("msg").textContent="Check page coverage and remove private details.";return}
    $("timing").textContent=practice?"Synthetic example · No model or tokens used":data.model+" · "+data.elapsed_ms+" ms · "+(data.tokens??"Unknown")+" tokens";
    receipt=Object.fromEntries(['model','elapsed_ms','tokens','prompt_tokens','completion_tokens','received_utc','usd_per_million'].map(k=>[k,data[k]]));
    $("receipt").hidden=practice;
    raw=data.lines.map(x=>(practice?"SAMPLE · ":hosted?"SYNTHETIC · Nebius · ":"Nebius · ")+x.raw);
    fields=data.lines.map((row,i)=>{
      const group=el("fieldset",{},el("legend",{text:"Line "+(i+1)}),el("p",{text:row.raw}));
      const confirm=el("input",{type:"checkbox"});
      const inputs=keys.map(key=>{
        const input=el("input",{type:"text",value:row[key]??""});
        input.oninput=()=>{confirm.checked=false};
        group.append(el("label",{},key.replace("_"," ")+" ",input));
        return input;
      });
      group.append(el("label",{},confirm," Verified against invoice"));
      $("proof").append(group);
      return {inputs,confirm};
    });
    $("review").hidden=false;$("msg").textContent="Check for missing rows and wrong prices.";
  }catch(e){if(current===version)$("msg").textContent=e.message}
};
$("accept").onclick=()=>{
  if(!fields.length||fields.some(f=>!f.confirm.checked)){
    $("msg").textContent="Confirm every row after editing.";return;
  }
  const quote=x=>'"'+x.value.trim().replaceAll('"','""')+'"';
  const t=[keys.join(","),...fields.map(f=>f.inputs.map(quote).join(","))].join("\n");
  const k=$("slot").value,p=parseInvoice(t);
  if(p.errors.length||p.lines.length!==raw.length){
    $("msg").textContent=p.errors.join(" ")||"Review incomplete fields.";return;
  }
  if(k==='a'&&$('priorPrices').value){$('priorPrices').value='';usePrior()}
  resetSlot(k);state.texts[k]=t;evidence[k]=raw;
  $("file-"+k).value="";$("name-"+k).textContent="Reviewed import";
  $("btn-compare").disabled=!(state.texts.a&&state.texts.b);
  invalidate();
  if(k==='a'&&!state.texts.b){$("slot").value='b';$("fillDemo").click();$("msg").textContent="Previous row accepted. Review the current invoice next."}
  else $("msg").textContent="Accepted. Choose matching GST settings above, then compare.";
};

function eligible(){return state.result.rows.filter(r=>r.reliable&&isCounted(r,state.decisions))}
// A serving is a what-if calculation, independent of weekly purchasing volume.
const servingSizes=new WeakMap()
function servingEstimate(row,example){
 const mass=row.dimension==='mass'
 const coffee=mass&&/\b(coffee|espresso)\b/i.test(row.b.item)
 const unit=mass?'g':'mL'
 const serving=coffee?'cup':'serve'
 const label=(mass?'Grams':'Millilitres')+' per '+serving
 const input=el('input',{type:'text',inputmode:'decimal',maxlength:10,
   'aria-label':label+' of '+row.b.item,placeholder:coffee?'e.g. 18':mass?'e.g. 25':'e.g. 150'})
 const demo=example&&coffee?'18':''
 input.value=servingSizes.get(row)??demo
 const source=el('small')
 const result=el('div',{class:'portionResult',role:'status','aria-atomic':'true'})
 const panel=el('section',{class:'portionCalc'},
   el('label',{},el('strong',{text:label}),el('span',{},input,unit)),source,result)
 const cents=value=>value>0&&value<0.0001?'<0.0001¢':
   value.toLocaleString('en-AU',{maximumFractionDigits:4})+'¢'
 function refresh(){
   const value=input.value.trim()
   source.textContent=demo&&!servingSizes.has(row)?'Example dose · Adjust to your recipe.':''
   source.hidden=!source.textContent
   result.replaceChildren()
   if(!value){result.textContent='Enter an amount to compare the cost per '+serving+'.';return}
   if(!/^(?:\d{1,6}(?:\.\d{1,3})?|\.\d{1,3})$/.test(value)||Number(value)<=0){
     result.textContent='Use a positive amount below 1,000,000 with up to three decimal places.'
     return
   }
   const qty=Number(value)/1000
   const change=(row.unitB-row.unitA)*qty*100
   const description=change===0?'No change':cents(Math.abs(change))+(change>0?' more':' less')
   result.append(el('strong',{text:description+' per '+serving}),
     el('span',{text:cents(row.unitA*qty*100)+' before → '+cents(row.unitB*qty*100)+' now'}))
 }
 input.oninput=()=>{servingSizes.set(row,input.value);refresh()}
 if(coffee){
   panel.append(el('small',{text:'Dry coffee guide · Single 7–10 g · Double 18–20 g · Triple 21–24 g. Weigh your basket to check.'}),
     el('button',{type:'button',class:'btn ghost',text:'Calculate from cups & ingredients →',onclick:()=>{
       visit('simulate')
       $('cupGuide').open=true
       $('cupGuide').querySelector('summary').focus()
       $('cupGuide').scrollIntoView({block:'start'})
     }}))
 }
 refresh()
 return panel
}

// Use the original comparison rates for all maths, rounding only for display.
function priceMath(row,usage,source,history=null){
 const {a,b,unitA,unitB,displayUnit:u}=row
 const divisor=u==='each'?1:1000
 const fmt=n=>Number(n.toPrecision(8)).toString()
 const price=n=>'A$'+(Math.abs(n)<0.000001&&n!==0?fmt(n):n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:6}))
 const rate=n=>price(n)+'/'+u
 const delta=unitB-unitA
 const box=el('div',{class:'priceMath'})
 const smallUnit=u==='kg'?'g':u==='L'?'mL':null
 if(smallUnit)box.append(servingEstimate(row,history?history.r.sample:state.sample))
 const line=(label,text)=>box.append(el('div',{},el('strong',{text:label}),el('span',{text})))
 function pack(label,p,qty,unit){
   line(label+(p.invoiceDate?' · '+invoiceDay(p.invoiceDate):'')+' · row '+p.row,p.item+' · '+p.count+' × '+p.size+' '+p.unit)
   if(smallUnit)line('Cost per '+(smallUnit==='g'?'gram':'millilitre'),
     price(p.price)+' ÷ '+fmt(qty)+' '+smallUnit+' ≈ '+price(unit/1000)+'/'+smallUnit)
   else line('Unit price',price(p.price)+' ÷ '+fmt(qty/divisor)+' '+u+' ≈ '+rate(unit))
 }
 pack('Previous',a,row.baseQtyA,unitA)
 pack('Current',b,row.baseQtyB,unitB)
 if(row.flags.length)box.append(el('b',{text:row.flags.join(' · ')}))
 line('Unit change','('+price(unitB/divisor)+' ÷ '+price(unitA/divisor)+' − 1) × 100 ≈ '+pctText(row.pct))
 if(usage>0){
   const weekly=delta*usage
   line('Weekly estimate'+(source?' · '+source:''),'('+price(unitB/divisor)+' − '+price(unitA/divisor)+') × '+fmt(usage*divisor)+' '+(smallUnit||u)+' ≈ '+money(weekly))
   line('52 weeks at the same usage',money(weekly*52))
 }else line('Weekly estimate','No weekly quantity recorded. Excluded from the weekly total.')
 if(history){
   line('Since first baseline','('+price(unitB)+' ÷ '+price(history.initial)+' − 1) × 100 ≈ '+pctText(history.cumulative))
   if(history.agreement)line('Against agreed rate',price(unitB)+' − '+price(history.agreement.amount/100)+' ≈ '+rate(history.over))
   if(history.recovery)line(!history.claim&&history.recovery.type===kinds[0]?'Unverified credit':history.recovery.type,amount(history.recovery.amount)+' · '+history.recovery.ref+' · Confirmed by the owner, separate from estimates.')
 }
 box.append(el('small',{text:'AUD · Calculations use unrounded rates. Displayed amounts are rounded.'}))
 return box
}
let chartResult
function drawPriceFlags(items){
 const more=$('allChanges')
 if(chartResult!==state.result)more.setAttribute('aria-expanded','false')
 const expanded=more.getAttribute('aria-expanded')==='true'
 more.hidden=items.length<=4
 more.textContent=expanded?'Show fewer items':'Show all '+items.length+' items'
 more.onclick=()=>{more.setAttribute('aria-expanded',String(!expanded));drawPriceFlags(items)}
 const rises=expanded?items:items.slice(0,4)
 const maxChange=Math.max(1e-10,...items.map(r=>Math.abs(r.pct)))
 const bars=$('bars')
 const signature=JSON.stringify(rises.map(rowKey))
 if(chartResult!==state.result||bars.dataset.signature!==signature){
   chartResult=state.result
   bars.dataset.signature=signature
   bars.replaceChildren(...rises.map(r=>{
     const label=el('summary',{class:'barlink '+r.direction},r.b.item+' · '+(r.direction==='same'?'No change':pctText(r.pct)),
       el('i',{style:'width:'+100*Math.abs(r.pct)/maxChange+'%'}),
       el('small',{class:'nextStep',text:nextStep(r)}),
       el('span',{text:'Check the maths'}))
     const evidence=el('details',{class:'invoiceProof'},el('summary',{text:'Original rows'}),
       ...[r.a,r.b].map(p=>el('p',{text:p.raw})))
     return el('details',{class:'priceFlag'},label,el('div',{class:'mathSlot'}),evidence,
       el('button',{class:'btn sm ghost',text:'Review match and usage',onclick:()=>showEvidence(r)}))
   }))
 }
 rises.forEach((r,i)=>{
   const slot=bars.children[i].querySelector('.mathSlot')
   const usage=state.usage[rowKey(r)]
   if(slot.dataset.usage===String(usage))return
   slot.dataset.usage=String(usage)
   slot.replaceChildren(priceMath(r,usage,usageSource(r)))
 })
}
function scenario(){
 if(!state.result)return;
 const rows=eligible(), impacts=rows.map(r=>weeklyImpact(r,state.usage)).filter(v=>v!==null);
 const numeric=id=>/^\d{1,9}(?:\.\d{1,6})?$/.test($(id).value)?Number($(id).value):NaN;
 const sales=numeric('sales'),cost=numeric('cost'),p=numeric('reverse');
 const diff=impacts.reduce((a,v)=>a+v-Math.max(v,0)*p/100,0);
 $('forecast').textContent=!impacts.length?'Enter weekly usage below.':!(sales>0&&cost>=0&&p>=0&&p<=100&&Number.isFinite(diff)&&cost+diff>=0)?'Check sales, costs and percentage (0 to 100).':
 'Estimated weekly cost change '+money(diff)+' · Gross margin '+((sales-cost)*100/sales).toFixed(2)+'% → '+((sales-cost-diff)*100/sales).toFixed(2)+'% · Annual change '+money(diff*52)+' at constant volume.';
 const rises=[...rows].sort((a,b)=>b.pct-a.pct);
 const label=Number.isFinite(p)&&p>=0&&p<=100?p:null;
 $('negotiated').textContent=label===null?'—':label+'%';
 if(label!==null)$('slider').value=label;
 const spend=impacts.reduce((a,v)=>a+Math.max(v,0),0);
 $('recovery').hidden=!(label!==null&&spend>0);
 if(!$('recovery').hidden){
   $('remaining').style && ($('remaining').style.transform='scaleX('+(1-p/100)+')');
   $('recoverText').textContent=money(spend*(1-p/100))+' of '+money(spend)+' in weekly increases remaining before any price decreases.';
 }
 drawPriceFlags(rises)
}
for(const id of ['sales','cost','reverse'])$(id).oninput=scenario;
const local=location.origin==='http://127.0.0.1:8765';
const watchKey='margin-rescue.price-monitor.1'
const billMaps=new Map()
let records=[],savedCopy=null,watchTab='alerts'
const note=t=>{
 $('notice').textContent=t
 $('storageNotice').textContent=$('settings').hidden?'':t
}
const seriesId=r=>JSON.stringify([r.sample,clean(r.venue),clean(r.vendor),r.tax])
const scopeLabel=r=>(r.sample?'Example · ':'')+r.venue+' / '+r.vendor+' · '+({inc:'GST included',ex:'GST excluded',free:'GST free',example:'sample prices'})[r.tax]
const amount=c=>money(c/100)
const bodyLine=text=>el('p',{text})
function unpack(raw){
 if(raw.length>4000000)throw Error('Backup is too large.')
 const data=JSON.parse(raw)
 if(data.version!==1)throw Error('Choose a Cost monitor backup.')
 return validate(data.records)
}
function backup(rows){return JSON.stringify({version:1,records:rows})}
let busy=false, storageError=''
async function loadHistory(){
 let legacy=null
 try{
   legacy=localStorage.getItem(watchKey)
   const current=await deviceHistory()
   if(current!==null){
     records=unpack(current)
     savedCopy=current
     if(legacy!==null&&legacy!==current)throw Error('Two different histories found.')
   }else if(legacy!==null){
     records=unpack(legacy)
     await deviceHistory({expected:null,data:legacy})
     savedCopy=legacy
   }
   // Retire the old copy only after a successful commit, without deleting concurrent edits.
   if(legacy!==null){
     if(localStorage.getItem(watchKey)!==legacy)throw Error('Old history changed.')
     localStorage.removeItem(watchKey)
   }
 }catch{
   if(savedCopy===null&&legacy!==null){
     try{records=unpack(legacy)}catch{}
   }
   storageError='Device history unavailable or conflicting. Existing copies are protected. Changes stay in this tab. Export before reloading.'
   $('remember').disabled=true
   $('erase').disabled=true
 }
}
await loadHistory()
async function persist(next,remember=savedCopy!==null){
 if(busy)throw Error('A save is in progress. Try again shortly.')
 validate(next)
 const raw=backup(next)
 if(raw.length>4000000)throw Error('Monitor full. Export a backup before clearing records.')
 if(!storageError&&(remember||savedCopy!==null)){
   if(localStorage.getItem(watchKey)!==null)throw Error('Older history detected. Export and reload first.')
   busy=true
   try{
     const data=remember?raw:null
     await deviceHistory({expected:savedCopy,data})
     savedCopy=data
   }finally{busy=false}
 }
 if(!next.length||records.some(r=>!next.some(n=>n.id===r.id)))drawSuite=suite()
 if(records.some(r=>!next.some(n=>n.id===r.id)))billMaps.clear()
 records=next
 $('intake').dispatchEvent(new Event('historyUpdated'))
}
function refreshDirectory(){
 for(const [place,source] of [['venue','vendor'],['billVenue','billVendor']]){
   const location=$(place),supplier=$(source)
   if(!location||!supplier)continue
   const data=directory(records,location.value)
   for(const [field,values] of [[location,data.venues],[supplier,data.suppliers]]){
     const id=field.id+'Choices'
     let list=$(id)
     if(!list){
       list=document.createElement('datalist')
       list.id=id
       document.body.append(list)
       field.setAttribute('list',id)
     }
     list.replaceChildren(...values.map(value=>new Option(value,value)))
   }
 }
}
document.addEventListener('focusin',e=>{
 if(['venue','vendor','billVenue','billVendor'].includes(e.target.id))refreshDirectory()
})
function syncWatch(select){
 refreshDirectory()
 const groups=new Map(),real=new Map()
 for(const r of [...records].sort((x,y)=>y.date.localeCompare(x.date)||y.created.localeCompare(x.created))){
   const k=seriesId(r)
   if(!groups.has(k))groups.set(k,r)
   if(!r.sample&&!real.has(k))real.set(k,r)
 }
 const scope=$('watchScope'),old=select||scope.value
 scope.replaceChildren(...[...groups].map(([k,r])=>new Option(scopeLabel(r),k)))
 if(groups.has(old))scope.value=old
 const prior=$('priorPrices'),oldId=prior.value
 prior.replaceChildren(new Option('Upload two CSV files',''),...[...real.values()].map(r=>new Option(scopeLabel(r)+' · through '+r.date,r.id)))
 if([...real.values()].some(r=>r.id===oldId))prior.value=oldId
 else if(oldId)usePrior()
 $('priorPanel').hidden=!real.size
 $('storage').textContent=savedCopy===null?'Private session · Reloading clears this monitor. Use Business settings to keep your history.':'Saved in this browser only · Export a backup before changing devices.'
 $('storageState').textContent=savedCopy===null?'Session only':'Saved on this device';
 $('remember').textContent=savedCopy===null?'Remember on this device':'Remove browser copy and keep this tab'
 if(storageError)$('storage').textContent=$('storageState').textContent=storageError
 historyView()
}
function usePrior(keep=false){
 const chosen=$('priorPrices').value
 let src,error
 try{src=reference(records,chosen)}catch(e){error=e.message;$('priorPrices').value=''}
 if(state.prior&&!state.sample){
   state.result=state.prior=null
   state.decisions={};state.usage={};state.open.clear()
   $('draft').value=''
 }
 resetSlot('a',keep===true)
 $('file-a').value='';$('name-a').textContent='Choose a CSV file'
 $('file-a').closest('.drop').hidden=!!src
 $('gst-a').disabled=!!src
 $('priorNote').textContent=error?error:src?'Upload only the newer file. Each previous price comes from the latest saved purchase of that product. Confirm all matches.':'Choose a saved supplier to reuse prices or upload both files.'
 if(src){
   state.texts.a=src.lines
   $('gst-a').value=src.record.tax
   $('btn-compare').disabled=!state.texts.b
 }
}
$('priorPrices').onchange=usePrior
function saveInfo(){
 const active=!$('results').hidden&&state.result&&eligible().length
 $('saveInfo').textContent=active?(state.sample?'Example only · Demonstration recoveries stay separate. ':'')+eligible().length+' confirmed products. Check the invoice reference before saving.':'Compare invoices and confirm matching products in Review first.'
 $('save').disabled=!active
 $('watchSave').open=!!active
}
$('save').onclick=async ()=>{
 try{
   if($('results').hidden||!state.result||!eligible().length)throw Error('Confirm a comparison first.')
   const date=$('when').value,venue=$('venue').value.trim(),vendor=$('vendor').value.trim()
   const meta={venue,vendor,date,ref:$('watchRef').value.trim()||(state.sample?'Demo-'+date:''),tax:state.tax,sample:state.sample}
   if(!date||!venue||!vendor||!meta.ref)throw Error('Enter the venue, supplier, date and invoice number.')
   if(state.prior&&(seriesId(meta)!==seriesId(state.prior)||date<=state.prior.date))
     throw Error('Use the saved venue and supplier with a newer invoice date.')
   if(!state.sample&&eligible().some(m=>(m.b.invoiceDate&&m.b.invoiceDate!==date)||(m.a.invoiceDate&&m.a.invoiceDate>=date)))throw Error('Check the current invoice date and make sure the previous prices are older.')
   const record=snapshot(meta,eligible(),state.usage)
   await persist([...records,record])
   watchTab='alerts';syncWatch(seriesId(record));$('watchSave').open=false
   note(state.sample?'Saved example prices separately.':'Saved confirmed prices. Your next CSV can use them as its baseline.')
 }catch(e){note(e.message)}
}
$('remember').onclick=async ()=>{
 try{await persist(records,savedCopy===null);syncWatch();note('Storage preference updated.')}catch(e){note(e.message)}
}
$('erase').onclick=async ()=>{
 if(!confirm('Delete all monitor history, agreements and recoveries for every venue in this browser?'))return
 try{await persist([],false);syncWatch();note('Monitor cleared. Saved comparisons cleared.')}catch(e){note(e.message)}
}
$('exportLog').onclick=()=>deskDownload('cost-monitor.json',backup(records))
$('restoreLog').onclick=()=>$('watchFile').click()
const reviewBox=$('backupReview')
let pendingRestore=null
$('cancelReview').onclick=()=>reviewBox.close()
reviewBox.onclose=()=>{pendingRestore=null;$('restoreRows').replaceChildren()}
$('watchFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
   if(file.size>16000000)throw Error()
   openRestore(unpack(await file.text()))
 }catch{pendingRestore=null;note('Could not open this backup. Check the format, file size and duplicate references.')}
}
function openRestore(rows,cloud=false){
   if(!rows.length)return note('This backup is empty. Your history is unchanged.')
   const plan=reviewHistory(records,rows)
   pendingRestore={rows,plan,before:backup(records),saved:savedCopy}
   $('restoreSummary').textContent=records.length+' current records · '+rows.length+' in backup · '+rows.filter(r=>r.sample).length+' examples'
   $('restoreCounts').textContent=plan.additions.length+' new · '+plan.duplicates.length+' identical · '+plan.conflicts.length+(plan.conflicts.length===1?' conflict':' conflicts')
   $('restoreWarning').textContent=plan.warning
   $('restoreLocation').textContent=savedCopy===null?'Session only. Refreshing clears this history.':'Changes will be saved in this browser.'
   $('restoreDetails').open=!!plan.conflicts.length
   $('restoreRows').replaceChildren()
   for(const [label,group] of [['Conflict',plan.conflicts],['New',plan.additions],['Identical',plan.duplicates]]){
     for(const row of group){
       const li=document.createElement('li')
       li.textContent=[label,scopeLabel(row),row.ref,row.date].join(' · ')
       $('restoreRows').append(li)
     }
   }
   $('mergeHistory').disabled=!plan.merged
   $('replaceHistory').hidden=cloud||!records.length
   reviewBox.showModal()
}
async function commitRestore(replace){
 const pending=pendingRestore
 if(!pending)return
 const next=replace?pending.rows:pending.plan.merged
 if(!next)return
 if(replace&&!confirm('Replace ALL '+records.length+' current records across every venue with '+next.length+' backup records? Export your current history first.'))return
 pendingRestore=null
 reviewBox.close()
 if(backup(records)!==pending.before||savedCopy!==pending.saved||storageError)return note('History or storage changed. Reload and review the backup again.')
 try{await persist(next);if(replace){drawSuite=suite();billMaps.clear()}}catch{return note('Restore failed. Check other tabs and available storage before retrying.')}
 if($('priorPrices').value){$('priorPrices').value='';usePrior()}
 syncWatch()
 note(replace?'History replaced from backup.':pending.plan.additions.length+(pending.plan.additions.length===1?' record':' records')+' added. Existing history kept.')
}
$('mergeHistory').onclick=()=>commitRestore(false)
$('replaceHistory').onclick=()=>commitRestore(true)
$('watchScope').onchange=historyView
$('applyDefaults').onclick=()=>{
 const limit=$('riseLimit'), venue=$('defaultVenue')
 if(!limit.reportValidity())return
 limit.defaultValue=limit.value
 venue.defaultValue=venue.value.trim()
 if(!state.sample&&!state.prior&&!$('venue').value.trim())$('venue').value=venue.defaultValue
 if($('billVenue')&&!$('intake').dataset.started&&!$('billVenue').value.trim()&&!$('billVendor').value.trim()&&!$('billRef').value&&!$('billTotal').value&&!$('billDate').value&&venue.defaultValue){
   $('billVenue').value=venue.defaultValue
   $('billVenue').dispatchEvent(new Event('input',{bubbles:true}))
 }
 refreshDirectory()
 $('limitLink').textContent='Alerts from '+limit.value+'% · Settings and backups'
 $('defaultStatus').textContent='Applied for this tab. New purchases and comparisons use this venue. Choose a venue for supplier suggestions from saved purchases. Existing records stay unchanged.'
 historyView()
}
$('teams').addEventListener('receipt-review',e=>{
 const record=records.find(r=>!r.sample&&r.id===e.detail.id)
 if(!record)return
 watchTab='trends'
 syncWatch(seriesId(record))
 const match=analyse(records.filter(r=>seriesId(r)===seriesId(record))).findIndex(f=>f.r===record&&f.l===record.lines[e.detail.index])
 if(match<0)return
 requestAnimationFrame(()=>{
   if($('ledger').hidden)return
   const list=$('history')
   for(let i=30;i<=match;i+=30)list.querySelector(':scope > button')?.click()
   const row=list.querySelectorAll('.watchRow')[match]
   if(row){row.open=true;row.querySelector('summary').focus()}
 })
})
$('pro').addEventListener('credit-review',e=>{
 const record=records.find(r=>!r.sample&&r.id===e.detail.id)
 if(!record)return
 watchTab=e.detail.claim?'claims':'benefits'
 syncWatch(seriesId(record))
 historyView()
})
for(const b of $('watchTabs').children)b.onclick=()=>{watchTab=b.value;historyView()}
function drawSchedule(){
 const now=new Date()
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 const tasks=reviewSchedule(records,Number($('reviewDays').value),today)
 $('schedule').hidden=!tasks.length
 $('scheduleTitle').textContent='Supplier reviews · '+tasks.filter(t=>t.ready).length+' due'
 $('reviewList').replaceChildren(...tasks.map(({row,due,ready})=>{
   const button=el('button',{type:'button',text:(ready?'Due · ':'Next · ')+due+' · '+scopeLabel(row)})
   button.onclick=()=>{$('watchScope').value=seriesId(row);watchTab='trends';historyView();$('history').scrollIntoView()}
   return button
 }))
}
$('reviewDays').onchange=drawSchedule
$('schedule').ontoggle=()=>{if($('schedule').open)drawSchedule()}
function historyView(){
 drawSchedule()
 const selected=records.filter(r=>seriesId(r)===$('watchScope').value)
 const all=analyse(selected),issues=all.filter(f=>f.open),paid=all.filter(f=>f.recovery)
 const total=kind=>paid.reduce((t,f)=>t+(f.recovery.type===kind?f.recovery.amount:0),0)
 const credits=all.reduce((sum,f)=>sum+(f.claim?.posted||0),0),unlinked=total(kinds[0])-credits,corrected=total(kinds[1])
 const current=all.filter(f=>f.r===all[0]?.r&&f.weekly>0)
 const risk=current.reduce((n,f)=>n+f.weekly,0)
 const panel=$('watchTotals'),empty=!all.length
 panel.replaceChildren()
 $('watchScope').closest('.watchTop').hidden=empty
 $('watchTabs').hidden=empty
 if(!empty){
   const title=el('b',{text:scopeLabel(all[0].r)})
   const metric=(label,value)=>el('div',{},el('small',{text:label}),el('strong',{text:value}))
   panel.append(title,el('div',{class:'watchMetrics'},metric('Latest weekly rises',current.length?money(risk):'—'),
    metric('Open findings',issues.length),metric(all[0].r.sample?'Example posted credits':'Posted credits',amount(credits))),
    bodyLine('Latest invoice '+all[0].r.ref+' · '+current.length+' rises with usage. '+(current.length?money(risk*52)+' over 52 weeks at constant usage. ':'')+'Estimates exclude decreases. Only linked statement credits count as posted.'))
 }
 for(const b of $('watchTabs').children)b.setAttribute('aria-pressed',String(b.value===watchTab))
 const list=$('history');list.replaceChildren()
 $('watchHint').textContent=empty?'Start with one purchase or save a reviewed comparison.':watchTab==='benefits'?
   'Credits '+amount(credits)+' · Price corrections '+amount(corrected)+' · Unverified credits '+amount(unlinked)+'. Estimates are excluded.':
   watchTab==='alerts'?'Agreed price exceptions first, then the largest estimated weekly increases.':'Each entry shows the previous invoice and earlier saved purchases. Open a product to set an agreed rate.'
 if(empty){list.append(el('a',{href:'#purchase',class:'btn ghost',text:'Enter one purchase'}));return}
 if(!all[0].r.sample)panel.append(el('button',{class:'btn ghost',text:'Request team review',onclick:()=>{
   const r=all[0].r
   drawSuite.requestReview('Review '+r.vendor+' purchase dated '+r.date,'Lite',r.venue,false)
 }}))
 if(all[0]?.r.intake){
   const bill=all[0].r
   panel.append(el('a',{href:'#shift',class:'btn ghost',text:'View purchase impact →'}))
   panel.append(bodyLine(bill.source+' · '+bill.date+' · '+amount(bill.subtotal)+' goods + '+amount(bill.freight)+' freight − '+amount(bill.discount)+' discount = '+amount(bill.total)),el('a',{class:'btn ghost',href:'#purchase',text:'Record next purchase →'}))
 }
 if(all.length&&all.every(f=>f.l.a===null)&&watchTab!=='benefits')$('watchHint').textContent='Waiting for next purchase. Use a newer bill from this supplier to compare.'
 const held=all.filter(f=>f.receipt?.pending)
 if(held.length&&['trends','alerts'].includes(watchTab))$('watchHint').textContent=held.length+' delivery checks open · '+amount(held.reduce((n,f)=>n+f.receipt.held,0))+' in missing packs at invoice prices before discounts. Separate from credits and weekly changes.'
 const cases=all.filter(f=>f.claim)
 const pending=cases.filter(f=>f.claim.balance>0)
 const next=held.length?['trends','Check deliveries',held.length]:pending.length?['claims','Review outstanding claims',pending.length]:issues.length?['alerts','Review findings',issues.length]:paid.length?['benefits','Check verified savings',paid.length]:null
 if(next&&watchTab!==next[0])panel.append(el('button',{class:'btn ghost',text:next[1]+' ('+next[2]+') →',onclick:()=>{
   watchTab=next[0];historyView()
   $('watchTabs').querySelector('[aria-pressed=true]')?.focus()
 }}))
 if(watchTab==='claims'){
   if(cases.length)list.append(importCredits(cases[0].r))
   const due=cases.reduce((sum,f)=>sum+f.claim.balance,0)
   $('watchHint').textContent='Outstanding '+amount(due)+' · '+cases.length+' cases · '+cases.filter(f=>overdue(f.claim)).length+' overdue. Open a product in Price history to record a supplier promise.'
 }
 const view=watchTab==='claims'?cases:watchTab==='benefits'?paid:watchTab==='trends'?all:issues.sort((a,b)=>Number(b.over>1e-9)-Number(a.over>1e-9)||(b.weekly||0)-(a.weekly||0))
 if(!view.length&&watchTab!=='claims')list.append(bodyLine(watchTab==='benefits'?'No verified recoveries. Record a credit or correction against a finding after taking action.':'No open findings.'))
 const limit=Number($('riseLimit').defaultValue)
 let shown=0
 const more=el('button',{text:'Show more'})
 function batch(){
   more.remove()
   for(const f of view.slice(shown,shown+30)){
     const {r,l,m,recovery}=f
     if(l.a===null){
       list.append(el('details',{class:'watchRow'},el('summary',{},el('b',{text:l.b.item+(l.b.grade?' · '+l.b.grade:'')+' · Starting price'+(f.receipt?.pending?' · '+deliveryLabel(f.receipt):'')}),
          el('span',{text:r.date+' · '+r.ref+' · '+unitMoney(m.unitB)+'/'+m.displayUnit})),
          bodyLine(l.b.ordered+' pack(s) bought · '+l.b.count+' × '+l.b.size+' '+l.b.unit+' · '+money(l.b.price)+' per pack · Source row '+l.b.row),
          bodyLine('First purchase. No earlier price to compare.'),receiving(f),correction(f)))
       continue
     }
     const tag=f.tags.join(' · ')||'Price check'
     const sub=f.receipt?.pending?deliveryLabel(f.receipt):f.claim?caseLabel(f.claim):recovery?(recovery.type===kinds[0]?'Unverified credit':recovery.type)+' · '+amount(recovery.amount)+' · '+recovery.ref:
       tag+' · '+f.status+(f.weekly===null?'':' · '+money(f.weekly)+'/week change')
     const card=el('details',{class:'watchRow'},el('summary',{},el('b',{text:l.b.item+(l.b.grade?' · '+l.b.grade:'')+' · '+pctText(m.pct)}),
       el('span',{text:r.date+' · '+r.ref+' · '+sub}),el('small',{text:(f.cumulative>0&&f.cumulative>=limit?'▲ Review · ':'')+'Cumulative '+pctText(f.cumulative)+' · Check the maths'})))
     card.ontoggle=()=>{if(card.open&&card.childElementCount===1)expandFinding(card,f)}
     list.append(card)
   }
   shown+=30;if(shown<view.length)list.append(more)
 }
 more.onclick=batch;batch()
}
function overdue(c){
 const now=new Date()
 return c.balance>0&&c.due<[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}
function importCredits(scope){
 const box=el('details',{class:'vault'},el('summary',{text:'Reconcile a statement CSV'}))
 const template='supplier,venue,gst,statement_line,credit_aud,case_ref,allocate_aud'
 const file=el('input',{type:'file',accept:'.csv'}),actor=el('input',{maxlength:60}),preview=el('div',{role:'status'})
 const review=el('button',{text:'Review allocations'})
 box.append(bodyLine('Use '+scope.vendor+' · '+scope.venue+' · GST code '+scope.tax+'. Repeat the full line credit when splitting across cases. Duplicate or invalid rows stop the import.'),el('button',{text:'Download CSV template',onclick:()=>deskDownload('credits.csv',template+'\n')}),el('label',{},'Recorded by',actor),el('label',{},'Statement',file),review,preview)
 let version=0
 file.onchange=actor.oninput=()=>{version++;preview.replaceChildren()}
 review.onclick=async()=>{
  const v=++version,source=records
  preview.replaceChildren()
  try{
   const csv=file.files[0]
   if(!csv||csv.size>200000)throw Error('Choose a CSV up to 200 KB.')
   const text=await csv.text()
   if(v!==version)return
   const result=reconcile(source,scope,text,actor.value.trim())
   const post=el('button',{class:'btn primary',text:'Confirm checked credits'})
   preview.append(...result.preview.map(x=>bodyLine(x)),post)
   post.onclick=async()=>{
    try{
     if(v!==version||source!==records)throw Error('Review the latest history first.')
     post.disabled=true
     await persist(result.next)
     historyView();note('Posted '+result.preview.length+' allocations.')
    }catch(e){preview.textContent=e.message}
   }
  }catch(e){preview.textContent=e.message}
 }
 return box
}
function caseLabel(c){
 return c.rejected?'Closed · '+c.closeReason:c.balance?(overdue(c)?'Overdue · ':'')+amount(c.balance)+' outstanding · due '+c.due:'Settled · '+amount(c.posted)
}
function caseForm(card,{claim:c,r,l}){
 const box=el('details',{class:'caseBox'},el('summary',{text:c?caseLabel(c):'Record a supplier credit promise'}))
 card.append(box)
 if(c){
   box.open=true
   box.append(bodyLine('Agreed '+amount(c.amount)+' · Posted '+amount(c.posted)+' · '+c.ref))
   box.append(bodyLine('Due '+c.due+' · Outstanding '+amount(c.balance)))
   for(const entry of creditTimeline(l.events))box.append(bodyLine(entry))
   if(c.balance){
     const draft=el('textarea',{readonly:'',rows:5,'aria-label':'Credit follow-up draft'})
     draft.value='Hello '+r.vendor+', please confirm the remaining '+amount(c.balance)+' for '+l.b.item+' on invoice '+r.ref+' (case '+c.ref+', due '+c.due+'). Could you send the statement reference and expected settlement date?'
     box.append(el('details',{},el('summary',{text:'Review supplier follow-up'}),draft))
   }
   if(c.rejected&&!c.posted)return
 }
 const form=el('form',{}),action=el('select',{'aria-label':'Case action'})
 if(!c)action.add(new Option('Record promise','opened'))
 else{
   if(c.balance)action.add(new Option('Post statement credit','posted'))
   if(c.balance)action.add(new Option('Close balance without credit','closed'))
   if(c.posted)action.add(new Option('Reverse posting','reversed'))
   else action.add(new Option('Record supplier rejection','rejected'))
 }
 const fields=el('div',{}),msg=el('p',{role:'status'}),submit=el('button',{class:'btn primary',text:'Save case update'})
 function draw(){
   fields.replaceChildren()
   const input=(label,name,props={})=>fields.append(el('label',{},label,el('input',{name,required:'',maxlength:100,...props})))
   input('Recorded by','actor',{maxlength:60})
   if(action.value==='reversed'){
     const lines=el('select',{name:'ref',required:''});lines.add(new Option('Choose a posting',''))
     for(const e of c.active.values())lines.add(new Option(e.ref+' · '+amount(e.amount),e.ref))
     fields.append(el('label',{},'Posting to reverse',lines))
   }else input(action.value==='posted'?'Statement reference including line number':'Supplier response reference','ref')
   if(action.value==='opened')input('Due date','due',{type:'date',min:r.date})
   if(action.value==='posted')input('Full statement line (AUD)','available',{inputmode:'decimal'})
   if(['opened','posted'].includes(action.value))input(c?'Amount to post (AUD)':'Agreed credit (AUD)','amount',{inputmode:'decimal'})
   else input('Reason','reason',{maxlength:160})
   fields.append(el('label',{class:'watchConfirm'},el('input',{type:'checkbox',required:''}),'I checked the supplier evidence, previous credits and GST basis.'))
 }
 action.onchange=draw;draw()
 form.append(action,fields,submit,msg)
 box.append(bodyLine('Use a unique reference per case and statement line. To split a line, use the same full credit value for every case. Record price corrections separately.'),form)
 form.onsubmit=async event=>{
   event.preventDefault()
   submit.disabled=true
   try{
     const data=Object.fromEntries(new FormData(form))
     for(const key of ['amount','available'])if(key in data)data[key]=cents(data[key])
     if(!records.includes(r))throw Error('History changed. Reopen the invoice.')
     const prompt=action.value==='posted'?'Post '+amount(data.amount):action.value==='reversed'?'Reverse posting':action.value==='closed'?'Close '+amount(c.balance)+' without further credit':null
     if(prompt&&!window.confirm(prompt+' · '+data.ref+' · '+r.ref+'?')){submit.disabled=false;return}
     if(!records.includes(r))throw Error('History changed. Reopen the invoice.')
     await persist(withEvent(records,r.id,r.lines.indexOf(l),{...data,type:'Claim '+action.value,checked:true}))
     watchTab='claims';historyView();note('Credit case updated for '+l.b.item)
   }catch(e){msg.textContent=e.message;submit.disabled=false}
 }
}
function receiving(f){
 const {r,l,receipt:d}=f
 if(!r.intake||r.sample||f.claim||f.recovery)return null
 const panel=el('details',{},el('summary',{text:d?.pending?'Delivery under review':d?'Delivery checked':'Check delivery'}))
 panel.open=!!d?.pending
 panel.append(bodyLine(l.b.ordered+' invoiced at '+money(l.b.price)+' per pack · '+r.ref))
 for(const e of l.receipts||[])panel.append(bodyLine(e.at.slice(0,10)+' · '+e.actor+' · '+e.evidence+' · '+e.received+' received of '+e.ordered+' ordered'+(e.substitution?' · Substitution '+e.substitution:'')))
 if(d&&!d.pending){panel.append(bodyLine('Delivery complete. No credit created.'));return panel}
 if(d)panel.append(bodyLine(deliveryLabel(d)+' · Excluded from recoveries.'))
 const inputs={}
 for(const [name,label] of [['ordered','Packs ordered'],['received','Total packs received so far'],['actor','Checked by'],['evidence','Delivery note or evidence reference']]){
   const input=inputs[name]=el('input',{maxlength:name==='actor'?60:100})
   if(name==='ordered'){input.value=d?.ordered??l.b.ordered;input.readOnly=!!d}
   if(['ordered','received'].includes(name))input.inputMode='numeric'
   panel.append(el('label',{},label,input))
 }
 const msg=el('p',{role:'status'})
 const pendingSwap=d?.substitution==='pending'
 inputs.substitution=el('select',{},el('option',{value:pendingSwap?'pending':'',text:pendingSwap?'Still under review':'Matches order'}),el('option',{value:pendingSwap?'resolved':'pending',text:pendingSwap?'Resolved with evidence':'Substitution to review'}))
 panel.append(el('label',{},'Product received',inputs.substitution))
 const button=el('button',{type:'button',text:pendingSwap?'Update delivery check':d?'Record later delivery':'Record delivery check',onclick:async()=>{
   button.disabled=true
   try{
     if(!records.includes(r))throw Error('Reopen the latest purchase.')
     await persist(receive(records,r.id,r.lines.indexOf(l),Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]))))
     historyView();note('Delivery check saved. No money posted.')
   }catch(e){msg.textContent=e.message;button.disabled=false}
 }})
 panel.append(button,msg)
 return panel
}
function deliveryLabel(d){
 return d.substitution==='pending'?'Substitution under review'+(d.missing?' · '+d.missing+' missing':''):d.missing?d.missing+' missing · '+amount(d.held)+' under review':'Order and invoice differ · under review'
}
function expandFinding(card,f){
 const receiptPanel=receiving(f)
 if(receiptPanel)card.append(receiptPanel)
 card.append(correction(f))
 const {r,l,m,agreement}=f
 const rate=x=>unitMoney(x)+'/'+m.displayUnit
 const desc=p=>p.item+' · row '+p.row+' · '+p.count+' × '+p.size+' '+p.unit+' at '+unitMoney(p.price)+(p.sku?' · '+p.sku:'')
 const [a,b,c,min]=stats(f).map(x=>x===null?'—':rate(x))
 if(r.intake)card.append(bodyLine(r.source+' · '+l.b.ordered+' pack(s) bought · '+r.ref))
 card.append(priceMath(m,l.usage,r.sample?'Sample invoices':'',f),
  bodyLine(f.points.length+' earlier purchases · Average per purchase over 30 days '+a+' · 90 days '+b+' · 365 days '+c+' · Lowest '+min))
 if(agreement)card.append(bodyLine('Agreed rate '+rate(agreement.amount/100)+' · '+agreement.ref+(f.over>1e-9?' · Check excess '+rate(f.over):' · Within agreement')))
 const target=agreement?agreement.amount/100:m.unitA
 const packTarget=money(target*m.baseQtyB/(m.displayUnit==='each'?1:1000))
 if(f.open){
   card.append(bodyLine(f.over>1e-9?'Check the agreement and request a credit if applicable.':nextStep(m)))
   const draft=el('textarea',{rows:7,hidden:'','aria-label':'Supplier enquiry'})
   draft.value=(r.sample?'[Sample invoice]\n':'')+'Hello '+r.vendor+',\n\nCould you check invoice '+r.ref+' dated '+r.date+'?\nPrevious: '+desc(l.a)+'\nCurrent: '+desc(l.b)+'\nThe unit rate changed from '+rate(m.unitA)+' to '+rate(m.unitB)+' ('+pctText(m.pct)+'). '+(agreement?'Our rate under '+agreement.ref+' is '+rate(target)+'. ':'')+'Could you confirm the change and review a price of '+packTarget+' for the current pack?\n\nThank you.'
   card.append(el('button',{text:'Draft enquiry',onclick:()=>{draft.hidden=false;draft.focus()}}),draft)
 }
 if(l.events.length&&!f.claim)card.append(el('ul',{},...l.events.map(e=>el('li',{text:e.at.slice(0,10)+' · '+e.type+(e.amount?' · '+amount(e.amount)+' · '+e.ref:'')}))))
 if(f.receipt?.pending)return
 if(f.claim||!f.recovery)caseForm(card,f)
 if(f.recovery||f.claim)return
 const select=el('select',{'aria-label':'Update finding'}),value=el('input',{inputmode:'decimal',placeholder:'AUD amount'}),doc=el('input',{maxlength:100,placeholder:'Document reference'})
 for(const x of [...stages.slice(1),'Agreement',...(f.status==='Action taken'?kinds:[])])select.add(new Option(x,x))
 const confirm=el('input',{type:'checkbox'})
 const fields=el('div',{},el('label',{},'Reference',doc),el('label',{},el('span'),value),el('label',{class:'watchConfirm'},confirm,'I checked the supporting document and GST basis.'))
 select.onchange=()=>{
   fields.hidden=!(select.value==='Agreement'||kinds.includes(select.value))
   fields.querySelector('span').textContent=select.value==='Agreement'?'Agreed AUD per '+m.displayUnit+' from this purchase onward':'Actual AUD recovered once, excluding other credits'
   value.value=doc.value='';confirm.checked=false
 }
 select.onchange()
 const msg=el('p',{role:'status'})
 const apply=el('button',{class:'btn primary',text:'Save update',onclick:async ()=>{
  try{
   const event={type:select.value}
   if(!fields.hidden){
    if(!doc.value.trim()||!confirm.checked)throw Error('Enter a document reference and verify it first.')
    event.ref=doc.value.trim();event.amount=cents(value.value)
   }
   const next=withEvent(records,r.id,r.lines.indexOf(l),event)
   await persist(next)
   if(kinds.includes(event.type))watchTab='benefits'
   historyView();note('Saved '+event.type+' · '+l.b.item);$('notice').scrollIntoView({block:'center'})
  }catch(e){msg.textContent=e.message}
 }})
 card.append(bodyLine('Use a supplier credit promise to link a statement. Standalone credits stay unverified. Select Action taken to record a standalone entry or price correction.'),select,fields,apply,msg)
}
syncWatch()
if(local){
 $('sessionNote').textContent='Session only · PDF text is processed on this computer. Only use synthetic text for optional Nebius extraction.';
 $('localNote').hidden=$('pdfTools').hidden=$('liveControls').hidden=false;
 $('source').readOnly=false;
 $('providerState').textContent='Local server · Live extraction requires a key';
}

const showcase=compareInvoices(SAMPLE_OLD,SAMPLE_NEW);
const pantry=[['Coffee beans','coffee','Same A$34 pack, now 900 g instead of 1 kg.'],['Full cream milk','milk','Six 2 L bottles rose from A$19.80 to A$21.00.'],['Butter','butter','A 5 kg pack rose from A$50 to A$55.'],['Plain flour','flour','The 25 kg bag stayed at A$32.50.']].map(([name,key,detail])=>({name,key,detail,row:showcase.rows.find(r=>r.b.item.toLowerCase().includes(key))}));
let focusIndex=0;
function pantrySlide(index){
 focusIndex=(index+4)%4;
 const cards=[],dots=[];
 pantry.forEach(({name,key,row},i)=>{
  const card=el('button',{class:'pack pos'+((i-focusIndex+4)%4),'aria-label':'View '+name+' example details',onclick:()=>{
   if(!allowSample())return;
   run(SAMPLE_OLD,SAMPLE_NEW,true,false);
   const item=state.result.rows.find(x=>x.b.item===row.b.item);
   showEvidence(item);
  }},el('span',{class:'packtitle'},name,el('span',{},'↗')),el('span',{class:'art '+key}),el('span',{class:'price'},unitMoney(row.unitB)+' / '+row.displayUnit),el('span',{class:'trend '+row.direction},row.direction==='same'?'Unchanged':('↑ '+row.pct.toFixed(2)+'%')));
  cards.push(card);
  dots.push(el('button',{'aria-label':'Show '+name,'aria-pressed':String(i===focusIndex),onclick:()=>pantrySlide(i)}));
 });
 if(!$('products').children.length){
   $('products').replaceChildren(...cards);$('dots').replaceChildren(...dots);
 }else{
   Array.from($('products').children).forEach((node,i)=>{
    node.className='pack pos'+((i-focusIndex+4)%4);
    $('dots').children[i].setAttribute('aria-pressed',String(i===focusIndex));
   });
   enter($('caption'),0,6);
 }
 $('caption').textContent='Example · '+pantry[focusIndex].detail;
}
$('backward').onclick=()=>pantrySlide(focusIndex-1);
$('forward').onclick=()=>pantrySlide(focusIndex+1);
pantrySlide(0);
$('slider').oninput=()=>{$('reverse').value=$('slider').value;scenario()};


// Motion is presentation-only. Values and decisions update immediately.
const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const moving=()=>!!reduce&&!document.documentElement.classList.contains('still');
const easing='cubic-bezier(.2,.75,.2,1)';
function enter(node,delay=0,offset=14){
 if(!moving()||!node?.animate)return;
 node.animate([{opacity:0,translate:'0 '+offset+'px'},{opacity:1,translate:'0 0'}],{duration:145,easing,delay:Math.min(delay,45),fill:'backwards'});
}
function animateGroup(selector){
 if(!moving())return;
 Array.from(document.querySelectorAll(selector)).slice(0,9).forEach((node,i)=>enter(node,i*36,9));
}
function showEvidence(row){
 stage("reviewPane");
 state.filter='all';
 document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.f==='all'));
 state.open.add(rowKey(row));renderTable();
 const target=document.querySelector('[data-key="'+rowKey(row)+'"]');
 target.focus({preventScroll:true});target.scrollIntoView({block:'center'});
 if(moving())target.animate([{backgroundColor:'#f2c69f'},{backgroundColor:'#fff4e9'}],{duration:1150,easing});
}
function toggleEvidence(button,row,status){
 const key=rowKey(row),box=button.parentElement;
 const start=box.getBoundingClientRect().height;
 box.getAnimations().forEach(a=>{if(a.id==='fold')a.cancel()});
 const expanding=!state.open.has(key);
 if(expanding)state.open.add(key);else state.open.delete(key);
 button.setAttribute('aria-expanded',String(expanding));
 let detail=box.querySelector('.detail');
 if(!detail){detail=buildDetail(row,status);box.append(detail)}
 detail.inert=!expanding;
 const end=expanding?box.offsetHeight:button.offsetHeight+2;
 const finish=()=>{if(!state.open.has(key))detail.remove()};
 if(!moving()){finish();return}
 const transition=box.animate([{height:start+'px'},{height:end+'px'}],{id:'fold',duration:240,easing});
 transition.onfinish=finish;
 if(expanding)enter(detail,20,5);
}
function wireMotion(){
 const root=document.documentElement,control=$('motion');
 let paused=reduce.matches;
 control.replaceChildren();
 function sync(){
  root.classList.toggle('still',paused);
  root.classList.toggle('optMotion',!paused&&reduce.matches);
  control.hidden=false;
  control.dataset.paused=String(paused);
  control.title=paused?'Play animation':'Pause animation';
  control.setAttribute('aria-label',control.title);
  if(!moving())document.getAnimations().forEach(a=>{if(a.effect?.getTiming().iterations!==Infinity)a.finish()});
 }
 control.onclick=()=>{paused=!paused;sync()};
 reduce.addEventListener('change',()=>{paused=reduce.matches;sync()});sync();
 const sections=document.querySelectorAll('#mode,.panel,#unmatched,#matches,footer,.landingBand');
 const view=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
    view.unobserve(e.target);
    if(e.target.matches('.landingBand')){
      if(moving())Array.from(e.target.querySelectorAll(e.target.id==='shelf'?'h2,#businessHub a':':scope > div')).forEach((part,i)=>part.animate([{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,delay:i*55,easing,fill:'backwards'}))
      continue
    }
    if(!e.target.closest("#workspace"))enter(e.target);
    if(e.target.id==='compare')animateGroup('.drop');
   }
 },{threshold:0});
 sections.forEach(n=>view.observe(n));
 const nav=[];
 let pending=false;
 function track(){
  pending=false;
  const progress=scrollY/Math.max(1,root.scrollHeight-innerHeight);
  $('reading').style.transform='scaleX('+Math.min(1,progress)+')';
  const current=nav.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<innerHeight*.36).pop()||nav[0];
  nav.forEach(a=>a.classList.toggle('active',a===current));
 }
 addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(track)}},{passive:true});
 addEventListener('resize',track);track();
 const splash=document.querySelector('.splash');
 new IntersectionObserver(([entry])=>splash.classList.toggle('away',!entry.isIntersecting)).observe(splash);
 let gesture;
 splash.addEventListener('touchstart',e=>{gesture=e.touches.length===1?e.touches[0]:null},{passive:true});
 splash.addEventListener('touchend',e=>{
  if(!gesture)return;
  const x=gesture.clientX-e.changedTouches[0].clientX,y=gesture.clientY-e.changedTouches[0].clientY;
  gesture=null;
  if(Math.abs(x)>50&&Math.abs(x)>2*Math.abs(y))pantrySlide(focusIndex+Math.sign(x));
 },{passive:true});
 splash.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();pantrySlide(focusIndex+(e.key==='ArrowRight'?1:-1));
  $('dots').children[focusIndex].focus({preventScroll:true});
 });
 document.addEventListener('toggle',e=>{
  if(e.target.matches('details[open]'))[...e.target.children].slice(1,10).forEach((n,i)=>enter(n,i*20,5));
 },true);
 const feedback=new MutationObserver(entries=>{
  for(const node of new Set(entries.map(m=>m.target))){
   if(node.id==='history'){animateGroup('#history article');continue}
   if(node.textContent.trim())enter(node,0,4);
  }
 });
 for(const id of ['msg','notice','errors','name-a','name-b','history','review'])feedback.observe($(id),{childList:true,attributes:true,attributeFilter:['hidden']});
 const bars=new IntersectionObserver(entries=>{
  if(!moving())return;
  for(const entry of entries)if(entry.isIntersecting)entry.target.querySelectorAll('i').forEach((bar,i)=>{
   if(bar.dataset.drawn)return;bar.dataset.drawn='1';
   bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:220,easing,delay:i*16,fill:'backwards'});
  });
 });
 bars.observe($('bars'));
 new MutationObserver(()=>{bars.unobserve($('bars'));bars.observe($('bars'))}).observe($('bars'),{childList:true});
}
if(reduce)wireMotion();

function clearQuote(){
 if(!globalThis.matchMedia)return;
 $('qForm').hidden=true;
 $('qEmpty').hidden=false;
 $('qItem').replaceChildren();
 resetQuoteFields();
}
function setOrderMode(){
 const active=$('orderMode').checked;
 $('orderFields').hidden=!active;
 $('qTerms').textContent=active?'I checked the product, variant, GST, minimums and separate delivery fees for both suppliers.':'Same product, variant, GST and delivery terms.';
 $('qVerify').checked=false;
 $('qOutput').hidden=true;
}
function resetQuoteFields(){
 $('orderMode').checked=false;
 $('tryOrder').hidden=true;
 for(const id of ['currentFee','currentMin','offerFee','offerMin'])$(id).value='';
 setOrderMode();
 for(const id of ['qCount','qSize','qPrice','qUnit','qUse']) $(id).value='';
 $('qVerify').checked=false;
 $('qOutput').hidden=true;
 $('qOutput').replaceChildren();
}
function selectedQuote(){
 return eligible().find(r=>rowKey(r)===$('qItem').value);
}
function selectQuote(){
 resetQuoteFields();
 const row=selectedQuote();
 if(!row)return;
 const b=row.b;
 $('tryOrder').hidden=!(state.sample&&/coffee/i.test(b.item));
 $('qBase').textContent=(state.sample?'Example · ':'')+'Current invoice · '+b.count+' × '+b.size+' '+b.unit+' for '+unitMoney(b.price)+' · '+unitMoney(row.unitB)+' / '+row.displayUnit+(state.sample?'':' · '+state.tax);
 $('qUse').value=state.usage[rowKey(row)]??'';
 $('qLabel').textContent='Weekly use ('+row.displayUnit+')';
 enter($('qBase'),0,4);
}
function syncQuotes(){
 if(!globalThis.matchMedia)return;
 const rows=eligible(),item=$('qItem'),old=item.value;
 if(!rows.length)return clearQuote();
 item.replaceChildren(...rows.map(r=>new Option(r.b.item,rowKey(r))));
 $('qForm').hidden=false;
 $('qEmpty').hidden=true;
 if(rows.some(r=>rowKey(r)===old)){item.value=old;return}
 if(state.sample)item.value=rowKey(rows.find(r=>/coffee/i.test(r.b.item))||rows[0]);
 selectQuote();
}
$('qItem').addEventListener('change',selectQuote);
$('orderMode').addEventListener('change',setOrderMode);
$('tryOrder').onclick=()=>{
 if(!state.sample||!selectedQuote()||!/coffee/i.test(selectedQuote().b.item))return;
 for(const [key,v] of Object.entries({qCount:'1',qSize:'1',qUnit:'kg',qPrice:'37',qUse:'10',currentFee:'0',currentMin:'0',offerFee:'45',offerMin:'0'}))$(key).value=v;
 $('orderMode').checked=true;setOrderMode();$('qPrice').focus();
};
function showOrder(row,offer,out){
 const terms={confirmed:$('qVerify').checked};
 for(const k of ['currentFee','currentMin','offerFee','offerMin'])terms[k]=$(k).value;
 const result=orderCheck(row,offer,terms);
 out.hidden=false;
 if(result.error){out.textContent=result.error;return}
 trackOnce('quote');
 const {current,quote,difference,limit}=result;
 const cash=c=>money(c/100);
 const line=text=>el('div',{text});
 const card=(title,p,pack)=>el('section',{},el('b',{text:title}),line(pack.count+' × '+pack.size+' '+pack.unit+' per pack'),
 line(p.packs+' packs × '+unitMoney(+pack.price)+' = '+cash(p.goods)),
 line('Delivery '+cash(p.fee)+' · Minimum '+cash(p.minimum)),
 line('Left over '+Number(p.extra.toFixed(9))+' '+row.displayUnit),
 el('b',{text:p.gap?'Below minimum by '+cash(p.gap):'Delivered '+cash(p.total)}));
 const title=difference===null?'Minimum spend not met':difference===0?'Same cash outlay':cash(Math.abs(difference))+(difference>0?' more':' less')+' upfront with the quote';
 const rate=checkQuote(row,offer).rate;
 const action=difference===null?'Ask for a minimum waiver or check a combined order. No extra purchases assumed.':
 limit===null?'No positive whole-cent pack price meets the minimum and matches the current bill. Ask about fees or order terms.':
 'To match or beat the current bill, pay at most '+cash(limit)+' per quoted pack with these terms. Check the minimum again after any discount.';
 const note=el('div',{},el('strong',{text:title}),line((state.sample?'Synthetic example · ':'')+row.b.item+' · Current row '+row.b.row+' · '+offer.usage+' '+row.displayUnit+' needed · AUD · '+(row.b.basis||state.tax||'matching GST')),
 line('Before delivery, '+unitMoney(row.unitB)+' current vs '+unitMoney(rate)+' quoted per '+row.displayUnit+'.'),
 el('div',{class:'billGrid'},card('Current supplier',current,row.b),card('New quote',quote,offer)),
 line(action),el('small',{text:'One order only. Extra stock may carry over. This is an estimate and stays separate from invoice totals.'}));
 const save=el('button',{type:'button',class:'btn',text:'Download order check',onclick:()=>{
 const url=URL.createObjectURL(new Blob([note.innerText,'\n\n',reportMark],{type:'text/plain;charset=utf-8'}));
 el('a',{href:url,download:'order-check.txt'}).click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }});
 out.replaceChildren(note,save);enter(out,0,7);
}
$('qForm').addEventListener('input',e=>{
 $('qOutput').hidden=true;
 if(e.target.id!=='qVerify')$('qVerify').checked=false;
});
$('qForm').addEventListener('submit',e=>{
 e.preventDefault();
 if($('results').hidden)return clearQuote();
 const row=selectedQuote(), out=$('qOutput');
 const offer={price:$('qPrice').value,count:$('qCount').value,size:$('qSize').value,unit:$('qUnit').value,usage:$('qUse').value,verified:$('qVerify').checked};
 if($('orderMode').checked)return showOrder(row,offer,out);
 const q=checkQuote(row,offer);
 out.hidden=false;
 if(q.error)out.textContent=q.error;
 else {
  trackOnce('quote');const delta=v=>Math.abs(v)<0.005?'No change to the cent':money(Math.abs(v))+(v<0?' lower':' higher');
  out.replaceChildren(el('strong',{text:delta(q.weekly)+' per week'}),
    el('div',{text:delta(q.annual)+' over 52 weeks at this usage.'}),
    el('div',{text:'Quote '+unitMoney(q.rate)+' / '+row.displayUnit+' · Break-even pack price ≈ '+unitMoney(q.threshold)}),
    el('small',{text:'Estimate only. Assumes constant prices and usage. Excluded from invoice totals and reports.'}));
 }
 enter(out,0,7);
});

function stage(name){visit(name)}
function showPane(name){
 if(name!=="insights")setUsageEditor(false);
 for(const n of document.querySelectorAll('.pane'))n.hidden=n.id!==name;
 for(const b of document.querySelectorAll('.jump button'))b.setAttribute('aria-pressed',String(b.dataset.pane===name));

}
function addIngredient(){
 const rowBox=el('div',{class:'ingredient fields'});
 const select=el('select',{'aria-label':'Confirmed ingredient'});
 select.add(new Option('Select ingredient',''));
 for(const r of eligible())select.add(new Option(r.b.item,rowKey(r)));
 const qty=el('input',{inputmode:'decimal','aria-label':'Amount per serving'});
 const unit=el('span',{text:'Amount'});
 select.onchange=()=>{
   const r=eligible().find(x=>rowKey(x)===select.value);
   unit.textContent=({kg:'Grams',L:'Millilitres',each:'Items'})[r?.displayUnit]||'Amount';
   qty.value='';$('recipe').textContent='';
 };
 rowBox.append(el('label',{},'Product',select),el('label',{},unit,qty),el('button',{class:'btn ghost',text:'Remove',onclick:()=>{rowBox.remove();$('recipe').textContent=''}}));
 $('ingredients').append(rowBox);
}
function setupOffer(items){
 const pick=$('offerPick'), price=$('replyPrice'),use=$('replyUse'),verify=$('termsMatch'),result=$('replyResult');
 $('reply').hidden=!items.length;
 $('reply').open=false;
 pick.replaceChildren(...items.map(r=>new Option(r.b.item,rowKey(r))));
 const current=()=>items.find(r=>rowKey(r)===pick.value);
 function clear(){result.replaceChildren();verify.checked=false}
 pick.onchange=()=>{
   clear();price.value='';
   const r=current();if(!r)return;
   use.value=state.usage[rowKey(r)]??'';
   $('useLabel').textContent='Weekly use ('+r.displayUnit+')';
   $('packNote').textContent='Current pack · '+r.b.count+' × '+r.b.size+' '+r.b.unit+' for '+unitMoney(r.b.price);
 };
 pick.onchange();
 price.oninput=use.oninput=clear;
 verify.onchange=()=>result.replaceChildren();
 $('replyForm').onsubmit=e=>{
   e.preventDefault();const r=current();
   try{
     const v=offerCheck(r,state.decisions,price.value,use.value,verify.checked);
     const diff=x=>Math.abs(x)<0.005?'Within 1¢':money(Math.abs(x))+(x>0?' more':' less');
     result.replaceChildren(el('strong',{text:unitMoney(v.rate)+' / '+r.displayUnit+' · Target '+unitMoney(v.target)+' per pack'}),
       el('p',{text:'Against today’s rate · '+diff(v.now)+' per year'}),
       el('p',{text:'Against the earlier rate · '+diff(v.old)+' per year'}),
       el('small',{text:'Estimate at 52 weeks of constant use. Excludes delivery and whole-pack rounding.'}),
       el('button',{type:'button',class:'btn ghost',text:'Review counteroffer',onclick:()=>{
        $('focusItem').value=rowKey(r);$('focusItem').onchange();$('compose').open=true;$('draft').focus();
       }}));
   }catch(err){result.textContent=err.message}
 };
}
let scanLib,scanning=false;
async function scanImage(image){
 if(!scanLib)scanLib=new Promise((resolve,reject)=>{
   const tag=el('script',{src:'/ocr/tesseract.min.js'});tag.onload=resolve;tag.onerror=reject;document.head.append(tag);
 });
 await scanLib;
 const base=location.origin+'/ocr/';
 const worker=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),cacheMethod:'none',workerBlobURL:false});
 try{return (await worker.recognize(image)).data.text}finally{await worker.terminate()}
}
function photoPanel(k,box){
 const panel=el('details',{class:'scan'}),file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp','aria-label':'Invoice photo '+(k==='a'?'previous':'current')});
 const note=el('p',{role:'status'}),preview=el('img',{alt:'Selected invoice',hidden:''}),lines=el('div',{class:'readLines'});
 const check=el('input',{type:'checkbox',id:k+'_checked'}),label=el('label',{hidden:''},check,' I checked all fields against this photo, including price basis and GST.');
 const remove=el('button',{type:'button',class:'btn ghost',text:'Remove photo',hidden:''});
 let seq=0,url;
 function clear(){
   seq++;if(url)URL.revokeObjectURL(url);
   preview.removeAttribute('src');preview.hidden=remove.hidden=label.hidden=true;check.checked=false;
   lines.replaceChildren();note.textContent='';panel.dataset.line='';
   if(panel.dataset.filled)for(const key of ['item','pack_count','pack_size','unit','price','extra'])$(k+'_'+key).value='';
   panel.dataset.filled='';file.value='';file.dispatchEvent(new Event('input',{bubbles:true}));
 }
 remove.onclick=clear;
 panel.id=k+'_scan';
 panel.append(el('summary',{text:'Scan invoice photo'}),el('p',{text:'Choose a clear JPEG, PNG or WebP up to 10 MB. English text recognition runs on this device. Check every field.'}),file,preview,remove,note,lines,label);
 box.append(panel);
 file.onchange=async()=>{
   const img=file.files[0];if(!img)return;clear();
   if(!['image/jpeg','image/png','image/webp'].includes(img.type)||img.size>10000000){note.textContent='Choose a supported photo up to 10 MB.';return}
   const id=seq;preview.src=url=URL.createObjectURL(img);
   try{
     await preview.decode();if(id!==seq)return;
     preview.hidden=remove.hidden=label.hidden=false;
     if(scanning){note.textContent='Another scan is running. Enter this line by hand or select the photo again later.';return}
     scanning=true;note.textContent='Reading photo on your device…';
     let text;
     try{
       const scale=Math.min(1,2200/Math.max(preview.naturalWidth,preview.naturalHeight));
       const canvas=document.createElement('canvas');canvas.width=preview.naturalWidth*scale;canvas.height=preview.naturalHeight*scale;
       canvas.getContext('2d').drawImage(preview,0,0,canvas.width,canvas.height);
       text=await scanImage(canvas);
     }finally{scanning=false}
     if(id!==seq)return;
     let found=0;
     for(const line of text.split('\n').filter(x=>x.trim()).slice(0,100)){
       const fields=photoLine(line);
       if(!fields){lines.append(el('p',{text:line}));continue}
       found++;
       lines.append(el('button',{type:'button',class:'btn ghost',text:'Use line · '+line,onclick:()=>{
         if($('basis').value!=='pack_price'){note.textContent='Only use this suggestion for whole-pack prices. Otherwise enter the fields manually.';return}
         for(const [key,v] of Object.entries(fields))$(k+'_'+key).value=v;
         $(k+'_ordered').value='';panel.dataset.filled='yes';panel.dataset.line=line;check.checked=false;
         file.dispatchEvent(new Event('input',{bubbles:true}));note.textContent='Verify the suggested values below before checking the box.';
       }}));
     }
     note.textContent=found?'Select a whole-pack line or enter the values yourself.':'No clear pack line. Check the photo and type the values below.';
   }catch{if(id===seq){if(preview.hidden)clear();note.textContent='Scan unavailable. Enter the values manually.';scanLib=null}}
 };
}

function refreshTools(){
 initDesk();
 const picks=eligible().filter(r=>r.direction==='up');
 const select=$('focusItem');
 const old=select.value;
 const valid=new Set(picks.map(rowKey));
 for(const k of state.notes.keys())if(!valid.has(k))state.notes.delete(k);
 const group='group:'+JSON.stringify([...valid]);
 select.replaceChildren(new Option('All confirmed rises ('+picks.length+')',''),...picks.map(r=>new Option(r.b.item,rowKey(r))));
 select.value=valid.has(old)?old:'';
 const field=$('draft');
 const key=()=>select.value||group;
 select.onchange=()=>{
   const item=picks.find(r=>rowKey(r)===select.value);
   field.value=state.notes.get(key())??(item?focusDraft(item,state.decisions):supplierDraft(picks,state.decisions));
 };
 field.oninput=()=>state.notes.set(key(),field.value);
 select.onchange();
 $('compose').open=$('downloads').open=false;
 $('compose').hidden=!picks.length;
 drawPrices();
 $('ingredients').replaceChildren();$('recipe').textContent='';
 if(eligible().length)addIngredient();
 else $('recipe').textContent='Confirm a product in Review first.';
}
function drawPrices(editing=false){
 const items=rankedRises(state.result.rows,state.decisions,state.usage,state.byCost);
 const measured=items.filter(r=>weeklyImpact(r,state.usage)!==null).length;
 $('sortCosts').hidden=!items.length;
 $('byCost').setAttribute('aria-pressed',String(state.byCost));
 $('byRise').setAttribute('aria-pressed',String(!state.byCost));
 $('byCost').onclick=()=>{state.byCost=true;drawPrices()};
 $('byRise').onclick=()=>{state.byCost=false;drawPrices()};
 $('targetHint').textContent=(state.byCost?'Weekly estimates for '+measured+' of '+items.length+' rises. ':'Largest percentage first. ')+'Targets match the previous rate per current pack.';
 
 const form=$('missingForm'),add=$('addMissing'),fields=$('missingFields');
 const missing=items.filter(r=>weeklyImpact(r,state.usage)===null);
 if(!state.byCost&&items.length)$('targetHint').textContent+=' Weekly estimates for '+measured+' of '+items.length+' rises.';
 if(!editing){
   form.hidden=true;fields.replaceChildren();
   add.hidden=!missing.length;add.setAttribute('aria-expanded','false');
   add.onclick=()=>{
     fields.replaceChildren(...missing.map(r=>{
       const input=usageInput(r,true);
       const result=el('span',{'role':'status',class:'usageResult'});
       input.addEventListener('input',()=>{
         drawPrices(true);
         const weekly=weeklyImpact(r,state.usage);
         result.textContent=weekly===null?'':'Estimated increase · '+money(weekly)+' per week';
         if($('offerPick').value===rowKey(r)){
           $('replyUse').value=state.usage[rowKey(r)]??'';
           $('termsMatch').checked=false;$('replyResult').replaceChildren();
         }
       });
       return el('label',{},r.b.item+' · '+r.displayUnit+' per week',el('small'),input,result);
     }));
     form.hidden=false;add.hidden=true;add.setAttribute('aria-expanded','true');
     fields.querySelector('input')?.focus();
   };
   form.onsubmit=e=>{
     e.preventDefault();drawPrices();
     $('targetHint').tabIndex=-1;$('targetHint').focus();
   };
 }
 const more=$('morePrices'),box=$('targets');
 box.replaceChildren();

 $('targetHint').hidden=!items.length;
 more.hidden=items.length<=3;
 if(!items.length){
   box.append(el('p',{text:'No confirmed price increases.'}),el('a',{href:'#reviewPane',text:'Review matches'}));
 }else{
   const rows=el('tbody',{id:'targetRows'});
   const header=el('tr',{},...['Product','Now','Target'].map(text=>el('th',{scope:'col',text})));
   box.append(el('table',{'aria-label':'Prices per current pack'},el('thead',{},header),rows));
   const draw=expanded=>{
     rows.replaceChildren(...items.slice(0,expanded?items.length:3).map(r=>
       el('tr',{},el('th',{scope:'row'},el('button',{class:'inspectRise',onclick:()=>showEvidence(r),'aria-label':'Review '+r.b.item+' and weekly use'},r.b.item),
       el('small',{text:state.byCost?(weeklyImpact(r,state.usage)===null?'Add weekly use':'+'+money(weeklyImpact(r,state.usage))+'/wk'):pctText(r.pct)})),
       el('td',{text:unitMoney(r.b.price)}),el('td',{text:unitMoney(r.a.price*r.baseQtyB/r.baseQtyA)}))));
     more.textContent=expanded?'Show top 3':'Show all '+items.length+' targets';
     more.setAttribute('aria-expanded',String(expanded));
   };
   draw(false);
   more.onclick=()=>draw(more.getAttribute('aria-expanded')!=='true');
 }
}
function releaseUI(){
 $('wasteOn').onchange=()=>{$('wasteBox').hidden=!$('wasteOn').checked;$('recipe').textContent=''};
 
 if(!local){
   $('fillDemo').click();
   $('slot').onchange=()=>$('fillDemo').click();
   if(hosted)fetch('/api/status').then(r=>r.json()).then(config=>{
     $('providerState').textContent=config.live?'Nebius available · '+config.model:'Sample mode · Nebius key missing';
     if(config.live){
       $('liveControls').hidden=false;
       $('providerInfo').textContent='Only the selected synthetic row is sent. Limit of four paid attempts per UTC day. Review sample row runs offline.';
     }
   }).catch(()=>{});
 }
 $('linkPair').onclick=()=>{
   const result=state.result,a=result.A.lines.find(l=>l.id===$('linkOld').value),b=result.B.lines.find(l=>l.id===$('linkNew').value);
   if(!a||!b){$('linkStatus').textContent='Select both rows.';return}
   const pair=compareMatch({a,b,status:'needs_check',score:0});
   if(!pair.reliable){$('linkStatus').textContent=pair.reason;return}
   result.rows=result.rows.filter(r=>{
      if(r.a!==a&&r.b!==b)return true;
      delete state.decisions[rowKey(r)];delete state.usage[rowKey(r)];return false;
   });
   result.rows.push(pair);
   result.onlyA=result.A.lines.filter(l=>!result.rows.some(r=>r.a===l));
   result.onlyB=result.B.lines.filter(l=>!result.rows.some(r=>r.b===l));
   $('linkStatus').textContent='Paired for review.';render();showEvidence(pair);
 };

 for(const b of document.querySelectorAll('[data-pane]'))b.onclick=()=>{stage(b.dataset.pane)};
 $('more').onclick=()=>{if(eligible().length){addIngredient();$('recipe').textContent=''}};
 $('simulate').addEventListener('input',e=>{if(e.target.closest('#ingredients')||['sale','other','serves','waste','wasteOn','dishTarget','dishName'].includes(e.target.id))$('recipe').textContent=''});
 $('calculate').onclick=()=>{
   const ingredients=Array.from(document.querySelectorAll('.ingredient'),n=>({row:eligible().find(x=>rowKey(x)===n.querySelector('select').value),qty:n.querySelector('input').value}));
   const x=recipeCost(ingredients,$('sale').value,$('other').value,$('serves').value,$('wasteOn').checked?$('waste').value:null);
   if($('wasteOn').checked&&!/^\d{1,2}(?:\.\d{1,6})?$/.test($('waste').value)){$('recipe').textContent='Enter waste from 0% to below 100%.';return}
   $('recipe').textContent=x?'Cost per serving '+money(x.before)+' → '+money(x.after)+' · Contribution '+money(x.contribution)+' · Estimated cost change '+money(x.weekly)+'/week or '+money(x.annual)+'/year · Menu price to maintain previous contribution '+money(x.target):'Choose distinct confirmed ingredients and enter positive amounts, menu price and whole weekly servings. Include other costs or enter 0.';
   if(x){
     trackOnce('recipe');
     if($('dishTarget').value){
       try{const d=dishMargin(x,$('sale').value,$('serves').value,$('dishTarget').value);
         const report=$('recipe');
         report.textContent+=' · Weekly contribution '+money(d.weekly);
         report.prepend(el('div',{class:'marginGap'},deskText(marginLabel(d,$('dishTarget').value),'span'),deskText('Minimum price per serving '+money(d.floor),'strong')));
       }catch(e){$('recipe').textContent=e.message}
     }
   }enter($('recipe'));
 };
 function reset(){
   $('results').hidden=true;clearQuote();$('errors').hidden=true;
   for(const id of ['sale','other','serves'])$(id).value='';
 }

 for(const id of ['upload','manual'])$(id+'Mode').onclick=()=>{
   visit(id==='manual'?'manual':'compare');

 };
 const cols=['item','pack_size','unit','pack_count','price','extra'];
 for(const k of ['a','b']){
   const box=el('fieldset',{},el('legend',{text:k==='a'?'Previous invoice':'Current invoice'}));
   const grid=el('div',{class:'fields'});
   for(const [i,key] of cols.entries()){
     const field=el('input',{id:k+'_'+key,inputmode:[1,3,4].includes(i)?'decimal':'text',maxlength:100});
     grid.append(el('label',{},el('span',{id:k+'_'+key+'Label',text:['Product & variant','Size per unit','Unit (kg, g, L, mL, each, dozen)','Units per pack','Price (AUD)',''][i]}),field));
   }
   grid.append(el('label',{},'Packs bought (optional)',el('input',{id:k+'_ordered',inputmode:'numeric',maxlength:6})))
   photoPanel(k,box);box.append(grid);$('pair').append(box);
 }
 $('manual').addEventListener('input',reset);
 $('basis').onchange=()=>{
   for(const k of ['a','b']){
     $(k+'_extraLabel').textContent=$('basis').value==='line_total'?'Packs ordered':'Rate unit (e.g. kg)';
     $(k+'_extra').parentElement.hidden=$('basis').value==='pack_price';
     $(k+'_ordered').parentElement.hidden=$('basis').value==='line_total'
     $(k+'_ordered').value=$(k+'_price').value=$(k+'_extra').value='';
   }
 };
 $('basis').onchange();
 $('manual').addEventListener('input',e=>{
   if(e.target.type==='checkbox')return;
   for(const k of ['a','b'])if(!e.target.id.startsWith((k==='a'?'b':'a')+'_'))$(k+'_checked').checked=false;
 });
 $('runManual').onclick=()=>{
   for(const k of ['a','b']){
     const check=$(k+'_checked');
     if(!check.parentElement.hidden&&!check.checked){$(k+'_scan').open=true;check.focus();$('errors').hidden=false;$('errors').textContent='Verify each photo before continuing.';return}
   }
   const kind=$('basis').value;
   const n=kind==='pack_price'?5:6;
   const csv=k=>{
    const header=['item','pack_size','unit','pack_count',kind,kind==='line_total'?'packs_ordered':'price_unit'].slice(0,n)
    const fields=cols.slice(0,n)
    if(kind!=='line_total'){header.push('packs_ordered');fields.push('ordered')}
    return header.join(',')+'\n'+fields.map(c=>'"'+$(k+'_'+c).value.replaceAll('"','""')+'"').join(',');
   }
   run(csv('a'),csv('b'),false,true,$('manualTax').value);
   if(!$('errors').hidden)$('errors').scrollIntoView({block:'center'});
 };
 $('print').onclick=()=>{
   const p=$('paper');
   p.replaceChildren(el('h1',{text:reportMark}),el('p',{text:(state.sample?'Synthetic example · ':'')+'AUD · '+$('estimate').textContent+' · '+$('weeklyTotal').textContent+' · '+$('annual').textContent}));
   for(const r of state.result.rows){
     const w=weeklyImpact(r,state.usage);
     p.append(el('section',{},el('h3',{text:r.b.item}),el('p',{text:isCounted(r,state.decisions)?unitMoney(r.unitA)+' → '+unitMoney(r.unitB)+' / '+r.displayUnit+' · '+pctText(r.pct)+(w===null?' · Usage unknown':' · '+state.usage[rowKey(r)]+' '+r.displayUnit+'/week · '+money(w)+'/week'):'Excluded · '+(r.reason||statusOf(r))}),el('small',{text:'Old '+r.a.row+' · '+r.a.raw+' | New '+r.b.row+' · '+r.b.raw})));
   }
   for(const l of [...state.result.onlyA,...state.result.onlyB])p.append(el('p',{text:'Unmatched '+l.id+' · '+l.raw}));
   window.print();
 };
}
if(globalThis.matchMedia)releaseUI();

const countedEvents=new Set();
let totals={},remoteReady=false,startedAt=null,finishedAt=null,completed=false;
function showTotals(){
 let replies=0,correct=0,independent=0,fast=0;
 const blockers=[0,0,0,0];
 for(const [key,n] of Object.entries(totals)){
   if(!key.startsWith('answer:'))continue;
   const [,answer,help,hard,period]=key.split(':');
   replies+=n;if(answer==='1')correct+=n;if(help==='0')independent+=n;
   blockers[Number(hard)]+=n;if(period==='0')fast+=n;
 }
 const metrics={'Page loads':totals.visit||0,'Examples':totals.example||0,'Confirmations':totals.review||0,'CSV exports':totals.report||0,'Quotes':totals.quote||0,'Recipes':totals.recipe||0,'Responses':replies,'Correct answers':correct,'Found unaided':independent,'Under 30s':fast,'Review difficult':blockers[0],'Costs difficult':blockers[1],'Actions difficult':blockers[2],'No difficulty':blockers[3]};
 $('scores').replaceChildren(...Object.entries(metrics).slice(0,8).map(([k,n])=>el('div',{},el('strong',{text:String(n)}),el('small',{text:k}))));
 $('findings').textContent=replies?correct+' of '+replies+' answered correctly · '+independent+' found the draft unaided · '+fast+' answered within 30 seconds. Difficulty by step — Review '+blockers[0]+', costs '+blockers[1]+', actions '+blockers[2]+', none '+blockers[3]+'.':'No responses recorded. A page load does not establish a user test.';
 $('countNote').textContent=(remoteReady?'Demo totals. ':'This tab only. ')+'Each action counts once per page load. Includes internal checks and repeat visits. Separate from the competition counter.';
 return metrics;
}
async function recordEvent(kind){
 if(!hosted){if(kind)totals[kind]=(totals[kind]||0)+1;showTotals();return}
 const response=await fetch('/api/review',kind?{method:'POST',headers:{'X-Review':'1'},body:kind}:{cache:'no-store'});
 if(!response.ok)throw Error();
 const data=await response.json();
 for(const [k,v] of Object.entries(data.counts))totals[k]=Math.max(v,totals[k]||0);
 remoteReady=true;showTotals();
}
function trackOnce(k){
 if(countedEvents.has(k))return;
 countedEvents.add(k);recordEvent(k).catch(()=>{$('countNote').textContent='Review service unavailable. Invoice tools still work.'});
}
function setupReview(){
 showTotals();trackOnce('visit');
 $('getStats').onclick=()=>recordEvent().catch(()=>{$('countNote').textContent='Unable to refresh totals.'});
 $('downloadStats').onclick=()=>{
   const text=['Scope,Metric,Count,Report',...Object.entries(showTotals()).map(([k,v])=>(remoteReady?'Demo':'Tab')+','+k+','+v+','+reportMark)].join('\n');
   const url=URL.createObjectURL(new Blob([text],{type:'text/csv'}));
   el('a',{href:url,download:'review-totals.csv'}).click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 };
 $('taskStart').onclick=()=>{
   if(completed)return;
   if(!allowSample()){ $('safeExample').querySelector('a').href='./#study'; $('safeExample').querySelector('a').textContent='Open challenge in a new tab ↗'; return }
   startedAt=performance.now();finishedAt=null;
   $('feedback').reset();$('feedback').hidden=$('taskLink').hidden=$('taskLine').hidden=false;
   $('taskStart').hidden=true; $('btn-sample').click();
 };
 $('answer').onchange=()=>{if($('answer').value&&!finishedAt)finishedAt=performance.now()};
 $('feedback').onsubmit=async e=>{
   e.preventDefault();
   if(completed||startedAt===null||!$('agree').checked||$('sendReview').disabled||!$('feedback').checkValidity())return;
   const seconds=((finishedAt??performance.now())-startedAt)/1000;
   const event=['answer',$('answer').value,$('help').value,$('friction').value,seconds<30?0:seconds<60?1:2].join(':');
   $('sendReview').disabled=true;
   try{
     await recordEvent(event);completed=true;
     $('feedback').hidden=$('taskLink').hidden=$('taskLine').hidden=true;
     $('feedbackStatus').textContent='Response recorded'+(remoteReady?' in aggregate.':' for this tab only.')+' The estimate is A$1,964.44 a year at 10 kg per week. The supplier draft is in Actions.';
   }catch{$('feedbackStatus').textContent='Could not confirm submission. Check the totals before retrying.';$('sendReview').disabled=false}
 };
}
if(globalThis.matchMedia)setupReview();

// Buying tools use confirmed matches only. No browser persistence or network requests.
const deskText=(s,tag='p')=>el(tag,{text:s});
const deskBtn=(label,onclick)=>el('button',{type:'button',class:'btn ghost',text:label,onclick});
const cashCents=n=>money(n/100);
function deskDownload(name,text){
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 el('a',{href:url,download:name}).click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function marginLabel(d,target){
 const gap=Math.abs(+target-d.margin);
 const diff=gap>0.000000001&&gap<0.005?'<0.01':gap.toFixed(2);
 return d.margin.toFixed(2)+'% margin · '+target+'% target · '+(d.below?'Below target by '+diff+' percentage points':'Meets target');
}
function mapFile(k,text){
 const rows=parseCSV(text),host=$('map'+k);
 if(!rows.length||rows[0].length>60){host.textContent='Check CSV format. The mapper supports up to 60 columns.';return}
 const names=rows[0],roles=suggestRoles(names);
 if(names.some(n=>n.length>150)){host.textContent='Shorten column names to 150 characters before mapping.';return}
 const grid=el('div',{class:'deskGrid'}),msg=el('p',{role:'status'});
 const controls=names.map((n,i)=>{
   const select=el('select');
   select.add(new Option('Ignore column',''));
   for(const f of csvRoles)select.add(new Option(f.replaceAll('_',' '),f,false,f===roles[i]));
   grid.append(el('label',{},(i+1)+'. '+n,select,deskText('Sample · '+rows.slice(1,4).map(r=>(r[i]||'blank').slice(0,60)).join(' / '),'small')));
   return select;
 });
 function invalidate(){
   state.texts[k]=null;evidence[k]=[];$('btn-compare').disabled=true;
   $('results').hidden=true;clearQuote();msg.textContent='Review these suggestions and apply the mapping.';
 }
 const missing=el('div',{class:'missingPacks'}),manualCounts=new Map();
 function counts(){
   manualCounts.clear();missing.replaceChildren();
   if(rows.length>301)return;
   const fields=controls.map(c=>c.value),col=fields.indexOf('pack_count'),item=fields.indexOf('item');
   if(item<0)return;
   rows.slice(1).forEach((r,i)=>{
     if(col>=0&&r[col]?.trim())return;
     if(!manualCounts.size)missing.append(deskText('How many units are in each pack? Check the invoice. Enter 1 only for a single unit.'));
     const input=el('input',{inputmode:'numeric',maxlength:'9',placeholder:'Units per pack'});
     manualCounts.set(i,input);
     missing.append(el('label',{},'Row '+(i+2)+' · '+r[item],input));
   });
 }
 missing.oninput=invalidate;
 grid.onchange=()=>{invalidate();counts();refreshMapping()};counts();
 invalidate();
 const apply=deskBtn('Apply mapping',()=>{
   invalidate();
   try{
     const fields=controls.map(c=>c.value);
     let mapped=translateCSV(rows,fields);
     if(manualCounts.size){
       const col=fields.indexOf('pack_count');
       const header=mapped.split('\n')[0]+(col<0?',pack_count':'');
       mapped=[header,...rows.slice(1).map((r,i)=>{
         const input=manualCounts.get(i);if(!input)return r.source;
         if(!/^[1-9]\d{0,8}$/.test(input.value)){input.focus();throw Error('Check units per pack for row '+(i+2)+'.');}
         if(col<0)return r.source+','+input.value;
         return r.map((v,j)=>j===col?input.value:'"'+v.replaceAll('"','""')+'"').join(',');
       })].join('\n');
     }
     state.texts[k]=mapped;
     const trace=names.map((name,i)=>name+' → '+(fields[i]||'ignored')).join(' · ');
     evidence[k]=rows.slice(1).map((r,i)=>trace+(manualCounts.has(i)?' | Original: '+r.source+' | Units per pack entered: '+manualCounts.get(i).value:''));
     $('btn-compare').disabled=!(state.texts.a&&state.texts.b);
     msg.textContent='Mapping applied. Check GST before comparing.';refreshMapping();
   }catch(e){msg.textContent=e.message}
 });
 const details=el('details',{},deskText((k==='a'?'Previous':'Current')+' CSV · Preview and confirm columns','summary'),
 deskText('Preview up to three rows on this device. Confirm each column before comparing. A pack price covers the whole pack. A unit price needs a price unit. A line total needs packs ordered. Only ignore unrelated columns.'),grid,missing,apply,msg);
 details.open=true;host.replaceChildren(details);
 columnMaps[k]={names,controls,missing:manualCounts,apply};refreshMapping();
}
const checks=new Map(),menu=new Map();
const getRow=id=>eligible().find(r=>rowKey(r)===id);
const rowLabel=r=>r.b.item+' · Row '+r.b.row+' · '+r.b.count+' × '+r.b.size+' '+r.b.unit+' at '+unitMoney(r.b.price);
function itemOptions(control){
 control.replaceChildren(new Option('Choose a product',''),...eligible().map(r=>new Option(r.b.item,rowKey(r))));
}
function invalidateDesk(which){
 $(which+'Result').hidden=true;$(which+'Result').replaceChildren();$(which+'OK').checked=false;
}
function addBasketLine(row=null,demo={}){
 if($('basketRows').children.length>=10)return;
 const box=el('fieldset',{class:'basketLine'}),select=el('select',{name:'product'}),source=el('p'),grid=el('div',{class:'deskGrid'});
 itemOptions(select);if(row)select.value=rowKey(row);
 function setup(){
   invalidateDesk('basket');
   const r=getRow(select.value);grid.replaceChildren();source.textContent=r?rowLabel(r):'';
   if(!r)return;
   for(const [key,title] of [['demand','Demand ('+r.displayUnit+')'],['stock','On hand ('+r.displayUnit+')'],['expiry','Usable through'],['count','Units per quoted pack'],['size','Size per unit'],['unit','Quoted measure'],['price','Quoted pack (AUD)']]){
     const input=key==='unit'?el('select',{name:key}):el('input',{name:key,type:key==='expiry'?'date':'text',inputmode:key==='count'?'numeric':'decimal'});
     if(key==='unit')for(const u of ['','kg','g','L','mL','each','dozen'])input.add(new Option(u||'Choose unit',u));
     if(r===row&&demo[key]!==undefined)input.value=demo[key];
     grid.append(el('label',{},title,input));
   }
 }
 select.onchange=setup;
 box.append(el('label',{},'Invoice product',select),source,grid,deskBtn('Remove product',()=>{box.remove();invalidateDesk('basket');$('addBasket').disabled=false}));
 $('basketRows').append(box);setup();$('addBasket').disabled=$('basketRows').children.length>=10;
}
function calculateBasket(){
 const terms={verified:$('basketOK').checked};
 for(const id of ['f0','m0','f1','m1','through'])terms[id]=$(id).value;
 const lines=Array.from($('basketRows').children,box=>{
   const val=k=>box.querySelector('[name='+k+']')?.value;
   return {row:getRow(val('product')),demand:val('demand'),stock:val('stock'),expiry:val('expiry'),offer:{price:val('price'),size:val('size'),unit:val('unit'),count:val('count')}};
 });
 const result=basketPlan(lines,terms),out=$('basketResult');
 const {best,current,alternative}=result;
 const panel=el('div',{},deskText(best?'Lowest eligible bill · '+cashCents(best.total):'Neither supplier arrangement meets the minimums','h3'),
 deskText((state.sample?'Synthetic · ':'')+'AUD · GST '+state.tax+' · '+result.evaluated+' allocations checked · Last use '+(terms.through||'no opening stock')));
 function cost(r){return r.total===null?'Below minimum by '+cashCents(r.gap[0]+r.gap[1]):cashCents(r.total)}
 panel.append(deskText('Current only · '+cost(current)+'   |   Alternative only · '+cost(alternative)));
 if(best){
   for(const i of [0,1]){
     if(!best.goods[i])continue;
     panel.append(deskText((i?'Alternative':'Current')+' · Goods '+cashCents(best.goods[i])+' + delivery '+cashCents(best.delivery[i]),'b'));
     for(const p of best.items.filter(x=>x.supplier===i))panel.append(deskText(p.item+' · '+p.packs+' packs for '+cashCents(p.cost)+' · '+Number(p.extra.toFixed(9))+' '+p.unit+' extra'));
   }
   if(!best.items.length)panel.append(deskText('Usable stock covers this basket.'));
   if(current.total!==null&&current.total>best.total)panel.append(deskText('Estimated upfront difference from current only · '+cashCents(current.total-best.total)+' lower.'));
 }
 panel.append(deskText('Order assumptions','h4'),deskText('Current fee / minimum '+terms.f0+' / '+terms.m0+' · Alternative '+terms.f1+' / '+terms.m1));
 result.purchases.forEach((p,i)=>{
   const {row,offer}=lines[i];
   panel.append(deskText(rowLabel(row)+' · Demand '+p.demand+' '+p.unit+' · Stock '+p.stock+' '+p.unit+(+p.stock?' through '+p.expiry:'')+(p.excluded?' · '+p.excluded+' excluded due to date':'')+' · To buy '+p.net+' '+p.unit+(p.net?' · Quote '+offer.count+' × '+offer.size+' '+offer.unit+' at A$'+offer.price:'')));
 });
 panel.append(deskText('One order only. No extra purchases to meet minimums. Check shelf life of new stock before ordering.','small'));
 out.replaceChildren(panel,deskBtn('Download basket',()=>deskDownload('basket.txt',panel.innerText+'\n\n'+reportMark)));
}
const packKey=r=>[r.b.count,r.b.size,r.b.unit.toLowerCase()].join('|');
function previousChoices(){
 const select=$('priorCheck'),r=getRow($('auditItem').value);
 select.replaceChildren(new Option('New agreement check',''));
 if(!r)return;
 for(const [key,x] of checks)if(x.sample===state.sample&&x.gst===state.tax&&x.pack===packKey(r)&&x.product.toLowerCase()===r.b.item.toLowerCase())
   select.add(new Option(x.supplier+' · '+x.invoice+' · '+x.agreement+' · '+cashCents(x.agreed),key));
}
function auditSource(){
 previousChoices();
 const r=getRow($('auditItem').value);
 $('auditSource').textContent=r?rowLabel(r)+' · '+(state.sample?'Example':state.tax):'';
 for(const id of ['agreed','invoiced','credit','creditRef','dealRef'])$(id).value='';
 if(r?.b.ordered)$('invoiced').value=r.b.ordered;
 invalidateDesk('audit');
 previewVariance();
}
function previewVariance() {
  const display = $('variancePreview');
  display.textContent = '';
  const row = getRow($('auditItem').value);
  if (!row || !$('agreed').value || !$('invoiced').value) return;
  try {
    const {gap} = quoteVariance(row, $('agreed').value, $('invoiced').value);
    const label = gap > 0 ? 'above quote' : gap < 0 ? 'below quote' : 'difference';
    display.textContent = 'Preview · ' + cashCents(Math.abs(gap)) + ' ' + label + ' before credits. Verify to record.';
  } catch (error) {
    display.textContent = error.message;
  }
}

function addDisputeDraft(card, list) {
  const invoices = new Map();
  for (const entry of list) {
    if (!entry.outstanding) continue;
    const id = entry.invoice.toLowerCase();
    if (!invoices.has(id)) invoices.set(id, []);
    invoices.get(id).push(entry);
  }
  for (const lines of invoices.values()) {
    const first = lines[0];
    const draft = el('textarea', {rows: 10, 'aria-label': 'Dispute draft for ' + first.invoice});
    draft.hidden = true;
    const button = deskBtn('Draft dispute email · ' + first.invoice, () => {
      if (!draft.value) {
        const details = lines.map(x => x.product + ' · ' + x.packs + (x.packs === 1 ? ' pack' : ' packs') + ' billed at ' +
          cashCents(x.actual) + ' each, agreed ' + cashCents(x.agreed) + ' (' + x.agreement + ')' +
          (x.credit ? ', credit ' + cashCents(x.credit) + ' (' + x.creditRef + ')' : '') +
          '. Outstanding ' + cashCents(x.outstanding));
        const amount = lines.reduce((sum, x) => sum + x.outstanding, 0);
        draft.value = [
          'Subject: ' + (first.sample ? '[Example] ' : '') + 'Price query for invoice ' + first.invoice,
          '', 'Hello ' + first.supplier + ',', '',
          'Could you review these charges against our agreed prices?', ...details, '',
          'Total to clarify: ' + cashCents(amount) + ' AUD. Please confirm any adjustments or issue a credit if appropriate.',
          '', 'Thank you.'
        ].join('\n');
      }
      draft.hidden = false;
      draft.focus();
    });
    card.append(button, draft);
  }
}

function auditNow(){
 const row=getRow($('auditItem').value);
 const input={verified:$('auditOK').checked,packs:$('invoiced').value};
 for(const id of ['auditSupplier','invoiceRef','dealRef','creditRef','credit','agreed'])input[id]=$(id).value;
 if(![input.auditSupplier,input.invoiceRef,input.dealRef].every(v=>v.trim()))throw Error('Supply a supplier, invoice and agreement reference.');
 const result=agreementCheck(row,input);
 const entry={pack:packKey(row),sample:state.sample,gst:state.tax,supplier:input.auditSupplier.trim(),invoice:input.invoiceRef.trim(),agreement:input.dealRef.trim(),creditRef:input.creditRef.trim(),product:row.b.item,source:rowLabel(row),...result};
 const previous=checks.get($('priorCheck').value);
 if(previous)entry.followup=followupRate(previous,entry);
 const issue=result.gap>0?'Above agreement by ':result.gap<0?'Below agreement by ':'Matches agreement · ';
 const summary=el('div',{},deskText(issue+cashCents(Math.abs(result.gap)),'h3'),
 deskText(entry.source+' · Agreed '+cashCents(result.agreed)+' × '+result.packs+' packs'),
 deskText('Reported posted credit '+cashCents(result.credit)+' · Unresolved '+cashCents(result.outstanding)));
 if(entry.followup){
   const f=entry.followup;
   summary.append(deskText((f.met?'Agreed price met':'Still above agreement')+' · '+f.previousInvoice+' to '+entry.invoice+' · '+cashCents(f.previousRate)+' to '+cashCents(entry.actual)+' per pack · Change '+cashCents(f.change)+'. Based on invoices you confirmed. No savings counted.'));
 }
 if(result.outstanding)summary.append(deskText('Supplier draft'),el('textarea',{'aria-label':'Agreement enquiry',readonly:'',rows:5,text:'Could you check '+entry.invoice+' against '+entry.agreement+' for '+entry.product+'? We were billed '+cashCents(result.actual)+' per pack for '+result.packs+' packs. The agreed rate was '+cashCents(result.agreed)+'. After recorded credits, '+cashCents(result.outstanding)+' remains to clarify.'}));
 const save=deskBtn('Record check',()=>{
   if(!$('auditOK').checked||$('results').hidden)return;
   const key=JSON.stringify([entry.sample,...[entry.supplier,entry.invoice,entry.product].map(s=>s.toLowerCase())]);
   if(entry.creditRef&&[...checks].some(([k,x])=>k!==key&&entry.sample===x.sample&&entry.supplier.toLowerCase()===x.supplier.toLowerCase()&&entry.creditRef.toLowerCase()===x.creditRef.toLowerCase())){
     save.textContent='Credit already used on another line';return;
   }
   if(checks.has(key)&&!confirm('Replace this product check for the same supplier and invoice?'))return;
   checks.set(key,entry);renderChecks();previousChoices();save.textContent='Recorded';save.disabled=true;save.after(el('a',{href:'#scoresBox',class:'btn ghost',text:'View scorecard'}));
 });
 $('auditResult').replaceChildren(summary,save);
}
function renderChecks(){
 const groups=new Map();
 for(const x of checks.values()){
   const k=JSON.stringify([x.sample,x.supplier.toLowerCase(),x.gst]);
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(x);
 }
 const box=$('performance');box.replaceChildren();
 for(const list of groups.values()){
   const first=list[0],total=k=>list.reduce((a,v)=>a+v[k],0);
   const card=el('article',{},deskText((first.sample?'Example · ':'')+first.supplier+' · '+first.gst,'h3'),
   deskText(list.filter(x=>x.gap<=0).length+' of '+list.length+' checked lines at or below agreement'),
   deskText('Reported posted credits '+cashCents(total('credit'))+' · Unresolved '+cashCents(total('outstanding'))));
   const later=list.filter(x=>x.followup);
   if(later.length)card.append(deskText(later.filter(x=>x.followup.met).length+' of '+later.length+' follow-up lines met the agreed price.'));
   for(const x of list)card.append(deskText(x.invoice+' · '+x.product+' · '+x.agreement+' · Billed minus agreed '+cashCents(x.gap)+(x.followup?' · Compared with '+x.followup.previousInvoice+' · '+cashCents(x.followup.change)+'/pack':'')+(x.creditRef?' · Credit '+x.creditRef+' '+cashCents(x.credit):'')));
   addDisputeDraft(card, list);
   box.append(card);
 }
 if(!checks.size)box.textContent='No checks recorded yet.';
 $('saveChecks').disabled=$('clearChecks').disabled=!checks.size;
}
function menuView(){
 const board=$('dishBoard');board.replaceChildren();
 if(!menu.size)return;
 board.append(deskText('Menu comparison','h3'),deskText('Lowest contribution margin first. Excludes labour and overhead. Updating a dish name replaces its prior calculation.'));
 for(const [key,d] of [...menu].sort((a,b)=>a[1].margin-b[1].margin)){
   board.append(el('article',{},deskText(d.name+' · '+d.margin.toFixed(2)+'%','h4'),
     el('div',{class:'marginGap'},deskText(marginLabel(d,d.target),'span'),deskText('Minimum price per serving '+money(d.floor),'strong')),
     deskText('Weekly contribution '+money(d.weekly)+' · Price '+money(+d.price)+' · Cost per serve '+money(d.cost)+' · '+d.volume+' serves'),
     deskText(d.source,'small'),deskBtn('Remove dish',()=>{menu.delete(key);menuView()})));
 }
}
function saveDish(){
 const name=$('dishName').value.trim(),volume=$('serves').value,price=$('sale').value,target=$('dishTarget').value;
 const rows=Array.from(document.querySelectorAll('.ingredient'),n=>({row:getRow(n.querySelector('select').value),qty:n.querySelector('input').value}));
 $('calculate').click();
 if(!name){$('recipe').textContent='Name the dish before adding it.';return}
 const waste=$('wasteOn').checked?$('waste').value:null;
 if(waste!==null&&!/^\d{1,2}(?:\.\d{1,6})?$/.test(waste))return;
 const calc=recipeCost(rows,price,$('other').value,volume,waste);
 if(!calc)return;
 try{
   const data=dishMargin(calc,price,volume,target);
   const source=rows.map(({row,qty})=>rowLabel(row)+' · '+qty+' '+({kg:'g',L:'mL',each:'each'})[row.displayUnit]).join(' / ')+' · Other $'+$('other').value+' · Waste '+(waste===null?'off':waste+'%');
   menu.set(name.toLowerCase(),{...data,source,name,price,target,volume,cost:calc.after});menuView();
 }catch(e){$('recipe').textContent=e.message}
}
function initDesk(){
 menu.clear();menuView();
 for(const id of ['dishName','dishTarget'])$(id).value='';
 const items=eligible();
 $('deskNote').textContent=items.length?(state.sample?'Synthetic example · ':'')+items.length+' confirmed items available. Drafts reset when you update invoice matches.':'Confirm a comparable item in Review to unlock order checks.';
 for(const id of ['basketBox','auditBox']){$(id).hidden=!items.length;$(id).open=false}
 for(const id of ['basket','audit']){$(id+'Form').reset();invalidateDesk(id);$(id+'Demo').hidden=!state.sample}
 itemOptions($('auditItem'));auditSource();$('basketRows').replaceChildren();
 if(items.length)addBasketLine();
 renderChecks();
}
if(globalThis.matchMedia){
 $('dishSave').onclick=saveDish;
 $('auditItem').onchange=auditSource;
 $('priorCheck').onchange=()=>{
   const prior=checks.get($('priorCheck').value);
   invalidateDesk('audit');
   for(const id of ['invoiceRef','credit','creditRef'])$(id).value='';
   $('auditSupplier').value=prior?.supplier||'';
   $('dealRef').value=prior?.agreement||'';
   $('agreed').value=prior?(prior.agreed/100).toFixed(2):'';
   $('invoiced').value=getRow($('auditItem').value)?.b.ordered||'';
   previewVariance();
 };
 $('addBasket').onclick=()=>addBasketLine();
 $('basketDemo').onclick=()=>{
   if(!state.sample)return;
   const coffee=eligible().find(r=>/coffee/i.test(r.b.item)),milk=eligible().find(r=>/milk/i.test(r.b.item));
   if(!coffee||!milk){$('deskNote').textContent='Reload the example to restore coffee and milk.';return}
   $('basketRows').replaceChildren();
   for(const [id,v] of Object.entries({f0:'5',m0:'30',f1:'8',m1:'100',through:'2027-01-15'}))$(id).value=v;
   addBasketLine(coffee,{demand:'10',stock:'1',expiry:'2027-01-20',count:'1',size:'1',unit:'kg',price:'32'});
   addBasketLine(milk,{demand:'24',stock:'6',expiry:'2027-01-13',count:'6',size:'2',unit:'L',price:'30'});
 };
 $('auditDemo').onclick=()=>{
   if(!state.sample)return;
   const coffee=eligible().find(r=>/coffee/i.test(r.b.item));if(!coffee){$('deskNote').textContent='Reload the example to restore coffee.';return}
   $('auditItem').value=rowKey(coffee);auditSource();
   for(const [id,value] of Object.entries({auditSupplier:'Sample Roasters',invoiceRef:'DEMO-12',dealRef:'OFFER-01',agreed:'32',invoiced:'10',credit:'8',creditRef:'CR-7'}))$(id).value=value;
   previewVariance();
 };
 for(const [key,fn] of [['basket',calculateBasket],['audit',auditNow]]){
   const form=$(key+'Form'),out=$(key+'Result');
   form.oninput = event => {
     if (event.target !== $(key+'OK')) invalidateDesk(key);
     else out.hidden = true;
     if (key === 'audit') previewVariance();
   };
   form.onsubmit=e=>{
     e.preventDefault();if($('results').hidden)return;
     out.hidden=false;
     try{fn()}catch(err){out.textContent=err.message}
     enter(out,0,5);
   };
 }
 $('saveChecks').onclick=()=>deskDownload('supplier-checks.json',JSON.stringify({reportMark,amounts:'AUD cents',checks:[...checks.values()]},null,2));
 $('clearChecks').onclick=()=>{if(confirm('Clear all recorded supplier checks from this tab?')){checks.clear();renderChecks();previousChoices();invalidateDesk('audit')}};
}

// Routes refer only to screens. Invoice data stays in the live tab.
const landing={home:'home',how:'how',shelf:'shelf',resources:'resources',methods:'demoCost',privacy:'privacy'}
let drawSuite=suite()
$('liteProducts').onclick=$('suiteOpen').onclick=()=>$('suiteMenu').showModal()
$('suiteMenu').onclick=e=>{if(e.target.closest('a'))$('suiteMenu').close()}
const routes={
 pro:'Margin Rescue Pro',teams:'Margin Rescue Teams',partners:'Margin Rescue Partners',
 how:'How it works',resources:'Resources',privacy:'Privacy',methods:'Calculation methods',purchases:'Purchases',purchaseHistory:'Purchase history',
 shift:'Business Overview',home:'Home',shelf:'Business Tools',purchase:'Enter one purchase',compare:'Upload CSVs',manual:'Manual entry',optional:'Scan or paste',
 reviewPane:'Review',insights:'Invoice Results',simulate:'Pricing & Margins',actions:'Supplier actions',
 buyDesk:'Purchasing',basketBox:'Plan an order',auditBox:'Check a credit',scoresBox:'Supplier scorecard',
 study:'Café challenge',quotes:'Supplier Comparison',ledger:'Cost monitor',settings:'Business settings'
};
const resultScreens=['reviewPane','insights','simulate','actions'];
const buyingScreens=['buyDesk','basketBox','auditBox','scoresBox'];
const inputScreens=['compare','manual','optional','purchase'];
// One shared map for the directory, persistent navigation and active section.
const sections=[
 ['Business Overview','Review purchase costs, sales, stock and waste.',['shift'],'M3 20h18M6 16v-5m6 5V4m6 12V8'],
 ['Purchases','Add bills, check price changes and revisit purchase history.',['purchases',...inputScreens,'reviewPane','insights','purchaseHistory'],'M5 3h14v18l-4-2-3 2-3-2-3 2ZM9 8h6M9 13h4'],
 ['Pricing & Margins','Cost a recipe and find a selling price for your target margin.',['simulate'],'M5 19 19 5M9 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m10 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
 ['Suppliers','Compare delivered quotes, check supplier scores and plan orders.',['quotes','scoresBox','basketBox'],'M2 6h12v11H7m-4 0H2V6m12 4h4l4 5v2h-2m-4 0h-2M7 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m13 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
 ['Recovery','Draft a supplier enquiry, check credits and track recoveries.',['ledger','actions','auditBox'],'M3 10a9 9 0 1 1 2 8M3 4v6h6m0 3 2 2 5-6'],
 ['Settings','',['settings'],'']
]
for(const [name,summary,[entry],path] of sections){
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
 icon.setAttribute('viewBox','0 0 24 24')
 icon.setAttribute('aria-hidden','true')
 const stroke=document.createElementNS(icon.namespaceURI,'path')
 stroke.setAttribute('d',path)
 icon.append(stroke)
 const link=el('a',{href:'#'+entry},icon,el('strong',{text:name}),el('span',{text:summary}))
 if(entry!=='settings'){
   $('businessHub').append(link)
   $('footerProduct').append(el('a',{href:'#'+entry,text:name}))
 }
 const short={shift:'Overview',purchases:'Bills',simulate:'Pricing',quotes:'Quotes',ledger:'Recovery',settings:'Settings'}
 $('sections').append(el('a',{href:'#'+entry,'aria-label':name},el('span',{text:name}),el('span',{class:'compactName',text:short[entry]})))
}
function sectionNav(next,data){
 $('viewResults').hidden=!data
 $('viewResults').textContent=state.sample?'View sample results →':'View Invoice Results →'
 $('resumeWork').textContent=state.sample&&data?'Resume example':'Resume work'
 const active=sections.findIndex(([, ,pages])=>pages.includes(next))
 const group=sections[active]?.[2]||[]
 const purchases=group.includes('compare')
 for(const nav of [$('businessHub'),$('sections')]){
   Array.from(nav.children).forEach((a,i)=>{
     if(i===active)a.setAttribute('aria-current','true')
     else a.removeAttribute('aria-current')
   })
 }
 const siblings=purchases?['purchases',...(data?['insights']:[]),...(records.length?['purchaseHistory']:[])]:group
 const current=inputScreens.includes(next)?'purchases':next==='reviewPane'?'insights':next
 $('related').hidden=next==='purchases'||siblings.length<2||(data&&resultScreens.includes(next))
 $('related').replaceChildren(...siblings.map(id=>el('a',{href:'#'+id,text:id==='purchases'?'Add purchase':routes[id],...(current===id?{'aria-current':'page'}:{})})))
}
let screenName='',lastWork=''
for(const id of ['resumeBox','safeExample']){
 $(id).addEventListener('click',e=>{if(e.target.closest('a'))$(id).close()})
}
$('resumeWork').onclick=()=>{
 const list=$('resumeLinks')
 list.replaceChildren()
 const seen=new Set()
 function add(route,text){
   if(seen.has(route))return
   seen.add(route)
   list.append(el('a',{href:'#'+route,text}))
 }
 if($('intake').dataset.started)add('purchase','Continue unsaved purchase')
 if(!$('results').hidden)add('insights',state.sample?'Return to sample results':'Return to unsaved comparison')
 if(records.some(r=>!r.sample))add('purchaseHistory','Review purchase history')
 if(lastWork)add(lastWork,'Return to '+routes[lastWork])
 if($('shift').querySelector('.vShell'))add('shift','Return to current shift')
 const empty=!seen.size
 if(empty)add('purchases','Start a purchase')
 $('resumeStatus').textContent=(empty?'No open work or saved purchases found. ':'')+
   (storageError||('Purchase history · '+(savedCopy===null?'this tab only':'saved on this device')))+
   '. Reloading clears unsaved entries and drafts.'
 $('resumeBox').showModal()
}
function endExample(){
 if(!state.sample)return
 $('results').hidden=true
 clearQuote()
 state.sample=false
 state.result=null
 state.usage={}
 state.decisions={}
 $('draft').value=''
 lastWork=''
}
$('exitSample').onclick=()=>{endExample();visit('home')}
$('realPurchase').onclick=endExample
const validRoute=s=>s==='buyDesk'?'basketBox':Object.hasOwn(routes,s)?s:'home'
function computeDemo(){
 const dose=$('demoGrams'),cups=$('demoCups'),out=$('demoCost')
 if(!dose.value||!cups.value||!dose.validity.valid||!cups.validity.valid){
  out.textContent='Use 0.01–1,000 grams and 1–1,000,000 whole cups.';return
 }
 const before=34/1000*dose.value,after=34/900*dose.value,weekly=(after-before)*cups.value
 out.replaceChildren(el('span',{text:'Per cup · '+(before*100).toFixed(1)+'¢ → '+(after*100).toFixed(1)+'¢'}),
  el('span',{text:money(weekly)+' extra per week'}),el('strong',{text:money(weekly*52)}),el('small',{text:'extra over 52 weeks at this volume'}))
}
$('demoGrams').oninput=$('demoCups').oninput=computeDemo
computeDemo()
for(const id of ['footerSample','exploreSample'])$(id).onclick=()=>$('btn-sample').click()
function focusPage(node){
 node.tabIndex=-1;
 node.focus({preventScroll:true});
}
const smallLanding=matchMedia('(max-width: 760px)')
function placeHelp(){
 const help=$('askGuide')
 if(Object.hasOwn(landing,screenName))$('askStart').after(help)
 else if(['simulate','purchase','insights','ledger','shift'].includes(screenName))$('crumbs').append(help)
 else if(help.parentNode!==document.body)document.body.append(help)
}
smallLanding.addEventListener('change',placeHelp)
function visit(next,restore=false){
 next=validRoute(next);
 const leaving=screenName;
 if(['shift','pro','teams','partners','manual','compare','optional','purchase','purchases','ledger','settings'].includes(next))lastWork=next
 const front=Object.hasOwn(landing,next)
 const wasFront=Object.hasOwn(landing,leaving)
 const backed=history.state?.marginPage===true
 if(!restore&&next!==leaving){
   history.pushState({marginPage:true,previous:true},'','#'+next);
 }else if(!backed)history.replaceState({marginPage:true,previous:false},'','#'+next);
 if(screenName!==next)document.dispatchEvent(new Event('rescue-context'))
 screenName=next;
 document.title=routes[next]+' · Margin Rescue Lite™';
 document.body.dataset.screen=next;
 // Dock help beside the breadcrumb so it cannot cover live pricing results.
 placeHelp()
 $('journey').hidden=!front;$('workspace').hidden=front;
 document.querySelector('.foot').hidden=front;
 if(front){
   sectionNav(next,!$('results').hidden);
   const destination=$(landing[next])
   if(next==='methods')destination.nextElementSibling.open=true
   if(next==='privacy')destination.open=true
   destination.scrollIntoView({block:next==='methods'?'center':'start',behavior:wasFront&&moving()&&!restore?'smooth':'instant'})
   if(leaving||restore)focusPage(destination)
   return
 }
 const fromHistory=next==='purchaseHistory'
 if(fromHistory||next==='ledger'&&leaving==='purchaseHistory'){
   watchTab=fromHistory?'trends':'alerts'
   if(fromHistory){
    const item=records.filter(r=>!r.sample).sort((a,b)=>b.date.localeCompare(a.date))[0]
    if(item)$('watchScope').value=seriesId(item)
    next='ledger'
   }
   historyView()
 }
 for(const id of ['pro','teams','partners']){
   $(id).hidden=next!==id
   if(next===id)drawSuite($(id),records)
   else $(id).replaceChildren()
 }
 $('purchases').hidden=next!=='purchases'
 $('continueHistory').hidden=!records.some(r=>!r.sample)
 if(next==='ledger')saveInfo();
 if(next==='shift'&&$('savedImpact'))overview($('savedImpact'),records,nextStep,deskDownload)
 const data=!$('results').hidden;
 const result=resultScreens.includes(next),buy=buyingScreens.includes(next),input=inputScreens.includes(next);
 const missing=(result||buy||next==='quotes')&&!data&&next!=='simulate';
 $('pageTitle').textContent=routes[screenName];
 sectionNav(screenName,data);
 for(const id of ['study','quotes','ledger','shift','settings']){
   $(id).hidden=next!==id||missing;
   $(id).classList.toggle('revealed',next===id);
 }
 $('banner').textContent=next==='simulate'?'The example starts with A$5,000 sales and A$2,000 costs.':next==='reviewPane'?'Clear matches are pre-confirmed for this example.':['purchases','ledger'].includes(next)?'An example comparison is open. Your purchase history is separate.':'These figures use example invoices.'
 $('sampleNotice').hidden=!(state.sample&&data&&(result||buy||['quotes','purchases','ledger'].includes(next)));
 $('offset').hidden=next!=='simulate'||!data;
 $('offset').classList.toggle('revealed',!$('offset').hidden);
 if(!data)$('singleItem').open=true;
 $('priceHeading').textContent=data?'Separate item calculator':'Pricing & Margins';
 $('pricePlan').hidden=next!=='simulate';$('pricePlan').classList.toggle('revealed',next==='simulate');
 $('emptyPage').hidden=!missing;
 if(missing){
   $('emptyTitle').textContent=routes[next];
   $('emptyNote').textContent=next==='insights'?'No comparison yet. Compare two invoices or open the café example to see price changes.':next==='quotes'?'Compare invoice prices, then check whether another supplier’s offer costs less after delivery.':'Compare invoices or use the café example to get started.';
 }
 $('compare').hidden=!input;
 if(input){
   const hand=next==='manual',lab=next==='optional';
   $('manual').hidden=!hand;$('uploadsPane').hidden=hand||next==='purchase';
   $('intake').hidden=next!=='purchase';
   $('oneBill').className='btn '+(next==='purchase'?'primary':'ghost');
   $('optional').open=lab;
   $('optional').hidden=!lab;
   $('optional').parentElement.classList.toggle('labFirst',lab);
   $('h-compare').textContent=next==='purchase'?'Record a purchase':hand?'Compare one product':lab?'Review invoice text':'Compare two invoices';
   for(const k of ['manual','upload'])$(k+'Mode').className='btn '+((k==='manual'?hand:next==='compare')?'primary':'ghost');
   document.querySelector('.choices a[href="#optional"]').className='btn '+(lab?'primary':'ghost');
   if(leaving!==next)$('errors').hidden=true;
 }
 $('results').classList.toggle('offPage',!result&&!buy);
 $('results').classList.toggle('purchasing',buy);
 $('buyDesk').classList.toggle('offPage',!buy);
 if(buy&&data){
   for(const id of buyingScreens.slice(1)){
     const box=$(id);
     box.classList.toggle('offPage',id!==next);
     box.open=next===id&&!box.hidden;
   }
   $('deskNote').textContent=eligible().length?(state.sample?'Synthetic example · ':'')+eligible().length+' confirmed products available.':'Confirm a product in Review to use purchasing tools.';
   if(!eligible().length)$('deskNote').append(' ',el('a',{href:'#reviewPane',text:'Review matches'}));
 }
 if(result&&data)showPane(next);
 if(data&&next==='actions'){drawPrices();setupOffer(rankedRises(state.result.rows,state.decisions,state.usage));}
 const panel=missing?$('emptyPage'):input?$('compare'):buy?$('buyDesk'):result?$('results'):$(next);
 scrollTo({top:0,behavior:'instant'});
 focusPage(['pro','teams','partners'].includes(next)?$(next).querySelector('.identity'):$('pageTitle'));
 if(moving()&&leaving!==next)panel.animate([{opacity:.78},{opacity:1}],{duration:140,easing});
}
if(globalThis.matchMedia){
 history.scrollRestoration='manual';
 const back=()=>{if(history.state?.previous)history.back();else visit('shelf')};
 $('returnPage').onclick=back;$('closeCompare').onclick=()=>visit('shelf');
 document.addEventListener('click',event=>{
   const a=event.target.closest('a[href^="#"]');
   if(!a||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||a.hasAttribute('download'))return;
   const target=a.getAttribute('href').slice(1)||'home';
   if(Object.hasOwn(routes,target)){event.preventDefault();visit(target)}
 });
 $('emptyDemo').onclick=()=>{
   if(!allowSample())return;
   const dest=screenName;
   run(SAMPLE_OLD,SAMPLE_NEW,true,false);
   visit(dest);
 };
 const loadRoute = () => {
   if (location.hash === '#cafeCoffee') {
     location.replace('coffee.html');
     return;
   }
   visit(location.hash.slice(1), true);
 };
 addEventListener('popstate',loadRoute);
 addEventListener('hashchange',()=>{if(validRoute(location.hash.slice(1))!==screenName)loadRoute()});
 $('noBill').addEventListener('click',()=>requestAnimationFrame(()=>$('billVenue').focus()))
 loadRoute();
}

const feedbackBox=$('feedbackBox'),reviewForm=$('appReview');
function openFeedback(){
  if(!reviewForm.querySelector('button').disabled){
    reviewForm.reset();
    reviewForm.hidden=false;
    $('reviewNotice').textContent='';
    reviewForm.elements.area.value=screenName==='shift'?'overview':screenName==='simulate'?'pricing':
      buyingScreens.includes(screenName)||screenName==='quotes'?'suppliers':
      resultScreens.includes(screenName)||inputScreens.includes(screenName)||screenName==='ledger'?'invoices':'general';
  }
  feedbackBox.showModal();
}
for(const button of document.querySelectorAll('.feedbackOpen'))button.onclick=openFeedback;
reviewForm.onsubmit=async event=>{
  event.preventDefault();
  const send=reviewForm.querySelector('button');
  if(send.disabled)return;
  send.disabled=true;
  $('reviewNotice').textContent='Sending…';
  try{
    const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(Object.fromEntries(new FormData(reviewForm))),signal:AbortSignal.timeout(9000)});
    if(response.status!==204)throw Error();
    reviewForm.hidden=true;
    $('reviewNotice').textContent='Thank you. Your feedback was sent.';
    feedbackBox.querySelector('header button').focus();
  }catch{
    $('reviewNotice').textContent='Could not confirm delivery. Please try again later.';
  }finally{send.disabled=false}
};
for(const button of document.querySelectorAll('.legalLink'))button.onclick=()=>$('rights').showModal();

;(()=>{
if(!globalThis.matchMedia)return;
const el=id=>document.getElementById(id), root=el('shift');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const price=c=>'A$'+(c/100).toFixed(2);
const check=(b,msg)=>{if(!b)throw Error(msg)};
function num(v,money=false,zero=false){
 check((money?/^\d{1,7}(\.\d{1,2})?$/:/^\d{1,7}$/).test(v)&&(zero||+v>0),money?'Enter a valid AUD amount, up to two decimal places.':'Use whole quantities up to seven digits. Use grams or mL for smaller amounts.');
 return money?Math.round(Number(v)*100):Number(v)
}
const kinds=profiles.map(p=>p.name);
const samples=[['Coffee beans','g',10000,30000,2000,'Espresso',18,400],['Flour','g',20000,4000,3000,'Bread roll',80,120],['Granola','g',12000,9600,1500,'Retail pouch',300,850]];
let started=false,kind=Number(new URLSearchParams(globalThis.location?.search).get("industry"))||0,tab=0,demo=false,stock=[],items=[],events=[],historyDay=[];
if(!Number.isInteger(kind)||!profiles[kind])kind=0
function example(){
 started=true;
 const [name,unit,q,c,min,title,use,p]=samples[kind];
 stock=[{name,unit,q,c,min}];items=[{name:title,p,parts:[[0,use]]}];demo=true;
 events=[{text:'Opening · '+name+' '+q+' '+unit+' · '+price(c)}];tab=2;draw()
}
function log(text,sale=0,cost=0,waste=0){
 events.push({text:new Date().toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'})+' · '+text,sale,cost,waste})
}
const value=(s,q)=>Number((BigInt(s.c)*BigInt(q)+BigInt(Math.floor(s.q/2)))/BigInt(s.q));
function remove(parts,n,p,name){
 const lines=parts.map(([i,u])=>{
 const s=stock[i],q=n*u;
 check(q<=s.q,'Insufficient '+s.name+'. Available '+s.q+' '+s.unit+'. No changes made.');
 return {s,q,c:value(s,q)}
 });
 const cost=lines.reduce((a,b)=>a+b.c,0),sale=p*n;
 check(Number.isSafeInteger(sale+events.reduce((a,e)=>a+(e.sale||0),0)),'Sales total exceeds the supported range.');
 for(const {s,q,c} of lines){s.q-=q;s.c-=c}
 log((p?'Sold '+n+' × '+name+' · '+price(sale):'Waste · '+name)+' · '+lines.map(({s,q})=>q+' '+s.unit+' '+s.name).join(', ')+' · cost '+price(cost),sale,p?cost:0,p?0:cost)
}
const field=(label,key,mode='numeric')=>'<label>'+label+'<input name="'+key+'" required maxlength="65" inputmode="'+mode+'"></label>';
const pick=(label,arr)=>'<label>'+label+'<select name="index">'+arr.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('')+'</select></label>';
const btn=t=>'<button class="btn primary">'+t+'</button>';
const form=(id,body,t)=>'<form class="dailyRow" data-op="'+id+'">'+body+btn(t)+'</form>';
const list=()=>stock.map(s=>({name:s.name+' ('+s.unit+')'}));
const snapshots=[],titles=['Stock','Products','Record sale','Record waste','Shift log','Business Overview','Suppliers','Make a batch'];
const glyphs=['M3 7l9-5 9 5-9 5z M3 7v10l9 5 9-5V7 M12 12v10','M4 5h13v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z M17 7h2a3 3 0 0 1 0 6h-2 M2 22h18','M12 5v14 M5 12h14','M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3','M4 20V11 M11 20V4 M18 20V8','M3 10l9-7 9 7v11h-6v-7H9v7H3z','M2 5h13v12H2z M15 9h4l3 4v4h-7 M9 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0'];
const icon=i=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[i]+'"/></svg>';
function switchView(k){
 snapshots[kind]={stock,items,events,demo,historyDay};kind=k;
 if(snapshots[k])({stock,items,events,demo,historyDay}=snapshots[k]);
 else if(demo)seed();
 else{stock=[];items=[];events=[];historyDay=[]}
 tab=5
}
function seed(){
 const [name,unit,q,c,min,title,use,p]=samples[kind];
 demo=true;historyDay=[];
 stock=[{name,unit,q,c,min}, {name:['Oat milk','Butter','Paper pouches'][kind],unit:['mL','g','each'][kind],q:[2100,900,12][kind],min:[3000,1000,15][kind],c:[630,990,360][kind]},
 {name:['Takeaway cups','Bakery bags','Labels'][kind],unit:'each',q:150,c:1500,min:25}];
 items=[{name:title,p,parts:[[0,use]]}];
 events=[{text:'Example opening stock · '+name+' '+q+' '+unit}];
 if(!kind)items.push({name:'Oat latte',p:550,parts:[[0,18],[1,180],[2,1]]});
 if(kind===2)items[0].parts.push([1,1],[2,1]);
 for(const qty of [[24,31,18,27],[8,14,5,10],[1,2,1,2]][kind]){
   remove(items[0].parts,qty,p,title);
 }
 if(kind!==2)remove([[0,1]],200,0,'Spillage');
}
function pack(){return {version:3,kind,demo,stock,items,events}}
function unpack(x){
 const good=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
 const label=s=>typeof s==='string'&&s.trim()&&s.length<=5000;
 const valid=b=>check(b,'Invalid V3 backup. No changes made.');
 valid(x?.version===3&&x.kind===kind&&typeof x.demo==='boolean');
 for(const a of [x.stock,x.items,x.events])valid(Array.isArray(a)&&a.length<=10000);
 for(const a of [x.stock,x.items])valid(a.every(s=>label(s.name))&&new Set(a.map(s=>s.name.toLowerCase())).size===a.length);
 for(const s of x.stock)valid(['g','mL','each'].includes(s.unit)&&good(s.q)&&good(s.c)&&good(s.min)&&(s.q||!s.c));
 for(const a of x.items)valid(good(a.p)&&a.p&&Array.isArray(a.parts)&&a.parts.length&&a.parts.every(v=>Array.isArray(v)&&v.length===2&&good(v[0])&&x.stock[v[0]]&&good(v[1])&&v[1])&&new Set(a.parts.map(v=>v[0])).size===a.parts.length);
 for(const e of x.events)valid(label(e.text)&&['sale','cost','waste'].every(k=>e[k]===undefined||good(e[k])));
 for(const k of ['sale','cost','waste'])valid(Number.isSafeInteger(x.events.reduce((a,e)=>a+(e[k]||0),0)));
 return x
}
const action=(i,label,cls='')=>'<button type="button" class="vAction '+cls+'" data-tab="'+i+'">'+(glyphs[i]?icon(i):'')+label+'</button>';
function importPanel(){
 return `<details class="vCard" id="bulk"><summary>Import sales or stock</summary>
 ${demo?'<p><b>Practice mode.</b> Use sample rows only. Choose Start empty for real data.</p><button id="testImport" class="btn ghost">Fill sample sales</button>':''}
 <p>Use CSV or paste spreadsheet rows with headings. AUD excluding GST. Only import new transactions. Undo reverses the entire import.</p>
 <label>Record type<select id="mode"><option value="sales">POS sales</option><option value="net">POS net sales totals</option><option value="delivery">Stock received</option><option value="opening">Opening stock</option></select></label>
 <p id="layout"></p><input type="file" accept=".csv" aria-label="Import CSV" id="posFile"><textarea rows="4" id="pos" aria-label="Paste rows"></textarea>
 <button class="vAction" id="previewBatch">Preview rows</button><div id="rowsCheck" role="status"></div><button hidden class="btn primary" id="applyBatch">Confirm import</button></details>`
}
function processRows(raw,mode){
 check(raw.length<=500000,'File too large.');
 const rows=parseCSV(sheet(raw)),cols=rows.shift()?.map(x=>x.trim().toLowerCase().replaceAll('_',' '));
 check(cols&&rows.length&&rows.length<=300,'Use 1–300 rows and a header.');
 const net=mode==='net'
 const keys=layouts[mode],indexes=keys.map(key=>cols.findIndex(c=>aliases[key].includes(c)));
 check(indexes.every((i,j)=>i>=0&&cols.filter(c=>aliases[keys[j]].includes(c)).length===1),'Missing or ambiguous column. Use '+keys.join(', '));
 if(net)mode='sales'
 const before=[stock,items,events],seen=new Set(),preview=[];
 try{
 [stock,items,events]=structuredClone(before);
 for(const [i,r] of rows.entries()){
 check(r.length===cols.length,'Check columns in row '+(i+2));
 const [name,count,amount,unit,min]=indexes.map(j=>r[j].trim()),key=name.toLowerCase();
 check(name&&name.length<=65&&!seen.has(key),'Use one row per product. Check row '+(i+2));seen.add(key);
 const n=num(count),total=num(amount.replace(/^A?\$/,''),true)
 if(net)check(total%n===0,'Net sales cannot be split into equal cents. Use separate price groups or manual sales.')
 const c=net?total/n:total;
 const stamp=' · Import '+JSON.stringify([mode,key,n,c,unit||'']);
 check(!events.some(e=>e.text.endsWith(stamp)),'Row '+(i+2)+' looks like a repeat import. Use manual entry for a separate identical transaction.');
 const s=stock.find(x=>x.name.toLowerCase()===key);
 if(mode==='sales'){
 const a=items.find(x=>x.name.toLowerCase()===key);
 check(a,'Add a recipe in Products for '+name+' first.');
 check(n*c<=1e12,'Reduce sale size.');remove(a.parts,n,c,a.name);
 }else if(mode==='delivery'){
 check(s&&s.unit===unit,'Check stock name and unit for '+name);
 s.q+=n;s.c+=c;log('Delivery · '+name+' '+n+' '+unit+' · '+price(c))
 }else{
 check(!s&&['g','mL','each'].includes(unit),'Check new item name or unit for '+name);
 stock.push({name,q:n,c,unit,min:num(min,false,true)});log('Opening · '+name+' '+n+' '+unit+' · '+price(c))
 }
 events.at(-1).text+=' · CSV row '+(i+2)+' · '+indexes.map(j=>r[j]).join(' / ');
 preview.push(events.at(-1).text);events.at(-1).text+=stamp
 }
 unpack(pack());
 return {next:[stock,items,events],preview,labels:indexes.map((n,i)=>cols[n]+' → '+keys[i]).join(' · ')}
 }finally{[stock,items,events]=before}
}
const layouts={net:['product','quantity','net sales'],sales:['product','quantity','unit price'],delivery:['product','quantity','total cost','unit'],opening:['product','quantity','total cost','unit','minimum']};
const aliases={'net sales':['net sales','net amount'],product:['product','item','name','product name','item name'],quantity:['qty','quantity','units sold','sold','items sold'],'unit price':['unit price','price each','sale price'],'total cost':['total cost','line cost'],unit:['unit'],minimum:['minimum','reorder at','min']};
function wireImport(){
 if(!el('bulk'))return;
 const mode=el('mode'),pos=el('pos'),apply=el('applyBatch'),out=el('rowsCheck'),file=el('posFile');
 let pending,seq=0;
 function reset(){seq++;pending=null;apply.hidden=true;out.textContent='';el('layout').textContent=layouts[mode.value].join(', ')+(mode.value==='net'?' · One row per recipe, excluding GST and refunds. Use the net total after discounts.':mode.value==='sales'?' · Match saved products. Use actual price per sale.':' · Use g, mL or each.')}
 mode.onchange=pos.oninput=reset;reset();
 if(el('testImport')&&items.length)el('testImport').onclick=()=>{mode.value='sales';reset();pos.value='product,quantity,unit price\n'+items[0].name+',1,'+(items[0].p/100).toFixed(2)};
 file.onchange=async()=>{reset();const id=seq,f=file.files[0];pos.value='';try{check(f&&f.size<=500000,'Choose a CSV up to 500 KB.');const v=await f.text();if(id===seq)pos.value=v}catch(e){out.textContent=e.message}};
 el('previewBatch').onclick=()=>{reset();try{pending=processRows(pos.value,mode.value);out.textContent=pending.labels+'\n'+pending.preview.join('\n');apply.hidden=false}catch(e){out.textContent=e.message}};
 apply.onclick=()=>{if(!pending)return;historyDay.push([stock,items,events]);if(historyDay.length>30)historyDay.shift();[stock,items,events]=pending.next;draw(pending.preview.length+' rows imported. Review Shift log.')};
}

function draw(note=''){
 el('profileType').textContent=kinds[kind]
 if(!started&&tab===5){
   root.innerHTML='<section class="wrap panel shiftChoice"><h2>How would you like to start?</h2><label>Business type <select id="initialType">'+kinds.map((name,i)=>'<option value="'+i+'" '+(i===kind?'selected':'')+'>'+name+'</option>').join('')+'</select></label><p>'+profiles[kind].tip+'</p><div class="paths"><button id="blankShift"><b>Start empty</b>Add your own stock, products and sales.</button><button id="exampleShift"><b>Try an example business</b>Explore a sample '+kinds[kind].toLowerCase()+' with practice sales and waste.</button></div><p>Your saved purchases stay separate from this shift.</p></section><section class="wrap impactPanel" id="savedImpact"></section>'
   el('initialType').onchange=e=>{kind=Number(e.target.value);draw();el('initialType').focus({preventScroll:true})}
   overview(el('savedImpact'),records,nextStep,deskDownload)
   return
 }
 started=true
 const sum=k=>events.reduce((a,b)=>a+(b[k]||0),0),rev=sum('sale'),cost=sum('cost'),loss=sum('waste'),net=rev-cost-loss;
 const low=stock.filter(s=>s.q<=s.min);
 const sales=events.filter(e=>e.sale),recent=sales.slice(-8);
 const margin=rev?((rev-cost)*100/rev).toFixed(2)+'%':'—';
 const metric='<div class="vMetrics metric">'+[['Sales',price(rev)],['Product costs',price(cost)],['Gross margin',margin],['Extra waste',price(loss)]].map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('')+'</div>';
 const bars=recent.map((s,i)=>'<button data-entry="'+events.indexOf(s)+'" aria-label="Sale '+(sales.length-recent.length+i+1)+' '+price(s.sale)+'"><small>'+price(s.sale)+'</small><i style="height:'+Math.max(4,86*s.sale/Math.max(...recent.map(e=>e.sale)))+'px"></i><span>#'+(sales.length-recent.length+i+1)+'</span></button>').join('');
 const chart='<section class="vCard"><h3>Sales by entry</h3>'+(bars?'<div class="vBars">'+bars+'</div><p id="vDetail" aria-live="polite">Select a bar to inspect its cost.</p>':'<p>Record a sale to see the chart.</p>')+'</section>';
 const task='<section class="vCard"><h3>Action centre</h3>'+(rev&&net<=0?'<a class="vTask" href="#simulate">Costs and waste meet or exceed sales. Check pricing →</a>':'')+''+low.slice(0,2).map(s=>'<button class="vTask" data-tab="0"><b>Reorder '+esc(s.name)+'</b><br>'+s.q+' '+s.unit+' left · threshold '+s.min+' '+s.unit+' ↗</button>').join('')+'<button class="vTask" data-tab="8"><b>Check supplier prices ↗</b><br>Compare two invoices</button>'+(loss?'<button class="vTask" data-tab="4"><b>Review '+price(loss)+' in waste ↗</b><br>See recorded losses</button>':'')+'</section>';
 const stockList=stock.map(s=>'<div class="stockLine"><b>'+esc(s.name)+'</b><span>'+s.q+' '+s.unit+' · '+price(s.c)+(s.q<=s.min?' · Reorder':'')+'</span></div>').join('');
 const hero='<div class="vHero"><div><span>After product costs & waste</span><strong>'+price(net)+'</strong><span>Before labour and overheads</span></div><div class="vArt" style="background-position:'+['0 0','0 100%','100% 100%'][kind]+'"></div></div>';
 const quick='<div class="vQuick">'+action(2,'Record sale','filled')+action(3,'Log waste')+action(0,'Receive stock')+'</div>';
 let panel='';
 if(tab===5)panel=(stock.length?hero+metric+quick:action(0,'Add opening stock','filled'))+importPanel()+'<div class="vPair">'+chart+task+'</div>';

 else if(tab===4)panel='<div class="vCard"><h3>Gross profit '+price(rev-cost)+'</h3><p>Sales less product costs. After additional waste: '+price(net)+'. Labour and overheads excluded.</p></div><section class="vCard"><h3>Shift history</h3>'+events.slice().reverse().map(e=>'<p>'+esc(e.text.split(' · Import [')[0])+'</p>').join('')+'</section>';
 else{
 panel='<section class="vCard">'+(tab===0?stockList+form('add',field('New stock item','title','text')+'<label>Unit<select name="unit"><option>g</option><option>mL</option><option>each</option></select></label>'+field('Starting quantity','qty')+field('Total cost (AUD)','cost','decimal')+field('Reorder at','min'),'Add stock')+(stock.length?form('refill',pick('Delivery',list())+field('Quantity added','qty')+field('Total paid (AUD)','cost','decimal'),'Receive')+form('count',pick('Physical count',list())+field('Actual quantity','qty'),'Check variance'):''):
 !stock.length?action(0,'Add opening stock'):
 tab===1||tab===7?'<p>'+(tab===7?'Enter total inputs and actual output. Production deducts ingredients once. Sales deduct finished goods. Use a unique batch name.':'Enter amounts per sale. Leave unused inputs blank.')+'</p>'+form(tab===7?'batch':'recipe',field(tab===7?'Batch name':'Product','title','text')+field('Sale price (AUD)','price','decimal')+(tab===7?field('Units made','yield'):'')+stock.map((s,i)=>field(esc(s.name)+' ('+s.unit+')','u'+i).replace(' required','')).join(''),tab===7?'Produce batch':'Save product')+(kind===1&&tab===1?action(7,'Make batch'):'')+items.map(a=>'<p><b>'+esc(a.name)+'</b> · '+price(a.p)+' · '+a.parts.map(([i,u])=>u+' '+stock[i].unit+' '+esc(stock[i].name)).join(', ')+'</p>').join(''):
 tab===2?items.length?form('sell',pick('Product',items)+field('Units sold','qty'),'Record sale'):action(1,'Add a product'):
 form('waste',pick('Stock',list())+field('Quantity lost','qty')+field('Reason','title','text'),'Record waste'))+'</section>';
 }
 root.innerHTML='<div class="vShell"><aside><nav aria-label="Business">'+[5,0,1,4].map(i=>action(i,i===5?'Shift summary':titles[i],(tab===7?1:tab)===i?'active':'')).join('')+'</nav></aside><div class="vBody"><div class="vTop"><span>'+(demo?'SAMPLE SHIFT':'MY SHIFT')+'</span><select id="business" aria-label="Business type">'+kinds.map((s,i)=>'<option value="'+i+'" '+(i===kind?'selected':'')+'>'+s+'</option>').join('')+'</select></div><div class="vTitle"><h2>'+titles[tab]+'</h2>'+(demo?'<button id="resetDay" class="vAction">Start empty →</button>':'')+'</div><div role="status" id="dayNote">'+esc(note)+'</div><div role="alert" id="alertDay"></div>'+panel+
 '<div class="vTools"><button type="button" class="feedbackOpen">Give feedback</button><button id="saveDay">Save backup</button><button id="loadDay">Restore backup</button><input hidden type="file" accept=".json" id="restoreFile">'+(historyDay.length?'<button id="undoDay">Undo last</button>':'')+(!demo?'<button id="resetDay">Clear shift</button>':'')+'</div><p>Session only · Save before refreshing. Restore in the same business view. AUD excluding GST. Sales use recipe quantities and weighted average stock costs.</p></div></div>';
 if(tab===5&&!demo){const report=document.createElement("section"); report.className="impactPanel";report.id="savedImpact";root.querySelector(".vTitle").after(report);overview(report,records,nextStep,deskDownload)}
 if(tab===5&&!stock.length)el('dayNote').append(' '+profiles[kind].tip)
 wireImport();el('business').onchange=e=>{switchView(+e.target.value);draw()};
 el('restoreFile').onchange=async e=>{
 const file=e.target.files[0],entry=e.target;if(!file)return;
 try{check(file.size<=5000000,'Backup too large.');const raw=await file.text();if(!entry.isConnected)return;const x=unpack(JSON.parse(raw));
 if(confirm('Replace this '+kinds[kind]+' shift with '+(x.demo?'sample':'saved')+' data?')){({stock,items,events,demo}=x);historyDay=[];tab=5;draw('Backup restored. Check the imported values.')}}
 catch{el('alertDay').textContent='Choose a valid V3 backup for this business.'}finally{entry.value=''}
 }
}
root.onclick=e=>{
 const b=e.target.closest('button');if(!b||b.form||b.closest('#bulk,#savedImpact'))return;
 if(b.matches('.feedbackOpen'))return openFeedback();
 if(b.id==='loadDay')return el('restoreFile').click();
 if(b.dataset.entry!==undefined){el('vDetail').textContent=events[+b.dataset.entry].text.split(' · Import [')[0];return}
 if(b.dataset.tab==="8")return visit("compare");
 if(b.dataset.tab==='6')return visit('shelf');
 if(b.dataset.tab!==undefined)tab=+b.dataset.tab;
 if(b.id==='blankShift'||b.id==='exampleShift'){
   started=true
   if(b.id==='exampleShift')seed()
   draw();el('business').focus({preventScroll:true});return
 }
 if(b.id==='tryShift')return example();
 if(b.id==='resetDay'){if(!confirm('Clear this shift including all entries?'))return;stock=[];items=[];events=[];historyDay=[];demo=false;tab=5}
 if(b.id==='undoDay')[stock,items,events]=historyDay.pop();
 if(b.id==='saveDay'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(pack())],{type:'application/json'}));a.download='margin-shift.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return}
 draw();scrollTo(0,0)
};
root.onsubmit=e=>{
 e.preventDefault();const f=e.target,x=Object.fromEntries(new FormData(f)),op=f.dataset.op;
 try{
 const prev=structuredClone([stock,items,events]),name=x.title?.trim(),s=stock[x.index];
 if(op==='count'){const actual=num(x.qty,false,true);el('dayNote').textContent=s.name+' · Counted '+actual+' vs expected '+s.q+' · Difference '+(actual-s.q)+' '+s.unit+'. Stock unchanged. Log verified losses separately.';return}
 if('title'in x)check(name,'Enter a name or reason.');
 if(op==='add'||op==='recipe')check(!(op==='add'?stock:items).some(t=>t.name.toLowerCase()===name.toLowerCase()),'Name already exists. Use Receive for deliveries.');
 if(op==='add'){
 const q=num(x.qty),c=num(x.cost,true),unit=x.unit;stock.push({name,unit,q,c,min:num(x.min,false,true)});log('Opening · '+name+' '+q+' '+unit+' · '+price(c))
 }else if(op==='refill'){
 const q=num(x.qty),c=num(x.cost,true);s.q+=q;s.c+=c;log('Delivery · '+s.name+' '+q+' '+s.unit+' · '+price(c))
 }else if(op==='recipe'||op==='batch'){
 const parts=stock.flatMap((s,i)=>x['u'+i]?[[i,num(x['u'+i])]]:[]);check(parts.length,'Enter at least one input per sale.');
 const p=num(x.price,true);
 if(op==='batch'){
 check(![...items,...stock].some(a=>a.name.toLowerCase()===name.toLowerCase()),'Choose a unique batch name.');
 const q=num(x.yield);
 const lines=parts.map(([i,u])=>{const a=stock[i];check(a.q>=u,'Insufficient '+a.name);return [a,u,value(a,u)]});
 let c=0;for(const [a,u,v] of lines){a.q-=u;a.c-=v;c+=v}
 items.push({name,p,parts:[[stock.length,1]]});stock.push({name,q,c,min:0,unit:'each'});
 log('Produced '+q+' × '+name+' · '+price(c)+' · '+lines.map(([a,u])=>a.name+' '+u+' '+a.unit).join(', '));
 }else{items.push({name,p,parts});log('Saved '+name)}
 }else if(op==='sell'){const a=items[x.index];remove(a.parts,num(x.qty),a.p,a.name)}
 else remove([[+x.index,1]],num(x.qty),0,name);
 historyDay.push(prev);if(historyDay.length>30)historyDay.shift();draw(events.at(-1).text)
 }catch(err){el('alertDay').textContent=err.message}
};
tab=5;draw();
document.addEventListener('click',e=>{
 if(e.target.closest('a[href="#shift"]:not(#goTopic)')){tab=5;draw()}
},true);
const intents=[
 ['Start a shift','start today daily track inventory stock delivery receive reorder low purchase supplies opening add quantity ingredient replenish restock','shift','Choose your business in Business Overview. Add each stock item in grams, mL or pieces with its total cost and reorder point. Receive adds deliveries.'],
 ['Record sales','sell sold sales selling revenue transaction till pos register checkout','shift','Save a recipe or product first. In Record sale, choose it and enter the number sold. This deducts its inputs immediately. There is no automatic till connection.'],
 ['Log waste','waste wastage spill spilled spoilage expire expired damaged loss losses shrinkage discard throw away','shift','In Log waste, choose stock, enter the lost amount in its displayed unit and give a reason. Avoid counting ingredients already deducted by sales.'],
 ['Compare invoices','invoice compare supplier prices higher increase upload csv files bills gst','compare','Upload an older and a newer CSV. Check pack sizes and GST, then confirm matches. Only confirmed comparisons count toward totals.'],
 ['Costs & margin','cost margin profit recipe ingredients servings calculate profitability gross formula','shift','In Products, list inputs per sale and the selling price excluding GST. Gross margin is sales less input costs, divided by sales. Waste is deducted separately.'],
 ['Privacy','private safe security store saved persist storage privacy login account refresh data download export history','shift','The shift lives in one tab. Download it before refreshing. Gemini receives general chat questions when enabled. Shift summaries stay on this device. Keep downloaded reports private.'],
 ['Café','coffee cafe café latte espresso cappuccino barista beans milk drink','shift','For a café, add beans in grams and milk in mL. Save a drink recipe using your measured portions. Record sales and log spills separately.'],
 ['Bakery','bakery bake bread pastry flour dough batch rolls yield croissant','shift','In Bakery, open Products and choose Make a batch. Enter ingredients used and actual yield. Sell the finished batch in Record sale.'],
 ['Grocery','grocery brand retail wholesale package packaging pouch supermarket packaged shop retailer','shift','In Grocery brand, add stock and packaging. Create a product per channel with its own price, then record units sold.'],
 ['Scan or paste','photo image scan camera ocr picture lab extraction','optional','Open Scan invoice, review the recognised text against the original and correct any uncertain values.'],
 ['Manual entry','manual manually hand type single one product','manual','Enter the previous and current pack details for one product. Check that the units and GST basis match.'],
 ['Supplier message','negotiate negotiation email supplier message contact action report','actions','Compare invoices and confirm the matches first. Open Actions to review and edit a supplier message before sharing it.'],
 ['Invoice Results','results findings changes increases','insights','Open Invoice Results after confirming matches. Review shows the original lines. If there is no comparison, try the example first.'],
 ['Pricing & Margins','target fee shipping calculator pricing price margin','simulate','Open Pricing & Margins. With invoices, enter weekly unit sales to estimate the adjustment. For the separate item calculator, enter cost, selling price, fees and your target excluding GST. The minimum price updates immediately. Try sample numbers first if you prefer.'],
 ['Supplier Comparison','quote delivery supplier comparison','quotes','Check the pack size and delivery charges before placing an order. Compare the delivered unit rate on the same GST basis.'],
 ['Cost monitor','cost monitor savings price ledger history','ledger','Open Recovery to use the cost monitor. Save confirmed comparisons, check trends and record verified recoveries in Savings.'],
 ['Import sales or stock','pos bulk import spreadsheet till opening received','shift','Open Import sales or stock. Choose a record type, paste rows with headings or select a CSV. Preview the matches before confirming. Sales need a saved product with a recipe.'],
 ['Business Overview','overview dashboard action centre','shift','Check sales and waste here during your shift. Review low stock before ordering and save a backup at closing.'],
 ['Shift log','activity transactions log','shift','Review each sale, delivery and waste entry in Shift log. Save a backup before closing this tab.'],
 ['Order planner','plan order basket','basketBox','Use confirmed invoice products to plan an order. Check minimum orders and delivery charges before buying.'],
 ['Credits','refund credit agreement','auditBox','Compare the agreed price with the invoice and check the quantity before requesting credit.'],
 ['Business settings','venue settings backup alerts threshold storage','settings','Use Business settings for venue defaults, alert thresholds and cost monitor backups. Shift backups are in Overview.'],

];
const words=t=>t.toLowerCase().match(/[a-zé]+/g)?.map(w=>w.replace(/s$/,''))||[];
// Multinomial naive Bayes, uniform priors and add-one smoothing.
const docs=intents.map(([label,text])=>words(label+' '+text)),vocab=new Set(docs.flat());
let last=-1,model=null;
function classify(t){
 if(/^(what about that|and then|how so|what next|tell me more|how|when|where|why|how do i do that|where is it)[?.! ]*$/i.test(t))return last;
 const route=[[/business settings|default venue|alert threshold|monitor backup|remember on this device/i,21],[/price history|recovery|cost monitor|savings ledger|verified savings/i,15],[/invoice results?|findings|see (the )?results|what changed/i,12],[/pricing|profit|target|margin|how much.*charge/i,13],[/quotes?|compare suppliers/i,14],[/pos\b|bulk|import (?:my )?(?:stock|sales)|spreadsheet|till export/i,16],[/overview|dashboard|action centre/i,17],[/shift log|transactions/i,18],[/plan.*order/i,19],[/credit|refund/i,20],[/photo|scan|paste.*invoice/i,9],[/compare.*invoice/i,3],[/record.*sale/i,1],[/log.*waste/i,2]].find(([r])=>r.test(t));
 if(route)return route[1];
 if(/losing money|lose money|my costs|costs rising|why.*expensive/i.test(t))return 17;
 if(/how.*charge|selling price/i.test(t))return 13;

 const tokens=words(t).filter(w=>vocab.has(w));
 if(!tokens.length)return /more|that|again|next|how so|it\b/i.test(t)?last:-1;
 const scores=docs.map(d=>tokens.reduce((a,w)=>a+Math.log((1+d.filter(z=>z===w).length)/(d.length+vocab.size)),0));
 return scores.indexOf(Math.max(...scores))
}
const chat=el('coach'),reply=el('coachReply'),ask=el('question'),go=el('goTopic'),topics=el('topics');
const status=chat.querySelector('small');
status.textContent='CHECKING GEMINI…';
const cloud=el('cloudChoice');
let geminiEnabled=false;
let questions=[],flight=null;
const cloudNote=el('cloudStatus');
function updateChatMode(){
 status.textContent=geminiEnabled?'GEMINI':'LOCAL GUIDE';
 cloud.textContent=geminiEnabled?'Use local guide':'Use Gemini';
 cloudNote.textContent=geminiEnabled
  ?'Google receives up to four recent questions and the page name. Omit private details.'
  :'Local guide only. Questions stay on this device.';
}
cloud.onclick=()=>{geminiEnabled=!geminiEnabled;questions=[];flight?.abort();updateChatMode()};
fetch('/api/ready',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8000)})
 .then(async response=>response.ok&&(await response.json()).enabled===true)
 .catch(()=>false)
 .then(ready=>{
   geminiEnabled=ready;
   cloud.hidden=!ready;
   updateChatMode();
   if(!ready)cloudNote.textContent='Questions stay on this device.';
 });
async function cloudReply(question){
 const next=[...questions,question].slice(-4);
 const control=flight=new AbortController(),timer=setTimeout(()=>control.abort(),32000);
 try{
 const r=await fetch('/api/guide',{method:'POST',credentials:'same-origin',referrerPolicy:'strict-origin-when-cross-origin',signal:control.signal,headers:{'Content-Type':'application/json','X-Rescue':'consent'},body:JSON.stringify({questions:next,page:screenName||'home'})});
 if(!r.ok)throw Error();
 const data=await r.json();
 if(control.signal.aborted||!geminiEnabled||typeof data.answer!=='string'||!data.answer.trim())throw Error();
 questions=next;status.textContent='GEMINI';return data.answer
 }finally{clearTimeout(timer);flight=null}
}
function say(t){const p=document.createElement('p');p.textContent=t;reply.append(p);reply.scrollTop=reply.scrollHeight}
el('askGuide').onclick=e=>{e.preventDefault();chat.showModal();el('coachTitle').focus()};
go.onclick=()=>{chat.close();if(go.dataset.example&&!stock.length){switchView(Number(go.dataset.example));if(!stock.length)example();else draw();return}if(last>=0&&intents[last][2]==='shift'){if(last>=6&&last<=8)switchView(last-6);tab=({1:2,2:3,4:1,16:5,17:5,18:4})[last]??0;draw();if(last===16&&el('bulk'))el('bulk').open=true}};
const neb=el('nebHelp'),nebAsk=el('nebAsk');
let connected=false;
if(hosted)fetch('/api/status').then(r=>r.json()).then(c=>{
 connected=!!c.live&&!!c.chat_model;
 if(!connected)el('nebNote').textContent='Nebius unavailable. Local answers still work.';
}).catch(()=>{});
nebAsk.onclick=async()=>{
 if(!connected||ask.dataset.busy||neb.hidden)return;
 const topic=neb.dataset.topic;
 ask.dataset.busy='yes';nebAsk.disabled=true;status.textContent='ASKING NEBIUS…';
 try{
 const r=await fetch('/api/chat',{method:'POST',headers:{'X-Review':'1','X-Consent':'yes'},body:topic,signal:AbortSignal.timeout(33000)});
 if(!r.ok)throw Error();
 const data=await r.json();
 if(!data.answer)throw Error();
 status.textContent='NEBIUS · TOPIC HELP';
 say(data.answer+' — '+data.model+' · '+data.elapsed_ms+' ms'+(data.tokens==null?'':' · '+data.tokens+' tokens'));
 }catch{status.textContent='NEBIUS UNAVAILABLE';say('No cloud answer returned. The local answer above is still available.')}
 finally{delete ask.dataset.busy;nebAsk.disabled=false}
};
let helpEpoch=0
document.addEventListener('rescue-context',()=>{
 helpEpoch++;model=null;ask.querySelector('input').value=''
 questions=[];flight?.abort();last=-1;reply.replaceChildren();go.hidden=true;neb.hidden=true
})
async function respond(t){
 if(ask.dataset.busy)return;
 ask.dataset.busy='yes';neb.hidden=true;go.hidden=true;say('You · '+t);
 const myEpoch=helpEpoch
 const business=['pro','teams','partners'].includes(screenName)
 if(business&&/compare invoices|upload|enter a purchase|add a bill/i.test(t)){
   say('Rescue · Open Purchases to upload invoices or enter them manually. Confirm pack sizes and GST before comparing.')
   const link=document.createElement('a');link.href='#purchases';link.textContent='Open Purchases';link.onclick=()=>chat.close();reply.append(link)
   status.textContent='LOCAL GUIDE';delete ask.dataset.busy;return
 }
 if(business&&/cost|week|price|assumption|evidence|increase|draft|review|compar|invoice|credit|simulat|task|supplier|margin|how much|why|amount|brief|venue|handover|forecast|[0-9$]/i.test(t)){
   const root=el(screenName),work=root.querySelector('.work')
   const help=work?.rescueHelp?.()
   const guide=screenName==='teams'?'Select a venue, then choose a task and check the invoice. Completing a task never posts a credit.':screenName==='partners'?'Choose a venue, review the invoice lines and edit the recommendation before downloading. A draft never posts money.':'Open the detailed Pro review to inspect an invoice and compare actions.'
   say('Rescue · '+(help?.explanation||guide))
   const actions=help?.actions||[]
   const open=work?.querySelector('.openStudio')
   if(open)actions.push(['Open Pro review',()=>open.click()])
   for(const [label,run] of actions){
     const b=document.createElement('button');b.type='button';b.textContent=label
     b.onclick=()=>{chat.close();if(work.isConnected&&root.id===screenName)run()}
     reply.append(b)
   }
   status.textContent='LOCAL GUIDE';delete ask.dataset.busy;return
 }
 const prev=last;
 const live=!/where|how do|how can|when|find|open|go to|import|upload/i.test(t)&&/\b(my|current|today|today's|left|remaining|summary|reorder|running low|so far)\b/i.test(t)&&/stock|inventory|summary|sales|profit|margin|reorder|running low|left|waste/i.test(t);
 const sample=/\b(demo|sample|example)\b/i.test(t)&&!stock.length&&!/invoice/i.test(t);
 let idx=live?17:classify(t);
 const page=routes[screenName]||'Home';
 const smallTalk=/^(hi|hello|hey|good morning|good afternoon|how are you|thanks|thank you)[!.? ]*$/i.test(t);
 
 if(smallTalk||/where am i/i.test(t))idx=-1;
 if(live||sample){
   const target=/bakery|bread|bake/i.test(t)?1:/grocery|retail/i.test(t)?2:/caf|coffee/i.test(t)?0:prev>=6&&prev<=8?prev-6:kind;
   const total=k=>events.reduce((n,a)=>n+(a[k]||0),0);
   const summary=stock.length?(demo?'Example':'Current shift')+' · Sales '+price(total('sale'))+', waste '+price(total('waste'))+', after listed costs and waste '+price(total('sale')-total('cost')-total('waste'))+'. '+stock.map(s=>s.name+' '+s.q+' '+s.unit+(s.q<=s.min?' (reorder)':'')).join(' · '):'No stock entered yet. Open Business Overview to add it or ask for a café, bakery or grocery example.';
   say('Rescue · '+(live?summary:'I can start a synthetic '+kinds[target]+' shift. Choose the button below to load it.'));
   status.textContent='LOCAL SHIFT ASSISTANT';last=live?17:target+6;go.href='#shift';go.hidden=false;
   go.textContent=live?'Open Business Overview →':'Start '+kinds[target]+' example →';go.dataset.example=live?'':String(target);
   delete ask.dataset.busy;return
 }
 go.dataset.example='';
 let answer=idx<0?'I can help with stock, recipes, sales, waste and invoices. Which one would you like to work on?':intents[idx][3];
 if(smallTalk)answer=/thank/i.test(t)?'You’re welcome. Want to keep going with '+(intents[prev]?.[0]||page)+'?':'Hi! You’re on '+page+'. Are you looking at costs, checking invoices or running a shift?';
 if(idx===prev&&idx>=0)answer='Next, '+({12:'open Review and check pack sizes before using the totals.',13:'change one fee at a time and watch the minimum price.',16:'use one row per product. Unit price is the amount per sale, excluding GST.',17:'open Shift log to check the entries behind the totals.'}[idx]||'use the link below. '+answer);
 if(/where am i/i.test(t))answer='You’re on '+page+'. What would you like to find?';
 // A question typed before the privacy notice was visible must stay local.
 const external=geminiEnabled&&!/[\d$@\n\r\t]/.test(t);
 status.textContent=external?'ASKING GEMINI…':'CHECKING LOCAL AI…';
 try{
 if(external){answer=await cloudReply(t)}else{
 const lm=globalThis.LanguageModel;
 if(!lm||await lm.availability()!=='available')throw Error();
 model??=await lm.create({initialPrompts:[{role:'system',content:'You are Rescue, a friendly food business app assistant. Answer in plain English in at most 45 words. Use only these app facts: '+intents.map(i=>i[3]).join(' ')+' Never invent numbers or perform calculations. Never claim actions were taken. Converse normally, respond to greetings and follow-ups. Ask for clarification when needed. No markdown.'}]});
 const result=await model.prompt('Current page: '+page+'. Suggested guidance: '+answer+'. Previous topic: '+(intents[prev]?.[0]||'none')+'. Question: '+t,{signal:AbortSignal.timeout(15000)});
 if(!result.trim())throw Error();answer=result;status.textContent='ON-DEVICE GENERATIVE AI'}
 }catch{model=null;status.textContent=external?'AI UNAVAILABLE · LOCAL GUIDE':'LOCAL GUIDE'}
 finally{delete ask.dataset.busy}
 if(myEpoch!==helpEpoch)return
 say('Rescue · '+answer);if(idx>=0)last=idx;
 if(idx>=0&&hosted){
 neb.hidden=false;neb.dataset.topic=String(idx);nebAsk.hidden=!connected;
 el('nebNote').textContent=connected?'Send only the standard “'+intents[idx][0]+'” topic to Nebius DeepSeek? Your words and records stay here. Uses one of four shared daily requests.':'Nebius unavailable. Local answers still work.';
}
if(idx>=0){go.href='#'+intents[idx][2];go.textContent='Open '+routes[intents[idx][2]]+' →';go.hidden=false}
}
for(const label of ['How do I compare invoices?','Show my shift summary','How much should I charge?','How do I log waste?']){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{el('questionIdeas').open=false;ask.querySelector('input').focus();respond(label)};topics.append(b)}
ask.onsubmit=e=>{e.preventDefault();if(ask.dataset.busy)return;const input=ask.querySelector('input'),t=input.value.trim();if(t&&!ask.dataset.busy){input.value='';respond(t)}};
})();

function sheet(raw){
 if(!raw.includes('\t'))return raw;
 return raw.trimEnd().split(/\r?\n/).map(row=>row.split('\t').map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\n')
}
$('pasteRun').onclick=()=>{
 const k=$('slot').value,v=$('pasted').value;
 if(!v.trim()||v.length>500000){$('pasteNote').textContent='Paste up to 500 KB of text.';return}
 let data=sheet(v);
 if($('pasteType').value==='lines'){
 const rows=v.trim().split(/\r?\n/).map(photoLine);
 if(rows.some(x=>!x)){$('pasteNote').textContent='Check every line against the example. No lines imported.';return}
 data=TEMPLATE.split('\n')[0]+'\n'+rows.map(x=>[x.item,x.pack_size,x.unit,x.pack_count,x.price].join(',')).join('\n')
 }
 readFile(new File([data],'Pasted-'+k+'.csv'),k);$('pasted').value='';$('pasteNote').textContent='';visit('compare')
};
$('photoJump').onclick=()=>{visit('manual');const box=$($('slot').value+'_scan');box.open=true;box.scrollIntoView()};
function planPrice(values){
 const [cost,sale,fee,ship,pay,target,qty]=values.map((v,i)=>{
 if(!(i===6?/^[1-9]\d{0,5}$/:/^\d{1,6}(\.\d{1,2})?$/).test(v))throw Error('Enter amounts and rates with up to two decimals and a whole sales quantity.');
 return i===6?+v:Math.round(+v*100)
 });
 const rates=fee+ship+pay,left=10000-rates-target;
 if(!cost||!sale||left<=0)throw Error('Use positive cost and price. Fees and target must total less than 100%.');
 const net=sale*(10000-rates)-cost*10000;
 return {margin:net/sale/100,gap:target/100-net/sale/100,floor:Math.ceil(cost*10000/left),weekly:Number((BigInt(net)*BigInt(qty)+(net<0?-5000n:5000n))/10000n)}
}
function updatePlan(){
 const fields=$('singleItem').querySelectorAll('input')
 const values=Object.fromEntries([...fields].map(i=>[i.name,i.value.trim()]))
 const {cost,sale,target,qty,fee,ship,pay}=values
 const money=c=>(c<0?'−':'')+'A$'+(Math.abs(c)/100).toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2})
 const hint=$('priceHint')
 for(const id of ['priceFloor','priceMargin','priceWeek'])$(id).textContent='—'
 $('priceGoal').textContent='Per item at your target margin'
 if(!cost||!sale||!target||!qty){
   hint.textContent='Enter your costs, price, target and weekly sales, or try the sample.'
   return
 }
 try{
   const r=planPrice([cost,sale,fee||'0',ship||'0',pay||'0',target,qty])
   const change=r.floor-Math.round(Number(sale)*100)
   $('priceFloor').textContent=money(r.floor)
   $('priceGoal').textContent='Per item for a '+Number(target)+'% margin'
   $('priceMargin').textContent=r.margin.toFixed(2)+'%'
   $('priceWeek').textContent=money(r.weekly)
   hint.textContent=change>0?'Raise your price by '+money(change)+' per item to reach your target.':
     change===0?'Your price meets the target at the minimum price.':'Your price is '+money(-change)+' above the minimum per item.'
 }catch(e){hint.textContent=e.message}
}
function loadPrice(values){
 for(const i of $('singleItem').querySelectorAll('input'))i.value=values?.[i.name]??''
 $('priceSource').textContent=values?'Example':''
 updatePlan()
}
$('singleItem').oninput=()=>{
 if($('priceSource').textContent)$('priceSource').textContent=$('priceSource').textContent==='Batch'?'':'Edited example'
 updatePlan()
}
$('priceDemo').onclick=()=>loadPrice({cost:'6.07',sale:'10',fee:'15',ship:'12',pay:'3',target:'30',qty:'100'})
$('priceClear').onclick=()=>{loadPrice();$('singleItem').querySelector('input').focus()}

// One working batch per tab. Keep production figures separate from invoice estimates.
function setupCupGuide(){
 const guide=el('details',{id:'cupGuide'})
 guide.innerHTML=`
 <summary>Cost per cup <span>Shot guide &amp; batch calculator</span></summary>
 <div class="cupGrid">
  <div>
   <h3>Coffee per shot</h3>
   <p>Start with dry grounds. Weigh your basket before and after filling it. These ranges are a guide.</p>
   <div class="dosePills"><span>Single<b>7–10 g</b></span><span>Double<b>18–20 g</b></span><span>Triple<b>21–24 g</b></span></div>
   <p>An 18 g double split across two cups uses 9 g each. The weight of the brewed espresso is different.</p>
   <h3>Count the same drinks</h3>
   <p>Choose one batch or shift. For each ingredient, add deliveries to opening stock, then subtract closing stock. Exclude stock used for other products.</p>
   <div class="cupPair"><label>Count by<select id="cupBasis"><option value="made">Cups made</option><option value="sold">Cups sold (POS)</option></select></label><label>Number of cups<input id="cupCount" inputmode="numeric" maxlength="7" placeholder="e.g. 100"></label></div>
   <p id="cupTip"></p>
   <div class="cupActions"><button id="cupExample">Try 100 lattes</button><button id="cupClear">Clear batch</button></div>
  </div>
  <div>
   <h3>Ingredients used</h3>
   <p>Enter totals for all cups. Use AUD excluding GST. For beans and milk, enter the price per kg or litre.</p>
   <div id="cupRows"></div>
   <button id="cupAdd">+ Add ingredient</button>
   <div class="cupBill" role="status" aria-atomic="true"><small id="cupSource"></small><strong id="cupAverage"></strong><span id="cupTotal"></span></div>
   <p>Only listed ingredients are included. Figures stay in this tab until you clear them or reload.</p>
   <button id="cupApply" disabled>Use cost in pricing ↓</button>
  </div>
 </div>`
 $('pricePlan').prepend(guide)
 guide.open=location.hash==='#simulate'&&new URLSearchParams(location.search).get('cup')==='1'
 const list=$('cupRows'), count=$('cupCount'), basis=$('cupBasis')
 const num=s=>/^\d{1,7}(?:\.\d{1,4})?$/.test(s.trim())?Number(s):NaN
 const fmt=n=>n.toLocaleString('en-AU',{maximumFractionDigits:4})
 const aud=n=>'A$'+n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2})
 let example=false,average=null
 function calculate(){
   const cups=/^\d+$/.test(count.value)?Number(count.value):0
   const sold=basis.value==='sold'
   $('cupTip').textContent=sold?'Enter drink quantities from your POS, excluding refunds. Waste and unsold drinks raise the cost per sale.':'Include staff drinks and remakes you made. Waste can raise the average above your basket dose.'
   let total=0,valid=cups>0
   for(const line of list.children){
     const [name,quantity,rate]=line.querySelectorAll('input')
     const unit=line.querySelector('select').value
     const large=unit==='kg'||unit==='L'
     const base=unit==='kg'?'g':unit==='L'?'mL':unit
     const used=num(quantity.value),price=num(rate.value)
     const cost=used*price/(large||unit==='each'?1:1000)
     const ok=name.value.trim()&&used>0&&price>0&&(unit!=='each'||Number.isInteger(used))
     line.querySelector('.cupRate').textContent='A$ / '+(base==='g'?'kg':base==='mL'?'L':'item')
     line.querySelector('output').textContent=!ok?'Enter a name, positive quantity and price.'+(unit==='each'?' Use whole items.':''):
       aud(cost)+' total'+(cups?' · '+fmt(used*(large?1000:1)/cups)+' '+(base==='each'?'items':base)+' / cup · '+fmt(cost*100/cups)+'¢ / cup':'')
     if(!ok)valid=false
     else total+=cost
   }
   average=valid?total/cups:null
   $('cupSource').textContent=(example?'Example batch · ':'')+'Ingredients · AUD ex GST'
   $('cupAverage').textContent=!cups?'Enter a whole cup count above zero':!valid?'Complete each ingredient':aud(average)+' per cup '+basis.value
   $('cupTotal').textContent=valid?aud(total)+' across '+fmt(cups)+' cups · '+fmt(average*100)+'¢ each':''
   $('cupApply').disabled=!valid||average<0.005||average>=999999
 }
 function add(name='',quantity='',unit='g',price=''){
   const row=el('div',{class:'cupRow'})
   row.innerHTML=`<div class="cupName"><label>Ingredient<input maxlength="48" placeholder="e.g. Milk"></label><button>Remove</button></div>
    <div class="cupAmounts"><label>Total used<input inputmode="decimal" maxlength="12"></label><label>Unit<select><option>g</option><option>kg</option><option>mL</option><option>L</option><option>each</option></select></label><label><span class="cupRate"></span><input inputmode="decimal" maxlength="12"></label></div><output></output>`
   const inputs=row.querySelectorAll('input')
   inputs[0].value=name
   inputs[1].value=quantity
   inputs[2].value=price
   row.querySelector('select').value=unit
   const remove=row.querySelector('button')
   if(!list.children.length)remove.hidden=true
   remove.onclick=()=>{row.remove();calculate();$('cupAdd').focus()}
   list.append(row)
   return inputs[0]
 }
 function reset(sample){
   example=sample
   list.replaceChildren()
   count.value=sample?'100':''
   basis.value='made'
   if(sample){
     add('Coffee beans','1800','g','36')
     add('Milk','18','L','2')
   }else add('Coffee beans')
   calculate()
 }
 $('cupAdd').onclick=()=>{add().focus();calculate()}
 $('cupClear').onclick=()=>{reset(false);count.focus()}
 $('cupExample').onclick=()=>{
   if((count.value||list.children.length>1||[...list.querySelectorAll('input')].some((i,k)=>k?i.value:i.value!=='Coffee beans'))&&!confirm('Replace this batch with the latte example?'))return
   reset(true)
 }
 guide.oninput=calculate
 $('cupApply').onclick=()=>{
   const field=$('singleItem').querySelector('[name=cost]')
   if(field.value&&!confirm('Replace the current item cost with the batch average rounded to cents?'))return
   $('singleItem').open=true
   field.value=(Math.round((average+Number.EPSILON*average)*100)/100).toFixed(2)
   $('priceSource').textContent=example?'Example batch':'Batch'
   updatePlan()
   field.focus()
   field.scrollIntoView({block:'center'})
 }
 reset(false)
}
setupCupGuide()

import {xeroBill,purchase,readTable,sheetRows,recognise} from './intake.js'
import {readDocument} from './documents.js'
function setupPurchase(){
 const root=$('intake')
 root.innerHTML=`
 <p>Start with today’s bill. You can check one price now and compare it when the next order arrives.</p>
 <nav class="billSteps" aria-label="Purchase steps"><button type="button" data-field="billVenue">1. Bill</button><button type="button" data-field="billItems">2. Items</button><button type="button" data-field="billTax">3. Total</button></nav>
 <div class="billLayout">
 <div>
 <label class="billDrop">Read a bill on this device
 <span>CSV (including one Xero bill), Excel (.xlsx), PDF or photo · 8 MB max</span>
 <input id="billFile" type="file" accept=".csv,.xlsx,.pdf,.jpg,.jpeg,.png,.webp"></label>
 <p id="readStatus" role="status">Or enter a purchase below. For one bag of beans, use 1 unit per pack and 1 pack bought.</p>
 <div id="billPreview"></div>
 <h3 class="billStep">1. Bill details</h3><div class="billGrid">
 <label>Venue<input id="billVenue" maxlength="60" placeholder="Shop name"></label>
 <label>Supplier<input id="billVendor" maxlength="60" placeholder="Supplier name"></label>
 <label>Purchase date<input id="billDate" type="date"></label>
 <label>Bill reference<input id="billRef" maxlength="80" placeholder="Invoice or unique receipt ID"></label>
 </div>
 <h3 class="billStep">2. Items purchased</h3><div id="billItems"></div>
 <button class="btn ghost" id="addBillItem">+ Add item</button>
 </div>
 <div class="billSide">
 <h3>3. Check the total</h3>
 <p>Use AUD and the same GST basis for every amount. Split mixed tax bills first.</p>
 <label>GST basis<select id="billTax"><option value="">Choose GST</option><option value="ex">Excluding GST</option><option value="inc">Including GST</option><option value="free">GST-free</option></select></label>
 <div class="billGrid">
 <label>Freight (A$)<input id="billFreight" inputmode="decimal" value="0"></label>
 <label>Discount (A$)<input id="billDiscount" inputmode="decimal" value="0"></label>
 </div>
 <label>Bill total (A$)<input id="billTotal" inputmode="decimal" placeholder="From the invoice"></label>
 <p>Goods + freight − discount. Unit prices use the pack price before these bill adjustments.</p>
 <button class="btn primary" id="reviewBill">Review purchase →</button>
 <div id="billCheck" role="status"></div>
 <div id="billApproval" hidden>
 <label class="checkline"><input type="checkbox" id="billVerified"> I checked the source, quantities, prices, matches and GST.</label>
 <p id="billPrivacy"></p><button class="btn primary" id="postBill" disabled>Save purchase</button></div>
 <button class="btn ghost" id="clearBill">Clear entry</button>
 </div></div>`
 for(const step of root.querySelectorAll('.billSteps button'))step.onclick=()=>{
   const target=$(step.dataset.field)
   const field=target.querySelector('input')||target
   field.focus({preventScroll:true})
   field.scrollIntoView({block:'center'})
 }
 const list=$('billItems'),check=$('billCheck'),preview=$('billPreview'),status=$('readStatus')
 let pendingMap=null,recalledScope=null
 const scope=()=>JSON.stringify([clean(get('billVenue')),clean(get('billVendor')),get('billTax')])
 root.addEventListener('historyUpdated',()=>{
   if(reviewed){invalidate();check.textContent='History changed. Review the purchase again.'}
   pendingMap=null
 })
 let reviewed=null,source='Manual',ticket=0,sourceTax='',sourceDate=''
 const get=id=>$(id).value.trim()
 function invalidate(){
   reviewed=null
   check.replaceChildren()
   $('billApproval').hidden=true
   $('billVerified').checked=false
   $('postBill').disabled=true
 }
 function add(v={}){
   if(list.children.length>=100){status.textContent='Maximum 100 items.';return}
   const row=el('fieldset',{class:'billGrid'})
   row.innerHTML=`<legend>Purchase item</legend>
    <label>Product<input name="item" maxlength="160" placeholder="Coffee beans"></label>
    <label>Grade or variant (optional)<input name="grade" maxlength="80" placeholder="e.g. Premium"></label>
    <label>Code (optional)<input name="sku" maxlength="80"></label>
    <label>Size per unit<input name="size" inputmode="decimal" placeholder="e.g. 900"></label>
    <label>Measure<select name="unit"><option value="">Choose unit</option><option>g</option><option>kg</option><option>mL</option><option>L</option><option>each</option><option>dozen</option></select></label>
    <label>Units per pack<input name="count" inputmode="numeric" placeholder="e.g. 1"></label>
    <label>Packs bought<input name="ordered" inputmode="numeric" placeholder="e.g. 1"></label>
    <label>Price per pack (A$)<input name="price" inputmode="decimal" placeholder="e.g. 34.00"></label>
    <button class="btn ghost" type="button">Remove</button>
    <output></output>`
   if(v.row){row.dataset.row=v.row;row.querySelector('legend').textContent='Source row '+v.row}
   for(const field of row.querySelectorAll('input,select')){
     const val=v[field.name]||''
     field.value=field.name==='unit'?[...field.options].find(o=>o.value.toLowerCase()===val.toLowerCase())?.value||'':val
   }
   row.querySelector('button').onclick=()=>{row.remove();if(!list.children.length)add();invalidate()}
   list.append(row)
   row.oninput=()=>{
     const {size,count,unit,price,ordered}=row.elements
     const out=row.querySelector('output')
     out.textContent=''
     if(![size,count,price].every(i=>/^\d+(\.\d+)?$/.test(i.value)))return
     const b={size:+size.value,count:+count.value,unit:unit.value,price:+price.value}
     const m=compareMatch({a:b,b})
     if(m.reliable)out.textContent='Pack rate · '+unitMoney(m.unitB)+'/'+m.displayUnit+(/^[1-9]\d{0,5}$/.test(ordered.value)?' · '+money(b.price*Number(ordered.value))+' for this line':'')
   }
   row.oninput()
   return row
 }
 function fields(){
   const meta={source}
   for(const key of ['Venue','Vendor','Date','Ref','Tax','Freight','Discount','Total'])meta[key.toLowerCase()]=get('bill'+key)
   if(recalledScope&&scope()!==recalledScope)throw Error('Venue, supplier or GST changed. Check and reload the columns.')
   if(sourceTax&&meta.tax!==sourceTax)throw Error('GST differs from the source. Check your file.')
   if(sourceDate&&meta.date!==sourceDate)throw Error('Check the purchase date against the file. Use YYYY-MM-DD.')
   const items=[...list.children].map((row,i)=>({row:Number(row.dataset.row)||(pendingMap?pendingMap.items.length+2+i:i+1),...Object.fromEntries([...row.querySelectorAll('input,select')].map(x=>[x.name,x.value.trim()]))}))
   return purchase(meta,items,records)
 }
 function loadItems(items){
   if(!items.length||items.length>100)throw Error('Check the source and enter the items manually.')
   if(list.querySelector('input:not([type=hidden])')&&[...list.querySelectorAll('input,select')].some(x=>x.value)&&!confirm('Replace the current item rows with this file?'))return
   root.dataset.started='yes';invalidate()
   list.replaceChildren()
   sourceTax=items[0].tax||'';sourceDate=items[0].date||''
   $('billTax').value=sourceTax
   $('billDate').value=sourceDate
   items.forEach(add)
   status.textContent='Review '+items.length+' suggested row(s). Fill missing fields and check for omitted items.'
   $('reviewBill').disabled=false
   return true
 }
 function map(rows,roles){
   const choices=['item','sku','grade','pack_size','unit','pack_count','packs_ordered','pack_price','gst_basis','invoice_date']
   const grid=el('div',{class:'billGrid'})
   const selects=rows[0].map((h,i)=>{
     const sel=el('select')
     sel.add(new Option('Skip column',''))
     for(const key of choices)sel.add(new Option(key.replaceAll('_',' '),key))
     sel.value=choices.includes(roles[i])?roles[i]:''
     grid.append(el('label',{},h+' · '+rows[1][i],sel))
     return sel
   })
   const header=JSON.stringify(rows[0])
   let selectedScope=null
   const recall=el('button',{class:'btn ghost',text:'Use saved columns for this supplier',onclick:()=>{
     const key=scope(),saved=billMaps.get(key)
     if(saved?.header!==header)return status.textContent='No matching columns for this venue, supplier and GST basis in this tab.'
     selects.forEach((sel,i)=>sel.value=saved.roles[i])
     grid.oninput()
     selectedScope=key
     status.textContent='Check these columns and load the rows again.'
   }})
   preview.append(recall,bodyLine('Match columns using the first row. Use full pack prices. Convert line totals to pack prices before import.'),grid,
   el('button',{class:'btn ghost',text:'Load item rows',onclick:()=>{
     try{
       const roles=selects.map(s=>s.value)
       const items=readTable(rows,roles)
       if(selectedScope&&scope()!==selectedScope)throw Error('Check the saved columns again for this venue, supplier and GST.')
       const tax=get('billTax')
       if(loadItems(items)){
         if(!sourceTax)$('billTax').value=tax
         pendingMap={header,roles,items}
         recalledScope=selectedScope
       }
     }catch(e){status.textContent=e.message}
   }}))
   grid.oninput=()=>{invalidate();selectedScope=pendingMap=null;$('reviewBill').disabled=true}
 }
 function reset(){
   ticket++;pendingMap=recalledScope=null
   invalidate();preview.replaceChildren();list.replaceChildren();list.inert=false
   delete root.dataset.started
   source='Manual';sourceDate=sourceTax=''
   for(const input of root.querySelectorAll('input,select'))if(input.type!=='checkbox')input.value=input.defaultValue||''
   $('billVenue').value=$('defaultVenue').defaultValue||''
   $('reviewBill').disabled=false
   add()
   status.textContent='Or enter a purchase below. For one bag of beans, use 1 unit per pack and 1 pack bought.'
 }
 root.addEventListener('connectedBill',event=>{
   const bill=event.detail
   if(!confirm('Replace the current purchase entry with '+bill.ref+' for review?'))return
   reset()
   source='Xero'
   loadItems(bill.items)
   $('billVendor').value=bill.vendor
   $('billRef').value=bill.ref
   status.textContent='Xero · '+bill.tax+' · '+bill.basis+' · invoice total '+money(bill.total)+'. Enter pack details and the matching total on the selected GST basis.'
   visit('purchase')
 })
 $('billFile').onchange=async e=>{
   const file=e.target.files[0]
   if(!file)return
   if(([...list.querySelectorAll('input,select')].some(i=>i.value)||get('billRef')||get('billTotal')||get('billVendor')||get('billDate')||get('billTax')||get('billVenue')!==$('defaultVenue').defaultValue)&&!confirm('Clear the current entry and read this file?')){e.target.value='';return}
   reset()
   const request=ticket
   $('reviewBill').disabled=true
   source=file.name.split('.').pop().toUpperCase()
   status.textContent='Reading on this device…'
   list.inert=true
   try{
     const data=await readDocument(file,scanImage)
     if(ticket!==request)return
     if(data.table!==undefined){
       const {rows,roles}=sheetRows(data.table)
       const xero=xeroBill(rows)
       if(xero){
         loadItems(xero.items)
         $('billVendor').value=xero.vendor
         $('billRef').value=xero.ref
         status.textContent='Xero · '+xero.tax+'. Confirm AUD, GST basis, pack sizes and total against the bill.'
         return
       }
       status.textContent=rows.length-1+' rows found. Check the columns below.'
       map(rows,roles)
     }else{
       const text=data.text||''
       if(text.length>150000)throw Error('Use a shorter document.')
       preview.append(el('details',{open:''},el('summary',{text:'Check extracted text'}),el('pre',{text:text||'No readable text.'})))
       const matches=recognise(text)
       if(matches.length)loadItems(matches)
       else{status.textContent='No clear pack lines. Enter the purchase from the preview below.';$('reviewBill').disabled=false}
     }
   }catch(err){
     if(ticket!==request)return
     status.textContent='Could not read this bill. '+err.message+' Clear entry to type it manually.'
   }finally{if(ticket===request)list.inert=false}
 }
 root.addEventListener('input',e=>{root.dataset.started='yes';if(!['rememberColumns','billVerified','billFile'].includes(e.target.id))invalidate()})
 $('addBillItem').onclick=()=>{invalidate();add()?.querySelector('input').focus()}
 $('clearBill').onclick=()=>{reset();$('billVenue').focus()}
 $('billVerified').onchange=()=>{$('postBill').disabled=!reviewed||!$('billVerified').checked}
 $('reviewBill').onclick=()=>{
   invalidate()
   try{
     reviewed=fields()
     check.append(el('strong',{text:amount(reviewed.total)+' · Total matches'}))
     const r=reviewed
     check.append(bodyLine([r.venue,r.vendor,r.ref,r.date,r.source,'AUD',{ex:'Excluding GST',inc:'Including GST',free:'GST-free'}[r.tax]].join(' · ')),
       bodyLine('Goods '+amount(r.subtotal)+' + freight '+amount(r.freight)+' − discount '+amount(r.discount)))
     if(pendingMap)check.append(el('label',{class:'checkline'},el('input',{type:'checkbox',id:'rememberColumns'}),'Reuse these columns in this tab for this venue, supplier and GST basis.'))
     for(const l of reviewed.lines){
       const b=l.b
       const original=pendingMap?.items.find(x=>x.row===b.row)
       if(original)check.append(el('details',{},el('summary',{text:'Original row '+b.row}),bodyLine([original.item,original.grade,original.sku,(original.ordered||'?')+' packs',(original.count||'?')+' × '+original.size+' '+original.unit,'A$'+original.price].filter(Boolean).join(' · '))))
       check.append(bodyLine('Row '+b.row+' · '+(b.sku?b.sku+' · ':'')+b.ordered+' × '+money(b.price)+' = '+amount(Math.round(b.price*100)*b.ordered)))
       const m=compareMatch({a:l.a||l.b,b:l.b})
       check.append(bodyLine(l.b.item+(l.b.grade?' · '+l.b.grade:'')+' · '+(l.a?l.a.count+' × '+l.a.size+' '+l.a.unit+' → ':'')+l.b.count+' × '+l.b.size+' '+l.b.unit+' · '+(l.a?l.priorDate+' · '+unitMoney(m.unitA)+' → '+unitMoney(m.unitB)+'/'+m.displayUnit+' · '+pctText(m.pct):unitMoney(m.unitB)+'/'+m.displayUnit+' · Waiting for next purchase')))
     }
     $('billPrivacy').textContent=storageError?storageError:savedCopy===null?'Tab only. Reloading clears history. Enable device storage in Business settings to keep prices.':'Confirmed prices will be kept on this device. The file is never saved.'
     $('billApproval').hidden=false
   }catch(e){check.textContent=e.message}
   check.scrollIntoView({block:'nearest'})
 }
 $('postBill').onclick=async ()=>{
   if(!reviewed||!$('billVerified').checked)return
   try{
     const record=fields()
     const mapping=$('rememberColumns')?.checked?pendingMap:null,key=scope()
     await persist([...records,record])
     if(mapping)billMaps.set(key,mapping)
     if(state.sample){$('results').hidden=true;clearQuote()}
     watchTab='trends';syncWatch(seriesId(record))
     reset();visit('ledger');note('Purchase recorded · '+record.ref+' · Open a line to check delivery.')
   }catch(e){invalidate();check.textContent=e.message}
 }
 reset()
}
setupPurchase()
refreshDirectory()

function correction(f){
 const {r,l,m}=f
 const box=el('details',{class:'correction'},el('summary',{text:'Check history or correct values'}))
 if(r.sample)return bodyLine('Example history · Use real purchases to record corrections.')
 for(const v of l.revisions||[])box.append(bodyLine(v.at.slice(0,10)+' · Before edit · '+(v.ordered??'Unknown')+' packs · '+unitMoney(v.price)+' per pack · weekly use '+(v.usage??'unknown')+(v.total==null?'':' · bill '+amount(v.total))+' · '+v.reason))
 const inputs={}, msg=el('p',{role:'status'})
 function field(key,name,value=''){
  inputs[key]=el('input',{value, maxlength:key==='reason'?160:18})
  box.append(el('label',{},name,inputs[key]))
 }
 if(r.intake){
  box.append(bodyLine('Only the latest bill without linked actions can be repriced. Check the corrected total against your invoice.'))
  field('ordered','Packs bought',l.b.ordered)
  field('price','Pack price (AUD)',l.b.price.toFixed(2))
  field('total','Full bill total (AUD)',(r.total/100).toFixed(2))
 }
 if(l.a)field('usage','Weekly use ('+m.displayUnit+')',l.usage??'')
 field('reason','Reason for change')
 box.append(el('button',{class:'btn',text:'Save correction',onclick:async()=>{
  try{
   const values={usage:'',...Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.value.trim()]))}
   await persist(revise(records,r,l,values))
   if($('priorPrices').value){$('priorPrices').value='';usePrior()}
   syncWatch();note('Correction recorded. Open the item to review previous values.')
  }catch(e){msg.textContent=e.message}
 }}),msg)
 return box
}

function activeImpact(){
 const result=state.result
 if(!result)return
 const data=result.rows.map(m=>({m,track:rowKey(m),reason:isCounted(m,state.decisions)?'':'Review match',usage:state.usage[rowKey(m)],usageSource:usageSource(m)||'Entered',prior:m.a.invoiceDate,priorRef:m.a.reference}))
 for(const b of result.onlyB)data.push({m:{b},reason:'Unmatched product'})
 for(const x of data)Object.assign(x,{date:x.m.b.invoiceDate,vendor:state.prior?.vendor,venue:state.prior?.venue,tax:state.tax,source:state.sample?'Sample':x.m.b.kind})
 showReport($('purchaseEvidence'),data,(state.sample?'Sample data · ':'')+comparisonPeriod()+' AUD · '+({inc:'GST included',ex:'GST excluded',free:'GST free',example:'Example prices'}[state.tax]),nextStep,deskDownload)
}

// Optional account. No storage or requests until explicit sign-in.
function ownerTools(){
 let token='',files=[],busy=false
 const login=$('ownerLogin'),tools=$('ownerTools'),venue=$('ownerVenue'),msg=$('ownerMsg')
 const control=name=>tools.querySelector('[data-task="'+name+'"]')
 async function call(action,body={}){
  const res=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...body})})
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Accounts unavailable on this host.')
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Account unavailable.')
  return data
 }
 async function refresh(){
  const listing=await call('list')
  files=listing.files
  const connections=listing.connections||[]
  $('linkedSources').hidden=!connections.length
  $('linkedProvider').replaceChildren(...connections.map(name=>new Option(name==='xero'?'Xero supplier bill':'Square completed order',name)))
  $('documentId').oninput=$('linkedProvider').onchange=()=>$('linkedReview').replaceChildren()
  $('linkedReview').replaceChildren()
  $('accountId').textContent='Your account ID · '+listing.account
  $('viewerList').replaceChildren()
  venue.onchange=()=>$('viewerList').replaceChildren()
  const names=new Set([...files.map(f=>f.venue),...records.filter(r=>!r.sample).map(r=>clean(r.venue))])
  venue.replaceChildren(...Array.from(names,n=>new Option(n+(files.some(f=>f.venue===n)?' · saved':''),n)))
  if(!names.size)venue.add(new Option('Record a purchase first',''))
  const plan=await call('plan')
  $('ownerPlan').textContent='Test plan · '+plan.status+(plan.trial||!plan.portal?' · 14-day trial on first subscription':'')
  control('checkout').hidden=!!plan.busy
  control('portal').hidden=!plan.portal
  control('save').disabled=!plan.paid
 }
 async function run(task){
  if(busy)return
  busy=true;msg.textContent='Working…'
  try{
   if(task==='logout'){
    for(const id of ['accountId','viewerList','sharedVenues'])$(id).replaceChildren()
    $('linkedReview').replaceChildren()
    $('documentId').value=''
    $('viewerId').value=''
    token='';files=[];venue.replaceChildren();tools.hidden=true;login.hidden=false;login.reset();msg.textContent='Signed out of this tab.';return
   }
   if(task==='login'){
    const password=$('ownerPass').value
    $('ownerPass').value=''
    token=(await call(task,{email:$('ownerEmail').value.trim(),password})).token
    login.hidden=true;tools.hidden=false
   }else if(['checkout','portal'].includes(task)){
    const dest=new URL((await call(task)).url)
    if(!['https://checkout.stripe.com','https://billing.stripe.com'].includes(dest.origin))throw Error('Invalid billing destination.')
    location.assign(dest.href);return
   }else if(task==='connection'){
    const provider=$('linkedProvider').value,documentId=$('documentId').value.trim(),box=$('linkedReview')
    box.replaceChildren()
    const data=await call(task,{provider,documentId})
    if(provider!==$('linkedProvider').value||documentId!==$('documentId').value.trim())throw Error('Selection changed. Fetch again.')
    if(provider==='xero'){
      box.append(bodyLine(data.vendor+' · '+data.ref+' · '+data.items.length+' lines · '+money(data.total)),
        el('button',{text:'Review purchase',onclick:()=>$('intake').dispatchEvent(new CustomEvent('connectedBill',{detail:data}))}))
    }else{
      const text=el('textarea')
      text.readOnly=true
      text.rows=5
      text.setAttribute('aria-label','Square sales for import')
      text.value=['product\tquantity\tunit price',...data.lines.map(l=>[l.name,l.qty,(l.price/100).toFixed(2)].join('\t'))].join('\n')
      box.append(bodyLine('Copy these AUD rows excluding GST. In Business Overview, use Import sales or stock → POS sales. Match product names to saved recipes and preview once.'),text,el('a',{href:'#shift',text:'Business Overview →'}))
    }
    msg.textContent='Ready for review. Nothing recorded.'
    return
   }else if(task==='shared'){
    const box=$('sharedVenues')
    box.replaceChildren()
    const {grants}=await call('shared')
    if(!grants.length)box.textContent='No shared venues.'
    for(const grant of grants){
      const output=bodyLine('')
      const button=el('button',{text:grant.venue+' · '+grant.owner_id})
      button.onclick=async()=>{
        output.textContent='Checking access…'
        try{
          const info=await call('summary',{venue:grant.venue,owner:grant.owner_id})
          output.textContent=info.purchases+' records · '+info.suppliers+' suppliers · '+info.open+' open issues · Last purchase '+info.latest
        }catch{output.textContent='Summary unavailable. Refresh access.'}
      }
      box.append(button,output)
    }
    msg.textContent='Shared venues checked.'
    return
   }else if(task!=='refresh'){
    const name=venue.value,file=files.find(f=>f.venue===name)
    if(!name||(!file&&task!=='save'))throw Error('Choose an available venue or refresh.')
    const rows=records.filter(r=>!r.sample&&clean(r.venue)===name)
    if(['members','share','revoke'].includes(task)){
     const viewer=$('viewerId').value.trim()
     $('viewerList').replaceChildren()
     if(task!=='members'){
       if(!confirm((task==='share'?'Share summary for ':'Revoke summary access for ')+name+' · '+viewer+'?')){msg.textContent='Cancelled.';return}
       await call(task,{venue:name,viewer})
     }
     const {members}=await call('members',{venue:name})
     if(venue.value===name){
       $('viewerList').textContent=members.length?'Viewers · '+members.map(v=>v.viewer_id).join(', '):'No viewers.'
     }
     msg.textContent='Access checked.'
     return
    }
    if(task==='pull'){
      const copy=validate((await call('read',{venue:name})).rows)
      if(!copy.every(r=>!r.sample&&clean(r.venue)===name))throw Error('Unexpected venue.')
      openRestore(copy,true)
      msg.textContent='Cloud history reviewed locally. Saving back requires a separate confirmation.'
      return
    }
    if(task==='read'){
     const copy=await call(task,{venue:name})
     deskDownload('venue-backup.json',backup(validate(copy.rows)))
    }else{
     if(task==='save'&&!rows.length)throw Error('No local purchases for this venue.')
     if(task==='save'&&file){
       const cloud=validate((await call('read',{venue:name})).rows)
       const review=reviewHistory(rows,cloud)
       if(review.additions.length)throw Error('Cloud purchases are missing here. Review cloud changes before saving.')
       if(review.conflicts.length&&!confirm(review.conflicts.length+' records differ. Overwrite those cloud records with local changes?')){msg.textContent='Cancelled.';return}
     }
     if(!confirm(task==='save'?'Upload '+rows.length+' records for '+name+' and replace its cloud copy?':'Delete the cloud backup for '+name+'?')){msg.textContent='Cancelled.';return}
     await call(task,{venue:name,updated:file?.updated,...(task==='save'?{rows}:{})})
    }
   }
   await refresh();msg.textContent='Account updated.'
  }catch(e){msg.textContent=e.message}finally{busy=false}
 }
 login.onsubmit=e=>{e.preventDefault();run('login')}
 tools.querySelectorAll('button[data-task]').forEach(b=>b.onclick=()=>run(b.dataset.task))
}
ownerTools()

// One-time catalogue entry points. Preserve existing hash routes on refresh.
{
 const url=new URL(location.href)
 const start=url.searchParams.get('start')
 if(['example','rescue','account'].includes(start)){
   url.searchParams.delete('start')
   history.replaceState(history.state,'',url.href)
   if(start==='example')$('btn-sample').click()
   if(start==='rescue')$('askStart').click()
   if(start==='account'&&$('owner')){$('owner').open=true;$('ownerEmail').focus()}
 }
}
