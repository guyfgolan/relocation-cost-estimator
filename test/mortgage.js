const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { monthlyPayment, buildEstimate, num, annualTax } = require('../mortgage.js');

function near(actual, expected, msg) {
  assert.ok(Math.abs(actual - expected) < 0.02, `${msg}: ${actual} vs ${expected}`);
}

const zero = monthlyPayment(120000, 0, 30);
near(zero, 120000 / 360, 'a zero rate spreads the loan across the months');

const pay = monthlyPayment(100000, 6, 30);
assert.ok(pay > 599 && pay < 600, '6% of 100000 over 30 years is the standard payment');
assert.ok(monthlyPayment(100000, 7, 30) > pay, 'a higher rate costs more each month');
assert.strictEqual(monthlyPayment(0, 6, 30), null);
assert.strictEqual(monthlyPayment(100000, 6, null), null);

const defaults = {
  term: { years: 30 },
  rate: { value: 6, low: null, high: null },
  insurance: {},
  places: [{
    id: 'sarasota',
    name: 'Sarasota County',
    millage: { value: 15, low: 10, high: 20 },
    hoa: { monthly: null, low: null, high: null }
  }]
};

const ranged = buildEstimate({
  price: 200000,
  downDollars: 40000,
  downPercent: null,
  rate: 6,
  rateTouched: false,
  placeId: 'sarasota',
  taxAnnual: null,
  taxTouched: false,
  insuranceMonthly: 100,
  insuranceTouched: true,
  hoaMonthly: null,
  hoaTouched: false
}, defaults);
assert.strictEqual(ranged.complete, true);
assert.ok(ranged.total.low < ranged.total.high, 'millage low and high open a range');
assert.ok(ranged.lines.find(l => l.id === 'hoa').omitted);

const typed = buildEstimate({
  price: 200000,
  downDollars: null,
  downPercent: 20,
  rate: 6,
  rateTouched: true,
  placeId: 'sarasota',
  taxAnnual: 3000,
  taxTouched: true,
  insuranceMonthly: 150,
  insuranceTouched: true,
  hoaMonthly: 50,
  hoaTouched: true
}, defaults);
near(typed.lines.find(l => l.id === 'tax').range.low, 250, 'typed annual tax becomes a monthly amount');
near(typed.lines.find(l => l.id === 'principal').range.low, typed.lines.find(l => l.id === 'principal').range.high, 'a typed rate uses one payment on both ends');
assert.strictEqual(typed.loan, 160000);

const empty = buildEstimate({}, { term: { years: null }, rate: {}, insurance: {}, places: [] });
assert.strictEqual(empty.complete, false);
assert.ok(empty.missing.includes('home price'));
assert.ok(empty.missing.includes('loan term'));
assert.strictEqual(num('$450,000'), 450000);
assert.strictEqual(num('$ 450,000'), 450000);
assert.strictEqual(num('7.32%'), 7.32);

const file = fs.readFileSync(path.join(__dirname, '..', 'data', 'mortgage_defaults.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(file, sandbox);
const data = sandbox.window.MORTGAGE_DEFAULTS;
assert.strictEqual(data.fred.apiKey, null);
assert.strictEqual(data.fred.seriesId, 'MORTGAGE30US');
assert.strictEqual(data.rate.value, 7.21);
assert.strictEqual(data.rate15.value, 6.5);
assert.strictEqual(data.rate.low, null);
assert.strictEqual(data.rate.high, null);
assert.strictEqual(data.rate.asOf, '2026-12-03');
assert.strictEqual(data.term.years, 30);
assert.strictEqual(data.price.value, null);
assert.strictEqual(data.downPayment.dollars, null);
assert.strictEqual(data.insurance.range, undefined, 'the $3,181 to $6,826 range is gone; county OIR averages are used');
assert.strictEqual(data.insurance.counties.Manatee.annual, 3181);
assert.strictEqual(data.insurance.counties.Sarasota.annual, 3457);
assert.strictEqual(data.insurance.counties.Hillsborough.annual, 3525);
assert.strictEqual(data.insurance.counties.Pinellas.annual, 4063);
const hills = data.places.find(p => p.id === 'hillsborough').millage;
assert.strictEqual(hills.value, 18.8553);
assert.strictEqual(hills.low, 18.29);
assert.strictEqual(hills.high, 19.84);
const venice = data.places.find(p => p.id === 'venice').millage;
assert.strictEqual(venice.value, 14.9292);
assert.strictEqual(venice.low, null);
assert.strictEqual(data.places.find(p => p.id === 'north-port').millage.value, 14.5104);
assert.strictEqual(data.places.find(p => p.id === 'pinellas').millage.low, null);
assert.strictEqual(data.places.find(p => p.id === 'manatee').millage.value, 14.5524);
const sara = data.places.find(p => p.id === 'sarasota').millage;
assert.strictEqual(sara.value, 12.7527);
assert.strictEqual(sara.low, 10.7437);
assert.strictEqual(sara.high, 11.4737);
assert.strictEqual(data.communities.find(c => c.id === 'wildleaf-nrr').hoaAnnualLow, 111);
assert.strictEqual(data.communities.find(c => c.id === 'wildleaf-nrr').cddAnnualHigh, 3764);
assert.strictEqual(data.communities.find(c => c.id === 'wellen-park').label, 'UNVERIFIED');
assert.strictEqual(data.communities.find(c => c.id === 'lakewood-ranch').label, 'UNVERIFIED');
assert.strictEqual(data.communities.find(c => c.id === 'del-webb-nrr').label, 'UNVERIFIED');
assert.ok(!/charlotte|lee county/i.test(JSON.stringify(data)));

const cited = buildEstimate({
  price: 400000,
  downDollars: 80000,
  rate: 7.32,
  rateTouched: false,
  placeId: 'hillsborough',
  taxTouched: false,
  insuranceTouched: false,
  hoaTouched: false,
  communityId: 'wildleaf-nrr'
}, data);
assert.strictEqual(cited.complete, true, cited.missing.join(','));
assert.ok(cited.total.low < cited.total.high);
// Homestead on by default: first $25,000 off every mill, $51,411 off non-school mills.
const hsLow = ((400000 - 25000) * 6.34 + (400000 - 51411) * (18.29 - 6.34)) / 1000 / 12;
const hsHigh = ((400000 - 25000) * 6.34 + (400000 - 51411) * (19.84 - 6.34)) / 1000 / 12;
near(cited.lines.find(l => l.id === 'tax').range.low, hsLow, 'Hillsborough millage low with homestead');
near(cited.lines.find(l => l.id === 'tax').range.high, hsHigh, 'Hillsborough millage high with homestead');
near(cited.lines.find(l => l.id === 'insurance').range.low, 3525 / 12, 'insurance is the Hillsborough OIR average');
near(cited.lines.find(l => l.id === 'insurance').range.high, 3525 / 12, 'insurance is one figure, not a range');
near(cited.lines.find(l => l.id === 'hoa').range.low, (111 + 2336) / 12, 'Wildleaf low');
near(cited.lines.find(l => l.id === 'hoa').range.high, (1541 + 3764) / 12, 'Wildleaf high');
assert.ok(cited.notes.some(n => /Florida insurance averages/.test(n)));
assert.ok(cited.details.some(n => /flood/i.test(n)));

const estimateOnly = buildEstimate({
  price: 400000,
  downDollars: 80000,
  rate: 7.32,
  rateTouched: true,
  placeId: 'sarasota',
  taxAnnual: 5000,
  taxTouched: true,
  insuranceMonthly: 200,
  insuranceTouched: true,
  hoaTouched: false,
  communityId: 'wellen-park'
}, data);
assert.strictEqual(estimateOnly.lines.find(l => l.id === 'hoa').omitted, true);
assert.ok(estimateOnly.notes.some(n => /not included/i.test(n)));
assert.ok(!estimateOnly.notes.some(n => /aggregator|snippet|data file|INFERENCE/i.test(n)));

const cityGap = buildEstimate({
  price: 300000,
  downDollars: 60000,
  rate: 7.21,
  rateTouched: true,
  primary: 'no',
  placeId: 'venice',
  taxTouched: false,
  insuranceMonthly: 100,
  insuranceTouched: true,
  hoaTouched: false
}, data);
near(cityGap.lines.find(l => l.id === 'tax').range.low, 300000 * 14.9292 / 1000 / 12, 'Venice uses its 2025 city total (no homestead here)');
near(cityGap.lines.find(l => l.id === 'tax').range.high, cityGap.lines.find(l => l.id === 'tax').range.low, 'Venice has no city millage range');

const page = fs.readFileSync(path.join(__dirname, '..', 'mortgage.html'), 'utf8');
const calc = fs.readFileSync(path.join(__dirname, '..', 'mortgage.js'), 'utf8');
assert.ok(page.includes('https://calendar.app.google/5xtMmGSY9kCY5NRk7'));
assert.ok(!page.includes('8GQc'));
assert.ok(page.includes('assets/mortgage/'));
assert.ok(page.includes('step1_beach'));
assert.ok(page.includes('step8_sunset_gulf'));
assert.ok(page.includes('rgba(11,30,63,.45)'));
assert.ok(page.includes('type="image/webp"'));
assert.ok(calc.includes('The exact monthly figure depends on the lot.'));
assert.ok(page.includes('Estimate based on Florida insurance averages; your quote will vary.'));
assert.ok(page.includes('<summary>Sources</summary>'));
assert.ok(!page.includes('data file'));
assert.ok(!page.includes('Third-party aggregator'));
assert.ok(!page.includes('INFERENCE'));

console.log('mortgage checks passed');
