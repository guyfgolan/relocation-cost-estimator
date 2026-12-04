# Estimator numbers block: "October 2026 closings" (DRAFT, not live)

Prepared Dec 4, 2026 for Guy's approval. Local only: no push, no PR, no merge, no publish.
Source for every figure: Diana's stress test and her refresh files
(`/workspace/fgcg_guide_upgrade/inputs/diana/estimator_stress_test_2026-12.md`, `stats_refresh_nov2026.md`, `taxes.md`).
To revert any row, restore the "was" value (originals are also saved in `/workspace/estimator_fixes_superseded/`).

| Where | Field | Was | Now (draft) | Source |
|---|---|---|---|---|
| `cost-of-living/factors.json` | `florida.areas.sarasota.median` | 485000 | **490000** | RASM Oct 2026 |
| same | `...venice.median`, `...north-port.median` | 485000 | **490000** | follow Sarasota County |
| same | `...manatee.median` | 485000 | **499000** | RASM Oct 2026 |
| same | `...pinellas.median` | 465000 | **450000** | STAR Oct 2026 |
| same | `...hillsborough.median` | 419450 | **425500** | STAR Oct 2026 |
| same | `florida.medianPrice` asOf / retrieved / edition | 2026-09 / 2026-10-23 | **2026-10 / 2026-12-04 / "October 2026 closings"** | |
| same | `...venice.millage` | 12.7527 (county avg) | **14.9292** (2025 City of Venice total) | Sarasota Co. Tax Collector 2025 certified |
| same | `...north-port.millage` | 12.7527 | **14.5104** (2025 City of North Port total) | same |
| same | NEW `areas.*.schoolMillage` (homestead split) | none | Sarasota/Venice/North Port **6.0950**, Manatee **6.3040**, Hillsborough **6.3400**, Pinellas **6.2930** | county tax collectors/appraisers; Pinellas = PCSB 2025-26 final adopted rates (found by me, not in Diana's file: please have her confirm) |
| same | NEW `homestead.schoolValue` | none | **25000** (`value` stays 51411) | s. 196.031 / taxes.md |
| `data/mortgage_defaults.js` | `rate.value` / `asOf` | 7.32 / 2026-10-22 | **7.21 / 2026-12-03** | Freddie Mac PMMS 30-yr |
| same | NEW `rate15.value` | none | **6.50** (asOf 2026-12-03) | Freddie Mac PMMS 15-yr |
| same | `term.options` | (30 only) | **[30, 15]** (default 30) | |
| same | `insurance.range` ($3,181-$6,826, INFERENCE) | used for every county | **removed**; county OIR averages used: Manatee 3181, Sarasota/Venice/North Port 3457, Hillsborough 3525, Pinellas 4063 | OIR, as of 2026-03-31 (unchanged) |
| same | `places.venice.millage.value` | 12.7527 | **14.9292** | as above |
| same | `places.north-port.millage.value` | 12.7527 | **14.5104** | as above |
| same | NEW `places.*.millage.school`, `homestead` | none | same school mills and 25,000 / 51,411 as above | |
| `data.json` (relocation) | `fl.initReg.caveat` | none | "The $225 initial registration fee has legal exemptions, so it may not apply to every vehicle. Confirm with your county tax collector." ($225 itself unchanged) | FLHSMV s. 320.072 per Diana |

Unchanged on purpose: OIR averages, HireAHelper $7,392.50 / $2,719.31, FLHSMV $85.25 / $28 / $48 / $225 / weight tax / $6.25 caveat, Sarasota & Manatee & Hillsborough & Pinellas COL millage (county averages), Sarasota mortgage low/high range (countywide base without city mills, see "Open items").
Not in scope: Amendment 3 (January), FRED (stays off), utilities and flood dollar figures (no sourced data on the box; see below).

## Open items to flag
1. Utilities and flood (COL): no dated official figures exist on the box, so I did not invent any. The page now says plainly that electric, water, gas and flood insurance are not in the estimate. To make real lines, Diana or Dexter needs to supply sourced figures (for example EIA residential electricity price by state and a FEMA/NFIP average premium by county), plus a kWh assumption.
2. COL current owners: the Florida property-tax line now shows but stays out of the total, because the page has no field for the tax on the home they own now. Adding one optional "current yearly property tax" box would let it join the total.
3. Sarasota mortgage range still uses the countywide base (10.7437 to 11.4737 mills), which understates a City of Sarasota bill (14.8815 total per taxes.md). Not in this fix list.
4. Diana's taxes.md table lists $5,307.52 for Sarasota $500,000 with homestead; her stated method works out to $5,307.95 (her $400,000 row matches exactly). The tool follows the method.
5. Budget "0" in COL still yields $0 tax (stress-test item 11, not in this fix list).
6. Mortgage page still uses a cream card (#F7F3EB-style sheet) and Arial; the design standards file says full navy and no off-white sheets, Cinzel/Gelasio. Not touched in this pass.
