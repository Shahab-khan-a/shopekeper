# CHANGELOG — Design Programme

Running log of the full-app design programme (order and rules: SCREEN_AUDIT.md). One screen per commit. "To test on a real device" lists what Muse could not verify from web renders — the user's later phone pass.

| Screen | Commit | What changed | To test on a real device |
|---|---|---|---|
| History | `8b9e87f` | Day Ledger (concept A): bills grouped by day with sticky day headers carrying each day's total; search matches amounts; contrast floors applied (list-count colour, pill text 10.5→11.5px) | Sticky header feel while scrolling; day totals against real multi-day data; largest-font + Urdu day labels |
| Shared components | `e900dff` | Cycle 1: SearchBar input 13→15px, height floor 48dp (History's 42 override clamped), placeholder/icon colour textMuted→textSecondary. SubScreenHeader back pill 40→48dp, subtitle 11.5→12.5px on textSecondary. HeroStatsCard scrims raised to guaranteeing strengths (0.22–0.24 → 0.48–0.58), eyebrow/pill/metric labels → 12px; HeroActionBanner scrim 0.22→0.48. CoachMark tip card clamped into the visible window (was clipped mid-word over Day-End on wide viewports), step tag 9.5→10.5px. EmptyState checked — already passes, untouched. Gates: tests 66/66, ESLint clean, no new tsc errors | Search feel with the taller bar; hero artwork mood under the stronger scrim (photos will look moodier); teaching tip position inside modals on a real phone; back-pill size in Urdu |
| Dead code | `c3982ac` | Cycle 1 (own commit): removed 6 verified-unimported components (BarcodeModal, HomeSpotlightGuide, FeatureCarousel, RainbowQuickActionFab, FloatingItemsBump, ProductCard — 3,080 lines). VoiceBillModal kept (user decision pending) | Nothing user-visible should change; report any missing screen or button |
