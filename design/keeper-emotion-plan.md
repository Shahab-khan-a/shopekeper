# The Keeper — Complete Emotion Plan
### Every page · every action · one living character

**Who he is:** a friendly receipt character — white receipt body, torn zigzag bottom edge, a green-and-white striped shop awning for hair, small arms, big kind eyes, "Rs." printed on his belly. He is the shop's own paper, alive. One character everywhere, so the whole app feels like one place with one friend in it.

**How he is made:** character videos generated in Google Flow (Veo) from one approved master character image, so his face never changes between clips. In the app he runs as short, silent, looping clips (and matching still poses for cheap spots). Rules for every clip: clean solid background for easy cut-out, character centred, one emotion per clip, 2–4 seconds, no text inside the video.

**Global rules**
1. He reacts to *events*, in under a second. Feedback is the emotion.
2. Billing at rush hour is sacred: on the counter he is tiny or absent — the *shapes* animate there instead (total pulses, coin flies).
3. Celebration is rationed: full celebration only for Bohani, milestones, day-end. Normal bills get the small happy hop.
4. Debt and errors are never celebrated and never shamed: udhaar = respectful nod; error = sorry face + an Undo.
5. Calm Mode in Settings reduces him to still poses. His shop, his choice.

---

## The mood set (12 clips to generate)
| # | Mood | Used for |
|---|------|----------|
| 1 | Idle — gentle breathing, blinking, looks around | Home, waiting states |
| 2 | Greeting wave — big smile, waves hello | Morning Home, onboarding welcome |
| 3 | Happy hop — small jump, coin sparkle | Bill saved (cash) |
| 4 | Celebrate — arms up, confetti, gold coin | Pehli Bohani, milestones (100th bill, best day, Rs. 100k month) |
| 5 | Respectful nod — calm, hands together | Udhaar recorded, khata payment received |
| 6 | Proud — chest out, thumbs up | Day goal reached, profit milestone |
| 7 | Concerned — worried look, points gently | Low stock, overdue khata |
| 8 | Sorry — head down, sheepish | Errors, failed save, empty states |
| 9 | Thinking — taps chin, looks up | Search, loading, calculating reports |
| 10 | Sleepy wave — yawns, waves goodbye, Zzz | Day-end closing |
| 11 | Point & present — gestures to the side | Onboarding steps, feature tips, empty-state CTAs |
| 12 | Thumbs-up OK — quick nod + thumbs up | Settings saved, backup done, item added |

## Page by page, action by action

### Onboarding
- **Welcome:** Greeting wave, large, centre screen. He *is* the welcome.
- **Step 1 Your Shop:** Point & present beside the form; thumbs-up when the shop name is typed.
- **Step 2 Your Way In:** He holds the sample-data card (present), shrugs happily at demo — small, top corner.
- **Lands on Home:** quick Celebrate-lite (happy hop) inside the "Setup complete" toast moment — once only.

### Home (Dashboard)
- **Morning open:** Greeting wave, small, beside "Assalam-o-Alaikum, Ahmed Bhai".
- **Day goal bar fills past 100%:** Proud pose next to the hero card.
- **Pehli Bohani chip pending:** he peeks at the chip (idle variant). Chip flips to done → he hops.
- **Low stock card appears:** Concerned mini, pointing at the card.
- **No sales yet today:** Idle, patient — never guilt.

### Counter / New Bill (Sale)
- **During billing:** NO character on screen. Animated shapes only: item tile squashes on tap, a coin flies to the total, total number pulses and counts up.
- **Tap Cash → saved:** Happy hop (mini, in the success overlay) + spoken amount (soundbox beat).
- **Tap Udhaar → saved:** Respectful nod (mini). Softer sound. A debt is recorded, not celebrated.
- **Split payment saved:** Thumbs-up OK (mini).
- **Bill held / resumed:** Thinking → thumbs-up.
- **Mistake (wrong item, remove):** no character scolding — the tile shakes gently, Undo appears. Forgiveness, not blame.

### Receipt / Bill Saved overlay
- **Cash:** Happy hop + coin.
- **WhatsApp share tapped:** he "throws" the receipt toward the share button (point & present variant).
- **Print tapped:** Thinking (working) → thumbs-up when spooled.

### Khata
- **Open Khata:** Idle mini in the header.
- **Payment received from customer:** Respectful nod + coin — money back is a trust moment.
- **New udhaar given:** calm nod (same as counter udhaar).
- **Customer overdue:** Concerned mini beside that customer's row — gentle, with "Remind" as the action, never shame language.
- **Khata all clear (zero due):** Proud mini — "Sab clear!"

### Products / Stock
- **Item added:** Thumbs-up OK.
- **Barcode scanned successfully:** Happy quick blink-hop (micro).
- **Low stock threshold hit:** Concerned, pointing at the item.
- **Stock empty state (Create-your-own path):** Point & present — "Add your first item" with him gesturing at the + button.
- **Out of stock item tapped at counter:** Sorry mini in the toast.

### History / Bills
- **Open:** Idle mini.
- **Bill refunded / voided:** Sorry → respectful nod (it happens; the record stays honest).
- **Search no results:** Thinking → Sorry with "clear search" as the way out.

### Reports
- **Calculating:** Thinking (brief — reports are fast; skeleton first).
- **Profit up vs last period:** Proud.
- **Profit down:** calm Idle — facts without drama. He never makes a bad day feel worse.

### Day-End Closing
- **Open closing card:** Sleepy wave, full width — the ritual's host.
- **Share today's card tapped:** Celebrate-lite (happy hop) as the card is prepared.
- **Best day / milestone day:** full Celebrate with confetti — rationed, so it lands.

### Settings & system moments
- **Settings saved:** Thumbs-up OK (toast).
- **Backup completed:** Thumbs-up OK + relief smile.
- **Backup failed / offline error:** Sorry + retry — plain words, no panic.
- **Any full-screen error:** Sorry, large, with one clear action button.
- **App update / what's new:** Greeting wave.

---

## Production order
1. **Master character image** in Flow — one perfect Keeper, approved by the user. Everything else is generated *from* this image so he never changes face.
2. **12 mood clips** from the master image (image-to-video), one emotion each, clean background.
3. **Still pose set** exported from the clips for cheap spots (toasts, rows).
4. **Integration:** an event→clip map in the app (bill_saved_cash → happy, bill_saved_udhaar → nod, …), preloaded, silent, loops only where idle.
5. **Calm Mode** wired to stills.

## Cost & limits, honestly
- Flow generations use the user's own Flow credits; 13 generations (1 image + 12 clips) plus a few retries is the budget to expect.
- Veo clips are video: in-app they will be trimmed, compressed and muted; idle loops must stay tiny so budget phones (Redmi 13 class) stay smooth. If any clip is too heavy, its still pose covers the spot.
- The character never carries information alone — every emotion is paired with words and numbers. He adds feeling, never replaces clarity.
