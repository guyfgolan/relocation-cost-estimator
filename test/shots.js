// Headless screenshots of each estimator at 1440 and 390 with sample inputs.
// usage: node test/shots.js <baseUrl> <outDir> <label>
const path = require('path');
const fs = require('fs');
const PW = '/var/tmp/sand-playwright-runtime/a72fe0c8f8819e6dcaaf23fbe1f1f05d/node_modules/playwright-core';
const { chromium } = require(PW);
const [base, outDir, label] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const VIEWS = [{ n: '1440', w: 1440, h: 900 }, { n: '390', w: 390, h: 844 }];
const log = [];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const v of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000); page.on('pageerror', e => log.push(`[${v.n}] pageerror ${e.message}`));
    const shot = async (name) => { await page.waitForTimeout(500); const f = path.join(outDir, `${name}_${label}_${v.n}.png`); await page.screenshot({ path: f, fullPage: true }); log.push('shot ' + f); };

    // Relocation estimator (demo: Columbus OH -> Venice, 3 BR, 1 vehicle)
    await page.goto(base + '/index.html#demo'); await page.waitForSelector('.resultHead');
    log.push(`[${v.n}] relocation overflow-x: ${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
    log.push(`[${v.n}] relocation fee note: ` + (await page.evaluate(() => (window._est.lines.find(l => l.id === 'fees') || {}).note || 'none')));
    await shot('relocation');

    // Cost of living scenarios
    const col = [
      { id: 'col_rent_buy_sarasota', A: { zip: '30305', to: 'sarasota', household: '2', income: '75to150', ownNow: 'rent', planFL: 'buy', primary: 'yes', homeBudget: '500000', drives: 'no' } },
      { id: 'col_owner_venice', A: { zip: '30305', to: 'venice', household: '2', income: '75to150', ownNow: 'own', planFL: 'buy', primary: 'yes', homeBudget: '400000', drives: 'no' } },
      { id: 'col_owner_pinellas', A: { zip: '30305', to: 'pinellas', household: '2', income: '75to150', ownNow: 'own', planFL: 'buy', primary: 'yes', homeBudget: '', drives: 'no' } },
    ];
    for (const s of col) {
      await page.goto(base + '/cost-of-living/index.html'); await page.waitForSelector('#zip'); await page.waitForFunction(() => bundle && factors);
      await page.evaluate(async (a) => { Object.keys(A).forEach(k=>{if(typeof A[k]==='string')A[k]=''}); Object.assign(A, a); await loadZipShard(a.zip); drawResults(); }, s.A);
      await page.waitForSelector('.totalBox');
      const rows = await page.evaluate(() => [...document.querySelectorAll('#compareTable tbody tr, table.compare tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()));
      log.push(`[${v.n}] ${s.id} rows: ` + JSON.stringify(rows));
      log.push(`[${v.n}] ${s.id} overflow-x: ${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
      await shot(s.id);
    }

    // Mortgage draft
    const mort = [
      { id: 'mortgage_sarasota_500k', st: { price: '500000', downPercent: '20', placeId: 'sarasota' } },
      { id: 'mortgage_venice_500k', st: { price: '500000', downPercent: '20', placeId: 'venice' } },
      { id: 'mortgage_15yr_venice_500k', st: { price: '500000', downPercent: '20', placeId: 'venice', termYears: '15' } },
    ];
    for (const s of mort) {
      await page.goto(base + '/mortgage.html'); await page.waitForSelector('#card');
      await page.evaluate((st) => { Object.assign(state, st); show(STEPS.length - 1); }, s.st);
      await page.waitForSelector('.figures');
      log.push(`[${v.n}] ${s.id} card: ` + (await page.evaluate(() => document.getElementById('card').innerText.replace(/\s+/g, ' ').slice(0, 900))));
      log.push(`[${v.n}] ${s.id} overflow-x: ${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
      await shot(s.id);
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(outDir, `shots_${label}.log`), log.join('\n') + '\n');
  console.log(log.join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
