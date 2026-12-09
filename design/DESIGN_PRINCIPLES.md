# DESIGN PRINCIPLES — History, Day-End, Settings

Stage 1 output, bounded design programme (approved 2026-12-09). Scope: **History, Day-End, Settings only.**
Locked and not reopened by this document: the approved screens (Home, Counter, Charge, Khata, Products, Bill Saved), the emerald `theme.ts` token system, the Calm Ring Home hero, semantic amber/red.

Every rule below is a number or a testable statement. Every finding carries its source URL.
Screenshots kept: 9 of the allowed 15, in `references/history/`, `references/day-end/`, `references/settings/`, each named in its section.

**Method honesty.** Google Play listing pages fetched directly did not expose screenshot images, for any app. History screenshots below are the same Play listing screenshots republished by mirror pages (AppBrain, napkforpc, appsapk) and were viewed as images. Square and Shopify day-end screens are documented from official help/guide flows and are marked *documented, not pixel-viewed*. Vyapar's history UI could not be viewed at all and is not claimed anywhere below. Dribbble was login-walled for Settings research and contributed nothing there. **All reference font sizes in this document are approximate estimates from screenshots (marked ~). The rules are the standard; the references are evidence, not targets.**

---

## Shared rules (all three screens)

Anchored to the existing tokens in `src/constants/theme.ts` — these rules use the tokens, they do not change them.

1. **Type floor.** Primary text ≥ 15px. Money figures ≥ 16px, weight 700, tabular numerals, right-aligned in any list. Secondary/meta text ≥ 12px and never below the muted token `#64748B` on light backgrounds (WCAG AA). The day's hero number on any summary surface: ≥ 32px, weight 800, contrast ≥ 7:1 — grey captions at ~3.2:1 "look elegant in Dribbble and disappear under fluorescent tubes" (POSNova POS checklist: https://dpopstudio.co/blog/pos-dashboard-ui-kit-checklist-register-patterns-posnova).
2. **Row geometry.** One-line rows ≥ 56dp, two-line rows ≥ 72dp, every tap target ≥ 48×48dp (Material Design 3 list specs: https://m3.material.io/components/lists/specs). Element positions never vary inside a list — leading slot, content slot, trailing slot in the same place on every row (M3 list guidelines: https://m3.material.io/components/lists/guidelines).
3. **Spacing and radius come only from the scales.** Spacing 4/8/12/16/20/24/32. Radius: rows and chips 10, cards 14–18, sheets 24, pills full. No value outside the scales.
4. **Colour means one thing.** Emerald `#059669` = money in / success / primary action. Amber `#D97706` = attention, udhaar pending, warning. Red `#DC2626` = money owed / shortage / destructive. Colour is never the only carrier of meaning: every colour signal is paired with a word, a sign, or a position (all five history references lean on colour first — the gap our user cannot afford, see History §Needs).
5. **Primary actions live in the bottom thumb arc.** Nothing a keeper needs mid-task sits at the top of the screen (Khatabook and OkCredit place their main actions at the bottom; Square and Shopify put actions on top — see History §Needs, point 3).
6. **Offline and instant.** All three screens render from local data with zero spinner. No loading state that blocks the numbers.
7. **One focal point per screen.** One number or one list owns the screen; everything else is visibly quieter (Square Balance: one ~28–30px figure, everything else small and grey — https://www.appsapk.com/square-point-of-sale-payment/).

### Contrast re-check (Stage 1 correction 1, 2026-12-09) — REPORT ONLY, no token changed

Muted and semantic text colours computed against the actual tinted surface tokens (WCAG ratio; AA normal text = 4.5:1). **Dark theme passes everywhere** (muted `#94A3B8` = 5.71–7.45:1 on all dark surfaces; dark semantic text on its tints = 5.06–5.84:1). **Light theme failures:**

| Text colour | Surface | Ratio | Verdict |
|---|---|---|---|
| textMuted `#64748B` | background `#F1F5F9` | 4.34 | below 4.5 |
| textMuted `#64748B` | primaryLight `#D1FAE5` | 4.20 | below 4.5 |
| textMuted `#64748B` | accentLight `#FEF3C7` | 4.27 | below 4.5 |
| textMuted `#64748B` | dangerLight `#FEE2E2` | 3.90 | below 4.5 |
| primary/success `#059669` as text | white / `#D1FAE5` / `#F1F5F9` | 3.77 / 3.32 / 3.44 | below 4.5 (passes 3:1 large-text only) |
| accent/warning `#D97706` as text | white / `#FEF3C7` / `#F1F5F9` | 3.19 / 2.86 / 2.91 | below 4.5 — worst offender |
| danger `#DC2626` as text | dangerLight `#FEE2E2` / background `#F1F5F9` | 3.95 / 4.41 | below 4.5 (on white: 4.83, passes) |
| secondary `#0284C7` as text | white / background `#F1F5F9` | 4.10 / 3.74 | below 4.5 |

textMuted passes on white (4.76) and barely on surfaceSubtle `#F8FAFC` (4.55); textSecondary `#334155` and text `#0F172A` pass on every surface (8.48–17.85). Working rule until the user decides on tokens: **muted text only on white/surfaceSubtle; on tinted surfaces and the app background, secondary text steps up to textSecondary; semantic colours are for fills, icons and hero figures, not body text.** Recorded as a finding — changing any token stays locked and is the user's decision.

---

## HISTORY

### What the best references do

**Khatabook — customer ledger** (viewed; `references/history/khatabook-history-1.png`; source: https://www.appbrain.com/app/khatabook-credit-account-book/com.vaibhavkalpe.android.khatabook)
- Date grouping is a centred, quiet grey label — "22 Feb 24 • Today" — date plus a relative word, not a heavy band.
- Money uses a two-column layout: YOU GAVE (red) / YOU GOT (green), small caps grey column headers; direction is read from position + colour. Every row also prints a small grey running balance ("Bal. ₹ 862") — the balance after that entry, always visible.
- Balance at top ~20px bold; row amounts ~15–16px bold.

**Khatabook — parties list** (viewed; `references/history/khatabook-history-2.png`; same source)
- A totals card overlaps the header: "You will get ₹4,33,567" (green) / "You will give ₹4,200" (red), ~16–17px bold — totals first, people second.
- Filter chips (All / Due Today / Upcoming) sit under a full-width search bar; the "Due Today" chip carries its own amount (₹4,80,000) inside the chip — the filter advertises what it will show.
- Rows ~64px, hairline dividers; each row ends in a printed next action ("REQUEST", "PAY"), not a dead end.

**OkCredit — ledger list** (viewed; `references/history/okcredit-history-1.png`; source: https://napkforpc.com/apk/in.okcredit.merchant/)
- "Net Balance ₹ 98,000" ~22px bold is the focal point; row amounts ~18px bold, right-aligned; red = still to collect, green = settled, with a "YOU GET" caps label under red amounts.
- Row sub-lines are instructions, not timestamps: "Collect Today" / "Collect On 23 Feb" — time expressed as what to do.
- Rows ~76px tall. Weakness: search is an icon-only button — invisible to a user who cannot read the tooltip.

**Square — Balance + Sales overview** (viewed; `references/history/square-history-1.png`; source: https://www.appsapk.com/square-point-of-sale-payment/)
- Recent activity rows carry relative day words ("Yesterday", "Today") instead of date bands; money out is "– $347.00" in grey, money in dark, with a running balance under each amount.
- Day totals live on a separate overview as a 2×2 metric grid (Gross / Net / Transactions / Average), numbers ~20px semibold, deltas in green/red underneath. Totals never appear inside the scrolling list itself.

**Shopify — Orders** (viewed; `references/history/shopify-history-1.png`; source: https://www.appsapk.com/shopify-sell-run-a-business/)
- Status is carried by small fully-rounded pills with words ("Unfulfilled", "Partially paid", "Paid"), pastel fill + dark text ~10px; amounts are deliberately quiet (~12–13px regular). It treats history as a work queue: scan for the pill that needs action.
- Filter chips are statuses (All / Active / Draft / Archived) directly under search.

**Pattern sources.** M3 lists: fixed row heights 56/72/88dp, never vary element positions, targets ≥ 48dp (https://m3.material.io/components/lists/guidelines). Apple HIG lists: grouped style with headers/footers and space separating groups; show content quickly and communicate progress (https://developer.apple.com/design/human-interface-guidelines/lists, read via mirror https://appguidelines.com/human-interface-guidelines/version/36/lists-and-tables/).

**No reference shows an empty or loading state in any public screenshot.** That absence is a finding: the state our user meets first is the one nobody designs for in public.

### Rules for our History

H1. Day groups use a sticky header: relative day word first ("Today", "Yesterday", weekday name), calendar date second, in the current UI language. Same pattern as Khatabook's label, made sticky so the day context never scrolls away.
H2. The sticky day header carries that day's total on its right edge, 15px/700, tabular. (No reference does this inside the list — Square keeps totals on a separate report. This is our deliberate deviation, reason: the keeper's actual question while scrolling is "how much did I sell that day?".)
H3. Row money: 16px/700, right-aligned, tabular. Direction is carried three ways: colour (emerald in, red owed) + a word on the row (Cash / Udhaar / Payment) + position. Never colour alone.
H4. Rows are two-line, ≥ 72dp: line 1 = customer or bill number (15px/600), line 2 = time + item count + payment word (12.5px, textSecondary). A running day position is not printed per row (Khatabook's per-row balance fits a single-customer ledger; in an all-bills list it is noise).
H5. Filters: maximum 3 chips (Today / This week / Udhaar pending), each chip printing its own total inside the chip (Khatabook "Due Today ₹4,80,000" pattern). No filter icon-button, no second filter row.
H6. Search is a full-width bar, never icon-only (OkCredit's icon-only search is the anti-pattern). It matches customer name, phone, bill number — and amount, so "the 4,600 one" finds the bill.
H7. Row tap opens the bill; reprint/share and record-payment actions live on the bill view's bottom half, not as small icons on the row.
H8. Empty state = one sentence in the keeper's language + one button ("Make your first bill"). No illustration, no paragraph. Search-empty state = one sentence, no button.
H9. The list renders from local storage instantly; no skeleton, no spinner, no layout jump.

### What a busy shopkeeper needs that these apps miss

- Relative-day grouping in his own words (Urdu / Roman Urdu included), not calendar decoding — only Khatabook adds even "Today".
- Amounts readable at arm's length in sunlight: OkCredit's ~18px is the floor; Shopify's ~12–13px amounts and ~10px pills fail on a dim low-end screen.
- Search that forgives: by amount, by half-remembered phone number, by approximate name spelling. Every reference assumes correct English typing.
- Filters that state their answer before the tap (chip totals), maximum three, in his vocabulary — not "Active / Draft / Archived" bookkeeping words.

---

## DAY-END

### What the best references do

**Vyapar — Day Book** (viewed; `references/day-end/vyapar-daybook-transactions.webp`, `references/day-end/vyapar-daybook-totals.webp`; source: https://billingbazaar.in/guides/how-to-see-day-book-in-vyapar/)
- A full-day transaction table (Name | Type | Payment | Total | Money In | Money Out), then one footer strip: "Total Money-In ₹ 1,700.00" (green) / "Total Money-Out ₹ 16,890.00" (red) / net (black). Totals are the same size as body text (~14px semibold) — colour and bold do all the work.
- There is no expected-vs-counted concept. The guide's closing instruction is literally "Match it with the cash in your drawer" — reconciliation happens in the keeper's head, outside the app. The day is never "closed"; the book just stops.
- It works because it looks exactly like the paper bahi-khata it replaces: zero learning curve.

**Square — Current Drawer / End Drawer** (documented, not pixel-viewed; sources: https://getstoresync.com/blog/coffee-shop-cash-drawer-reconciliation-at-close, https://community.squareup.com/t5/Orders-Menu-Items-Catalog/End-of-day-Cashing-Up-Process-UK/m-p/393592)
- One vertical ledger builds toward a single climax number: Starting cash → Cash sales → Cash refunds → Pay-ins → Pay-outs → **Expected cash**. Sales summary is a separate report on purpose, so card money never contaminates the cash count.
- The keeper taps End Drawer, types the cash physically counted, taps Confirm End Drawer — the app computes the difference itself and labels it in plain words: **"over"** or **"short"**. Never "variance".
- Closing is a two-step commit (End → Confirm End), and every past session's over/short stays visible in Drawer History.

**Shopify POS — register session** (documented, not pixel-viewed; sources: https://storeopsmanual.com/guides/start-a-cash-tracking-session-on-shopify-pos/, https://help.shopify.com/en/manual/sell-in-person/shopify-pos/cash-register-management/register-sessions-in-shopify-admin)
- The session is four numbers: Opening float → Cash taken → **Expected at close** → Counted at close → Discrepancy. Expected is printed as arithmetic ("$100.00 + $236.50 = $336.50") so the cashier can re-check where it came from.
- "Count cash" builds the total denomination by denomination (Bills and Coins sections) instead of one typed lump sum.
- A closed session cannot be reopened or edited, and the app says so before committing.

**Sigma POS — Billing & Shift Report** (viewed thumbnail; `references/day-end/dribbble-billing-shift-report.png`; source: https://dribbble.com/Zolotnikov/tags/app)
- Two hero stat cards answer "how was the shift?" first: "Sales 25 372,00 ₽ / 42 bills" and "Refunds 271,00 ₽ / 1 bill" — hero ~30px/800, grey caption under each giving the count. Refunds get their own hero card instead of being buried in a list.

**Docsiv — Restaurant POS "End of day" template** (documented composition; source: https://www.docsiv.com/templates/ui-kits/restaurant-pos-ui)
- One long page in ritual order: net sales hero first → hourly split → payments → top items → **cash drawer last**, with the Close day button after the drawer section — you cannot close without passing your cash position. Figures in a mono (tabular) face.

**Khatabook — negative finding.** No day-end exists. A "day" is a filtered view of a running ledger; there is no close, no expected cash, no reconciliation (listing: https://play.google.com/store/apps/details?id=com.vaibhavkalpe.android.khatabook&hl=en). For millions of shopkeepers the day simply never closes in the app — that absence is data: closing is a ritual the biggest khata app never asks for, so ours must earn its place in under a minute.

### Rules for our Day-End

D1. One scroll, ritual order: (1) the day's story — total sales, bills count, profit, udhaar given today; (2) the cash count; (3) the difference; (4) the Close button. Sales story and cash on the same screen (Square splits them; our keeper asks one question — "aaj kitna kamaya, kitna udhaar gaya, drawer mein kitna hona chahiye?" — and it is answered in one place).
D2. Expected cash is printed as arithmetic, never as a bare number: Opening + Cash sales − Cash refunds − Pay-outs = Expected (Shopify pattern). Each line ≥ 15px; the Expected line 20px/800.
D3. The day's hero figures (sales, profit) ≥ 32px/800, tabular, ≥ 7:1 contrast, label in plain words above the number, not a grey caption under it.
D4. Counting is by denomination steppers (5000 / 1000 / 500 / 100 / 50 / 20 / 10 / coins) with a running counted total — never a single typed lump sum as the only route (typing the count directly stays available as the alternative). Stepper targets ≥ 56dp.
D5. The difference is stated in the keeper's words with its sign and amount: "Rs 200 kam hai (short)" / "Rs 150 zyada hai (over)" — the word, the sign, and the colour together (Square's "over/short" vocabulary; the word "variance" and "discrepancy" never appear).
D6. Under a non-zero difference, the screen lists **that day's real movements only** — cash refunds given, pay-outs, udhaar bills — each with its amount, tappable to check. Facts only: the list never suggests the keeper made a mistake and never guesses a cause.
D7. Close is a two-step commit (Close → Confirm Close) with the final state named on the button ("Close day — Rs 21,630 expected"). After closing, a reopen grace exists until the first bill of the next day (deviation from Square/Shopify's irreversible close; reason: a solo keeper's only reviewer is himself tomorrow morning, and an irreversible 10 pm tap is a trust risk, not a control). **A reopened day carries a permanent, visible mark on its record — "Reopened at 9:42 PM" — shown wherever that day's record appears (day-end history, reports). The mark is never removable.**
D8. Everything works offline, no charts or heavy graphics on this screen; the whole flow is completable in under 60 seconds with one thumb.

### What a busy shopkeeper needs that these apps miss

- Profit and today's udhaar next to the cash expectation — every reference splits sales / drawer / ledger into separate places; for a khata-heavy shop, udhaar is half the day's story.
- The likely cause attached to a shortage, in his words — Square has the vocabulary, nobody has the explanation.
- Forgiveness: an undo/reopen path. Irreversible close is designed for multi-staff stores with managers; a solo keeper needs a grace window.
- Numbers that survive tube-light glare and 1.3× system font: hero figures at hero size, labels above numbers, nothing important carried by red/green alone.

---

## SETTINGS

### What the best references do

**Revolut — Profile page (iOS, via Mobbin)** (viewed; `references/settings/revolut-ios-profile-mobbin.webp`; source: https://mobbin.com/explore/screens/8b0c7aa9-1dd5-45e5-92c4-35dc1ffb5559)
- Identity is a centred header (avatar ~72px, name, handle), not a row. Groups are cards on a tinted background — no uppercase section labels at all; the card container is the grouping.
- Rows: leading glyph icon ~22px with no coloured tile, one label ~17px, row height ~56–60px, separated by whitespace alone (no hairlines, no chevrons). The only trailing element on the page is a count badge on Inbox.
- ~7 things visible, zero jargon, nothing red above the fold. Log out / delete live deeper, behind Account/Security — destructive actions are separated by depth, and never appear as red rows at top level.
- Weakness: rows show no current values and no chevrons — you must tap to learn anything. Language is buried inside "Account".

**Apple iOS Settings — the pattern users already know** (anatomy: https://superdesign.dev/library/apple-design-system-ui-native-ios-settings-screen; rules: https://developer.apple.com/design/human-interface-guidelines/settings)
- Profile is an inset card heavier than any row (56px avatar, name 20px/600, grey subtitle, chevron). Groups are organised by life-area, not alphabet; a small grey footer note under a group is the only place explanatory copy lives.
- Row anatomy: 29×29px rounded-7px coloured icon tile with white glyph, 17px label, then exactly one trailing element — a switch, or a grey current value + chevron ("Wi-Fi: HomeNet"). The trailing slot answers "what is this set to right now" before you tap. Rows ~44px.
- No destructive action on the top screen at all; Sign Out sits at the bottom of a separate account page.
- Language ("Language & Region") is one level down, labelled in words, not a globe icon alone.

**Material Design 3 — Lists (the Android spec)** (sources: https://m3.material.io/components/lists/specs, https://m3.material.io/components/lists/guidelines)
- Three fixed row heights: 56dp / 72dp / 88dp. Label left padding 16dp, trailing element right padding 24dp, minimum target 48dp. Exactly three slots — leading / content / trailing — and positions never vary within a list.
- Grouping by gaps between filled containers, or dividers only "when a stronger visual separation is necessary"; inset dividers align with the text (16dp), never under the icon.
- One selection interaction per row: switch toggles, radio chooses one, checkbox chooses many — never two controls in one row. The leading icon "should provide a quick visual cue that relates to the item's label text".

**Apple HIG — Settings philosophy** (source: https://developer.apple.com/design/human-interface-guidelines/settings)
- "Minimize the number of settings you offer" — too many settings make the app feel less approachable and any one setting harder to find.
- Defaults do the work: most users should never need to open Settings at all.
- Frequency decides placement: task-specific options belong on the screen they affect, not in Settings; never duplicate system settings inside the app; don't ask for what the app can detect.

### Rules for our Settings

S1. Total settings surface ≈ 10 rows, in 3 groups: Shop (name, daily goal, day-end time), App (language, sound, Parchi calm mode), Safety & data (PIN, backup, reset). If a row does not fit these groups, it does not go in Settings — task-specific options live on their own screens (HIG rule).
S2. Fixed row anatomy on every row: leading icon in a 29–32px rounded tile (radius 10) with a glyph that pictures the thing (printer, bell, moon, globe), label 16px/600, then exactly one trailing element. Row height 60–64dp — above the M3 56dp one-line spec, because the tap happens one-handed, mid-rush, on a cracked screen.
S3. Every row that holds a value shows the value at the trailing edge in muted text ("Day ends: 9:00 PM", "Low stock: 5 items", "Goal: Rs 12,000") — Settings can be *checked* in two seconds without opening anything (Apple pattern; Revolut's value-less rows are the anti-pattern).
S4. Language is in the first group, labelled in all three scripts at once ("Language · اردو · Roman Urdu") with the current language as the trailing value — findable by shape by a user who cannot yet read the current UI language. (Every reference buries language at least one level down; for our user that makes it unreachable exactly when it is needed.)
S5. Row labels are counter words, not software words: "Shop name", "Bill paper", "Daily goal", "Day-end time" — never "Preferences", "Configuration", "Manage". The icon carries half the meaning; recognition beats reading.
S6. Destructive actions (reset data, delete account) sit in their own final group, red label, and are guarded by PIN or a confirm that states the loss in plain words ("All bills and khata will be deleted"). Separation by depth (the fintech pattern) is not protection on a shared shop phone — comprehension is.
S7. No swipe-reveal actions, no long-press menus, nothing important below the second screenful. Logout is a plain row in the final group, not hidden and not red.
S8. Settings opens instantly and works fully offline — every value there is a device-local fact; a spinner or a sign-in wall on this screen is a defect.

### What a busy shopkeeper needs that these apps miss

- Language reachable without reading the current language (S4) — no reference solves this; all assume a literate-in-English user.
- Current values visible on the row (S3) so Settings is a status check, not a menu of mysteries.
- Destructive actions protected by comprehension (PIN + named loss), not just by depth.
- A settings list short enough to finish: ~10 rows. The fintech references carry plans, referrals, and account-cloud rows that assume connectivity and a signed-in session — none of that exists for a keeper, and none of it should.

---

## GAP CHECK — our approved app vs the references

Checked against `src/constants/theme.ts` and the current History / Day-End / Settings code on 2026-12-09.

### (a) What we already do as well as or better than the references

1. **Day-End counting is already denomination-based.** `DayEndClosingModal` counts by PKR notes (5000/1000/500/100/50/20/10 + coins) with +/− steppers and a live counted total, and already computes counted − expected. Square asks for one typed lump sum; only Shopify (documented) matches denomination counting. We also already keep the day's story and the cash count in one flow — Square deliberately splits them across two reports; rule D1 keeps our single flow.
2. **Language labels are already self-labelled.** The Settings language toggle renders "English / اردو / Roman Urdu" — each language named in its own script (rule S4's core mechanic already exists; placement is the upgrade, see U8).
3. **History already has relative days and a forgiving search.** Day groups carry "Today / Yesterday" labels in all three UI languages, and search matches customer name, phone, and bill number. The empty state already follows H8: one line plus a single "New Bill" action button.
4. **Charge already thinks in denominations.** The Charge screen's note piles (5000–10) mean the keeper meets the same money language at sale time and at day-end — no reference connects the two moments.
5. **The token system already matches the pattern specs.** Spacing in multiples of 4 (4–32), a single radius scale (6–24 + full), semantic colours with AA-checked muted text — the M3 geometry rules (Shared §2–3) are satisfiable from `theme.ts` as it stands. No token change is needed for any rule in this document.
6. **Trilingual UI, including Urdu script.** None of the nine researched apps offers English + Urdu + Roman Urdu. Every "in his own words" rule above (H1, D5, S4) is implementable in our app today through the existing dictionary.

### (b) Optional upgrades — NOT applied. The user decides.

**Stage 2 priority order (user, 2026-12-09): first U2, U7, U8, U4+U5; then U1, U3, U9; last U6. U10 stays in scope.**

History
- **U1.** Make the day header sticky and add the day's total to its right edge (rule H2). Current: day chips scroll with the list; no in-list day total.
- **U2.** Raise History row money from the current ~15px to 16px/700 tabular (rule H3). Current sizes in `HistoryScreen.tsx` run 12–16px, with several meta lines at 10.5–12.5px — below the Shared §1 floor.
- **U3.** Reduce History filters to 3 chips with totals printed inside them (rule H5), and add amount matching to search (rule H6). Current: chips carry no totals; search does not match amounts.

Day-End
- **U4.** Print Expected cash as visible arithmetic lines (Opening + Cash in − Refunds − Pay-outs = Expected) per rule D2. Current: the expected figure is computed and shown; the step-by-step build-up is not printed as arithmetic.
- **U5.** State the difference in the keeper's words with likely causes listed under it (rules D5–D6). Current: the difference value is computed; plain-word labelling ("kam / zyada") and cause suggestions are not part of the flow.
- **U6.** Add the reopen grace (rule D7): a closed day can be reopened until the next day's first bill. Current: not present.

Settings
- **U7.** Show current values at the trailing edge of value-holding rows (rule S3). Current: rows largely open cold, Apple-style values are not shown.
- **U8.** Move Language into the first Settings group (rule S4). Current: the 3-script toggle exists but sits lower in a 3,143-line screen.
- **U9.** Guard reset/delete with PIN + a plain-words statement of what will be lost (rule S6). Current: confirm dialogs exist; the loss is not spelled out as a named list, and there is no PIN gate.
- **U10.** The previously owed Settings items, unchanged and still pending: daily-goal editor, Calm Mode for Parchi (Animated / Still / Hidden), hardcoded-colour sweep, splash-screen title fix. Listed here so the Stage-2 concepts treat Settings as one surface.

---

## Sources

Play listings (screenshots viewed via the mirrors noted in each section):
- Khatabook — https://play.google.com/store/apps/details?id=com.vaibhavkalpe.android.khatabook&hl=en · mirror https://www.appbrain.com/app/khatabook-credit-account-book/com.vaibhavkalpe.android.khatabook
- OkCredit — https://play.google.com/store/apps/details?id=in.okcredit.merchant · mirror https://napkforpc.com/apk/in.okcredit.merchant/
- Square POS — https://play.google.com/store/apps/details?id=com.squareup&hl=en&gl=us · mirror https://www.appsapk.com/square-point-of-sale-payment/
- Shopify — https://play.google.com/store/apps/details?id=com.shopify.mobile · mirror https://www.appsapk.com/shopify-sell-run-a-business/
- Vyapar — https://play.google.com/store/apps/details?id=in.android.vyapar&hl=en (history UI not viewable; Day Book via https://billingbazaar.in/guides/how-to-see-day-book-in-vyapar/)

Day-End documentation:
- Square drawer flow — https://getstoresync.com/blog/coffee-shop-cash-drawer-reconciliation-at-close · https://community.squareup.com/t5/Orders-Menu-Items-Catalog/End-of-day-Cashing-Up-Process-UK/m-p/393592
- Shopify POS sessions — https://storeopsmanual.com/guides/start-a-cash-tracking-session-on-shopify-pos/ · https://help.shopify.com/en/manual/sell-in-person/shopify-pos/cash-register-management/register-sessions-in-shopify-admin
- Sigma POS shift report — https://dribbble.com/Zolotnikov/tags/app
- Docsiv restaurant POS template — https://www.docsiv.com/templates/ui-kits/restaurant-pos-ui
- POSNova POS checklist — https://dpopstudio.co/blog/pos-dashboard-ui-kit-checklist-register-patterns-posnova

Settings patterns:
- Revolut profile via Mobbin — https://mobbin.com/explore/screens/8b0c7aa9-1dd5-45e5-92c4-35dc1ffb5559
- Apple Settings anatomy — https://superdesign.dev/library/apple-design-system-ui-native-ios-settings-screen
- Apple HIG, Settings — https://developer.apple.com/design/human-interface-guidelines/settings
- Apple HIG, Lists — https://developer.apple.com/design/human-interface-guidelines/lists
- Material Design 3, Lists — https://m3.material.io/components/lists/specs · https://m3.material.io/components/lists/guidelines

Skipped honestly: Vyapar history UI (no viewable screenshots anywhere), Dribbble for Settings (login wall), Behance for Settings (not reached), Mobbin day-end library (subscription-gated). Nothing was scraped, bulk-downloaded, or accessed behind a login or paywall.
