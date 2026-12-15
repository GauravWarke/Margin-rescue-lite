import assert from "node:assert/strict";
import fs from "node:fs";
import * as c from "../core.js";

const a = fs.readFileSync(new URL("../data/sample_old.csv", import.meta.url), "utf8");
const b = fs.readFileSync(new URL("../data/sample_new.csv", import.meta.url), "utf8");
const res = c.compareInvoices(a, b);
const find = (s) => res.rows.find((r) => r.a.item.toLowerCase().includes(s));

// units
assert.equal(c.normaliseQuantity({ price: 10, size: 5, count: 1, unit: "kg" }).baseQty, 5000);
assert.equal(c.normaliseQuantity({ price: 10, size: 1, count: 1, unit: "dozen" }).baseQty, 12);
assert.equal(c.normaliseQuantity({ price: 10, size: 1, count: 1, unit: "carton" }).ok, false);

// butter +10%
const butter = find("butter");
assert.ok(butter.reliable); assert.ok(Math.abs(butter.pct - 10) < 1e-9); assert.equal(butter.status, "auto");
// flour unchanged
assert.equal(find("plain flour").direction, "same");
// eggs: 15 dozen = 180 each @ 66 -> 0.3667 ; 30 each @68.40 -> 2.28 each
const eggs = find("eggs");
assert.ok(eggs.reliable); assert.ok(Math.abs(eggs.pct - 3.6364) < 0.01, "dozen vs each conversion " + eggs.pct);
// coffee: same price smaller pack
const coffee = find("coffee");
assert.ok(Math.abs(coffee.pct - (100 / 0.9 - 100)) < 1e-6); assert.ok(coffee.flags[0].includes("smaller pack"));
// vanilla: 1L@48 -> 500mL@26 => 48/L -> 52/L
assert.ok(Math.abs(find("vanilla").pct - 8.3333) < 0.01);
// cream carton is NOT compared
const cream = find("thickened");
assert.equal(cream.reliable, false); assert.match(cream.reason, /container/);
// choc chips synonyms match
assert.ok(find("chocolate chips"), "choc chips should match");
// pouring cream vs thickened cream must not cross-match
assert.notEqual(find("pouring").b.item.toLowerCase().includes("thickened"), true);
// lite milk on old invoice is not matched with full cream milk
assert.ok(res.onlyA.some((l) => /lite/i.test(l.item)) || res.rows.some((r) => /lite/i.test(r.a.item) && r.status === "needs_check"));
// dropped / new items
const oil = find("olive"); assert.equal(oil.status, "needs_check");
assert.ok(res.onlyB.some((l) => /oat/i.test(l.item)));

// summary excludes needs_check until confirmed
const s0 = c.summarise(res.rows, {}, {});
const needs = res.rows.filter((r) => r.status === "needs_check");
const decisions = {}; needs.forEach((r) => (decisions[c.rowKey(r)] = "confirmed"));
const s1 = c.summarise(res.rows, decisions, {});
assert.ok(s1.compared >= s0.compared);

// impact: butter 5kg -> 4 packs/wk = 20kg x (11-10) = $20
const usage = { [c.rowKey(butter)]: 20 };
assert.ok(Math.abs(c.weeklyImpact(butter, usage) - 20) < 1e-9);

// CSV edge cases
assert.equal(c.parseCSV('a,"b,c",d\n1,2,3').length, 2);
assert.ok(c.parseInvoice("x,y\n1,2").errors[0].startsWith("Missing column"));
assert.equal(c.parseInvoice("").lines.length, 0);
console.log("all core tests passed;", res.rows.length, "matched,", res.onlyA.length, "only old,", res.onlyB.length, "only new");
for (const r of res.rows) console.log(r.status.padEnd(11), r.score.toFixed(2), r.a.item.padEnd(28), r.reliable ? c.pctText(r.pct).padStart(9) + " per " + r.displayUnit : "UNRELIABLE: " + r.reason);
