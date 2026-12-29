# Turf & Track Commissioner

**Turf & Track Commissioner** is a full-stack client-side horse racing regulatory, operations, and executive management simulator. Styled in a Heritage Turf Club & Stewards' Stand aesthetic (`#0f291e` deep hunter green, `#f8f5ee` ivory parchment, `#c59b27` burnished gold, `#1b2328` dark slate telemetry), it places you at the head of a global multi-discipline racing authority overseeing live cards, equine welfare, anti-doping forensics, syndicate politics, media rights, backstretch labor, and championship governance across 48-week seasons.

---

## Project Overview

- **Multi-Discipline Authority:** Regulates all five sanctioned racing codes simultaneously (`FLAT_TURF`, `FLAT_DIRT`, `STEEPLECHASE`, `HARNESS`, and `QUARTER_HORSE`) across 10 licensed venues and 5 international regions (`NORTH_AMERICA`, `EUROPE`, `JAPAN`, `AUSTRALIA`, `MIDDLE_EAST`).
- **Live Race Day & Replay Hearings:** Furlong-by-furlong simulation engine with tote odds drift, starting-gate audio foley, inquiry triggers, lateral lane replay frames, and binding precedent rulings.
- **Full Regulatory Economy:** Manages weekly handle, takeout splits, fixed-odds bookmaker source-market fees, commingled exotic carryovers, hospitality tiers, marquee sponsors, broadcast rights renewals, yearling sales commissions, track capital projects, and aftercare endowments.
- **Hardened Local-First Persistence:** Three isolated save slots (`slot_1`, `slot_2`, `slot_3`) serialized through an ordered write queue with explicit `slotId` payload stamping, atomic active-slot pointer updates, active-slot cleanup on deletion, JSON export/import portability, and explicit UI error banners on quota or serialization failures.
- **Zero-Asset Web Audio Foley:** Synthesizes subtle starting-gate clang, hoof pulse, photo-finish chime, steward gavel, auction hammer, and save confirmation cues directly via the browser Web Audio API with LocalStorage mute persistence.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| UI Framework | React 18+ with TypeScript (strict typed interfaces, zero `any`) |
| Styling | Tailwind CSS (Heritage Turf Club & Stewards' Stand palette, serif display + tabular monospace telemetry) |
| Icons | `lucide-react` |
| State Management | React Context (`CommissionerContext`) + immutable reducer-style updates |
| Persistence | Browser `localStorage` with queued atomic multi-slot writes & JSON import/export |
| Audio | Web Audio API procedural synthesizer (`src/engine/soundEngine.ts`, zero external assets) |
| Schema & QA | Self-healing migration, foreign-key repair, and `NaN` clamping (`src/engine/auditAndReportEngine.ts`, `SCHEMA_VERSION = 12`) |

---

## Complete `/src/` File Tree (58 Files)

```text
src/
├── App.tsx                               # Root shell: 4 grouped desktop dropdowns, mobile bar + drawer, Save Vault, error banner, shortcuts
├── components/                           # 21 UI views & global modals
│   ├── AcademyAndCapitalView.tsx         # Apprentice jockey/driver academy, bug tiers & track capital works
│   ├── AftercareAndAlmanacView.tsx       # Retired horse sanctuaries, endowment ledger & rival commissioner almanac
│   ├── AuctionAndPromoterView.tsx        # Yearling sales ring, vet scopes, bidding rounds & match-race promoter
│   ├── BroadcastIntegrityView.tsx        # Odds-drift surveillance, CAW wagering caps, integrity cases & broadcast partners
│   ├── CalendarView.tsx                  # Full 48-week graded stakes calendar & regional fixture browser
│   ├── CommandPaletteModal.tsx           # Cmd/Ctrl+K quick-jump search across views, horses, venues, syndicates, cases & summit bills
│   ├── CrisisModal.tsx                   # Global executive crisis event modal (welfare, integrity, weather)
│   ├── DashboardView.tsx                 # Executive Desk: treasury, trust, welfare, weekly briefing & directives
│   ├── FilmRoomAndWeatherView.tsx        # Stewards' replay film room, protest hearings, precedent log & storm radar
│   ├── HospitalityAndLabView.tsx         # Venue hospitality tiers, marquee sponsors, bio-passports & split-B anti-doping lab
│   ├── LaborAndFixedOddsView.tsx         # Backstretch labor guilds, CBA bargaining & fixed-odds bookmaker licensing
│   ├── LegacyArchive.tsx                 # Hall of Fame inductees, past season reports & legacy JSON snapshots
│   ├── OperationsView.tsx                # International quarantine shipments, syndicate voting blocs & track telemetry
│   ├── PrepAndAgentsView.tsx             # Championship prep trails, points standings, jockey/driver retainers & mount conflicts
│   ├── RaceDayView.tsx                   # Live furlong race simulator, tote board, audio foley & stewards' inquiry desk
│   ├── ReciprocityAndExoticsView.tsx     # Cross-border reciprocity treaties, guest permits & commingled exotic pools
│   ├── RegistryView.tsx                  # Active horse roster, licensed humans, racecourses & biosecurity status
│   ├── RulebookReportView.tsx            # Stewards' rulebook policies, SCHEMA v12 diagnostic audit log & annual report cards
│   ├── SetupWizard.tsx                   # New charter onboarding: governing body name, mandate, era & discipline toggles
│   ├── SummitAndPressView.tsx            # Annual Global Stewards' Summit resolutions & interactive press conference room
│   └── WorldCupAndNamingView.tsx         # 5-region Championship World Cup standings, finale & naming-rights auctions
├── context/                              # 1 state provider
│   └── CommissionerContext.tsx           # Central state store, queued atomic persistence, rollover loop & action dispatchers
├── data/                                 # 2 static seed modules
│   ├── crisisDeck.ts                     # Canonical executive crisis prompt cards & regulatory trade-offs
│   └── starterRoster.ts                  # Starter 5-discipline horse roster, licensed humans, 10 venues & 48-week calendar
├── engine/                               # 18 pure TypeScript simulation & domain engines
│   ├── academyCapitalEngine.ts           # Bug-allowance progression (10/7/5/0 lb), cohort minting & capital project ticks
│   ├── aftercareAlmanacEngine.ts         # Sanctuary capacity, endowment yield, waitlist backlash & rival benchmarks
│   ├── auctionPromoterEngine.ts          # Yearling catalog generation, pedigree grading, bidding AI & showcase match races
│   ├── auditAndReportEngine.ts           # SCHEMA v12 migration, orphan-FK repair, NaN clamping & 4-pillar report cards
│   ├── breedingAndAging.ts               # Seasonal aging, retirement triggers, sire/dam pedigree inheritance & Foal/Hall logic
│   ├── economyEngine.ts                  # Weekly handle, takeout splits, purses, media/sponsor/naming fees & net cashflow
│   ├── filmRoomWeatherEngine.ts          # Replay frame generator, protest rulings, precedent checks & seasonal storm fronts
│   ├── hospitalityAntiDopingEngine.ts    # Tiered gate revenue, sponsor morality clauses, bio-passports & split-B forensics
│   ├── integrityMediaEngine.ts           # Odds-drift surveillance, CAW cutoffs, integrity hearings & broadcast slot ratings
│   ├── laborFixedOddsEngine.ts           # Guild morale, strike risk ticks, CBA bargaining & tote cannibalization math
│   ├── operationsEngine.ts               # Quarantine airlifts, syndicate satisfaction/breakaway risk & vet inspections
│   ├── prepRetainerEngine.ts             # Prep-trail qualification points, retainer contracts & first-call mount conflicts
│   ├── raceSimulator.ts                  # Deterministic physics & pace simulator across all 5 disciplines & surfaces
│   ├── reciprocityExoticsEngine.ts       # 5-region treaty matrix, guest-license checks & Pick 6 carryover/jackpot engine
│   ├── renewalsRecordsEngine.ts          # Off-season media contract renewals, Triple Crown ledger & track record breaks
│   ├── soundEngine.ts                    # Zero-asset Web Audio API foley synthesizer & LocalStorage mute state
│   ├── summitPressEngine.ts              # Delegate supermajority voting, global resolution effects & press conference queue
│   └── worldCupNamingEngine.ts           # Regional team scoring (15-10-7-4-2 + away bonus) & naming-rights trust trade-offs
└── types/                                # 15 domain TypeScript schema modules
    ├── academyAndCapital.ts              # BugAllowanceTier, ApprenticeProfile, TrackCapitalProject
    ├── aftercareAndAlmanac.ts            # AftercareTrack, SanctuaryFacility, AftercarePlacement, RivalCommissionerBenchmark
    ├── auctionAndPromoter.ts             # PedigreeGrade, AuctionLot, AuctionBidEvent, CustomMatchEvent
    ├── expansion.ts                      # QuarantineShipment, SyndicateFaction, VetInspectionRecord, SurfaceTelemetry
    ├── filmRoomAndWeather.ts             # IncidentCategory, ReplayFrame, ProtestHearingCase, RegionalWeatherFront
    ├── governanceAudit.ts                # DiagnosticCheckResult, RulebookPolicy, SeasonReportCard, TenureStatus
    ├── hospitalityAndAntiDoping.ts       # HospitalityTier, VenueHospitalityProfile, MarqueeSponsorDeal, BiologicalPassport
    ├── integrityAndMedia.ts              # OddsDriftAlert, WageringCapRule, IntegrityCase, BroadcastPartner, PostTimeSlot
    ├── laborAndFixedOdds.ts              # BackstretchGuildRole, LaborGuildState, FixedOddsOperator, ToteBookieSplitSnapshot
    ├── prepAndRetainers.ts               # PrepTrailSeries, PrepStandingRow, RetainerContract, MountSwitchEvent
    ├── racing.ts                         # Discipline, SurfaceType, Horse, HumanActor, Racecourse, ScheduledRace
    ├── reciprocityAndExotics.ts          # ReciprocityTreaty, CrossBorderLicenseRequest, ExoticPoolConfig, CarryoverSnapshot
    ├── renewalsAndRecords.ts             # MediaRenewalTalk, TrackRecordEntry, TripleCrownLedgerEntry
    ├── summitAndPress.ts                 # SummitResolutionCategory, DelegateVote, SummitResolution, PressConferenceSession
    └── worldCupAndNaming.ts              # RegionalCupStanding, NamingRightsAsset, NamingRightsBid, WorldCupPointAward
```

---

## Navigation & Keyboard Shortcuts

Desktop navigation groups all 18 routes into 4 single-line executive dropdowns (**Racing**, **Integrity & Law**, **Economy & Media**, and **Legacy & Governance**). Mobile uses a compact 5-item sticky bottom bar (**Desk**, **Race Day**, **Summit**, **Cup**, **More**) paired with a slide-over directory drawer.

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Global | Open or toggle the quick-jump Command Palette (searches views, horses, venues, syndicates, integrity cases & summit resolutions) |
| `↑` / `↓` / `Enter` | Command Palette | Move selection and jump directly to the highlighted route or record |
| `Space` | Race Day View | Play or pause the active furlong-by-furlong race simulation |
| `Esc` | Global | Close the topmost active overlay (Command Palette, Save Vault, Mobile Drawer, Dropdown Menu, or Race Day inquiry modal) |

Audio mute state is persisted independently under `localStorage` key `ttc_sound_muted_v1` and toggled from the header or mobile directory drawer.

---

## LocalStorage Save Schema Summary (`SCHEMA_VERSION = 12`)

| Storage Key | Purpose |
| :--- | :--- |
| `ttc_commissioner_save_slot_1` | Isolated JSON payload for `slot_1` (`activeSlot: 1`, `slotId: "slot_1"`) |
| `ttc_commissioner_save_slot_2` | Isolated JSON payload for `slot_2` (`activeSlot: 2`, `slotId: "slot_2"`) |
| `ttc_commissioner_save_slot_3` | Isolated JSON payload for `slot_3` (`activeSlot: 3`, `slotId: "slot_3"`) |
| `ttc_commissioner_active_slot` | Pointer string (`"1"`, `"2"`, or `"3"`) referencing the active save slot; removed when deleting the active slot |
| `ttc_charter_meta_v1` | Governing body charter identity (`governingBodyName`, `archetype`, `startingEra`, `initialized`) |
| `ttc_sound_muted_v1` | Persistent Web Audio mute flag (`"true"` / `"false"`) |

### Atomic Persistence & Isolation Guarantees

1. **Direct Slot Stamping:** Every write stamps `schemaVersion: 12`, `activeSlot` (`1 | 2 | 3`), `slotId` (`"slot_1" | "slot_2" | "slot_3"`), and ISO `lastSavedAt` directly into the serialized JSON payload before calling `localStorage.setItem`.
2. **Queued Write Guard:** `enqueueSlotWrite` assigns a strictly monotonic sequence ID (`writeSequence`) per write, drops stale superseded snapshots targeting the same slot, and serializes writes behind an `isDrainingWriteQueue` guard so rapid clicks cannot overwrite newer progress with older snapshots.
3. **Payload-First Pointer Commit:** The slot payload key is written first; `ttc_commissioner_active_slot` is updated only if the payload write succeeds.
4. **Active-Slot Deletion Hygiene:** Calling `deleteSlot(slot)` cancels queued writes for `slot`, deletes `ttc_commissioner_save_slot_${slot}`, removes `ttc_commissioner_active_slot` if that slot was active, and suppresses immediate auto-save re-hydration for that unchanged snapshot so deleted slots are never resurrected on re-render.
5. **Explicit Error Banners:** `QuotaExceededError`, `NS_ERROR_DOM_QUOTA_REACHED`, disabled storage, and JSON serialization errors are surfaced immediately through an assertive crimson/gold alert banner at the top of `App.tsx` with a one-click JSON export fallback.
6. **Self-Healing Diagnostics (`auditAndReportEngine.ts`):** `runSaveStateMigrationAndAudit` validates and repairs all 18 domain audit sections (`core_metrics`, `racecourses`, `roster`, `schedule`, `operations`, `integrity_media`, `renewals_ledgers`, `governance`, `prep_retainers`, `auction_promoter`, `academy_capital`, `aftercare_almanac`, `film_weather`, `reciprocity_exotics`, `hospitality_antidoping`, `labor_fixed_odds`, `summit_and_press`, `world_cup_naming`), clamping non-finite numbers and repairing/pruning orphaned foreign keys across `racecourseId`, `raceId`, `horseId`, `actorId`, `syndicateId`, `partnerId`, `facilityId`, `lotId`, and `assetId`.

---

## Discipline & Feature Matrix (Prompts 1–23)

### Sanctioned Racing Disciplines

| Discipline | Surface / Format | Primary Engine Support | Seed Data & UI |
| :--- | :--- | :--- | :--- |
| `FLAT_TURF` | Grass course, going-sensitive stamina/heart & European/Global Group I stakes | `raceSimulator.ts`, `filmRoomWeatherEngine.ts`, `worldCupNamingEngine.ts` | `starterRoster.ts`, `RaceDayView.tsx`, `CalendarView.tsx` |
| `FLAT_DIRT` | Cushion/moisture-tuned dirt ovals, Triple Crown & North American graded stakes | `raceSimulator.ts`, `operationsEngine.ts`, `renewalsRecordsEngine.ts` | `starterRoster.ts`, `RaceDayView.tsx`, `OperationsView.tsx` |
| `STEEPLECHASE` | National hunt obstacles (`jumpingOrGait` clearance, fall risk & soft-going stamina) | `raceSimulator.ts`, `academyCapitalEngine.ts`, `aftercareAlmanacEngine.ts` | `starterRoster.ts`, `RaceDayView.tsx`, `AftercareAndAlmanacView.tsx` |
| `HARNESS` | Sulky pacers/trotters, gait breaks, pylon-violation protests & evening broadcast slots | `raceSimulator.ts`, `filmRoomWeatherEngine.ts`, `academyCapitalEngine.ts` | `starterRoster.ts`, `FilmRoomAndWeatherView.tsx`, `RaceDayView.tsx` |
| `QUARTER_HORSE` | Explosive straightaway sprints (`acceleration` + break speed) & regional match cards | `raceSimulator.ts`, `auctionPromoterEngine.ts`, `worldCupNamingEngine.ts` | `starterRoster.ts`, `AuctionAndPromoterView.tsx`, `RaceDayView.tsx` |

### Regulatory & Executive Subsystem Matrix (Prompts 1–23)

| Phase / Prompts | Subsystem | Types | Engine | View / Entry Point |
| :--- | :--- | :--- | :--- | :--- |
| Core (1–4) | Starter Registry, 5-Discipline Race Simulator, Executive Desk, Calendar, Crisis Deck & Breeding/Aging | `types/racing.ts` | `engine/raceSimulator.ts`, `engine/economyEngine.ts`, `engine/breedingAndAging.ts` | `DashboardView.tsx`, `RaceDayView.tsx`, `CalendarView.tsx`, `RegistryView.tsx`, `CrisisModal.tsx`, `SetupWizard.tsx`, `LegacyArchive.tsx` |
| Ops & Politics (5–6) | Global Quarantine Airlifts, Syndicate Voting Blocs, Track Telemetry & Vet Lab | `types/expansion.ts` | `engine/operationsEngine.ts` | `OperationsView.tsx` |
| Integrity & Media (7–8) | Odds-Drift Surveillance, CAW Wagering Caps, Integrity Cases & Broadcast Partners | `types/integrityAndMedia.ts` | `engine/integrityMediaEngine.ts` | `BroadcastIntegrityView.tsx` |
| Renewals & Records (9–10) | Off-Season Media Renewals, Triple Crown Ledger & Track Record Books | `types/renewalsAndRecords.ts` | `engine/renewalsRecordsEngine.ts` | `RulebookReportView.tsx`, `LegacyArchive.tsx` |
| Governance & Audit (11) | Rulebook Policies, 4-Pillar Season Report Cards & Self-Healing Schema Audit | `types/governanceAudit.ts` | `engine/auditAndReportEngine.ts` | `RulebookReportView.tsx` |
| Prep & Retainers (12) | Championship Prep Trails, Qualification Points, Retainers & First-Call Conflicts | `types/prepAndRetainers.ts` | `engine/prepRetainerEngine.ts` | `PrepAndAgentsView.tsx` |
| Sales & Promoter (13) | Yearling Sales Ring, Pedigree Grading, Vet Scopes & Custom Match Races | `types/auctionAndPromoter.ts` | `engine/auctionPromoterEngine.ts` | `AuctionAndPromoterView.tsx` |
| Academy & Works (14) | Apprentice Academy, 10/7/5/0 lb Bug Tiers & Track Capital Projects | `types/academyAndCapital.ts` | `engine/academyCapitalEngine.ts` | `AcademyAndCapitalView.tsx` |
| Aftercare & Almanac (15) | Accredited Sanctuaries, Takeout Endowment & Rival Commissioner Almanac | `types/aftercareAndAlmanac.ts` | `engine/aftercareAlmanacEngine.ts` | `AftercareAndAlmanacView.tsx` |
| Film Room & Weather (16) | Lateral Replay Frames, Protest Hearings, Precedent Log & Storm Front Radar | `types/filmRoomAndWeather.ts` | `engine/filmRoomWeatherEngine.ts` | `FilmRoomAndWeatherView.tsx` |
| Reciprocity & Pools (17) | 5-Region Treaty Matrix, Cross-Border Permits & Commingled Exotic Carryovers | `types/reciprocityAndExotics.ts` | `engine/reciprocityExoticsEngine.ts` | `ReciprocityAndExoticsView.tsx` |
| Hospitality & Lab (18) | Tiered Gate Attendance, Marquee Sponsors, Bio-Passports & Split-B Anti-Doping | `types/hospitalityAndAntiDoping.ts` | `engine/hospitalityAntiDopingEngine.ts` | `HospitalityAndLabView.tsx` |
| Labor & Fixed-Odds (19) | Backstretch Guilds, CBA Bargaining, Strike Risks & Fixed-Odds Bookmaker Fees | `types/laborAndFixedOdds.ts` | `engine/laborFixedOddsEngine.ts` | `LaborAndFixedOddsView.tsx` |
| Summit & Press (20) | Annual Global Stewards' Summit Supermajority Votes & Press Conference Room | `types/summitAndPress.ts` | `engine/summitPressEngine.ts` | `SummitAndPressView.tsx` |
| World Cup & Naming (21) | Regional Championship World Cup Standings, Finale & Naming-Rights Auctions | `types/worldCupAndNaming.ts` | `engine/worldCupNamingEngine.ts` | `WorldCupAndNamingView.tsx` |
| Polish & UX (22) | Web Audio Foley Synthesizer, `Cmd/Ctrl+K` Command Palette, Grouped Navigation & Mobile Drawer | — | `engine/soundEngine.ts` | `CommandPaletteModal.tsx`, `App.tsx`, `RaceDayView.tsx`, `FilmRoomAndWeatherView.tsx`, `AuctionAndPromoterView.tsx`, `SummitAndPressView.tsx` |
| Hardening & Docs (23) | Queued Atomic Save-Slot Persistence, `slotId` Stamping, Active-Slot Delete Hygiene, Storage Error Banners, Audit FK/NaN Tightening & Documentation | `types/governanceAudit.ts` | `engine/auditAndReportEngine.ts` | `context/CommissionerContext.tsx`, `App.tsx`, `README.md` |

---

## Development & Verification Note

All TypeScript modules under `/src/` use strict domain types with zero `any`, zero `TODO`/`FIXME` placeholders, and deterministic seeded generators. When integrating `/src/` into a Vite/React web host, run:

```bash
npx tsc --noEmit
npm run build
```

For automated multi-season soak testing, invoke `createInitialState(1)` and step through `advanceWeek()` for 480 weeks (10 full seasons), asserting after each season rollover that `runSaveStateMigrationAndAudit(state)` returns `diagnostics` with zero orphaned foreign keys and zero `NaN` values across all numeric properties.
