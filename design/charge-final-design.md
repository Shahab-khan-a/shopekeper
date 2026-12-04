# Charge Screen — FINAL DESIGN (expert solution, 2026-12-04)

_One screen. No new screens open from it except the customer picker and the done states. Image: `design/concepts-img/media-generation-charge-final-solution-0-5b393b2d-cda9-4fd2-aa48-04adce6527bd.webp` (the "#D97706" text under the customer name is a generator slip — not part of the design)._

## Why this shape (the expert reasoning)

- The decision is ordered by FREQUENCY, not given three equal doors: most bills are full cash → cash owns the top and completes in 1 tap.
- The split is a MANIPULATION, not a form: drag one bar; the other side is always the remainder. Nothing is typed — the total already exists from New Bill.
- The customer lives INSIDE the split card and only matters when udhaar > 0. The last khata customer is shown with a Change link (a display default — the confirm tap is still explicit, never automatic).
- The confirm button SPELLS the outcome (amounts + name) so a mistake is visible before it happens.
- Online payment is one quiet line — present, never competing.

## Layout (top → bottom)

1. Header: back · "Payment" · "Bill · {n} items".
2. TOTAL — the largest number on the screen.
3. **POORA CASH** giant emerald button: "Rs. {total} · ek tap, bill mukammal". Tap = sale completes as full cash → Bill Saved moment (Parchi + spoken amount).
4. Quiet link: "Online mila? JazzCash / EasyPaisa" → completes as online.
5. **Split card — "Kuch Cash, Baqi Udhaar":**
   - Split bar: emerald left (Cash) / gold right (Udhaar), drag handle, both amounts live. Snaps to round 10s; long-press ends = full either way.
   - Chips: "Aadha / Aadha" · "Poora Udhaar".
   - Customer row (visible when udhaar > 0): avatar, name, "Pehle se baqi: Rs. X", Change → customer picker (search + add new, name required).
   - Truth line when the customer already owes: new total baqi after this bill.
6. **MUKAMMAL KAREIN** confirm button — label spells the split + customer name. Disabled until: udhaar = 0 (pure cash via split bar — allowed, same as cash) or a customer is chosen when udhaar > 0.

## Tap counts

- Full cash: **1 tap** (Poora Cash).
- Online: 2 taps.
- Full udhaar: chip "Poora Udhaar" + customer (already shown = 0 extra) + confirm = **2–3 taps**.
- Split: drag or "Aadha" chip + confirm = **2 taps** (customer pre-shown).

## Done states

- Cash / online → Bill Saved celebration (Parchi, spoken amount, WhatsApp / Print / New Bill).
- Any udhaar part → calm done sheet (no celebration, no mascot), split printed on the receipt, **10-second Undo**.

## Data

Sale gains `cashPaid` + `udhaarAmount` (see plan-udhaar.md). Khata balance += udhaarAmount via the existing khata flow, linked to the sale.
