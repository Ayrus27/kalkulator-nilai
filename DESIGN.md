# DESIGN.md: NilaiSiswa (Kalkulator Nilai PTS & PAS Terintegrasi Excel)

## Design Read (Antislop Part 3)

Reading this as: single-page academic score calculator web app for Indonesian teachers evaluating PTS and PAS exams with direct Excel (.xlsx) integration, in an Akademik Hangat Material 3 tonal ledger style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Visual Direction & Identity Motif

- **Aesthetic Direction:** Akademik Hangat (Warm Paper + Deep Sage/Teal + Terracotta Accent). Calm, high-contrast ledger surfaces engineered for rapid desk scoring without visual fatigue.
- **Identity Motif:** Double-ruled ledger header hairline (`1px` subtle rule paired with a short `3px` accent bar) and editorial serif display headings paired with crisp tabular monospace numbers for score readouts, question counts, and conversion formulas.
- **Brand Wordmark:** `NilaiSiswa` (text wordmark, zero decorative logo assumptions per R-23).
- **Copy Rule (R-02):** Strictly zero em dashes anywhere in UI text, labels, empty states, tooltips, or documentation shown to users.

## Three Dials (Explicit Declaration)

- **ENERGY: 2 (Balanced):** Editorial warmth in headings, live calculator display, and decisive Tuntas/Remedial badges; calm on dense input rows.
- **RHYTHM: 2 (Balanced):** Asymmetric 12-column calculator + Excel workbench followed by a structured summary strip and full-width recapped Excel preview table.
- **MOTION: 1 (Calm):** Instantaneous response on keyboard entry, subtle hover/focus transitions (`150ms`), zero decorative loops or bounce animations, strictly honoring `prefers-reduced-motion: reduce`.

## Material Design 3 Semantic Color System

Every foreground/background pair below is mathematically verified against WCAG 2.2 AA (`>= 4.5:1` for normal text, `>= 3.0:1` for large text and non-text UI boundaries) via `skills2/antislop-human/contrast-check.py`.

Active palette discipline (R-29): 2 core chromatic roles (`primary` Forest Teal, `secondary` Sage Slate) + 1 deliberate accent (`tertiary` Warm Terracotta) + `surface*` neutrals + semantic `error` / `success` state tokens.

### Light Theme (`:root`)

| Semantic Token | Hex | Purpose |
|---|---|---|
| `surface` | `#FAF8F4` | Warm paper page canvas |
| `surfaceContainerLowest` | `#FFFFFF` | Calculator input card & active table |
| `surfaceContainerLow` | `#F4F1EA` | Header bar & secondary strips |
| `surfaceContainer` | `#EDE9DF` | Live calculator display & summary strips |
| `surfaceContainerHigh` | `#E4DFD3` | Hover states, table headers, active chips |
| `onSurface` | `#1C1F1B` | Primary ink (15.70:1 on surface) |
| `onSurfaceVariant` | `#4D534B` | Secondary labels & metadata (7.46:1 on surface) |
| `outline` | `#6E746B` | Input borders & dividers >= 3:1 (4.53:1 on surface) |
| `outlineVariant` | `#CFCAC0` | Subtle row dividers |
| `primary` | `#1E5C4E` | Primary CTA, active PTS/PAS toggle, focus ring |
| `onPrimary` | `#FFFFFF` | Text on primary CTA (7.79:1) |
| `primaryContainer` | `#D3ECE4` | Tonal highlights & active pill fill |
| `onPrimaryContainer` | `#0E372E` | Ink on primary container (10.52:1) |
| `secondary` | `#4B5E57` | Supporting action emphasis |
| `onSecondary` | `#FFFFFF` | Text on secondary |
| `secondaryContainer` | `#DCE7E2` | Filter chips & tonal secondary actions |
| `onSecondaryContainer` | `#1F302A` | Ink on secondary container (10.94:1) |
| `tertiary` | `#9A4B1E` | Deliberate warm accent |
| `onTertiary` | `#FFFFFF` | Text on tertiary (6.18:1) |
| `tertiaryContainer` | `#FBE3D3` | Accent status surface |
| `onTertiaryContainer` | `#4A1F07` | Ink on tertiary container (11.43:1) |
| `error` | `#B3261E` | Destructive actions & invalid score border |
| `onError` | `#FFFFFF` | Text on error (6.54:1) |
| `errorContainer` | `#FCE4E2` | Error alert & Remedial badge fill |
| `onErrorContainer` | `#5C110C` | Ink on error container (11.25:1) |
| `success` | `#1B6535` | Tuntas icon/accent |
| `successContainer` | `#D9F2E1` | Tuntas badge fill |
| `onSuccessContainer` | `#0D3B1D` | Ink on success container (10.68:1) |

### Dark Theme (`[data-theme="dark"]`)

| Semantic Token | Hex | Purpose |
|---|---|---|
| `surface` | `#141715` | Deep slate-charcoal ledger canvas |
| `surfaceContainerLowest` | `#0F1210` | Active inputs & table |
| `surfaceContainerLow` | `#1B1F1C` | Header bar & secondary strips |
| `surfaceContainer` | `#222723` | Live calculator display & summary cards |
| `surfaceContainerHigh` | `#2C322D` | Table headers & hover surfaces |
| `onSurface` | `#ECEBE6` | Warm off-white text (15.13:1 on surface) |
| `onSurfaceVariant` | `#B9C0B7` | Muted metadata (9.70:1 on surface) |
| `outline` | `#8B9489` | Control borders (5.76:1 on surface) |
| `outlineVariant` | `#39403A` | Hairline grid dividers |
| `primary` | `#7CD4BE` | Primary CTA & focus ring (10.33:1 on surface) |
| `onPrimary` | `#082F27` | Ink on primary CTA (8.31:1) |
| `primaryContainer` | `#164A3E` | Active nav & tonal container |
| `onPrimaryContainer` | `#D3ECE4` | Ink on primary container (8.11:1) |
| `secondary` | `#B2C7BE` | Supporting action tint |
| `onSecondary` | `#1A2B25` | Ink on secondary |
| `secondaryContainer` | `#33453E` | Filter chips & secondary containers |
| `onSecondaryContainer` | `#DCE7E2` | Ink on secondary container (8.04:1) |
| `tertiary` | `#F4A574` | Deliberate warm accent |
| `onTertiary` | `#3F1904` | Ink on tertiary (7.75:1) |
| `tertiaryContainer` | `#693010` | Accent callout container |
| `onTertiaryContainer` | `#FBE3D3` | Ink on tertiary container (8.39:1) |
| `error` | `#F29B95` | Validation & destructive states |
| `onError` | `#4E0D09` | Ink on error (7.14:1) |
| `errorContainer` | `#7A1913` | Remedial / error alert container |
| `onErrorContainer` | `#FCE4E2` | Ink on error container (8.77:1) |
| `success` | `#7DD89B` | Tuntas icon/accent |
| `successContainer` | `#144726` | Tuntas badge container |
| `onSuccessContainer` | `#D9F2E1` | Ink on success container (9.05:1) |

## Typography Scale (`R-06`)

- **Display / Screen Headlines:** `Newsreader` (editorial serif giving warm academic ledger character).
- **UI Body & Labels:** `Plus Jakarta Sans` (clear Indonesian readability for inputs, buttons, and table headers).
- **Numeric & Formula Data:** `IBM Plex Mono` with `font-variant-numeric: tabular-nums` exclusively for scores, question counts, and Excel formulas.

## Written Justifications (`R-31`)

- **Why this palette:** Warm paper (`#FAF8F4`) reduces glare during grading, while deep forest teal (`#1E5C4E`) and terracotta (`#9A4B1E`) create crisp ink-on-paper contrast verified at WCAG AA across light and dark modes.
- **Why this layout:** A single landing page keeps the teacher's focus on one continuous workflow: enter PTS/PAS + subject + student correct/wrong counts on top, watch live score conversion + Excel sync status beside it, and inspect or export the full spreadsheet directly below.
- **Why this typography:** `Newsreader` anchors the academic ledger identity, `Plus Jakarta Sans` keeps controls scannable, and `IBM Plex Mono` (`tabular-nums`) keeps numbers vertically aligned.
- **Why this spacing:** A `4px` base grid guarantees `>= 44px` minimum touch targets on every button and input while leaving clean breathing room around the calculator readout.
- **Why use cards selectively:** Only the calculator form, live readout panel, and summary strip use tonal containment (`surfaceContainer*`), while student entries render in a clean flat table on desktop and stacked rows on mobile.
- **Why these icons:** Clean inline SVGs matched 1:1 to theme toggle, Excel connect/download/load, and Tuntas/Remedial status without decorative emojis or AI icons.
- **Why this motion:** Instant calculation (`0ms`) with subtle `150ms` state transitions and full `prefers-reduced-motion` compliance.
