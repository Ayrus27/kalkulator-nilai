# NilaiSiswa Project Guidelines

## Scope & Architecture

- **Product:** Single landing-page score calculator (`PTS` / `PAS`, Mata Pelajaran, No Urut, Nama, Jumlah Skor / Skor Maksimal with addition expression support, per-subject `.xlsx` downloads) integrated directly with Microsoft Excel (`.xlsx`) via client-side `ExcelJS` and File System Access API (`showSaveFilePicker`) plus `localStorage` persistence.
- **Visual Direction:** Read `DESIGN.md` at the project root for the Akademik Hangat Material 3 semantic palette, typography (`Newsreader`, `Plus Jakarta Sans`, `IBM Plex Mono`), shape scale, and dials (`ENERGY 2 / RHYTHM 2 / MOTION 1`).
- **Design System & Filter:** Follow `skills/material-design-3-ui/SKILL.md` and `skills2/antislop/SKILL.md` (plus `antislop-ui`, `antislop-human`, `antislop-layoutmobile`, `antislop-copywriting`, `antislop-code`) for WCAG AA contrast, keyboard navigation, real empty/error states, zero em dashes (`R-02`), zero fabricated data (`R-17`, `R-18`, `R-38`), and mandatory Delivery Gate verification (`R-35`).

## Laravel & PHP Standards (from Laravel Boost)

- PHP 8.5 / Laravel 13: use explicit parameter type hints, explicit return types, PHP 8 constructor property promotion, and curly braces on all control structures.
- Prefer PHPDoc blocks over inline comments; keep inline comments sparse (1-2 lines max).
- Format modified PHP files with `vendor/bin/pint --format agent` and verify behavior with PHPUnit (`php artisan test --compact`).
