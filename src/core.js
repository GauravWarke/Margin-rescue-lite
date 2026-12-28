// Margin Rescue Lite - core logic. Pure functions, no DOM. All arithmetic lives here (never in a model).

// ---------- CSV ----------
export function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", inQ = false, start=0;
  const s = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') {if(i+1<s.length && !",\r\n".includes(s[i+1]))return []; inQ=false;}
      else cell += c;
    } else if (c === '"') {if(cell)return []; inQ=true;}
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      Object.defineProperty(row,"source",{value:s.slice(start,i)});
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];start=i+1;
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  Object.defineProperty(row,"source",{value:s.slice(start)});
  return inQ ? [] : rows;
}

const HEADER_ALIASES = {
  invoice_date:["invoice_date","invoicedate"],
  sku:["sku","item_code","product_code","barcode"],
  item: ["item", "description", "product", "name", "item_name", "desc"],
  pack_size: ["pack_size", "size", "pack_qty", "pack_quantity"],
  unit: ["unit", "uom", "units", "pack_unit"],
  pack_count: ["pack_count", "count", "per_pack", "units_per_pack", "multiplier"],
  grade:["grade"], price: ["pack_price","unit_price","line_total"], packs:["packs_ordered"], basis:["price_unit"], gst:["gst_basis"],
};

export function mapHeaders(headerRow) {
  const norm = headerRow.map((h) => h.trim().toLowerCase().replace(/[\s\-]+/g, "_").replace(/[^a-z0-9_]/g, ""));
  const map = {};
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    const idx = norm.findIndex((h) => aliases.includes(h));
    if (idx >= 0) map[key] = idx;
  }
  return map;
}

export function checkSource(rows){
 rows[0].forEach((name,i)=>{
   const key=name.toLowerCase().replace(/[^a-z]/g,'')
   if((key.includes('currency')||key==='ccy')&&rows.slice(1).some(r=>r[i]?.trim().toUpperCase()!=='AUD'))
     throw Error('Only AUD is supported. Check the currency on every row.')
   if(key.includes('discount')&&rows.slice(1).some(r=>r[i]?.trim()&&!/^0(?:[.]0+)?%?$/.test(r[i].trim())))
     throw Error('Check discounts first. Use net pack prices without a separate line discount column.')
 })
}
export function parseInvoice(text, label = "Invoice", single=false, tax=null) {
  const rows = parseCSV(text);
  const errors = [];
  if (rows.length < 2) return { label, lines: [], errors: ["File needs a header row and at least one item row."] };
  if(rows.length>301 || rows[0].some(h=>/gst|tax/i.test(h)&&h.trim().toLowerCase()!=="gst_basis") || Object.values(HEADER_ALIASES).some(names=>rows[0].filter(h=>names.includes(h.trim().toLowerCase().replace(/[\s-]+/g,"_").replace(/[^a-z0-9_]/g,""))).length>1))
    return {label,lines:[],errors:["Use the template with one column per field and up to 300 items. Verify GST separately."]};
  try{checkSource(rows)}catch(e){return {label,lines:[],errors:[e.message]}}
  const map = mapHeaders(rows[0]);
  const missing = ["item", "pack_size", "unit", "price"].filter((k) => map[k] === undefined);
  if (missing.length) {
    return { label, lines: [], errors: [`Missing column(s): ${missing.map((m) => (m === "price" ? "pack_price" : m)).join(", ")}. Expected: item, pack_size, unit, pack_count, pack_price.`] };
  }
  if(map.pack_count===undefined && !single)return {label,lines:[],errors:["Include pack_count or explicitly confirm single packs."]};
  const kind=rows[0][map.price].trim().toLowerCase().replace(/[ -]+/g,"_");
  if(!HEADER_ALIASES.price.includes(kind))return {label,lines:[],errors:["Confirm the price basis using the CSV mapper."]};
  const lines = [];
  for (let r = 1; r < rows.length; r++) {
    const raw = rows[r];
    if(raw.length!==rows[0].length){errors.push("Check column count on row "+(r+1));continue}
    const get = (k) => (map[k] === undefined ? "" : (raw[map[k]] ?? "").trim());
    if(get("invoice_date")&&!dayOK(get("invoice_date"))){errors.push("Row "+(r+1)+": use YYYY-MM-DD for invoice dates.");continue}
    const item = get("item");
    const size = parseNumber(get("pack_size"));
    const count = map.pack_count === undefined ? 1 : parseNumber(get("pack_count"));
    let price = parseNumber(get("price"));
    const basis=get("gst")||tax;
    if(map.gst!==undefined && (!["inc","ex","free"].includes(get("gst")) || (tax && tax!==get("gst")))){
      errors.push("Row "+(r+1)+": GST must match the invoice setting. Split mixed invoices.");continue;
    }
    const unit = get("unit");
    if(!unit||!(size>0&&price>0&&count>0&&Number.isInteger(count))||[get("pack_size"),get("pack_count")].some(v=>v.includes("$"))){
      errors.push("Row "+(r+1)+": check the positive pack size, unit, whole count and pack price. Enter 1 for a single pack.");continue;
    }
    if (!item) { errors.push(`Row ${r + 1}: no item name, skipped.`); continue; }
    const pack=normaliseQuantity({size,count,unit,price});
    if(get("packs")&&!/^[1-9]\d{0,5}$/.test(get("packs"))){errors.push("Row "+(r+1)+": check whole packs ordered.");continue}
    if(kind==="line_total"){
      const packs=parseNumber(get("packs"));
      if(!Number.isInteger(packs)||packs<=0||get("packs").includes("$")){errors.push("Row "+(r+1)+": line_total needs a positive whole packs_ordered.");continue}
      price/=packs;
    }else if(kind==="unit_price"){
      const per=normaliseQuantity({size:1,count:1,unit:get("basis"),price});
      if(!pack.ok||!per.ok||per.dimension!==pack.dimension){errors.push("Row "+(r+1)+": unit_price needs a compatible price_unit.");continue}
      price=price*pack.baseQty/per.baseQty;
    }
    lines.push({
      kind,basis,grade:get("grade"),ordered:get("packs")?parseNumber(get("packs")):null,
      id: `${label[0]}${r}`,
      row: r + 1,
      raw: raw.source,
      item, unit, size, count, price, sku:get("sku"),invoiceDate:dayOK(get("invoice_date"))?get("invoice_date"):null,
    });
  }
  const groups=new Map();
  for(const l of lines){
    const key=l.grade.toLowerCase()+"|"+l.item.toLowerCase().split(/\s+/).sort().join(" ");
    if(groups.has(key))l.duplicate=groups.get(key).duplicate=true;
    groups.set(key,l);
  }
  return { label, lines, errors };
}

export function parseNumber(v) {
  if (v === undefined || v === null) return NaN;
  const t=String(v).trim();
  if(!/^\$?(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,6})?$/.test(t)) return NaN;
  return Number(t.replace(/[$,]/g,""));
}

// ---------- Units ----------
const UNITS = {
  kg: ["mass", 1000], kilo: ["mass", 1000], kilogram: ["mass", 1000], kilograms: ["mass", 1000],
  g: ["mass", 1], gram: ["mass", 1], grams: ["mass", 1],
  l: ["volume", 1000], lt: ["volume", 1000], litre: ["volume", 1000], liter: ["volume", 1000], litres: ["volume", 1000], liters: ["volume", 1000],
  ml: ["volume", 1], millilitre: ["volume", 1], milliliter: ["volume", 1],
  each: ["count", 1], ea: ["count", 1], unit: ["count", 1], units: ["count", 1], pc: ["count", 1], pcs: ["count", 1], piece: ["count", 1], pieces: ["count", 1], item: ["count", 1],
  dozen: ["count", 12], doz: ["count", 12], dz: ["count", 12],
};
// Containers carry no reliable quantity on their own.
const CONTAINERS = ["case", "carton", "box", "tray", "pack", "bag", "bottle", "tub", "tin", "can", "sleeve", "bunch", "crate", "pail", "jar", "sack", "ctn"];

// Returns { ok, dimension, baseQty } or { ok:false, reason }
export function normaliseQuantity(line) {
  if (!Number.isFinite(line.price) || line.price <= 0) return { ok: false, reason: "Price is missing or not a number." };
  if (!Number.isFinite(line.size) || line.size <= 0) return { ok: false, reason: "Pack size is missing or not a number." };
  if (!Number.isInteger(line.count) || line.count <= 0) return { ok: false, reason: "Pack count must be a positive integer." };
  const u = (line.unit || "").toLowerCase();
  if (Object.hasOwn(UNITS,u)) {
    const [dimension, factor] = UNITS[u];
    if(dimension==="count"&&!Number.isSafeInteger(line.size*factor*line.count))return {ok:false,reason:"Use whole item quantities."};
    return { ok: true, dimension, baseQty: line.size * factor * line.count };
  }
  if (CONTAINERS.includes(u)) {
    return { ok: false, reason: `Unit "${line.unit}" is a container, not a measure. Add the contents (for example 1 L x 12) to compare it.` };
  }
  return { ok: false, reason: `Unknown unit "${line.unit || "(blank)"}".` };
}

const DISPLAY = {
  mass: { name: "kg", per: 1000 },
  volume: { name: "L", per: 1000 },
  count: { name: "each", per: 1 },
};

// ---------- Matching ----------
const STOP = new Set(["the", "a", "an", "of", "and", "with", "for", "fresh", "brand", "premium", "bulk"]);
const SYN = { choc: "chocolate", chocolat: "chocolate", cream: "cream", veg: "vegetable", tom: "tomato", tomatoes: "tomato", potatoes: "potato", eggs: "egg", oz: "", ctn: "", pkt: "" };
const UNIT_WORDS = new Set(Object.keys(UNITS).concat(CONTAINERS));

// Remove known size expressions only for suggestions. Retain variants and raw evidence.
export function productName(name){
 return String(name).toLowerCase()
  .replace(/\b(?:full\s+crm|fc)\s+milk\b/g,'full cream milk')
  .replace(/\b(?:\d+\s*[×x]\s*)?\d+(?:\.\d+)?\s*(?:kg|g|ml|l|litres?|liters?|grams?)(?:\s*[×x]\s*\d+)?\b/g,' ')
  .replace(/\s+/g,' ').trim()
}
export function tokens(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => (Object.hasOwn(SYN,t) ? SYN[t] : t))
    .filter((t) => t && !STOP.has(t) && !/^\d/.test(t) && !UNIT_WORDS.has(t))
    .map((t) => (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
}

export function similarity(a, b) {
  const A = new Set(tokens(productName(a))), B = new Set(tokens(productName(b)));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  const jaccard = inter / (A.size + B.size - inter);
  const overlap = inter / Math.min(A.size, B.size);
  const score=0.5 * jaccard + 0.5 * overlap;
  const numbers=s=>JSON.stringify(s.match(/\d+(?:\.\d+)?/g));
  return numbers(a)===numbers(b)?score:Math.min(0.8,score);
}

export const AUTO = 0.85;
export const MAYBE = 0.4;

// Greedy best-first one-to-one matching.
export function matchLines(a, b) {
  const pairs = [];
  for (const la of a) for (const lb of b) {
    if((la.grade||"").trim().toLowerCase()!==(lb.grade||"").trim().toLowerCase())continue;
    const code=!!la.sku && la.sku===lb.sku
    const alias=la.aliases?.includes(lb.item.toLowerCase().trim().replace(/\s+/g,' '))
    const s = code||alias ? 1 : similarity(la.item, lb.item);
    if (s >= MAYBE) pairs.push({ la, lb, score: s,code });
  }
  const signature=name=>name.toLowerCase().trim().split(/\s+/).sort().join(" ");
  const tied=new Set(), best=new Map();
  for(const p of pairs) for(const line of [p.la,p.lb]){
    if(!best.has(line)||best.get(line)<p.score){best.set(line,p.score);tied.delete(line)}
    else if(best.get(line)===p.score)tied.add(line);
  }
  const exact=p=>Number(signature(p.la.item)===signature(p.lb.item));
  pairs.sort((x,y)=>Number(y.code)-Number(x.code)||exact(y)-exact(x)||y.score-x.score);
  const usedA = new Set(), usedB = new Set(), matches = [];
  for (const p of pairs) {
    if (usedA.has(p.la.id) || usedB.has(p.lb.id)) continue;
    usedA.add(p.la.id); usedB.add(p.lb.id);
    matches.push({ a: p.la, b: p.lb, score: p.score, status: (!p.la.sku&&!p.lb.sku||p.la.sku===p.lb.sku) && p.score >= AUTO && signature(p.la.item)===signature(p.lb.item) && !tied.has(p.la) && !tied.has(p.lb) ? "auto" : "needs_check" });
  }
  return {
    matches,
    onlyA: a.filter((l) => !usedA.has(l.id)),
    onlyB: b.filter((l) => !usedB.has(l.id)),
  };
}

// ---------- Comparison ----------
export function compareMatch(m) {
  const qa = normaliseQuantity(m.a), qb = normaliseQuantity(m.b);
  const out = { ...m, reliable: false, reason: "", flags: [] };
  if((m.a.grade||"").trim().toLowerCase()!==(m.b.grade||"").trim().toLowerCase()){out.reason="Check product grades.";return out}
  if(m.a.invoiceDate&&m.b.invoiceDate&&m.a.invoiceDate>=m.b.invoiceDate){out.reason="Check dates. The previous invoice must be earlier.";return out}
  if(m.a.sku&&m.b.sku&&m.a.sku!==m.b.sku)out.flags.push("Different product codes · verify the variant");
  if(m.a.duplicate||m.b.duplicate){out.reason="Duplicate product. Resolve repeated rows or add variant names before comparing.";return out}
  if(m.a.basis!==m.b.basis){out.reason="GST bases differ.";return out}
  if (!qa.ok) { out.reason = `Old invoice: ${qa.reason}`; return out; }
  if (!qb.ok) { out.reason = `New invoice: ${qb.reason}`; return out; }
  if (qa.dimension !== qb.dimension) {
    out.reason = `Cannot compare ${qa.dimension} with ${qb.dimension} (${m.a.size}${m.a.unit} vs ${m.b.size}${m.b.unit}).`;
    return out;
  }
  const d = DISPLAY[qa.dimension];
  const unitA = (m.a.price / qa.baseQty) * d.per;
  const measuredB = (m.b.price / qb.baseQty) * d.per;
  // Cancelling line totals and pack counts can leave a few floating-point bits.
  // Keep genuine sub-cent changes, including those multiplied by large volumes.
  const unitB = Math.abs(measuredB-unitA) <= 8*Number.EPSILON*Math.max(unitA,measuredB)
    ? unitA : measuredB;
  const pct = ((unitB - unitA) / unitA) * 100;
  out.reliable = true;
  out.dimension = qa.dimension;
  out.displayUnit = d.name;
  out.unitA = unitA;
  out.unitB = unitB;
  out.pct = pct;
  out.packPriceChangePct = ((m.b.price - m.a.price) / m.a.price) * 100;
  out.sizeChanged = Math.abs(qa.baseQty - qb.baseQty) / qa.baseQty > 0.001;
  out.baseQtyA = qa.baseQty;
  out.baseQtyB = qb.baseQty;
  if (out.sizeChanged && m.a.price === m.b.price && pct > 0.5) out.flags.push("Same pack price, smaller pack");
  else if (out.sizeChanged) out.flags.push("Pack size changed");
  else if(m.a.count!==m.b.count)out.flags.push("Different pack configuration, same total quantity");
  if (Math.abs(pct) < 1e-10) out.direction = "same";
  else out.direction = pct > 0 ? "up" : "down";
  return out;
}

export function compareInvoices(textA, textB, gst=null, single=false) {
  const A = Array.isArray(textA)?{label:"Saved prices",lines:structuredClone(textA),errors:[]}:parseInvoice(textA, "Old",single,gst?.[0]);
  const B = parseInvoice(textB, "New",single,gst?.[1]);
  const errors = [...A.errors.map((e) => `Old invoice: ${e}`), ...B.errors.map((e) => `New invoice: ${e}`)];
  if(gst && (!["inc","ex","free"].includes(gst[0])||gst[0]!==gst[1]))errors.push("Verify matching GST bases.");
  if (!A.lines.length || !B.lines.length) return { errors, rows: [], onlyA: [], onlyB: [], A, B };
  if(errors.length) return {errors,rows:[],onlyA:[],onlyB:[],A,B};
  const { matches, onlyA, onlyB } = matchLines(A.lines, B.lines);
  const rows = matches.map(compareMatch);
  return { errors, rows, onlyA, onlyB, A, B };
}

// ---------- Impact + summary ----------
// usage: map of match key -> weekly quantity in the row's display unit (kg, L, each)
export function rowKey(r) { return `${r.a.id}|${r.b.id}`; }

export function weeklyImpact(r, usage) {
  const q = usage[rowKey(r)];
  if (!r.reliable || !Number.isFinite(q) || q <= 0) return null;
  return (r.unitB - r.unitA) * q;
}

export function summarise(rows, decisions = {}, usage = {}) {
  const counted = rows.filter((r) => isCounted(r, decisions));
  const reliable = counted.filter((r) => r.reliable);
  const up = reliable.filter((r) => r.direction === "up");
  const down = reliable.filter((r) => r.direction === "down");
  const avg = reliable.length ? reliable.reduce((s, r) => s + r.pct, 0) / reliable.length : 0;
  let impact = 0, impactRows = 0;
  for (const r of reliable) {
    const w = weeklyImpact(r, usage);
    if (w !== null) { impact += w; impactRows++; }
  }
  return {
    compared: reliable.length,
    up: up.length,
    down: down.length,
    unreliable: rows.filter((r) => !r.reliable).length,
    needsCheck: rows.filter((r) => r.reliable && decisions[rowKey(r)] === undefined).length,
    avgPct: avg,
    weeklyImpact: impact,
    impactRows,
  };
}

export function isCounted(r, decisions) {
  if(!r.reliable)return false;
  return decisions[rowKey(r)] === "confirmed";
}

// ---------- Outputs ----------
export const money = (n) => (n < 0 ? "-" : "") + "A$" + Math.abs(n).toLocaleString("en-US",{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:2});
export const unitMoney = (n) => (n < 1 ? "A$" + n.toFixed(3) : money(n));
export const pctText = (n) => Math.abs(n)>1e-10&&Math.abs(n)<0.05?(n>0?"+":"-")+"<0.05%": (n > 0 ? "+" : "") + n.toFixed(1) + "%";

export function supplierDraft(rows, decisions, supplier = "your team") {
  const ups = rows.filter((r) => isCounted(r, decisions) && r.reliable && r.direction === "up").sort((a, b) => b.pct - a.pct);
  if (!ups.length) return "No confirmed price increases to raise with the supplier.";
  const lines = ups.map((r) =>
    `- ${r.b.item}: ${unitMoney(r.unitA)} to ${unitMoney(r.unitB)} per ${r.displayUnit} (${pctText(r.pct)})` + (r.flags.length ? ` [${r.flags.join("; ")}]` : "")
  );
  return `Hi ${supplier},\n\nWhile reviewing our latest invoice against the previous one, I noticed these unit-price changes:\n\n${lines.join("\n")}\n\nCould you confirm whether these changes are correct, and let me know if any were agreed in advance? I would also like to know if there is a pricing review date coming up.\n\nThanks`;
}

export function toCSV(result, decisions, usage) {
  const esc = (v) => `"${String(v ?? "").replace(/^([\s]*[=+@-])/,typeof v==="number" || /^-\d+(\.\d+)?$/.test(v)?"$1":"'$1").replace(/"/g, '""')}"`;
  const head = ["status", "item_old", "item_new", "old_unit_price", "new_unit_price", "unit", "change_pct", "weekly_usage", "weekly_impact", "note", "old_row", "new_row"];
  const lines = [head.join(",")];
  for (const r of result.rows) {
    const counted = isCounted(r, decisions);
    const status = !r.reliable ? "excluded" : !counted ? (r.reliable && decisions[rowKey(r)] === undefined ? "needs confirmation" : "rejected") : r.reliable ? r.direction : "cannot compare reliably";
    const w = counted ? weeklyImpact(r, usage) : null;
    lines.push([
      status, r.a.item, r.b.item,
      counted && r.reliable ? r.unitA.toFixed(4) : "", counted && r.reliable ? r.unitB.toFixed(4) : "", r.displayUnit || "",
      counted && r.reliable ? r.pct.toFixed(2) : "", counted ? usage[rowKey(r)] ?? "" : "", w === null ? "" : money(w).replace("A$",""),
      counted && r.reliable ? r.flags.join("; ") : r.reason, r.a.raw, r.b.raw,
    ].map(esc).join(","));
  }
  for (const l of result.onlyA) lines.push(["only on old invoice", l.item, "", "", "", "", "", "", "", "Not found on new invoice", l.raw, ""].map(esc).join(","));
  for (const l of result.onlyB) lines.push(["only on new invoice", "", l.item, "", "", "", "", "", "", "New item", "", l.raw].map(esc).join(","));
  return lines.map((line,i)=>line+','+(i?'Margin Rescue Lite™ · © 2026 report design':'report_notice')).join("\n");
}

export function checkQuote(row, {price,size,unit,count,usage,verified}) {
  if (!row?.reliable || !verified) return {error:"Confirm the product and GST basis first."};
  const valid = v => /^\d{1,9}(?:\.\d{1,6})?$/.test(String(v)) && Number(v)>0;
  if (![price,size,count,usage].every(valid)) return {error:"Enter positive numbers in every field. Use a decimal point and no currency symbols."};
  const pack = normaliseQuantity({price:+price,size:+size,count:+count,unit});
  if (!pack.ok) return {error:pack.reason};
  if (pack.dimension!==row.dimension) return {error:"Choose a unit compatible with "+row.displayUnit+"."};
  if (pack.dimension==="count" && (!Number.isSafeInteger(pack.baseQty) || !Number.isInteger(+usage))) return {error:"Use whole items for pack contents and weekly use."};
  const qty = pack.baseQty / DISPLAY[row.dimension].per;
  const rate = Number(price)/qty;
  const weekly = (rate-row.unitB)*Number(usage);
  return {rate, weekly, annual:weekly*52, threshold:row.unitB*qty};
}

export function recipeCost(entries, sale, other, volume, waste=null){
 const decimal=v=>/^\d{1,7}(?:\.\d{1,6})?$/.test(v);
 if(!entries.length||!decimal(sale)||+sale<=0||!decimal(other)||!/^\d{1,7}$/.test(volume)||+volume<=0)return null;
 if(waste!==null&&(!decimal(waste)||Number(waste)>=100))return null;
 const yieldRate=1-Number(waste)/100;
 let before=+other,after=+other;
 const seen=new Set();
 for(const {row,qty} of entries){
   if(!row?.reliable||!decimal(qty)||+qty<=0||seen.has(row))return null;
   seen.add(row);
   const amount=Number(qty)/DISPLAY[row.dimension].per/yieldRate;
   before+=row.unitA*amount;after+=row.unitB*amount;
 }
 const delta=after-before;
 return {before,after,delta,weekly:delta*volume,annual:delta*volume*52,contribution:sale-after,target:Number(sale)+delta};
}

// One purchase only. Keep integer quantities and cents through the checkout comparison.
export function orderCheck(row,offer,terms){
 const check=checkQuote(row,offer);
 if(check.error)return check;
 if(!row.b || !terms.confirmed)return {error:"Check both suppliers’ order terms first."};
 const values=[terms.currentFee,terms.currentMin,terms.offerFee,terms.offerMin];
 if(!values.every(v=>typeof v==="string" && /^\d{1,7}(?:\.\d{1,2})?$/.test(v)))
   return {error:"Enter all fees and minimum spends in AUD with up to two decimal places. Enter 0 only if none apply."};
 const scale=(v,n)=>{const [a,b='']=String(v).split('.');return BigInt(a+b.padEnd(n,'0'))};
 const needed=scale(offer.usage,6)*BigInt(DISPLAY[row.dimension].per);
 function plan(p,fee,min){
   const factor=UNITS[p.unit.toLowerCase()]?.[1];
   const cents=Math.round(Number(p.price)*100);
   if(!factor||!/^\d{1,9}(?:\.\d{1,6})?$/.test(p.size)||!Number.isSafeInteger(+p.count)||+p.count<1||!Number.isSafeInteger(cents)||cents<1||Math.abs(cents-Number(p.price)*100)>1e-7)return null;
   const qty=scale(p.size,6)*BigInt(factor)*BigInt(p.count);
   if(qty<=0n)return null;
   const packs=(needed+qty-1n)/qty,goods=packs*BigInt(cents),delivery=scale(fee,2),minimum=scale(min,2);
   if(goods+delivery>99999999999n||packs>99999999n||packs*qty>9007199254740991n)return null;
   return {packs:Number(packs),goods:Number(goods),fee:Number(delivery),minimum:Number(minimum),gap:Number(minimum>goods?minimum-goods:0n),total:Number(goods+delivery),extra:Number(packs*qty-needed)/1e6/DISPLAY[row.dimension].per};
 }
 const current=plan(row.b,...values.slice(0,2)),quote=plan(offer,...values.slice(2));
 if(!current||!quote)return {error:"Check the order size and both pack prices. This check needs positive pack prices stated to whole cents and a total under AUD 1 billion."};
 if(current.gap||quote.gap)return {current,quote,difference:null,limit:null};
 const limit=Math.floor((current.total-quote.fee)/quote.packs);
 return {current,quote,difference:quote.total-current.total,limit:limit>0&&limit*quote.packs>=quote.minimum?limit:null};
}

// Preserve every raw row. Only the header is translated.
export const csvRoles=['item','invoice_date','sku','grade','pack_size','unit','pack_count','pack_price','unit_price','price_unit','line_total','packs_ordered','gst_basis'];
export function suggestRoles(header){
 const common={itemcode:'sku',itemdescription:'item',unitamount:'unit_price',lineamount:'line_total',quantity:'packs_ordered',product_description:'item',sku_name:'item',product_name:'item',size_per_unit:'pack_size',measure:'unit',pack_uom:'unit',units_per_case:'pack_count',case_price:'pack_price',price_per_pack:'pack_price',rate_unit:'price_unit',ordered_packs:'packs_ordered',gst_status:'gst_basis'};
 return header.map(name=>{
   const h=name.trim().toLowerCase().replace(/[\s-]+/g,'_');
   if(csvRoles.includes(h))return h;
   if(Object.hasOwn(common,h))return common[h];
   return Object.keys(HEADER_ALIASES).find(k=>HEADER_ALIASES[k].includes(h))||'';
 });
}
export function translateCSV(rows,roles){
 const header=rows[0],active=roles.filter(Boolean);
 if(!header||rows.length<2||rows.length>301||roles.length!==header.length||rows.some(r=>r.length!==header.length))throw Error('Check column counts and use 1 to 300 rows.');
 checkSource(rows)
 if(new Set(active).size!==active.length||active.some(r=>!csvRoles.includes(r)))throw Error('Use each role only once.');
 if(header.some((h,i)=>/gst|tax/i.test(h)&&roles[i]!=='gst_basis'))throw Error('Map the GST field to GST basis. Use inc, ex or free on every row.');
 if(!['item','unit','pack_size'].every(k=>active.includes(k))||active.filter(k=>['unit_price','pack_price','line_total'].includes(k)).length!==1)throw Error('Select product, size, measure and exactly one price basis.');
 if(active.includes('unit_price')!==active.includes('price_unit')||(active.includes('line_total')&&!active.includes('packs_ordered')))throw Error('Pair unit price with its rate unit, or line total with packs ordered.');
 if(suggestRoles(header).includes('pack_count')&&!active.includes('pack_count'))throw Error('Map the pack count supplied in this file.');
 return [roles.map((v,i)=>v||'unused_'+i).join(','),...rows.slice(1).map(r=>r.source)].join('\n');
}
function readCents(v){
 if(typeof v!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(v))throw Error('Enter amounts in AUD with up to two decimals. Use 0 only when none applies.');
 return Math.round(+v*100);
}
function stockUnits(v,unit){
 if(typeof v!=='string'||!/^\d{1,6}(?:\.\d{1,6})?$/.test(v)||(unit==='each'&&!Number.isInteger(+v)))throw Error('Enter demand and stock in the stated measure. Use whole items for each.');
 return Math.round(+v*1e6);
}
function dayOK(v){return /^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
export function basketPlan(lines,terms){
 if(!terms.verified||!lines.length||lines.length>10)throw Error('Confirm terms for 1 to 10 items.');
 const fee=[readCents(terms.f0),readCents(terms.f1)],min=[readCents(terms.m0),readCents(terms.m1)];
 const seen=new Set();
 const purchases=lines.map(({row,demand,stock,expiry,offer})=>{
   if(!row?.reliable||seen.has(row.b.id))throw Error('Choose different confirmed items.');
   seen.add(row.b.id);
   const need=stockUnits(demand,row.displayUnit),onHand=stockUnits(stock,row.displayUnit);
   if(!need)throw Error('Demand must be positive.');
   if(onHand&&(!dayOK(terms.through)||!dayOK(expiry)))throw Error('Enter the last day of use and a usable-through date for stock on hand.');
   const excluded=onHand&&expiry<terms.through?onHand:0;
   const net=Math.max(0,need-(onHand-excluded));
   const plans={item:row.b.item,unit:row.displayUnit,source:row.b.row,demand,stock,expiry,excluded:excluded/1e6,net:net/1e6};
   if(!net)return {...plans,options:[]};
   const result=orderCheck(row,{...offer,usage:(net/1e6).toFixed(6),verified:true},{currentFee:'0',currentMin:'0',offerFee:'0',offerMin:'0',confirmed:true});
   if(result.error)throw Error(row.b.item+' · '+result.error);
   return {...plans,options:[result.current,result.quote]};
 });
 const buy=purchases.filter(p=>p.options.length);
 const routes=[];
 for(let mask=0;mask<2**buy.length;mask++){
   const goods=[0,0];
   const items=buy.map((p,i)=>{
     const supplier=(mask>>i)&1;
     const opt=p.options[supplier];
     goods[supplier]+=opt.goods;
     return {item:p.item,unit:p.unit,supplier,packs:opt.packs,extra:opt.extra,cost:opt.goods};
   });
   const gap=goods.map((g,i)=>g?Math.max(0,min[i]-g):0);
   const delivery=goods.map((g,i)=>g?fee[i]:0);
   const total=gap.some(Boolean)?null:goods[0]+goods[1]+delivery[0]+delivery[1];
   routes.push({goods,gap,delivery,items,total});
 }
 const best=routes.filter(r=>r.total!==null).sort((a,b)=>a.total-b.total||a.goods.filter(Boolean).length-b.goods.filter(Boolean).length)[0]||null;
 return {purchases,best,current:routes[0],alternative:routes.at(-1),evaluated:routes.length};
}
export function quoteVariance(row, quotedPrice, quantity) {
 if (!row?.reliable) throw Error('Choose a comparable invoice product.');
 const agreed = readCents(quotedPrice);
 const packs = Number(quantity);
 if (!agreed || !/^\d{1,6}$/.test(quantity) || packs <= 0) throw Error('Enter a positive agreed price and whole invoiced packs.');
 const actual=Math.round(row.b.price*100);
 if(actual*packs>99999999999||agreed*packs>99999999999||!Number.isSafeInteger(actual)||actual<1||Math.abs(row.b.price*100-actual)>1e-7||!Number.isSafeInteger(actual*packs))throw Error('Check the invoice pack rate. Whole-cent prices are required.');
 if(row.b.kind==='line_total'){
   if(row.b.ordered!==packs)throw Error('Packs must match the invoice line total quantity.');
 }
 const gap=(actual-agreed)*packs;
 return {actual, agreed, packs, gap};
}

export function agreementCheck(row,input){
 if(!row?.reliable||!input.verified)throw Error('Confirm the agreement, product, quantity and GST basis.');
 const {actual, agreed, packs, gap} = quoteVariance(row, input.agreed, input.packs);
 let credit=0;
 if(input.creditRef||input.credit){
   credit=readCents(input.credit);
   if(!input.creditRef?.trim()||!credit||credit>gap)throw Error('Use a posted credit reference and a positive amount no larger than the excess.');
 }
 return {actual,agreed,packs,gap,credit,outstanding:Math.max(0,gap-credit)};
}
export function dishMargin(calc,sale,volume,target){
 if(!calc||!/^\d{1,2}(?:\.\d{1,2})?$/.test(target)||+target>=100)throw Error('Enter a target contribution margin from 0 to 99.99%.');
 const margin=100*calc.contribution/Number(sale);
 return {margin,weekly:calc.contribution*volume,floor:Math.ceil(calc.after*100/(1-Number(target)/100)-1e-9)/100,below:margin+1e-9<+target};
}

export function followupRate(prior,current){
 if(!prior||prior.sample!==current.sample||prior.gst!==current.gst||
    prior.supplier.toLowerCase()!==current.supplier.toLowerCase()||
    prior.invoice.toLowerCase()===current.invoice.toLowerCase()||
    prior.product.toLowerCase()!==current.product.toLowerCase()||prior.pack!==current.pack||
    prior.agreement!==current.agreement||prior.agreed!==current.agreed)throw Error('Use a different invoice for the same supplier, product, exact pack, GST and agreement.');
 const change=current.actual-prior.actual;
 return {previousInvoice:prior.invoice,previousRate:prior.actual,change,met:current.actual<=prior.agreed};
}

// Rank only comparable increases. Unknown quantities always follow measured costs.
export function rankedRises(rows,decisions,usage,byCost=true){
 const amount=r=>weeklyImpact(r,usage)??-1;
 return rows.filter(r=>isCounted(r,decisions)&&r.direction==='up')
   .sort((a,b)=>(byCost?amount(b)-amount(a):0)||b.pct-a.pct);
}
export function focusDraft(r,decisions){
 if(!isCounted(r,decisions)||r.direction!=='up')return '';
 const target=r.a.price*r.baseQtyB/r.baseQtyA;
 const pack=r.b.count+' × '+r.b.size+' '+r.b.unit;
 return ['Hi,','I noticed the price of '+r.b.item+' went from '+unitMoney(r.unitA)+' to '+unitMoney(r.unitB)+' per '+r.displayUnit+' ('+pctText(r.pct)+').',
 'The current pack ('+pack+') costs '+unitMoney(r.b.price)+'. Could you offer '+unitMoney(target)+' per pack to match the previous unit rate, or let me know your best price?',
 'Please confirm the pack size and any conditions. Thanks.'].join('\n\n');
}

export function offerCheck(row,decisions,price,use,verified){
 if(!verified||!row||!isCounted(row,decisions)||row.direction!=='up'||row.a.basis!==row.b.basis)throw Error('Confirm the comparison, same pack, GST and terms.');
 if(!/^[0-9]{1,8}(?:\.[0-9]{1,2})?$/.test(price)||!(+price>0))throw Error('Enter a positive pack price in dollars and cents.');
 if(!/^[0-9]{1,9}(?:\.[0-9]{1,6})?$/.test(use)||!(+use>0))throw Error('Enter positive weekly usage.');
 const qty=row.baseQtyB/DISPLAY[row.dimension].per;
 const rate=+price/qty;
 return {target:row.a.price*row.baseQtyB/row.baseQtyA,rate,now:(rate-row.unitB)*+use*52,old:(rate-row.unitA)*+use*52};
}
export function photoLine(line){
 const m=/^([A-Za-z][A-Za-z '&.-]{1,80}?)\s+(\d{1,5})\s*[x×]\s*(\d{1,6}(?:\.\d{1,4})?)\s*(kg|g|ml|l|each|dozen)\s+\$\s*(\d{1,7}\.\d{2})$/i.exec(line.trim());
 if(!m||+m[2]<=0||+m[3]<=0||+m[5]<=0)return null;
 return {item:m[1],pack_count:m[2],pack_size:m[3],unit:m[4],price:m[5]};
}

export function compareCafeCoffee(values) {
  function requiredText(key, label, limit) {
    const value = values[key]?.trim();
    if (!value || value.length > limit) throw Error('Enter ' + label + '.');
    return value;
  }
  const drink = requiredText('drink', 'the drink name', 60);
  const size = requiredText('size', 'the shared serving size', 40);
  const cafes = ['A', 'B'].map((side, index) => {
    const name = requiredText('name' + side, 'café ' + (index + 1) + ' name', 80);
    const price = values['price' + side]?.trim() ?? '';
    if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(price)) throw Error('Enter a valid AUD price for ' + name + '.');
    const [dollars, fraction = ''] = price.split('.');
    const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
    if (cents <= 0) throw Error('Enter a price above zero for ' + name + '.');
    const score = values['score' + side]?.trim() ?? '';
    if (score && !/^[1-5]$/.test(score)) throw Error('Use a whole taste score from 1 to 5.');
    return {name, cents, score: score ? Number(score) : null};
  });
  const delta = cafes[0].cents - cafes[1].cents;
  return {drink, size, cafes, cheaper: delta === 0 ? null : delta < 0 ? 0 : 1, difference: Math.abs(delta)};
}
