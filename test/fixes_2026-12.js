// Checks for the Dec 4, 2026 estimator fixes. Reproduces Diana's expected figures
// (/workspace/fgcg_guide_upgrade/inputs/diana/estimator_stress_test_2026-12.md).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const M = require('../mortgage.js');
const CE = require('../cost-of-living/estimate.js');
const REL = require('../estimate.js');
const factors = JSON.parse(fs.readFileSync(path.join(root, 'cost-of-living/factors.json'), 'utf8'));
const relData = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/mortgage_defaults.js'), 'utf8'), sandbox);
const D = sandbox.window.MORTGAGE_DEFAULTS;
const rows = [];
function check(name, actual, expected, tol) {
  const ok = typeof expected === 'number' ? Math.abs(actual - expected) <= (tol == null ? 0.005 : tol) : actual === expected;
  rows.push(`${ok ? 'PASS' : 'FAIL'}  ${name}: got ${typeof actual === 'number' ? actual.toFixed(4) : actual}, expected ${expected}`);
  if (!ok) process.exitCode = 1;
}
const pay = (l, r, y) => M.monthlyPayment(l, r, y);

// ---- Mortgage P&I (Diana section 4a). Her figures are on the LOAN amount, not the price. ----
check('P&I $500,000 loan, 7.21%, 30y (cents)', pay(500000, 7.21, 30), 3397.33);
check('P&I $500,000 loan, 7.21%, 30y (rounded)', Math.round(pay(500000, 7.21, 30)), 3397, 0);
check('P&I $400,000 loan, 7.21%, 30y', pay(400000, 7.21, 30), 2717.86);
check('P&I $500,000 loan, 6.50%, 15y (rounded; Diana $4,356)', Math.round(pay(500000, 6.5, 15)), 4356, 0);
check('P&I $400,000 loan, 6.50%, 15y (rounded; Diana $3,484)', Math.round(pay(400000, 6.5, 15)), 3484, 0);
check('P&I $2,000,000 loan, 7.21%, 30y', pay(2000000, 7.21, 30), 13589.31);
check('P&I $500,000 loan, 7.32%, 30y (old default, Diana $3,434.65)', pay(500000, 7.32, 30), 3434.65);

const base = { primary: 'no', insuranceTouched: true, insuranceMonthly: 1, taxTouched: true, taxAnnual: 1, hoaTouched: false };
const pAndI = (o) => M.buildEstimate(Object.assign({}, base, o), D).lines.find(l => l.id === 'principal').range;
check('default rate in the file is 7.21', D.rate.value, 7.21);
check('default 15-year rate in the file is 6.50', D.rate15.value, 6.5);
check('tool default (no rate typed): $500,000 loan, 30y', pAndI({ price: 500000, downDollars: 0 }).low, 3397.33);
check('tool default 15y (no rate typed): $500,000 loan', pAndI({ price: 500000, downDollars: 0, termYears: 15 }).low, 4355.54);
check('tool default 15y: $400,000 loan (price 500k, 20% down)', pAndI({ price: 500000, downPercent: 20, termYears: 15 }).low, 3484.43);
check('tool default 30y: 20% down on $500,000', pAndI({ price: 500000, downPercent: 20 }).low, 2717.86);
check('typing 6.50% with term 15 now amortizes over 15y', pAndI({ price: 500000, downDollars: 0, termYears: 15, rate: 6.5, rateTouched: true }).low, 4355.54);
check('typing 6.50% with term 30 stays a 30y payment', pAndI({ price: 500000, downDollars: 0, termYears: 30, rate: 6.5, rateTouched: true }).low, pay(500000, 6.5, 30));
check('100% down: P&I $0', pAndI({ price: 500000, downDollars: 500000 }).low, 0);

// ---- "500k" parses as $500,000 ----
check('num("500k")', M.num('500k'), 500000);
check('num("$500K")', M.num('$500K'), 500000);
check('num("1.2m")', M.num('1.2m'), 1200000);
check('num("$500,000")', M.num('$500,000'), 500000);
check('num("abc") is null', String(M.num('abc')), 'null');
check('num("5x") is null (stray letters rejected)', String(M.num('5x')), 'null');
check('price "500k" with 20% down gives a $400,000 loan', M.buildEstimate({ price: '500k', downPercent: '20', rate: 7.21, rateTouched: true, primary: 'no', insuranceTouched: true, insuranceMonthly: 1, taxTouched: true, taxAnnual: 1 }, D).loan, 400000);

// ---- Insurance: county OIR averages, mapped per county ----
const ins = (placeId) => M.buildEstimate({ price: 500000, downPercent: 20, placeId, rate: 7.21, rateTouched: true, primary: 'no' }, D).lines.find(l => l.id === 'insurance').range;
[['manatee', 3181], ['sarasota', 3457], ['venice', 3457], ['north-port', 3457], ['hillsborough', 3525], ['pinellas', 4063]].forEach(([id, annual]) => {
  const r = ins(id);
  check(`insurance ${id}: monthly = $${annual} / 12, low = high`, r.low, M.cents(annual / 12), 0.005);
  check(`insurance ${id}: no range`, r.high, r.low, 0);
});
check('old $6,826 range removed from data', String(D.insurance.range), 'undefined');

// ---- Tax: homestead + city totals (Diana 4b / taxes.md) ----
const hs = D.homestead;
check('annualTax Sarasota $400,000 homestead at 11.4737 / school 6.0950 (taxes.md $4,160.59)', M.annualTax(400000, 11.4737, 6.095, hs, true), 4160.59, 0.01);
check('annualTax Sarasota $400,000 no homestead at 11.4737 (taxes.md $4,589.48)', M.annualTax(400000, 11.4737, 6.095, hs, false), 4589.48, 0.01);
// NOTE: taxes.md / Diana's table lists $5,307.52 for this row. Working her own stated method by hand
// (475,000 x 6.0950 + 448,589 x 5.3787, per 1,000) gives $5,307.95, which is what the tool returns.
// Her $400,000 row ($4,160.59) matches exactly, so the $0.43 gap on the $500,000 row looks like an arithmetic slip in the table.
check('annualTax Sarasota $500,000 homestead at 11.4737 (hand calc of the stated method $5,307.95; Diana table says $5,307.52)', M.annualTax(500000, 11.4737, 6.095, hs, true), (475000 * 6.095 + 448589 * 5.3787) / 1000, 0.01);
check('annualTax Sarasota $500,000 no homestead at 11.4737 (taxes.md $5,736.85)', M.annualTax(500000, 11.4737, 6.095, hs, false), 5736.85, 0.01);
check('annualTax Manatee $400,000 homestead at 13.3100 / school 6.3040 (Diana "about $4,806")', M.annualTax(400000, 13.31, 6.304, hs, true), 4806, 1);
check('annualTax Hillsborough $400,000 homestead at 18.2515 / school 6.3400 (Diana "about $6,530")', M.annualTax(400000, 18.2515, 6.34, hs, true), 6530, 1);
check('annualTax without school mills falls back to $25,000 off the total only', M.annualTax(400000, 10, null, hs, true), (400000 - 25000) * 10 / 1000, 0.001);
const taxOf = (placeId, primary, price) => M.buildEstimate({ price: price || 500000, downPercent: 20, placeId, rate: 7.21, rateTouched: true, primary, insuranceTouched: true, insuranceMonthly: 1 }, D).lines.find(l => l.id === 'tax').range;
const veniceMills = D.places.find(p => p.id === 'venice').millage;
const npMills = D.places.find(p => p.id === 'north-port').millage;
check('Venice uses 14.9292', veniceMills.value, 14.9292);
check('North Port uses 14.5104', npMills.value, 14.5104);
check('Venice $500,000 no homestead monthly = 500000 x 14.9292 / 12000', taxOf('venice', 'no').low, M.cents(500000 * 14.9292 / 12000), 0.006);
check('North Port $500,000 no homestead monthly = 500000 x 14.5104 / 12000', taxOf('north-port', 'no').low, M.cents(500000 * 14.5104 / 12000), 0.006);
check('Venice $500,000 homestead monthly', taxOf('venice', 'yes').low, M.cents(((500000 - 25000) * 6.095 + (500000 - 51411) * (14.9292 - 6.095)) / 12000), 0.006);
check('homestead lowers Venice tax', taxOf('venice', 'yes').low < taxOf('venice', 'no').low ? 'yes' : 'no', 'yes');
check('Pinellas school mills on file (6.2930)', D.places.find(p => p.id === 'pinellas').millage.school, 6.293);
check('tax ignores homestead only when primary is "no": Manatee', taxOf('manatee', 'no').low, M.cents(500000 * 14.5524 / 12000), 0.006);

// ---- Cost of living ----
const a = factors.florida.areas;
[['sarasota', 490000], ['venice', 490000], ['north-port', 490000], ['manatee', 499000], ['pinellas', 450000], ['hillsborough', 425500]].forEach(([id, v]) => check(`COL median ${id}`, a[id].median, v, 0));
check('COL Venice millage', a.venice.millage, 14.9292);
check('COL North Port millage', a['north-port'].millage, 14.5104);
check('COL Sarasota millage unchanged (county average)', a.sarasota.millage, 12.7527);
check('COL medianPrice edition label', factors.florida.medianPrice.edition, 'October 2026 closings');

const sar = CE.propertySide('own', 400000, 'millage', 11.4737, factors.homestead.value, 6.095, factors.homestead.schoolValue);
check('COL propertySide Sarasota 11.4737 homestead annual (taxes.md $4,160.59)', sar.monthly * 12, 4160.59, 0.01);
const legacy = CE.propertySide('own', 400000, 'millage', 11.4737, factors.homestead.value);
check('COL old flat method overstated savings (annual)', legacy.monthly * 12, (400000 - 51411) * 11.4737 / 1000, 0.01);
const cons = CE.propertySide('own', 400000, 'millage', 10, factors.homestead.value, null, factors.homestead.schoolValue);
check('COL no school mills on file: only $25,000 off', cons.monthly * 12, 375000 * 10 / 1000, 0.001);
check('COL no school mills on file: customer note says so', /first \$25,000/.test(cons.note) ? 'yes' : 'no', 'yes');

const baseIn = { state: 'GA', toArea: 'venice', floridaName: 'Venice', originName: 'Fulton County, GA', hhSize: 2, adults: 2, incomeBand: '75to150', planFL: 'buy', primary: true, homeBudget: '400000', drives: false };
const owner = CE.buildEstimate(Object.assign({}, baseIn, { ownNow: 'own' }), factors);
const ownerTax = owner.lines.find(l => l.id === 'property-tax');
check('owner path now shows a Florida property-tax line', ownerTax ? 'yes' : 'no', 'yes');
const expVenice = CE.round10(CE.propertySide('own', 400000, 'millage', 14.9292, factors.homestead.value, 6.095, 25000).monthly);
check('owner Venice $400,000 homestead (nearest $10)', ownerTax.florida, expVenice, 0);
check('owner line is not in the total', ownerTax.inTotal, false);
check('owner line has no fake origin figure', String(ownerTax.origin), 'null');
const sumOwner = owner.lines.reduce((s, l) => s + (l.inTotal && l.difference != null ? l.difference : 0), 0);
check('owner total ignores the unknown origin tax', owner.total.monthly, sumOwner, 0);
const renter = CE.buildEstimate(Object.assign({}, baseIn, { ownNow: 'rent' }), factors);
const renterTax = renter.lines.find(l => l.id === 'property-tax');
check('renter path still compares property tax ("Included in rent")', renterTax.originNote, 'Included in rent');
check('renter line is in the total', renterTax.inTotal, true);
check('Venice monthly tax uses the city total (not 12.7527)', renterTax.florida, expVenice, 0);
check('utilities/flood honesty note present', owner.notes.some(n => /Electric, water, gas, and flood insurance are not in this estimate/.test(n)) ? 'yes' : 'no', 'yes');
check('no fake utilities line', owner.lines.some(l => l.id === 'utilities') ? 'yes' : 'no', 'no');
check('no fake flood line', owner.lines.some(l => l.id === 'flood') ? 'yes' : 'no', 'no');

// ---- Relocation: $225 caveat (fee value unchanged) ----
check('initial registration still $225', relData.fl.initReg.value, 225);
check('registration title $85.25 / plate $28 unchanged', `${relData.fl.title.value}/${relData.fl.plate.value}`, '85.25/28');
check('Class E license $48 unchanged', relData.fl.dl.value, 48);
check('HireAHelper full-service / DIY unchanged', JSON.stringify(JSON.stringify(relData).match(/7392\.5|2719\.31/g).sort()), JSON.stringify(['2719.31', '7392.5']));
const est = REL.estimateMove({ origin: { lat: 39.96, lon: -82.99, state: 'Ohio', label: 'Columbus, Ohio', via: 'city' }, dest: relData.areas.find(x => x.id === 'venice'), area: 'Venice', when: 'March 2027', type: 'Single-story house', size: '3 bedrooms', help: 'Full-service movers', packing: 'None', veh: '1', vehHow: 'Drive them', travel: 'Driving', adults: '2', licenses: '1', storage: 'No' }, relData);
const feeLine = est.lines.find(l => l.id === 'fees');
check('fee note carries the exemptions caveat', /legal exemptions/.test(feeLine.note) ? 'yes' : 'no', 'yes');
check('fee note keeps the $6.25-style weight-tax caveat text', /Other statutory fees apply/.test(feeLine.note) ? 'yes' : 'no', 'yes');
check('fee dollar amounts unchanged (typical = 225+85.25+28+22.50)', feeLine.typ, 225 + 85.25 + 28 + 22.5, 0.001);

// ---- Brand/link hygiene ----
['mortgage.html', 'index.html', 'cost-of-living/index.html'].forEach(f => {
  const t = fs.readFileSync(path.join(root, f), 'utf8');
  check(`${f}: no banned Book a Call link`, t.includes('8GQcVfui78JUZLCP7') ? 'banned' : 'ok', 'ok');
  check(`${f}: no "senior"/"55+" wording`, /\bseniors?\b|55\+/i.test(t) ? 'found' : 'none', 'none');
});

console.log(rows.join('\n'));
console.log(process.exitCode ? '\nSOME CHECKS FAILED' : `\nall ${rows.length} checks passed`);
