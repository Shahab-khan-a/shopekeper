# SCREEN AUDIT — every screen vs DESIGN_PRINCIPLES.md

Step 0 of the full-app design programme (user-approved scope expansion, 2026-12-09). One screen per cycle from here; this audit is the map, not a fix list to batch.

**Method.** Code metrics measured 2026-12-09 (font-size inventories, `textMuted` counts, hardcoded hex counts per file) + build knowledge from the Dec redesign programme + the corrected contrast table in DESIGN_PRINCIPLES.md. **Nothing in this audit was rendered on a device.** Where a judgement rests on code alone it says so; 1.3×-font and Urdu behaviour are scored as *risk* (from layout structure), not as observed fact.

**Locks respected.** Emerald `theme.ts` tokens, the Calm Ring Home hero, and semantic amber/red are NOT scored for redesign. Where text belonging to the locked hero itself falls below a floor, it is marked `LOCKED-FLAG` — a proposal for the user, never a planned fix.

## The rules (from DESIGN_PRINCIPLES.md, Shared §1–7)

- **R1 Type floor** — primary text ≥ 15px; money ≥ 16px / 700 / tabular; meta ≥ 12px.
- **R2 Contrast** — corrected table: `textMuted #64748B` passes only on white (4.76) and surfaceSubtle (4.55); fails on background `#F1F5F9` (4.34) and all tints (3.90–4.27). Amber `#D97706` as text fails everywhere (2.86–3.19). Semantic colours are for fills/icons/heroes, not body text.
- **R3 Geometry** — rows ≥ 56dp (1-line) / 72dp (2-line); tap targets ≥ 48×48dp; fixed slot positions.
- **R4 One focal point** per screen.
- **R5 Thumb arc** — primary actions in the bottom half.
- **R6 Colour never alone** — every colour signal paired with a word, sign, or position.
- **R7 Offline / instant** — local data, no blocking spinners.
- **R8 Empty & error states** — one line + one action, in the keeper's language.
- **R9 Stress** — survives 1.3× system font and Urdu (Nastaliq height, RTL names) without breakage.

## Inventory — every screen and surface

### Screens (`src/screens/`, switched by `activeTab` + setup/login flow)
| Screen | File | Lines | Role |
|---|---|---|---|
| Home | DashboardScreen.tsx | 587 | Calm Ring hero (LOCKED), quick tiles, day graph |
| Counter / New Bill | SaleScreen.tsx | 5,100 | Billing; contains Charge, scanner section mount, legacy pad shell |
| Products | ProductsScreen.tsx | 875 | Stock list/grid, Needs Attention rail |
| Khata | KhataScreen.tsx | 661 | Wasool Cards customer debt list |
| History | HistoryScreen.tsx | 1,341 | **Day Ledger built this programme (8b9e87f)** |
| Settings | SettingsScreen.tsx | 3,143 | All app/shop settings; Day-End entry row |
| Onboarding / Setup | OnboardingScreen.tsx | 480 | 3-step setup, choice cards |
| Login | LoginScreen.tsx | 568 | Sign-in |

### Surfaces that behave as screens (modals / sheets / drawers)
| Surface | File | Lines | Opens from |
|---|---|---|---|
| Day-End | DayEndClosingModal.tsx | 1,461 | Settings row / Home — **Ritual Page (A) picked, build pending** |
| Charge | inside SaleScreen.tsx | — | Counter — concept C built Dec 5 |
| Bill Saved | BillSavedSheet.tsx | 401 | After every completed bill |
| Receipt (view/print) | ReceiptModal.tsx | 2,656 | History, Bill Saved |
| Add/Edit Item | ProductModal.tsx | 1,421 | Products, Counter, scanner |
| Barcode scanner | SaleBarcodeScannerSection.tsx | 967 | Counter |
| Customer sheet | CustomerActionSheet.tsx | 1,768 | Khata |
| Udhaar quick sheet | UdhaarQuickSheet.tsx | 973 | Counter / Charge |
| Quick item | QuickItemModal.tsx | 888 | Counter |
| Loose weight | LooseWeightModal.tsx | 606 | Counter |
| Held bills | HeldCartsModal.tsx | 463 | Counter (Hold UI removed Dec 4 — code remains) |
| Cash out | CashOutModal.tsx | 563 | Day-End / Home |
| Customer add/edit | CustomerModal.tsx | 627 | Khata |
| Supplier | SupplierModal.tsx + SupplierCard.tsx | 494 + 548 | Products / stock |
| Shop edit | EditShopModal.tsx | 492 | Settings |
| Currency picker | CurrencyPickerModal.tsx | 351 | Settings / Setup |
| Notifications | SalesNotificationsModal.tsx | 334 | Home |
| Auth | AuthModal.tsx | 632 | Login / Settings |
| Camera | CameraModal.tsx | 566 | Product photo |
| Barcode (product) | ProductBarcodeModal.tsx | 624 | ProductModal |
| Items drawer | ItemsSidebarDrawer.tsx | 1,307 | Counter (wide layout) |
| Product details | ProductDetailsDrawer.tsx | 1,187 | Products |
| Legacy pad shell | QuickBillPad.tsx | 2,057 | SaleScreen 'pad' shell mode + CounterSpotlightTour.tsx (1,234) |

### Shared components (the multipliers)
| Component | Used by | Audit note |
|---|---|---|
| SearchBar (`ui/SearchBar.tsx`) | History, Products, Counter | Input text **13px** (R1 fail); placeholder/icon `textMuted` — passes on white (4.76), fails on app background (4.34); height 46 (< 48 target) |
| SubScreenHeader | History + sub-screens | Back target **40px** (R3 fail); subtitle **11.5px** (R1 fail) |
| HeroStatsCard | History, Home tiles | Text sits on **photographic artwork** — contrast not guaranteed by any token; eyebrow 11.5px, metric labels **11px** (R1 fail) |
| EmptyState (`ui/EmptyState.tsx`) | Every list screen | Title 16 ✓, subtitle 13 ✓, action text 13 — passes; the healthiest shared component |
| BottomNav | All tabs | Built to spec Dec (floating pill, raised Sale disc) — pass |
| CoachMark | Teaching layer | Passes by design (real hole, tap-through) |
| DayCompareGraph | Home | Built to spec (points on line, popup) — pass |
| StockAdjustSheet | Products | Built to spec (stepper + preview + reasons) — pass |
| Parchi | Home, empty states | Decorative; placement rules already set (never on counter/debt rows) |
| FilterChip / StatCard / StatusBadge / ThemedInput / IconButton (`ui/`) | Various | Small; scored inside their host screens |

### Dead code — verified 0 importers (3,605 lines)
BarcodeModal (684), HomeSpotlightGuide (631), FeatureCarousel (744), RainbowQuickActionFab (465), FloatingItemsBump (370), ProductCard (186), VoiceBillModal (525 — deletion already an open user decision; not auto-deleted). Dead code is not a design failure, but it inflates every future audit and build. **Proposal, not a plan:** remove the six uncontested files in the shared-components cycle; VoiceBillModal waits for the user's separate decision.

---

## Scorecards

Legend: ✓ pass · ✗ fail · ~ partial · ? risk judged from code, not rendered. Metrics: `sizes` = fontSize declarations, `small` = below 13px, `muted` = textMuted uses, `hex` = hardcoded colour literals.

### Counter / New Bill — SaleScreen.tsx (5,100 lines; 175 sizes, 103 small, 28 muted, 121 hex)
| Rule | | Evidence |
|---|---|---|
| R1 | ✗ | **103 of 175 text sizes below 13px** — worst floor failure in the app |
| R2 | ✗ | 28 textMuted uses across mixed surfaces (cards, background, tints) |
| R3 | ~ | Sticky Charge bar ✓; dense counter controls and steppers judged small from code |
| R4 | ✓ | Bill Always Visible (concept 3) — the bill is the focal point by design |
| R5 | ✓ | Charge bar pinned at bottom |
| R6 | ~ | Payment states carry words; some icon-only controls in the items zone |
| R7 | ✓ | Fully local |
| R8 | ✓ | Empty-shop state built (dashed + opens Add Item) |
| R9 | ✗ | Two shells coexist (bill + legacy pad, +3,291 lines of QuickBillPad/tour); scanner section is a third layout — highest breakage risk at 1.3× |
**Severity 5.** The most-used screen in the app is the least disciplined file in the app.

### Receipt — ReceiptModal.tsx (2,656 lines; 72 sizes, 50 small, 243 hex)
| Rule | | Evidence |
|---|---|---|
| R1 | ~ | 50 small sizes — most are the *paper receipt replica* (a document, judged separately); the modal chrome around it shares the same small scale |
| R2 | ~ | Receipt body is black-on-white paper (passes by nature); chrome unverified |
| R3–R9 | ? | Not structurally audited — 243 hardcoded hex values is the worst token discipline in the app |
**Severity 3.** Opened from every bill view/print; the fix is mostly chrome + token discipline, not the receipt itself. **Judgement call for the user:** the receipt body should stay a faithful paper replica (small sizes exempt); only its surrounding UI should meet the floors.

### Products — ProductsScreen.tsx (875 lines; 18 sizes, 8 small, 7 muted, 35 hex)
| Rule | | Evidence |
|---|---|---|
| R1 | ✗ | Grid tile name/price small by design; 8 sizes below 13 |
| R2 | ~ | 7 muted uses, mostly on cards (pass) |
| R3 | ✓ | FAB, sheets, steppers all full-size (built to concept B) |
| R4 | ✓ | Needs Attention rail is the focal point |
| R5 | ✓ | Floating + in thumb arc |
| R6 | ✓ | Stock states carry words ("Add Stock", counts) |
| R7 | ✓ | Local |
| R8 | ✓ | Empty state with single add action |
| R9 | ✗ | **4-per-row grid at 1.3× font is the known risk** — tile text has nowhere to grow; unverified on device |
**Severity 3.**

### Charge — inside SaleScreen.tsx (concept C, built Dec 5; verdict still pending)
| Rule | | Evidence |
|---|---|---|
| R1 | ~ | Centre amount 34px ✓; helper/preset labels small |
| R2 | ✓ | Ink-on-white centre card; semantic fills only |
| R3 | ✓ | Notes piles, 56px-class confirm |
| R4 | ✓ | The amount card is the screen |
| R5 | ✓ | Confirm at bottom |
| R6 | ✓ | Every state spelled out ("Rs X udhaar — customer needed") |
| R7 | ✓ | Local |
| R9 | ? | One slider, scroll-lock handled; 1.3× + Urdu unverified on device |
**Severity 2 — mostly verification debt, not design debt.** Its cycle is largely step F (verify) once the user tests it.

### Home — DashboardScreen.tsx (587 lines; 15 sizes, 8 small, 1 muted, 17 hex)
| Rule | | Evidence |
|---|---|---|
| R1 | ✗ | Outside the hero: `rowSub` 11.5, `greetSub` 11.5. Inside the hero: `heroLabel` 10.5 caps, `ringCap` 10.5, `bohani` 11.5 — **LOCKED-FLAG** (Calm Ring is locked; listed as evidence only) |
| R2 | ✓ | 1 muted use |
| R3 | ✓ | Neumorphic tiles are large targets |
| R4 | ✓ | Calm Ring hero (locked) |
| R5 | ✓ | Tiles in thumb arc |
| R6 | ✓ | Tiles are icon + name |
| R7 | ✓ | Local |
| R8 | ✓ | — |
| R9 | ? | Graph popup + tiles at 1.3× unverified |
**Severity 2.** The fails outside the locked hero are three caption sizes — a small cycle.

### Khata — KhataScreen.tsx (661 lines; 11 sizes, 5 small, 2 muted, 33 hex) + CustomerActionSheet.tsx (1,768)
| Rule | | Evidence |
|---|---|---|
| R1 | ~ | 5 small sizes; card amounts are hero-size ✓ |
| R2 | ✓ | Cleanest big screen (2 muted uses) |
| R3 | ✓ | Cards ~72dp+, built to concept B |
| R4 | ✓ | "TOTAL LENA HAI" hero |
| R5 | ✓ | FAB + card taps |
| R6 | ✓ | Age meter pairs colour with day counts and words |
| R7 | ✓ | Local |
| R8 | ✓ | Empty state + Parchi nod (header only, per placement rules) |
| R9 | ? | CustomerActionSheet is 1,768 lines for one sheet — the risk in this cycle is its payment flows at 1.3×, unverified |
**Severity 2.**

### Day-End — DayEndClosingModal.tsx (1,461 lines; 32 sizes, 11 small, 18 muted, 97 hex) — **A picked, build pending**
Known fails the Ritual Page build fixes: R1 (11 small), R2 (18 muted), R4 (Summary/Counter/Confirm tabs split one ritual into three places), U4 (expected not printed as arithmetic), U5 (difference not in plain words). Denomination counting already exists and beats the references. **Severity 3, but the design work is done — this cycle is build + verify only.**

### Settings — SettingsScreen.tsx (3,143 lines; 63 sizes, 29 small, 33 muted, 107 hex) — **A picked, build pending**
| Rule | | Evidence |
|---|---|---|
| R1 | ✗ | 29 sizes below 13 |
| R2 | ✗ | **33 textMuted uses — the most in the app**, across background and tints |
| R3 | ✗ | Rows vary in height/anatomy; most rows show no current value (U7) |
| R4 | ✗ | No focal point — a 3,143-line scroll of accumulated sections |
| R9 | ? | Language buried mid-screen (U8 fixes) |
**Severity 4 by metrics, severity-weighted down by rare use.** Design done (Status List A) — build + verify only.

### Bill Saved — BillSavedSheet.tsx (401 lines; 30 sizes, 21 small, 47 hex)
Receipt-replica caveat as with ReceiptModal: 21 small sizes are overwhelmingly the receipt body (document). Chrome (PAID/UDHAAR stamp, Undo pill, actions) was built to concept 2 and passes R3–R6 by construction. **Severity 1** — its cycle is verification (1–2 items vs many items, print match) more than redesign.

### Add/Edit Item — ProductModal.tsx (1,421 lines; 18 sizes, 6 small, 17 muted, 28 hex)
R1 ~ (6 small), R2 ~ (17 muted, mostly labels on white = pass), R3 ✓ (tall inputs, sticky footer), R4 ✓, R9 ? (the 9-step teaching tour's spotlight targets at 1.3× / keyboard-open states — the tour already produced three trap bugs in Dec; this surface needs the stress pass most). **Severity 2.**

### Login — LoginScreen.tsx (568 lines; 14 sizes, 11 small, 11 muted, 28 hex)
**11 of its 14 text sizes are below 13px** — proportionally the worst floor failure after Counter. R2 ✗ (11 muted). Rarely seen (once per install/session), but it is the app's first impression and the shop's trust gate. **Severity 3, frequency 1.**

### Onboarding / Setup — OnboardingScreen.tsx (480 lines; 20 sizes, 4 small, 0 muted, 21 hex)
Cleanest metrics of any screen. Choice cards pass R3–R5 by construction. **Severity 1** — a short verification-led cycle.

### History — HistoryScreen.tsx — **DONE this programme**
Day Ledger built (8b9e87f): sticky day headers + day totals (R4/R5), money 16/800 tabular (R1), amount search, contrast floors applied. Remaining: device verification + user verdict. Not in the work queue.

---

## Ranking — frequency × severity

Frequency: 5 = every sale / every open · 4 = daily, several times · 3 = daily, once or twice · 2 = weekly · 1 = rare / once.

| Screen | Freq | Severity | Score |
|---|---|---|---|
| Counter / New Bill | 5 | 5 | **25** |
| Receipt | 5 | 3 | **15** |
| Products | 4 | 3 | **12** |
| Charge | 5 | 2 | **10** |
| Home | 5 | 2 | **10** |
| Khata | 4 | 2 | **8** |
| Day-End | 3 | 3 | 9 → build-ready |
| ProductModal | 3 | 2 | 6 |
| Bill Saved | 5 | 1 | 5 |
| Settings | 1 | 4 | 4 → build-ready |
| Login | 1 | 3 | 3 |
| Onboarding | 1 | 1 | 1 |

## Shared components that fail on several screens (fix once, gain everywhere)

1. **SearchBar** — 13px input text and muted placeholder/icon appear on History, Products and Counter. One fix (15px input, placeholder in textSecondary, height 48) lifts three screens.
2. **SubScreenHeader** — 40px back target + 11.5px subtitle on every sub-screen.
3. **HeroStatsCard** — 11px metric labels and text over photographic art (contrast not token-guaranteed) on History and Home.
4. **The `textMuted`-on-tint pattern itself** — 100+ uses across SaleScreen (28), Settings (33), Day-End (18), ProductModal (17), Login (11). The corrected contrast table is the rule; each screen cycle applies it locally, but the shared components above are where it concentrates.

## Proposed order of work

Two adjustments to the raw ranking, each with its reason:
- **Shared components first** (the user's own rule): one small cycle — SearchBar, SubScreenHeader, HeroStatsCard, plus removing the six uncontested dead files. Every later cycle inherits the fixes.
- **Already-picked builds next**: Day-End A and Settings A are designed and approved; their cycles are build + verify only, and Day-End carries tier-1 upgrades U4+U5.

1. **Shared components** (SearchBar, SubScreenHeader, HeroStatsCard, EmptyState polish, dead-code removal)
2. **Day-End** — build Ritual Page A (already picked)
3. **Settings** — build Status List A (already picked)
4. **Counter / New Bill** — full cycle (audit → references → concepts → pick → build)
5. **Receipt** — full cycle, receipt-body exemption decided by the user at concept stage
6. **Products** — full cycle (1.3× grid is the core question)
7. **Charge** — verification-led cycle (concept C stands unless verification fails it)
8. **Home** — small cycle (the three caption sizes outside the locked hero; hero itself untouched)
9. **Khata** — verification-led cycle, CustomerActionSheet stress pass
10. **ProductModal** — cycle focused on form + teaching-tour stress
11. **Bill Saved** — verification-led cycle
12. **Login** — small cycle (type floor + contrast)
13. **Onboarding** — verification-led cycle

## Approval + changes (user, 2026-12-09)

**Approved order (replaces the proposal above):** Shared components → Day-End → Counter → Receipt → Products → Home / Charge / Khata → Settings → ProductModal → Bill Saved → Login → Onboarding.

**R9 self-render re-check (2026-12-09, web export, demo data):** English 100% and Urdu 100% passes completed; the 130% zoom pass could NOT be executed (the automated browser's zoom keys have no effect) — the 1.3× axis stays structurally scored and is the standing verification gap. Findings: **Home** Urdu header (shop name + tagline) sits at the top edge, partly clipped vs clear English padding, and the chart legend touches the left edge → Home R9 **? → ✗** (Home-cycle item: Nastaliq line-height in the header). **Counter** passes EN + Urdu at 1.0× (mirrors correctly, Complete button fully visible) → R9 **✗ → ~** (1.3× unverified + pad shell keep it off ✓); one cosmetic note: the first item tile's label is left-aligned while others are centred. **Products**: Needs Attention rail ellipsises names early ("Dettol A…") despite free space → R9 ✗ **confirmed with a concrete instance** (Products-cycle item). **Khata** clean in both languages; age bars fill from the left in RTL → R9 **✓ → ~** (Khata-cycle polish). **History** EN clean; header not fully verifiable (browser overlay); Urdu not rendered for History this pass. **Settings** clean; language switch clean. **Day-End** modal clean, but the CoachMark teaching tip was clipped mid-word at the right edge on the wide viewport → shared-component bug, **fixed in cycle 1** (tip clamped into the visible window). All other scores unchanged.

**Gate (replaced 2026-12-09):** the user cannot run the project and will not send screenshots. Muse self-verifies instead: render the web export at 1.0× and 1.3× font, English and Urdu, with long product/customer names; fix what breaks. R9 scores are re-checked this way before cycle 1, and the re-check result is reported in CHANGELOG_DESIGN.md. From this point Muse also picks each screen's concept itself (3 concepts + pick + one-line reason still shown in each cycle report), one screen per commit, proceeding through the approved order without waiting — stopping only for: token/Calm Ring structure/semantic-colour changes, deleting anything user-reachable, money/discount/udhaar calculation changes, or VoiceBillModal deletion. **Pad shell decision:** hide the Bill/Pad toggle in the Counter cycle, keep the code, flag for permanent removal later.

**Decisions recorded:**
- **Receipt:** body stays a paper replica, small print exempt; only the surrounding UI meets the floors. **Add pinch-to-zoom on the preview** (Receipt cycle).
- **HeroStatsCard:** add a scrim so text contrast is guaranteed over the artwork (cycle 1, shared components).
- **Home:** Calm Ring variant with captions at 12px, nothing else changed: `design/calm-ring-captions-variant.html` (heroLabel 10.5→12, bohani 11.5→12, ringCap 10.5→12). **APPROVED by the user 2026-12-09 ("yes new one is better")** — lands as a 3-line style change inside the Home cycle; the rest of the hero stays locked.
- **Dead code:** removal in its OWN commit inside cycle 1. Pre-deletion checks DONE 2026-12-09: no dynamic imports reference any of the six files (only firebase/GoogleSignin lazy imports exist); no string/navigation references (single-route app, state-based tabs); BarcodeModal's apparent refs were `ProductBarcodeModal`, a different live component. VoiceBillModal stays until the user decides.
- **Counter cycle safety (runs first in that cycle, before concepts):**
  - (a) **Legacy pad shell IS reachable by real users.** SaleScreen renders a visible Bill/Pad toggle in the counter's shell strip (hidden only while the barcode scanner is active); default is 'bill', one tap on the calculator button puts any user into QuickBillPad (+ CounterSpotlightTour). It is a live alternate shell, not dead code — removing it is a product decision for the user at the Counter cycle, not a cleanup.
  - (b) **Test coverage confirmed partial:** charge ✓ and save bill ✓ (test_split_checkout.ts, 66 tests, engine level against real repositories); add items ~ (repository level only, test_barcode_register.ts); **discount ✗ — no test exercises a non-zero discount** (one fixture mention, `discount: 0`). Discount + cart-add tests are added at the Counter cycle's safety step, before any concept work.
  - (c) Any file splitting of SaleScreen.tsx goes in its own commit with zero visual change.

## What this audit could not verify

- No screen was rendered at 1.3× font or in Urdu for this audit — R9 scores are structural risk judgements from code, to be proven in each screen's cycle (step F checklists).
- Touch-target sizes are inferred from style values where declared; components that size by padding alone are marked ~ or ?.
- HeroStatsCard's real contrast depends on the artwork behind the text, which varies per card — flagged as a risk, not measured.
- Charge, Khata, Bill Saved and Home carry **pending user verdicts** from December; a "pass" here means "passes the written rules", not "the user has accepted it".
