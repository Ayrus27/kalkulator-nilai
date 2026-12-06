<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>NilaiSiswa - Kalkulator Nilai PTS &amp; PAS Terintegrasi Excel</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Newsreader:opsz,wght@6..72,500;6..72,600;6..72,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('nilaisiswa-theme');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (saved === 'dark' || (!saved && prefersDark)) {
                    document.documentElement.setAttribute('data-theme', 'dark');
                }
            } catch (e) {}
        })();
    </script>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body data-page="calculator" class="bg-surface text-on-surface antialiased flex flex-col min-h-dvh">
    <a href="#main-content" class="skip-link">Langsung ke kalkulator nilai</a>

    <header class="sticky top-0 z-30 bg-surface-low border-b border-outline-variant">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-baseline gap-3">
                <span class="font-serif text-2xl font-bold tracking-tight text-primary">NilaiSiswa</span>
                <span class="hidden sm:inline text-xs font-medium text-on-surface-variant">Kalkulator Nilai PTS &amp; PAS</span>
            </div>

            <nav aria-label="Navigasi halaman" class="flex items-center gap-2 sm:gap-3">
                <a href="#rekap" class="m3-btn m3-btn-text text-sm">
                    <span>Daftar Nilai</span>
                    <span id="nav-entry-count" class="m3-badge m3-badge-neutral tabular-nums">0</span>
                </a>

                <button type="button" data-theme-toggle class="m3-btn m3-btn-outlined text-sm">
                    <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <circle cx="12" cy="12" r="4"></circle>
                        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
                    </svg>
                    <span data-theme-label>Mode Gelap</span>
                </button>
            </nav>
        </div>
    </header>

    <main id="main-content" tabindex="-1" class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        {{-- Band 1: Asymmetric 12-Column Calculator & Excel Integration Workbench --}}
        <section id="kalkulator" class="grid lg:grid-cols-12 gap-6 items-start">
            <div class="lg:col-span-7 space-y-5">
                <div class="ledger-rule space-y-1.5">
                    <h1 class="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-on-surface">
                        Kalkulator Nilai PTS &amp; PAS
                    </h1>
                    <p class="text-sm sm:text-base text-on-surface-variant">
                        Pilih jenis ujian dan mata pelajaran, masukkan jumlah benar serta salah tiap siswa, lalu simpan langsung ke file Excel berumus aktif.
                    </p>
                </div>

                {{-- Compact Exam Configuration Strip --}}
                <div class="rounded-2xl bg-surface-container border border-outline-variant p-4 sm:p-5 space-y-4">
                    <div class="grid sm:grid-cols-12 gap-3.5 items-end">
                        <div class="sm:col-span-4">
                            <p id="exam-type-label" class="block text-xs font-semibold uppercase tracking-wide text-on-surface-variant mb-1.5">Jenis Nilai</p>
                            <div role="group" aria-labelledby="exam-type-label" class="m3-segmented w-full">
                                <button type="button" data-exam-type="PTS" aria-pressed="true" class="m3-segmented-btn">PTS</button>
                                <button type="button" data-exam-type="PAS" aria-pressed="false" class="m3-segmented-btn">PAS</button>
                            </div>
                        </div>

                        <div class="sm:col-span-8">
                            <label for="calc-subject" class="block text-xs font-semibold uppercase tracking-wide text-on-surface-variant mb-1.5">
                                Mata Pelajaran
                            </label>
                            <input id="calc-subject"
                                   type="text"
                                   placeholder="Contoh: Matematika Wajib"
                                   autocomplete="off"
                                   class="m3-input">
                        </div>
                    </div>

                    <div class="space-y-2 pt-2 border-t border-outline-variant">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <label for="calc-total-questions" class="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                                Total Soal (Opsional)
                            </label>
                            <div class="flex flex-wrap gap-1.5" role="group" aria-label="Preset total soal">
                                <button type="button" data-total-preset="" aria-pressed="true" class="m3-chip min-h-[36px] text-xs px-3">Otomatis</button>
                                <button type="button" data-total-preset="40" aria-pressed="false" class="m3-chip min-h-[36px] text-xs px-3 tabular-nums">40</button>
                                <button type="button" data-total-preset="55" aria-pressed="false" class="m3-chip min-h-[36px] text-xs px-3 tabular-nums">55</button>
                                <button type="button" data-total-preset="60" aria-pressed="false" class="m3-chip min-h-[36px] text-xs px-3 tabular-nums">60</button>
                            </div>
                        </div>
                        <input id="calc-total-questions"
                               type="number"
                               min="1"
                               step="1"
                               inputmode="numeric"
                               placeholder="Kosongkan untuk otomatis (Benar + Salah)"
                               class="m3-input tabular-nums">
                    </div>

                    <details class="pt-1">
                        <summary class="text-xs font-semibold text-primary hover:underline select-none py-1">
                            Opsi Lanjutan (Mode Pembulatan, KKM, Nama Kelas)
                        </summary>
                        <div class="grid sm:grid-cols-3 gap-3 pt-3">
                            <div>
                                <label for="calc-rounding" class="block text-xs font-semibold text-on-surface-variant mb-1">Pembulatan</label>
                                <select id="calc-rounding" class="m3-input text-sm">
                                    <option value="FLOOR" selected>FLOOR (Bawah)</option>
                                    <option value="ROUND">ROUND (Standar)</option>
                                    <option value="CEILING">CEILING (Atas)</option>
                                    <option value="DECIMAL">Desimal (2 angka)</option>
                                </select>
                            </div>
                            <div>
                                <label for="calc-kkm" class="block text-xs font-semibold text-on-surface-variant mb-1">KKM</label>
                                <input id="calc-kkm" type="number" min="0" max="100" step="1" value="75" class="m3-input tabular-nums text-sm">
                            </div>
                            <div>
                                <label for="calc-class-name" class="block text-xs font-semibold text-on-surface-variant mb-1">Kelas (Kop Excel)</label>
                                <input id="calc-class-name" type="text" placeholder="Opsional, mis. X-IPA-1" class="m3-input text-sm">
                            </div>
                        </div>
                    </details>
                </div>

                {{-- Fast Calculator Entry Form --}}
                <form id="calculator-form" class="rounded-2xl bg-surface-lowest border border-outline-variant p-5 sm:p-6 space-y-4">
                    <div class="flex items-center justify-between gap-2">
                        <h2 id="form-mode-heading" class="font-serif text-xl font-bold text-on-surface">Input Skor Siswa</h2>
                        <span class="text-xs text-on-surface-variant">Tekan Enter untuk langsung simpan</span>
                    </div>

                    <div id="calc-form-error" role="alert" hidden class="p-3.5 rounded-xl bg-error-container text-on-error-container text-sm font-medium"></div>

                    <div class="grid sm:grid-cols-12 gap-3.5">
                        <div class="sm:col-span-3">
                            <label for="calc-order-no" class="block text-sm font-semibold text-on-surface mb-1.5">No Urut</label>
                            <input id="calc-order-no"
                                   type="number"
                                   min="1"
                                   step="1"
                                   value="1"
                                   required
                                   inputmode="numeric"
                                   class="m3-input tabular-nums">
                        </div>

                        <div class="sm:col-span-9">
                            <label for="calc-student-name" class="block text-sm font-semibold text-on-surface mb-1.5">Nama Siswa</label>
                            <input id="calc-student-name"
                                   type="text"
                                   required
                                   autocomplete="off"
                                   placeholder="Contoh: Aulia Rahman"
                                   class="m3-input">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label for="calc-correct" class="block text-sm font-semibold text-on-surface mb-1.5">Jumlah Benar</label>
                            <input id="calc-correct"
                                   type="number"
                                   min="0"
                                   step="1"
                                   required
                                   inputmode="numeric"
                                   placeholder="0"
                                   class="m3-input tabular-nums text-lg font-semibold">
                        </div>

                        <div>
                            <label for="calc-wrong" class="block text-sm font-semibold text-on-surface mb-1.5">Jumlah Salah</label>
                            <input id="calc-wrong"
                                   type="number"
                                   min="0"
                                   step="1"
                                   required
                                   inputmode="numeric"
                                   placeholder="0"
                                   class="m3-input tabular-nums text-lg font-semibold">
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2.5 pt-1">
                        <button type="submit" id="calc-submit-btn" class="m3-btn m3-btn-filled flex-1 sm:flex-none">
                            + Tambah ke Daftar Excel
                        </button>
                        <button type="button" id="calc-reset-btn" class="m3-btn m3-btn-outlined">
                            Reset
                        </button>
                    </div>
                </form>
            </div>

            {{-- Right Column: Live Calculator Display + Excel Connection Panel --}}
            <aside class="lg:col-span-5 space-y-5" aria-label="Hasil kalkulasi dan integrasi Excel">
                {{-- Live Calculator Display --}}
                <div class="rounded-2xl bg-surface-container border border-outline-variant p-6 space-y-4">
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Hasil Kalkulasi Langsung</p>
                        <span id="preview-status" class="m3-badge m3-badge-neutral">Menunggu input</span>
                    </div>

                    <div class="flex items-baseline justify-between gap-4 py-2 border-y border-outline-variant">
                        <div>
                            <p class="text-xs text-on-surface-variant">Nilai Akhir (Skala 100)</p>
                            <p id="preview-score" class="font-serif text-5xl sm:text-6xl font-bold tabular-nums text-on-surface mt-1">-</p>
                        </div>
                        <div class="text-right space-y-1">
                            <p class="text-xs text-on-surface-variant">Total Soal</p>
                            <p id="preview-total" class="text-xl font-bold tabular-nums text-on-surface">-</p>
                        </div>
                    </div>

                    <p id="preview-formula" class="tabular-nums text-xs text-on-surface-variant">
                        Rumus aktif: FLOOR((Benar / Total Soal) * 100)
                    </p>
                </div>

                {{-- Direct Excel Connection Panel --}}
                <div class="rounded-2xl bg-surface-lowest border border-outline-variant p-6 space-y-4">
                    <div class="space-y-1">
                        <h2 class="font-serif text-xl font-bold text-on-surface">Terhubung ke Excel (.xlsx)</h2>
                        <p id="excel-connection-status" aria-live="polite" class="text-sm text-on-surface-variant">
                            Belum terhubung ke file lokal. Data tersimpan otomatis di browser dan siap diunduh kapan saja.
                        </p>
                    </div>

                    <div class="space-y-2.5">
                        <button type="button" id="connect-excel-btn" class="m3-btn m3-btn-tonal w-full justify-center">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                            </svg>
                            <span id="connect-excel-label">Hubungkan File Excel (.xlsx)</span>
                        </button>

                        <button type="button" id="download-excel-btn" disabled class="m3-btn m3-btn-filled w-full justify-center">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                <polyline points="7 10 12 15 17 10"></polyline>
                                <line x1="12" y1="15" x2="12" y2="3"></line>
                            </svg>
                            <span>Download Excel (.xlsx)</span>
                        </button>

                        <div>
                            <input id="import-excel-file" type="file" accept=".xlsx" class="sr-only">
                            <button type="button" id="import-excel-btn" class="m3-btn m3-btn-outlined w-full justify-center">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                    <polyline points="17 8 12 3 7 8"></polyline>
                                    <line x1="12" y1="3" x2="12" y2="15"></line>
                                </svg>
                                <span>Muat File Excel (.xlsx)</span>
                            </button>
                        </div>
                    </div>

                    <p id="excel-sheets-note" hidden class="text-xs font-semibold text-primary leading-relaxed"></p>

                    <p id="excel-browser-note" class="text-xs text-on-surface-variant leading-relaxed">
                        Setiap mata pelajaran otomatis dibuatkan sheet tersendiri di dalam file .xlsx lengkap dengan rumus aktif (<code class="tabular-nums">=ROUNDDOWN((E6/G6)*100,0)</code>), penanda warna di bawah KKM, dan ringkasan kelas.
                    </p>
                </div>
            </aside>
        </section>

        {{-- Band 2: Recapped Spreadsheet Table --}}
        <section id="rekap" class="space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h2 class="font-serif text-2xl font-bold text-on-surface">Daftar Nilai Siap Excel</h2>
                    <p class="text-sm text-on-surface-variant">Setiap perubahan di tabel ini langsung memperbarui ringkasan dan file Excel yang terhubung.</p>
                </div>
                <button type="button" id="clear-all-btn" hidden class="m3-btn m3-btn-text text-sm text-error self-start sm:self-auto">
                    Kosongkan Daftar
                </button>
            </div>

            {{-- Summary Metrics Strip (real values or '-', never fake numbers) --}}
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" aria-label="Ringkasan statistik">
                <div class="rounded-xl bg-surface-container p-3.5 border border-outline-variant">
                    <p class="text-xs text-on-surface-variant">Jumlah Siswa</p>
                    <p id="summary-count" class="text-xl font-bold tabular-nums mt-0.5">0</p>
                </div>
                <div class="rounded-xl bg-surface-container p-3.5 border border-outline-variant">
                    <p class="text-xs text-on-surface-variant">Rata-rata</p>
                    <p id="summary-avg" class="text-xl font-bold tabular-nums mt-0.5">-</p>
                </div>
                <div class="rounded-xl bg-surface-container p-3.5 border border-outline-variant">
                    <p class="text-xs text-on-surface-variant">Nilai Tertinggi</p>
                    <p id="summary-max" class="text-xl font-bold tabular-nums mt-0.5">-</p>
                </div>
                <div class="rounded-xl bg-surface-container p-3.5 border border-outline-variant">
                    <p class="text-xs text-on-surface-variant">Nilai Terendah</p>
                    <p id="summary-min" class="text-xl font-bold tabular-nums mt-0.5">-</p>
                </div>
                <div class="col-span-2 sm:col-span-2 lg:col-span-1 rounded-xl bg-surface-container p-3.5 border border-outline-variant">
                    <p class="text-xs text-on-surface-variant">Ketuntasan</p>
                    <p id="summary-pass" class="text-sm font-bold tabular-nums mt-1">-</p>
                </div>
            </div>

            {{-- Filter Chips, Subject Filter & Search --}}
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status nilai">
                    <button type="button" data-filter-chip="all" aria-pressed="true" class="m3-chip">Semua</button>
                    <button type="button" data-filter-chip="tuntas" aria-pressed="false" class="m3-chip">Tuntas</button>
                    <button type="button" data-filter-chip="remedial" aria-pressed="false" class="m3-chip">Remedial</button>
                </div>
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div>
                        <label for="rekap-subject-filter" class="sr-only">Filter mata pelajaran</label>
                        <select id="rekap-subject-filter" class="m3-input sm:w-56">
                            <option value="">Semua Mata Pelajaran</option>
                        </select>
                    </div>
                    <button type="button" id="download-filtered-excel-btn" hidden class="m3-btn m3-btn-tonal text-sm shrink-0">
                        Unduh Mapel Ini (.xlsx)
                    </button>
                    <div class="w-full sm:w-64">
                        <label for="rekap-search" class="sr-only">Cari nama siswa atau mata pelajaran</label>
                        <input id="rekap-search" type="search" placeholder="Cari nama atau mapel..." class="m3-input">
                    </div>
                </div>
            </div>

            {{-- Empty State (R-27) --}}
            <div id="rekap-empty" class="rounded-2xl bg-surface-low border border-outline-variant p-8 text-center space-y-2">
                <p class="font-semibold text-base text-on-surface">Belum ada data nilai siswa.</p>
                <p class="text-sm text-on-surface-variant">
                    Masukkan nama siswa serta jumlah benar dan salah di formulir kalkulator di atas, atau muat file .xlsx yang sudah ada.
                </p>
            </div>

            <div id="rekap-filtered-empty" hidden class="rounded-2xl bg-surface-low border border-outline-variant p-6 text-center text-sm text-on-surface-variant">
                Tidak ada baris yang sesuai dengan filter atau pencarian saat ini.
            </div>

            {{-- Desktop & Tablet Table (>= 640px) --}}
            <div id="rekap-table-wrapper" hidden class="hidden sm:block rounded-2xl bg-surface-lowest border border-outline-variant overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-surface-container text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                            <th class="px-3 py-3 border-b border-outline-variant text-center">No</th>
                            <th class="px-3 py-3 border-b border-outline-variant">Jenis</th>
                            <th class="px-3 py-3 border-b border-outline-variant">Mata Pelajaran</th>
                            <th class="px-3 py-3 border-b border-outline-variant">Nama Siswa</th>
                            <th class="px-3 py-3 border-b border-outline-variant text-right">Benar</th>
                            <th class="px-3 py-3 border-b border-outline-variant text-right">Salah</th>
                            <th class="px-3 py-3 border-b border-outline-variant text-right">Total</th>
                            <th class="px-3 py-3 border-b border-outline-variant text-right">Nilai Akhir</th>
                            <th class="px-3 py-3 border-b border-outline-variant">Status</th>
                            <th class="px-3 py-3 border-b border-outline-variant text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody id="rekap-tbody"></tbody>
                </table>
            </div>

            {{-- Mobile Stacked List (< 640px) --}}
            <div id="rekap-mobile-list" hidden class="sm:hidden rounded-2xl bg-surface-lowest border border-outline-variant px-4"></div>
        </section>
    </main>

    <footer class="border-t border-outline-variant bg-surface-low mt-8">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>NilaiSiswa: Kalkulator Penilaian PTS &amp; PAS Terintegrasi Excel (.xlsx)</span>
            <span>Pemrosesan nilai dan ekspor Excel berjalan langsung di browser Anda.</span>
        </div>
    </footer>

    <div id="global-snackbar"
         role="status"
         aria-live="polite"
         aria-atomic="true"
         hidden
         class="fixed bottom-5 right-4 sm:right-6 z-50 max-w-md px-4 py-3 rounded-xl bg-on-surface text-surface font-medium text-sm shadow-lg border border-outline-variant">
    </div>
</body>
</html>
