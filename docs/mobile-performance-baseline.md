# Mobile performance baseline

Measured December 1, 2026. The original baseline is local laboratory work, not field Core
Web Vitals or a production-site audit. The original baseline below changed no
application behavior, tracking, loading strategy, fonts, thumbnails, or deployment
configuration. The separately authorized implementation and twenty-run comparison
are recorded in [Builder thumbnail follow-up](#builder-thumbnail-follow-up).
The [December 2 field assessment](#field-core-web-vitals-assessment-december-2-2026)
records public-report availability separately; it does not turn local timings
into field measurements.

## Findings

- Gallery controls appear quickly, but PDF-generated template samples arrive much
  later. Median first nonblank thumbnail: English 6,385.1 ms cold / 939.2 ms warm;
  Arabic 12,000.5 ms cold / 1,420.9 ms warm, measured after language selection.
- Returning visitors can edit before their preview appears. English median cold
  startup: 1,231.5 ms to the form / 7,621.8 ms to the first nonblank CV preview.
  Arabic: 1,343.0 ms / 11,940.1 ms, measured from builder navigation.
- The PDF renderer, PDF feature, PDF.js worker, and Arabic font transfers are
  substantial cold-load costs. The cold/warm difference supports investigating
  asset delivery and the PDF loading path, not claiming a proven single cause.
- Public Template 003 pages already use prebuilt fictional PNGs. Their cold
  images finish loading in approximately 1.7 seconds in these runs. The builder
  gallery is a separate experience and still generates samples through PDF.

No pass/fail performance budget or optimization was selected. All sixty measured
journeys completed, with the measurement limitations below.

## Provenance and conditions

| Item                   | Value                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Source revision        | `688b913c7c395320f4db47d9aed0d0ade53e88c7`                                                                             |
| Build                  | `npm run build`, root hosting, initially clean worktree                                                                |
| Existing local preview | `http://127.0.0.1:4174/`                                                                                               |
| Served entry           | `/assets/index-Cc1PEMl8.js`, matched to the new build                                                                  |
| Host                   | macOS; no physical mobile device used                                                                                  |
| Browser                | VS Code integrated Electron/Chromium; CDP product `Code/1.148.0`, user agent `Electron`, V8 `15.0.245.31-electron.0`   |
| Viewport               | Actual `innerWidth` 390 / `innerHeight` 844 in every measured run                                                      |
| Emulation              | Mobile, touch enabled, device scale factor 3, reduced motion                                                           |
| CPU                    | CDP `Emulation.setCPUThrottlingRate`, rate 4                                                                           |
| Network                | CDP `Network.emulateNetworkConditions`: 150 ms latency, 200,000 bytes/s download, 93,750 bytes/s upload, offline false |
| Bandwidth convention   | Decimal 1.6 Mbps download / 750 Kbps upload, converted to bytes/s                                                      |
| Languages              | English (`en-US` locale), Arabic (`ar` locale)                                                                         |
| Runtime                | Node 22.22.3; Vite 8.3.4; React 19.3.1                                                                                 |
| PDF packages           | `@react-pdf/renderer` 4.9.0; `pdfjs-dist` 6.4.299                                                                      |
| Installed test package | `@playwright/test` 1.64.1; measurements used integrated-browser Playwright, not its standalone Chromium executable     |
| Privacy                | No analytics script emitted in this build; no observed external HTTP requests                                          |

The CPU calibration loop took 265.6 ms at rate 1 and 1,097.9 ms at rate 4,
approximately 4.13 times longer. The network probe exposed the configured 150 ms
RTT and an approximately 814.5 ms transfer for the entry script's 123,910-byte
encoded body. The emitted entry is 412,696 bytes before HTTP compression; emitted
file sizes must not be substituted for transferred bytes.

## Protocol

There are three journeys, two languages, two cache states, and five repetitions
per combination: sixty measured runs. Pilots and calibration are excluded.
Runs were serial, grouped as English fresh, Arabic fresh, English returning,
Arabic returning, English direct, and Arabic direct. Each repetition runs cold
then warm; this is not a randomized experiment.

Each cold/warm pair uses a new disposable browser context. Enable CDP network
emulation and CPU throttling before navigation. Clear browser asset cache before
the cold run. Before the warm run, wait for network idle, navigate to
`about:blank`, and repeat the same journey in the same context. Keep HTTP assets
cached, but recreate the document and reset storage to the scenario's initial
state. JavaScript module state, sample-PDF promises, and live canvases are not
reused across runs. Service workers are blocked. No Playwright request routing is
used, so routing cannot disable the HTTP cache.

Only disposable contexts clear or seed CV storage. The existing shared tabs'
drafts and preferences are not read or written. The public shared local tab
holds the temporary harness and result objects in memory, not in browser storage
or repository files. No temporary test files or persistent instrumentation were
added.

### Journeys and fixtures

1. **Fresh:** start at `/` without a draft or language preference, choose the
   scenario language, wait for the first nonblank gallery canvas, inspect
   Template 003, apply it, check the editable form, then switch to Preview.
   All thirty gallery choices must be present. No fictional CV is loaded.
2. **Returning:** seed `siravuno.cv.v1` with a version-2 fictional document and
   `siravuno.language.v1` with the scenario language. Navigate to `/`, check the
   editable form, then switch to Preview. The fixture uses Template 003
   (`sidebar`), A4, 11-point text, default accent `#177568`, Alex Example,
   `alex@example.test`, one experience, one education, and one rated skill. Its
   short summary is translated for Arabic; other English fields deliberately
   exercise mixed-script content. It has no portrait or additional sections.
3. **Direct:** start without a draft at `/<language>/templates/003/`, wait for the
   public entry action and loaded image, activate Use this template, choose the
   scenario language in the builder, check the editable form, then switch to
   Preview. The gallery is bypassed. No fictional CV is loaded. Cold refers to
   the start of this entire journey: fonts cached by the public page may help
   the subsequent builder navigation.

Native Playwright clicks stalled inside the integrated browser during the first
pilot. Subsequent pilots and all sixty measured runs instead used
`locator.evaluate(element => element.click())`. A capture-phase click listener
records `performance.now()` at the actual scripted action. These are scripted
transition timings, not trusted touch-input latency or INP measurements.

### Timing definitions

All values below are milliseconds, reported as **median (minimum-maximum)** for
five runs. Each navigation uses its own performance time origin. Do not add the
medians of independent stages to claim an end-to-end percentile.

| Metric                  | Start                                            | End                                                                             |
| ----------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------- |
| Language entry          | Builder navigation start                         | Language-choice button has layout dimensions and is enabled                     |
| Gallery controls        | Language click                                   | First template-choice button has layout dimensions and is enabled               |
| First thumbnail         | Language click                                   | First gallery canvas passes the dark-pixel check                                |
| Editor ready, fresh     | Apply-template click                             | First editor input has layout dimensions, is enabled, and passes `isEditable()` |
| Editor ready, returning | Builder navigation start                         | Same editable-input check                                                       |
| Editor ready, direct    | Builder language click                           | Same editable-input check                                                       |
| First CV preview        | Same start as that journey's editor-ready metric | Preview canvas passes the dark-pixel check                                      |
| After preview switch    | Preview-button click                             | Same preview-canvas check                                                       |
| Public action           | Public detail navigation start                   | Template-entry link has layout dimensions                                       |
| Public image            | Public detail navigation start                   | Image is complete with nonzero natural width                                    |

DOM readiness is polled every 50 ms, canvas content every 100 ms, followed by a
timestamp read. Small timings include this sampling and automation overhead.
Canvas checks require nonzero dimensions and more than 100 sampled opaque,
dark pixels, examining every fourth pixel. This rejects blank canvases but does
not establish a fully rendered, legible, or visually correct document. Each first
CV preview also had `aria-busy="false"` on its PDF-paper wrapper.

## Language entry and gallery

| Language | Cache | Language entry         | Gallery controls | First thumbnail           |
| -------- | ----- | ---------------------- | ---------------- | ------------------------- |
| English  | Cold  | 1222.3 (1210.1-1256.3) | 44.2 (42.9-45.6) | 6385.1 (6370.7-6433.2)    |
| English  | Warm  | 408.1 (400.9-418.0)    | 25.7 (24.8-26.5) | 939.2 (933.0-975.9)       |
| Arabic   | Cold  | 1242.3 (1228.3-1278.6) | 44.8 (43.3-49.4) | 12000.5 (11985.6-12026.7) |
| Arabic   | Warm  | 413.7 (408.9-433.8)    | 25.7 (25.4-27.1) | 1420.9 (1403.5-1472.4)    |

These results concern the first generated thumbnail, not all thirty samples or a
gallery scrolling benchmark.

## Editor and CV preview

The timing origin differs by journey as defined above. In particular, fresh
editor timings begin after waiting for the first thumbnail, so PDF assets are
already loaded. They must not be compared to returning navigation as though both
start with an unloaded PDF engine.

| Language | Journey   | Cache | Editor ready           | First CV preview          | After preview switch      |
| -------- | --------- | ----- | ---------------------- | ------------------------- | ------------------------- |
| English  | Fresh     | Cold  | 55.7 (55.0-57.4)       | 928.8 (908.1-936.2)       | 860.0 (837.1-866.1)       |
| English  | Fresh     | Warm  | 102.7 (39.3-127.8)     | 1066.4 (1055.4-1124.5)    | 950.1 (939.7-986.8)       |
| English  | Returning | Cold  | 1231.5 (1175.3-1236.9) | 7621.8 (7613.8-7634.5)    | 6341.6 (6326.3-6401.0)    |
| English  | Returning | Warm  | 422.4 (420.1-425.3)    | 1692.9 (1684.4-1707.3)    | 1241.7 (1230.9-1259.4)    |
| English  | Direct    | Cold  | 66.2 (61.7-67.7)       | 6462.8 (6459.3-6478.9)    | 6383.4 (6380.6-6398.1)    |
| English  | Direct    | Warm  | 40.0 (34.5-48.0)       | 1319.4 (1299.8-1332.5)    | 1264.7 (1252.7-1271.6)    |
| Arabic   | Fresh     | Cold  | 55.2 (52.9-65.3)       | 1772.0 (1762.8-1818.2)    | 1702.6 (1691.4-1735.1)    |
| Arabic   | Fresh     | Warm  | 141.0 (140.0-157.6)    | 1471.7 (1461.2-1497.4)    | 1316.6 (1309.6-1327.3)    |
| Arabic   | Returning | Cold  | 1343.0 (1336.4-1345.5) | 11940.1 (11911.6-11947.5) | 10550.3 (10527.9-10553.1) |
| Arabic   | Returning | Warm  | 447.0 (422.3-452.4)    | 2135.0 (2116.3-2144.4)    | 1662.3 (1607.5-1677.1)    |
| Arabic   | Direct    | Cold  | 103.7 (101.6-104.9)    | 10092.5 (10070.2-10095.3) | 9972.1 (9953.9-9974.7)    |
| Arabic   | Direct    | Warm  | 42.2 (39.6-43.4)       | 1821.1 (1748.5-1823.6)    | 1768.7 (1693.0-1771.4)    |

Builder language entry after the public action is a separate navigation stage:
English cold 1159.7 (1151.1-1167.9), warm 413.6 (401.2-429.0); Arabic cold
1174.0 (1172.5-1179.0), warm 411.9 (409.9-419.9).

## Public detail loading

| Language | Cache | Public action       | Public image           |
| -------- | ----- | ------------------- | ---------------------- |
| English  | Cold  | 290.9 (288.3-295.2) | 1697.2 (1696.1-1701.1) |
| English  | Warm  | 219.0 (210.0-234.0) | 365.6 (352.6-367.1)    |
| Arabic   | Cold  | 348.0 (328.5-352.9) | 1713.9 (1702.0-1719.9) |
| Arabic   | Warm  | 217.7 (213.7-223.0) | 365.2 (355.2-369.8)    |

Image completion is not LCP and does not establish when the whole page painted.
The sampled English PNG body is 132,903 bytes and Arabic PNG 111,103 bytes.
Neither route generates these public images in the browser.

## Resource and main-thread evidence

Representative English cold fresh run, times relative to builder navigation:

| Resource           | Decoded bytes | Encoded body bytes | Request start | Response end |
| ------------------ | ------------- | ------------------ | ------------- | ------------ |
| Entry script       | 412696        | 123910             | 191.6         | 1003.2       |
| PDF feature        | 437262        | 130981             | 1300.0        | 3036.4       |
| React PDF renderer | 1199164       | 440119             | 1300.1        | 4581.5       |
| PDF.js worker      | 1264342       | 376488             | 5425.9        | 7341.5       |

In the Arabic cold fresh example, regular and bold Amiri font bodies total
844,596 bytes. Their requests overlap the PDF modules and end around 8.5-8.7
seconds; the renderer ends at 8.84 seconds and the first worker transfer at
13.10 seconds. The gallery also requests the 428,532-byte italic font. These
observations support a bandwidth/asset-loading investigation. They do not isolate
font shaping cost, establish that each transfer is strictly on the critical path,
or prove that removing a particular request produces an equivalent saving.

The direct Arabic journey starts on a public page and has a different cache and
compression history before builder entry. It is not an independent cold-builder
control for the returning journey. Repeated worker/font resource entries with
approximately 300 reported transferred bytes are not evidence of repeated
full-body downloads.

Main-thread long-task durations are observed with `PerformanceObserver` from
navigation through the first nonblank CV preview. The figures below are totals,
not TBT, INP, flame-chart attribution, or worker-thread CPU time. Transfer totals
sum browser-reported navigation and resource `transferSize` during the builder
stage; direct public-page bytes are excluded. Cached entries still report small
overhead values. These are not packet-level wire measurements.

| Language | Journey   | Cache | Long-task total, ms | Reported transfer, bytes  |
| -------- | --------- | ----- | ------------------- | ------------------------- |
| English  | Fresh     | Cold  | 1085 (1011-1162)    | 1179256 (1179256-1179256) |
| English  | Fresh     | Warm  | 458 (407-500)       | 6300 (6300-6300)          |
| English  | Returning | Cold  | 342 (295-390)       | 1166326 (1166326-1166326) |
| English  | Returning | Warm  | 87 (83-87)          | 4200 (4200-4200)          |
| English  | Direct    | Cold  | 278 (275-283)       | 1167073 (1167073-1167073) |
| English  | Direct    | Warm  | 90 (84-99)          | 4200 (4200-4200)          |
| Arabic   | Fresh     | Cold  | 1465 (1437-1573)    | 2438336 (2438336-2438336) |
| Arabic   | Fresh     | Warm  | 934 (922-992)       | 7500 (7500-7500)          |
| Arabic   | Returning | Cold  | 626 (623-636)       | 1997474 (1997474-1997474) |
| Arabic   | Returning | Warm  | 326 (323-328)       | 5100 (5100-5100)          |
| Arabic   | Direct    | Cold  | 501 (491-509)       | 1812169 (1810669-1815169) |
| Arabic   | Direct    | Warm  | 323 (259-325)       | 5100 (5100-5100)          |

## Interpretation and follow-up options

1. **Evaluate prebuilt builder sample thumbnails.** This directly targets the
   measured fresh-gallery wait and sample-generation work. Public pages already
   have nine prebuilt samples, but the builder has thirty templates in three
   languages with its own portrait and skill-level samples. Existing public PNGs
   are not a complete drop-in replacement. Preserve sample fidelity, template
   selection, narrow-screen layout, and private live previews; compare cold and
   warm results before deciding to ship.
2. **Investigate Arabic font delivery and the PDF asset waterfall.** Check which
   font variants are genuinely needed and how compression, caching, and request
   overlap behave on production. Preserve glyph coverage, Arabic shaping, mixed
   scripts, selectable PDF text, and supported templates. Do not remove fonts or
   assume a browser font format can replace PDF fonts without renderer checks.
3. **Attribute residual rendering and worker startup before changing loading.**
   The shared feature imports and late worker requests warrant a focused trace
   and, if justified, one reversible experiment. The existing serialized PDF
   queue and 500 ms editor debounce are code-level facts, not measured exclusive
   causes. Do not remove the debounce, prefetch everything, or change queue
   ownership based solely on these first-preview timings.

Public-image format optimization is lower priority than these measured builder
paths in this sample, not rejected universally. No full framework rewrite or
lazy-loading change is justified by this baseline alone.

Relevant implementation:
[application transitions](../src/app/App.tsx),
[gallery](../src/features/template-picker/TemplatePicker.tsx),
[sample thumbnails](../src/features/pdf-export/TemplateThumbnail.tsx),
[PDF queue and debounce](../src/features/pdf-export/use-pdf-document.ts), and
[canvas and worker loading](../src/features/pdf-export/PdfCanvas.tsx).

## Verification and limitations

All sixty runs had the requested viewport, an editable input, the expected
document language, Template 003 in saved appearance, and a nonblank preview.
All fresh gallery runs exposed thirty choices. Returning runs retained the
fictional name; fresh and direct runs kept an empty name. No page errors or
external HTTP requests were observed. These checks do not replace complete
draft-preservation, backup/restore, or PDF regression tests.

Five observations per cell support this baseline's median and observed range,
not population percentiles or statistical significance. Host scheduling, hidden
tabs, the integrated browser, canvas polling, and synthetic throttling affect
results. This is not a physical iPhone profile. DOM-triggered actions omit native
input dispatch and actionability checks. The first dark pixels are only a
readiness proxy, not a comprehensive visual or accessibility audit.

The local Vite preview's compression and cache behavior may differ from hosting.
No production network, analytics overhead, CDN, real-device, French, large-CV,
all-template, scrolling, download, or PDF-export throughput benchmark was run.
There is no field LCP, INP, CLS, or search-visibility result in this report. No
deployment, privacy setting, or webmaster account was changed. Future
optimizations require a separate decision and appropriate regression checks.

## Builder thumbnail follow-up

Implemented and measured locally December 1, 2026, after explicit approval.
The source is the uncommitted thumbnail work following revision
`688b913c7c395320f4db47d9aed0d0ade53e88c7`; the measured production entry is
`/assets/index-BPzm5IO8.js`. This section does not replace the original baseline.

### Implementation and asset checks

- Initial selection, the selected miniature, and the editor gallery share a
  PDF-free image component. The PDF feature is not imported for gallery samples.
  The live workspace still loads its real PDF renderer on entering the editor.
- All thirty registered templates have English, French, and Arabic fictional
  first-page samples at 640 x 905 and 1100 x 1556, encoded as WebP at quality 90:
  180 files for ninety template/language combinations. The extracted recipe
  preserves the original content, portrait, skill levels, A4, 11-point text,
  and default accent. No person's CV is read during generation.
- The files total 9,365,378 bytes, with individual files from 18,442 to 101,544
  bytes. This is repository/static-host footprint, not one visitor's transfer.
  Generation and a separate decode check verified nonblank pixels and dimensions
  for all 180 images. Representative English 003, French 008, and Arabic 003
  assets were visually inspected, along with desktop/mobile gallery captures.
- Images reserve their A4 frame, use responsive sources, and start loading within
  150px of the viewport. Independently named buttons remain operable after an
  image failure; there is no PDF fallback. The selected miniature uses a 76px
  source-size hint. At the measured viewport/DPR, the first image used 640px.
- `npm run generate:builder-thumbnails` regenerates the committed source assets.
  `npm run check:builder-thumbnails`, also run by the normal build, checks source
  fingerprint, complete registered coverage, and encoded-file hashes. Native
  rendering is not assumed to produce identical bytes across operating systems.

### Comparison protocol

Twenty serial fresh journeys: English then Arabic, five disposable cold/warm
context pairs each. Browser identity, host, viewport 390 x 844, DPR 3, mobile/touch,
reduced motion, 4x CPU slowdown, 150ms latency, 200,000 bytes/s download and
93,750 bytes/s upload match the original protocol. Cache is cleared before cold;
warm reuses HTTP assets but not JavaScript state, canvases, or the saved document.
There is no concurrent repository test load. Shared-tab storage is untouched.

As before, language and Apply actions use DOM-triggered clicks and capture-phase
timestamps; controls are polled at 50ms and pixels at 100ms. Thumbnail readiness
now requires the first gallery image to be loaded, its wrapper no longer busy,
and more than 100 sampled opaque dark pixels after drawing it onto an in-memory
canvas. This compares sample readiness, not identical rendering mechanisms or
paint/LCP/INP. The decode/pixel check itself adds automation overhead.

The follow-up waits for gallery network idle after recording thumbnail readiness,
then inspects 003, applies it, checks the editable input, switches to Preview, and
checks live canvas ink. The original fresh journey did not explicitly wait for
gallery network idle. Post-Apply measurements therefore illustrate the loading
trade-off, not a matched end-to-end controlled comparison. Do not sum stage
medians or claim total-journey savings. French is covered functionally, not by
these performance repetitions. These remain synthetic local results.

### Gallery results

Milliseconds, median (minimum-maximum), five observations per row. Language entry
starts at navigation; controls and thumbnail readiness start at the language click.

| Language | Cache | Language entry         | Gallery controls | First thumbnail        | Original thumbnail median |
| -------- | ----- | ---------------------- | ---------------- | ---------------------- | ------------------------- |
| English  | Cold  | 1247.7 (1230.5-1279.4) | 52.6 (51.8-56.6) | 1286.2 (1281.4-1289.8) | 6385.1                    |
| English  | Warm  | 411.6 (404.2-419.1)    | 34.9 (33.4-41.5) | 261.3 (257.4-267.1)    | 939.2                     |
| Arabic   | Cold  | 1261.3 (1245.0-1271.0) | 58.4 (56.0-69.4) | 1515.5 (1497.2-2316.2) | 12000.5                   |
| Arabic   | Warm  | 413.4 (406.1-452.8)    | 36.3 (29.8-36.8) | 371.2 (349.9-373.4)    | 1420.9                    |

The cold thumbnail medians fell approximately 79.9% in English and 87.4% in
Arabic. Warm medians also improved. Small control-readiness differences include
the sampling/automation overhead; this is not an input-latency benchmark.

Reported navigation plus resource transfer bytes at first thumbnail and after
gallery network idle, before applying a template:

| Language | Cache | At first thumbnail, median (range) | Settled gallery, every run |
| -------- | ----- | ---------------------------------- | -------------------------- |
| English  | Cold  | 271599 (271599-271599)             | 501141                     |
| English  | Warm  | 2700 (2700-2700)                   | 4500                       |
| Arabic   | Cold  | 300425 (271621-375759)             | 1248605                    |
| Arabic   | Warm  | 4500 (4500-4500)                   | 5100                       |

Every gallery requested eight thumbnail images, not all ninety combinations.
Totals include the entry, UI assets/fonts, and browser-reported cache overhead;
they are not image-body totals or packet-level traffic. Original transfer tables
ended at CV preview, a different boundary, and cannot establish a same-stage
percentage saving. Arabic UI fonts still load independently of PDF rendering.
All twenty galleries made zero observed requests for the PDF feature, React PDF,
PDF.js worker, or template renderer modules before entering the editor.

### Editor loading trade-off

Milliseconds from Apply, median (minimum-maximum):

| Language | Cache | Editor ready     | First live CV preview  | Original fresh preview median |
| -------- | ----- | ---------------- | ---------------------- | ----------------------------- |
| English  | Cold  | 48.6 (47.8-51.5) | 6167.1 (6162.1-6183.1) | 928.8                         |
| English  | Warm  | 35.1 (34.3-36.3) | 1305.3 (1304.4-1316.2) | 1066.4                        |
| Arabic   | Cold  | 52.7 (51.0-53.3) | 6465.9 (6463.9-6486.7) | 1772.0                        |
| Arabic   | Warm  | 39.4 (38.0-40.1) | 1669.3 (1652.2-1775.3) | 1471.7                        |

The gallery no longer warms the PDF engine. Consequently the first post-Apply
preview takes longer, especially cold, while the form remains editable in about
35-53ms in these runs. Warm preview timings also increased in this comparison;
their cause was not isolated. The live preview/export implementation itself was
not changed. This is a gallery optimization, not a claim of universally faster
editor startup. No prefetch, debounce, font-delivery, or queue change was added to
hide the trade-off. Returning/direct journeys were not re-profiled.

### Verification

All twenty journeys retained an empty name, the requested document language,
Template 003 (`sidebar`), thirty gallery choices, the expected viewport, and
nonblank thumbnails/live previews. No page errors or external requests were
observed. Functional regression coverage passed independently: 1,099 unit tests
in sixteen files, typecheck, lint, production build, and the complete browser
suite (116 passed, two conditional skips). Browser coverage includes all Arabic
templates, mixed-script PDF downloads, portrait/skill samples, backup/reset,
storage failures, keyboard selection, image failures, accessibility, and gallery
scrolling/layout. The existing large PDF-chunk warning remains.

Six focused desktop/mobile gallery tests also passed under synthetic subpath
hosting (`/__pages-e2e__/`), covering image loading/failure, initial selection,
and the editor gallery. The final build was restored to root hosting. All checks
passed again after the generator was adjusted to emit formatted manifests. The
temporary in-memory profiling harness was removed; no profiling files were added.

No deployment, tracking, public preview, storage format, or private-data change
was made. Production, physical devices, and field Core Web Vitals are unverified.

## Field Core Web Vitals assessment: December 2, 2026

### Agreed scope

Use existing public field reports only, without adding tracking, dependencies,
or performance code. Assess the builder entry separately from English, French,
and Arabic public overviews, galleries, and representative Template 003 detail
pages. Check phone and desktop coverage independently. No private draft,
document language, editor state, or storage is read by this assessment.

Record unavailable coverage as **insufficient field data**, not a passing or
failing score. Keep origin-wide evidence distinct from URL-level evidence and
do not substitute Lighthouse results or the laboratory timings above for field
LCP, INP, or CLS. Search Console remains unverified: no account access or exported
report was supplied. This task authorizes assessment and documentation only,
not deployment, optimization, analytics changes, or a new collection mechanism.

### Reporting rules

- [PageSpeed Insights documentation](https://developers.google.com/speed/docs/insights/v5/about)
  distinguishes Lighthouse laboratory results from CrUX real-user data. Its
  field reports cover a previous 28-day collection period and may fall back from
  a URL to its origin when page samples are insufficient. Origin data does not
  isolate a language, template, or builder workflow.
- [CrUX methodology](https://developer.chrome.com/docs/crux/methodology)
  requires eligible users, pages, origins, and sufficient popularity. Missing
  coverage alone does not identify its cause or establish an indexing failure.
- [CrUX History API documentation](https://developer.chrome.com/docs/crux/history-api)
  describes page/origin records and their collection-period metadata. A request
  for history is not a guarantee that a record or reporting window exists.
- [Core Web Vitals guidance](https://web.dev/articles/vitals)
  sets good-experience targets at the 75th percentile: LCP <= 2.5 seconds,
  INP <= 200 milliseconds, and CLS <= 0.1, segmented by mobile and desktop.
  No field pass or regression can be claimed without the corresponding data.

The existing laboratory sections remain historical local measurements. A field
report, if available later, must retain its exact collection dates; it must not
be attributed solely to an image change deployed partway through that window.

### Observed evidence and results

First-party reports were observed in the integrated browser on December 2, 2026,
at approximately 09:03-09:06 UTC. The builder's PageSpeed Insights report
([phone](https://pagespeed.web.dev/analysis/https-siravuno-com/jxmklpehc0s2gfjrfl9f1u?form_factor=mobile),
[desktop](https://pagespeed.web.dev/analysis/https-siravuno-com/jxmklpehc0s2gfjrfl9f1u?form_factor=desktop))
displayed December 2, 2026, 9:03:10 AM and "Discover what your real users are
experiencing / No Data" on both tabs. Its automatic Lighthouse output was not
used.

In [CrUX Vis](https://cruxvis.withgoogle.com/), enter `https://siravuno.com/`
and select URL or origin scope to reproduce the root checks; enter each public
URL below for its URL-level checks. The public UI invoked
`chromeuxreport.googleapis.com/v1/records:queryHistoryRecord` with
`collectionPeriodCount=40`; no extracted keys were reused. Each checked request
returned HTTP 404 with
`{"error":{"code":404,"message":"chrome ux report data not found","status":"NOT_FOUND"}}`.
The UI stated "CrUX data is not available. Do you need to include www in the
URL?" This API response means a missing field record, not a website HTTP 404.

Base origin for every path below: `https://siravuno.com`. **IFD** means
**insufficient field data**, not a score. Phone and desktop cells represent
separately observed `PHONE` and `DESKTOP` URL requests, including eighteen
explicit public-route/device records. Origin evidence is listed separately.

| Scope  | Page                      | Path or origin         | Phone | Desktop |
| ------ | ------------------------- | ---------------------- | ----- | ------- |
| URL    | Builder                   | `/`                    | IFD   | IFD     |
| URL    | English overview          | `/en/`                 | IFD   | IFD     |
| URL    | English gallery           | `/en/templates/`       | IFD   | IFD     |
| URL    | English Template 003      | `/en/templates/003/`   | IFD   | IFD     |
| URL    | French overview           | `/fr/`                 | IFD   | IFD     |
| URL    | French gallery            | `/fr/templates/`       | IFD   | IFD     |
| URL    | French Template 003       | `/fr/templates/003/`   | IFD   | IFD     |
| URL    | Arabic overview           | `/ar/`                 | IFD   | IFD     |
| URL    | Arabic gallery            | `/ar/templates/`       | IFD   | IFD     |
| URL    | Arabic Template 003       | `/ar/templates/003/`   | IFD   | IFD     |
| Origin | All routes, not a URL row | `https://siravuno.com` | IFD   | IFD     |

Root URL and origin requests also returned the same missing-record response for
`ALL`. No field LCP, INP, or CLS p75 values or `collectionPeriod` dates were
returned. The reporting window is unavailable; no date range can be inferred
from the documented 28-day period or requested history count.

The availability assessment is complete; the field measurement task remains
**OPEN**. No before/after image benefit, performance or indexing verdict, or
low-traffic diagnosis is established. Root builder field data cannot separate
English/French/Arabic, fresh/returning visits, or internal editor/gallery phases;
public-route language is URL-specific. Search Console remains unverified without
authenticated access or an owner-supplied export. No instrumentation, tracking,
dependencies, deployment, or code changes were made; shared Siravuno page drafts
and storage were untouched.

### Next check

Repeat the same URL/origin and phone/desktop matrix once reports have sufficient
data, or when the owner supplies a Search Console report. Label Search Console
findings as grouped evidence, not individual-URL measurements. Record the exact
returned collection dates, actual URL versus origin scope, device categories,
metric p75 values, and deployment date if known. Keep the existing no-new-tracking
scope. Coverage is not guaranteed after a fixed wait, and no arbitrary reminder
was scheduled.
