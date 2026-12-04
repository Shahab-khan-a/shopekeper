# Plan — Counter (New Bill / Sale) screen · premium UX redesign
_Written 2026-12-04. Status: PLAN ONLY — research → concept images → user pick → build (standing workflow)._

## Why this screen is different
- It is the **rush-hour screen**: 50+ bills/day, queue of customers waiting. Here "premium" = **speed you can feel**, not decoration.
- Standing rules that bind this screen:
  - **No Parchi at the counter** (mascot placement research: never in the doing; billing = shapes only).
  - Success must confirm in **< 1 second** (soundbox moment lives in the Bill Saved sheet, plan step 2 — designed together, built right after).
  - Urdu is designed, not translated afterwards; money always tabular numerals.
  - One hero number (the running total), one primary action (Charge), one quiet list (the bill lines).

## What exists today (from the code audit, 2026-12-02)
- `SaleScreen.tsx` is a **4,362-line monolith** with 124 hardcoded colours — the redesign restyles the **shell in slices**, never a risky full rewrite.
- Already built and must be PRESERVED (features, not layout): barcode scan, product grid + search, held carts, split payments, voice billing, discounts, khata assignment, Pehli Bohani WhatsApp share, soundbox util (`src/utils/soundbox.ts`), tour/haptics.
- Known friction to fix in the shell: total + Charge are not one sticky, always-visible bar; the bill (cart) and the catalogue fight for the same space; sky-blue accents fight the emerald system everywhere else.

## Design targets for the Counter
1. **Sticky bottom bar, always**: item count · big tabular TOTAL · one emerald **Charge** button. It never scrolls away, never hides behind the tab bar.
2. **Two clear zones**: catalogue (fast tap tiles / search / scan) on top, the current bill as a compact line list that grows downward — the shopkeeper always sees "what is in this bill" without opening anything.
3. **Tap targets ≥ 48px**, product tiles sized for thumbs at arm's length; quantity steppers on bill lines (same stepper language as the stock sheet: tap number to type, long-press to repeat, Urdu mirrors +/−).
4. **Zero mascot, zero confetti, zero animation that costs time** while a bill is open. Motion budget: 100–160ms presses only.
5. **Empty bill state teaches**: one quiet line + scan/search hints (no character here — shapes only, per the placement map).
6. **Held bills** visible as small chips above the bar (Hold / resume in one tap) — rush-hour reality, not buried in a menu.
7. Dark mode parity from the token system; the 124 hardcoded colours in this screen get swept slice by slice as the shell lands.

## Coupled next step (same flow, built right after)
- **Bill Saved soundbox sheet** (already designed 2026-12-02, `design/sequence/` Bill Saved still + gif): Parchi celebrate + spoken amount + WhatsApp/Print/New Bill. It is the counter's peak moment — the ONLY celebration in the billing flow.

## Process (standing rule)
1. Deep research: how Square / Toast / Loyverse / Clover lay out the sale screen for speed; stepper + cart patterns; what the research says about checkout speed and errors. Flag what cannot be verified.
2. **3 concept IMAGES** (not HTML): e.g. A · Sticky Bar Classic (catalogue top, bill lines middle, bar bottom) · B · Bill-First (bill lines are the hero, catalogue as a bottom sheet) · C · Scan-First (scanner-led, minimal grid).
3. User picks → build the shell in slices → verify in browser → user verdict.

## Out of scope for this step
- Payment internals (split payment logic, khata posting) — behaviour unchanged, only presentation.
- Receipt layout — unchanged.
- Settings / Khata / History redesigns — later steps in `plan-rest-of-screens.md`.
