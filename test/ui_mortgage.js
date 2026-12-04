// Click-through of the mortgage draft in headless Chrome: "500k", 15-year, Venice, homestead on/off.
const { chromium } = require('/var/tmp/sand-playwright-runtime/a72fe0c8f8819e6dcaaf23fbe1f1f05d/node_modules/playwright-core');
const fs = require('fs');
const [base, outDir] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = [];
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => out.push(`[${w}] pageerror ${e.message}`));
    await page.goto(base + '/mortgage.html'); await page.waitForSelector('#price');
    await page.fill('#price', '500k'); await page.click('#nextBtn');
    await page.waitForSelector('#downPercent'); await page.fill('#downPercent', '20'); await page.click('#nextBtn');
    await page.waitForSelector('#termYears');
    out.push(`[${w}] rate step default: term=${await page.inputValue('#termYears')} rate=${await page.inputValue('#rate')}`);
    await page.selectOption('#termYears', '15'); await page.waitForTimeout(200);
    out.push(`[${w}] after choosing 15-year: rate=${await page.inputValue('#rate')}`);
    await page.screenshot({ path: `${outDir}/ui_mortgage_rate_step_after_${w}.png`, fullPage: true });
    await page.click('#nextBtn');
    await page.waitForSelector('#place'); await page.selectOption('#place', 'venice'); await page.click('#nextBtn');
    await page.waitForSelector('#primary');
    out.push(`[${w}] tax step (homestead yes): tax=${await page.inputValue('#tax')}`);
    await page.selectOption('#primary', 'no'); await page.waitForTimeout(200);
    out.push(`[${w}] tax step (homestead no): tax=${await page.inputValue('#tax')}`);
    await page.selectOption('#primary', 'yes'); await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/ui_mortgage_tax_step_after_${w}.png`, fullPage: true });
    await page.click('#nextBtn'); await page.waitForSelector('#insurance');
    out.push(`[${w}] insurance prefill (monthly): ${await page.inputValue('#insurance')}`);
    await page.click('#nextBtn'); await page.waitForSelector('#hoa'); await page.click('#nextBtn');
    await page.waitForSelector('.figures');
    out.push(`[${w}] results: ` + (await page.evaluate(() => document.getElementById('card').innerText.replace(/\s+/g, ' ').slice(0, 800))));
    out.push(`[${w}] overflow-x: ${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
    await page.screenshot({ path: `${outDir}/ui_mortgage_results_15yr_venice_after_${w}.png`, fullPage: true });
  }
  await browser.close();
  fs.writeFileSync(`${outDir}/ui_mortgage_after.log`, out.join('\n') + '\n');
  console.log(out.join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
