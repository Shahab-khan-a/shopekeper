# Plan — Rest of the Screens (Calm Ring design language)

Home (Calm Ring) is locked and built. Every remaining screen follows the same
language: warm paper canvas, one hero number per screen (tabular numerals),
emerald for action, gold rationed to money moments, Parchi only where he
earns his place (never on the counter at rush hour), motion 150/250ms for
work and 500ms only for success, every string in English + Urdu.

## Build order

0. **Bottom tab bar — NOW.** The app currently has NO bottom navigation
   rendered (the old component is orphaned; screens are reached through
   headers and Home rows). A floating premium bar ties every screen together
   and makes History one tap away for the first time.
1. **Counter (Sale) shell** — the money screen. Speed is the emotion:
   sticky total + Charge bar, big tap targets, zero character, zero
   decoration that costs a tap. Restyle the shell first; the 4,362-line
   screen is modernised in slices, never a risky rewrite.
2. **Bill Saved moment** — the soundbox sheet (already designed): Parchi
   celebrate-hop, spoken amount line, WhatsApp / Print / New Bill. This is
   the one moment per bill where delight is allowed to spend 500ms.
3. **Products** — designed still exists: thinking-Parchi on the search bar,
   honest stock pills ("2 left — low!", "Khatam — 0"), image-led tiles.
4. **Khata** — designed still exists: nod-Parchi header, total-to-collect
   hero, overdue rows that nudge gently, never shame. No phone numbers.
5. **History + Day-End** — history stays quiet and scannable (Parchi only in
   the empty state); Day-End is the closing ritual: deep emerald evening,
   sleepy Parchi, forgiving goal line, WhatsApp day report.
6. **Settings** — token sweep (105 hardcoded colours), plus three things the
   new Home needs: daily-goal editor, Calm Mode (Parchi stills), and the
   language toggle where people expect it.

## Per-screen premium rules

- One hero number, one primary action, one quiet list — same rhythm as Home.
- Screens answer "what do I do in the next hour?" or they lose the element.
- Empty states teach (status + one cue + one direct button), never blame.
- Every success confirms in under a second; money moments may glow, nothing
  else may.
- Urdu is designed, not translated afterwards: full script, no clipped
  words, RTL where the layout flips.
