# Udhaar (Pay Later) — Plan

_Created 2026-12-04, on the user's order ("we forgot udhaar — think about this and create plan"), BEFORE the Charge screen build. The Charge sheet's Udhaar button is a door; this plan is what is behind it._

## The moment

Customer at the counter: "Bhai, ye khata mein likh do." Two real cases:

1. **Full udhaar** — nothing paid now, whole bill goes to khata.
2. **Partial** — some cash now, the rest to khata ("500 abhi, baqi khata").

The queue is still behind them. Target: udhaar decided and written in **≤ 4 taps** for a known customer.

## Entry

- Charge sheet → **Udhaar** (the gold button / the Udhaar segment) opens the Udhaar sheet.
- Udhaar is chosen at Charge time only (v1). A completed cash sale is never converted afterwards.
- **V2 revision (user, 2026-12-04):** the Charge screen itself is now ONE typed amount input ("Customer ne diye") with a live result zone, replacing the 4 tender buttons. If the typed amount is LESS than the total, an amber panel appears — "Rs. X KAM HAI" + "Baqi Rs. X — Udhaar Mein Likhein" — tapping it opens this sheet with the split PRE-FILLED (cash = typed amount, udhaar = shortfall); only the customer still needs selecting. Small chips (Exact / 500 / 1,000 / 2,000 / 5,000) fill the input only — they never complete the bill. Full udhaar still enters via the gold Udhaar door (or an empty/zero input).

## The sheet (3 blocks, one screen, no steps)

1. **Customer** — search by name or phone over existing khata customers; each row shows its current balance. **"+ Naya customer"**: name is REQUIRED (a khata without a name is worthless), phone optional — but no phone means no WhatsApp bill/reminder later, and the sheet says so in one quiet line. There is no anonymous udhaar.
2. **Amount split** — Cash abhi / Udhaar (khata), the two fields always sum to the bill total; editing one updates the other. Chips: **Full udhaar** (the default) / **Aadha-Aadha**. Custom amounts by tapping a field.
3. **Truth line** — if the customer already owes: "Pehle se baqi Rs. 6,120 — naya total baqi Rs. 7,390." Shown BEFORE confirming, never as a block and never as a warning colour storm. (A shop-set udhaar limit is a later Settings option, not v1.)

Confirm: one emerald button — **"Khata Mein Likhein · Rs. 1,270"**.

## The done state (different from cash — on purpose)

- **No celebration.** No Parchi party, no confetti, no spoken amount (mascot research: debt moments get no character; money owed is never a party).
- Calm sheet: "Khata mein likh diya — Ahmed Raza ko Rs. 1,270 udhaar. Total baqi: Rs. 7,390."
- Buttons: **WhatsApp** (bill + udhaar note, only if a phone exists), **Print**, **New Bill**.
- **Undo for 10 seconds** — wrong customer is the classic counter mistake; undo reverses the khata entry and reopens the bill.
- Partial sales: the cash part behaves like cash (change shown if the cash given exceeds the cash part); no spoken celebration for the udhaar part.

## Data (existing models — one small change)

- `Sale.paymentMethod`: `'udhaar'` when any part is udhaar.
- **One data addition:** split fields on the sale (`cashPaid`, `udhaarAmount`) so History and reports can show the mix honestly. Full cash = udhaarAmount 0.
- Khata: the customer's balance increases by `udhaarAmount` through the existing khata flow; the sale is linked so the Khata screen can show which bill it came from.
- Receipt prints the split: "Cash: Rs. 500 · Udhaar: Rs. 1,270 · Total baqi: Rs. 7,390".

## Rules (from the mascot + speed research)

- No mascot, no guilt copy, no shame language anywhere in this flow.
- Customer name is shown exactly as the shopkeeper typed it.
- Amounts tabular; the confirm button is reachable one-handed.
- The sheet never auto-picks a customer — a wrong auto-pick writes debt to the wrong man.

## NOT in this plan (belongs to the Khata screen build, plan step 4)

- Settling / receiving payments against a balance, reminder messages, per-customer bill history, udhaar limits. This plan only covers TAKING udhaar at the counter.

## Build order

1. Charge sheet with both doors: Cash (tender grid) + Udhaar (this sheet).
2. Two done states: cash = celebrate + change; udhaar = calm + undo.
3. Receipt + History split lines.
