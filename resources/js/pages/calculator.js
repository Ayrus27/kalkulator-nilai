import {
    downloadSubjectExcel,
    groupEntriesBySubject,
    parseCalculatorExcel,
    suggestedSubjectFilename,
    writeWorkbookToHandle,
} from '../lib/excelService.js';
import {
    buildConversionTable,
    calculateFromScore,
    computeDecimalScore,
    computeStatistics,
    formulaPreviewText,
} from '../lib/scoreCalculator.js';

const STORAGE_KEY = 'nilaisiswa_calculator_state_v2';
const LEGACY_STORAGE_KEY = 'nilaisiswa_calculator_state_v1';
const PENDING_SYNC_KEY = 'nilaisiswa_pending_cloud_sync_v1';

export function initCalculatorPage(showSnackbar) {
    const form = document.getElementById('calculator-form');
    if (!form) {
        return;
    }

    let state = loadState();
    let editingId = null;
    let fileHandle = null;
    let linkedGroupKey = '';
    let subjectFilter = '';
    let searchQuery = '';
    let activeRefMax = Number(state.meta.max_score) === 55 ? 55 : 60;
    let metaDebounceTimer = null;

    const subjectInput = document.getElementById('calc-subject');
    const maxScoreInput = document.getElementById('calc-max-score');
    const activeMaxBadgeEl = document.getElementById('active-max-score-badge');
    const roundingSelect = document.getElementById('calc-rounding');
    const classNameInput = document.getElementById('calc-class-name');

    const orderNoInput = document.getElementById('calc-order-no');
    const studentNameInput = document.getElementById('calc-student-name');
    const rawScoreInput = document.getElementById('calc-raw-score');
    const rawHintEl = document.getElementById('calc-raw-hint');
    const formErrorEl = document.getElementById('calc-form-error');
    const formHeadingEl = document.getElementById('form-mode-heading');
    const submitBtn = document.getElementById('calc-submit-btn');
    const resetBtn = document.getElementById('calc-reset-btn');

    const previewBadgeEl = document.getElementById('preview-exam-badge');
    const previewScoreEl = document.getElementById('preview-score');
    const previewDecimalEl = document.getElementById('preview-decimal');
    const previewRatioEl = document.getElementById('preview-ratio');
    const previewFormulaEl = document.getElementById('preview-formula');

    const refTab60 = document.getElementById('ref-tab-60');
    const refTab55 = document.getElementById('ref-tab-55');
    const conversionFormulaEl = document.getElementById('conversion-ref-formula');
    const conversionRefTbody = document.getElementById('conversion-ref-tbody');

    const dbSyncBadgeEl = document.getElementById('db-sync-badge');
    const dbRefreshBtn = document.getElementById('db-refresh-btn');
    const dbErrorBannerEl = document.getElementById('db-error-banner');
    const dbErrorMsgEl = document.getElementById('db-error-msg');
    const dbRetryBtn = document.getElementById('db-retry-btn');

    const excelStatusEl = document.getElementById('excel-connection-status');
    const excelEmptyEl = document.getElementById('excel-empty-subjects');
    const excelSubjectListEl = document.getElementById('excel-subject-list');
    const connectBtn = document.getElementById('connect-excel-btn');
    const connectLabelEl = document.getElementById('connect-excel-label');
    const importBtn = document.getElementById('import-excel-btn');
    const importFileInput = document.getElementById('import-excel-file');

    const navCountEl = document.getElementById('nav-entry-count');
    const clearAllBtn = document.getElementById('clear-all-btn');
    const subjectFilterSelect = document.getElementById('rekap-subject-filter');
    const searchInput = document.getElementById('rekap-search');
    const emptyEl = document.getElementById('rekap-empty');
    const filteredEmptyEl = document.getElementById('rekap-filtered-empty');
    const tableWrapperEl = document.getElementById('rekap-table-wrapper');
    const tbodyEl = document.getElementById('rekap-tbody');
    const mobileListEl = document.getElementById('rekap-mobile-list');

    const summaryCountEl = document.getElementById('summary-count');
    const summaryAvgEl = document.getElementById('summary-avg');
    const summaryMaxEl = document.getElementById('summary-max');
    const summaryMinEl = document.getElementById('summary-min');

    function setDbStatus(mode, text, errorDetail = '') {
        if (dbSyncBadgeEl) {
            dbSyncBadgeEl.textContent = text;
            dbSyncBadgeEl.className = 'm3-badge ' + (
                mode === 'synced'
                    ? 'm3-badge-success'
                    : mode === 'syncing'
                        ? 'm3-badge-accent'
                        : 'm3-badge-neutral'
            );
        }
        if (dbErrorBannerEl) {
            dbErrorBannerEl.hidden = mode !== 'offline';
        }
        if (dbErrorMsgEl && errorDetail) {
            dbErrorMsgEl.textContent = errorDetail;
        }
    }

    function hasPendingSync() {
        try {
            return localStorage.getItem(PENDING_SYNC_KEY) === '1';
        } catch {
            return false;
        }
    }

    function setPendingSync(flag) {
        try {
            if (flag) {
                localStorage.setItem(PENDING_SYNC_KEY, '1');
            } else {
                localStorage.removeItem(PENDING_SYNC_KEY);
            }
        } catch {
            // Ignore storage block.
        }
    }

    async function cloudRequest(method, body = null) {
        const res = await fetch('/api/scores', {
            method,
            headers: {
                Accept: 'application/json',
                ...(body ? { 'Content-Type': 'application/json' } : {}),
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });

        const text = await res.text();
        let data = {};
        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            data = { message: text };
        }

        if (!res.ok) {
            throw new Error(data.message || `Gagal terhubung ke server (HTTP ${res.status}).`);
        }

        return data;
    }

    async function pushFullSync(silent = false) {
        setDbStatus('syncing', 'Menyimpan ke Firebase...');
        try {
            await cloudRequest('POST', {
                action: 'sync',
                meta: state.meta,
                entries: state.entries,
            });
            setPendingSync(false);
            setDbStatus('synced', 'Tersimpan di Firebase');
            if (!silent) {
                showSnackbar('Data berhasil disinkronkan ke Firebase Realtime Database.');
            }
        } catch (err) {
            setPendingSync(true);
            setDbStatus('offline', 'Mode Offline (Lokal)', `${err.message} Data aman di browser Anda.`);
        }
    }

    async function pushEntryUpsert(record) {
        setDbStatus('syncing', 'Menyimpan ke Firebase...');
        try {
            await cloudRequest('POST', {
                action: 'upsert',
                meta: state.meta,
                entry: record,
            });
            setPendingSync(false);
            setDbStatus('synced', 'Tersimpan di Firebase');
        } catch (err) {
            setPendingSync(true);
            setDbStatus('offline', 'Mode Offline (Lokal)', `${err.message} Data tersimpan lokal dan siap disinkronkan ulang.`);
        }
    }

    async function pushEntryDelete(entryId) {
        setDbStatus('syncing', 'Menghapus di Firebase...');
        try {
            await cloudRequest('POST', {
                action: 'delete',
                id: entryId,
            });
            setPendingSync(false);
            setDbStatus('synced', 'Tersimpan di Firebase');
        } catch (err) {
            setPendingSync(true);
            setDbStatus('offline', 'Mode Offline (Lokal)', `${err.message}`);
        }
    }

    function scheduleMetaSync() {
        clearTimeout(metaDebounceTimer);
        metaDebounceTimer = setTimeout(async () => {
            setDbStatus('syncing', 'Menyimpan ke Firebase...');
            try {
                await cloudRequest('POST', {
                    action: 'meta',
                    meta: state.meta,
                });
                setDbStatus('synced', 'Tersimpan di Firebase');
            } catch (err) {
                setPendingSync(true);
                setDbStatus('offline', 'Mode Offline (Lokal)', err.message);
            }
        }, 650);
    }

    async function hydrateFromCloud(manual = false) {
        setDbStatus('syncing', 'Menghubungkan Firebase...');
        try {
            if (hasPendingSync()) {
                await pushFullSync(!manual);

                return;
            }

            const remote = await cloudRequest('GET');
            const remoteEntries = Array.isArray(remote.entries) ? remote.entries : [];
            const remoteMeta = remote.meta || {};

            if (remoteEntries.length === 0 && state.entries.length > 0) {
                await pushFullSync(true);

                return;
            }

            const normalizedRemoteEntries = remoteEntries.map((item) => {
                const maxVal = Number(item.max_score || 0);
                const rawVal = Number(item.raw_score || 0);
                const decVal = item.decimal_score !== undefined && Number.isFinite(Number(item.decimal_score))
                    ? Number(item.decimal_score)
                    : (maxVal > 0 ? computeDecimalScore(rawVal, maxVal) : 0);

                return { ...item, decimal_score: decVal };
            });

            state = {
                meta: {
                    exam_type: remoteMeta.exam_type === 'PAS' ? 'PAS' : 'PTS',
                    subject: String(remoteMeta.subject ?? state.meta.subject ?? ''),
                    max_score: Number(remoteMeta.max_score) > 0 ? Number(remoteMeta.max_score) : state.meta.max_score,
                    rounding_mode: String(remoteMeta.rounding_mode || state.meta.rounding_mode || 'FLOOR').toUpperCase(),
                    class_name: String(remoteMeta.class_name ?? state.meta.class_name ?? ''),
                },
                entries: normalizedRemoteEntries,
            };

            persistState();
            syncMetaInputsFromState();
            if (!editingId && orderNoInput) {
                orderNoInput.value = String(nextOrderNo());
            }
            updateLiveCalculatorPreview();
            renderAll();
            setPendingSync(false);
            setDbStatus('synced', 'Tersimpan di Firebase');

            if (manual) {
                showSnackbar(`Data diperbarui dari Firebase (${remoteEntries.length} siswa).`);
            }
        } catch (err) {
            setDbStatus('offline', 'Mode Offline (Lokal)', `${err.message} Menggunakan data lokal browser.`);
            if (manual) {
                showSnackbar(err.message, 'error');
            }
        }
    }

    function loadState() {
        const defaults = {
            meta: {
                exam_type: 'PTS',
                subject: '',
                max_score: 60,
                rounding_mode: 'FLOOR',
                class_name: '',
            },
            entries: [],
        };

        try {
            let raw = localStorage.getItem(STORAGE_KEY);
            let fromLegacy = false;
            if (!raw) {
                raw = localStorage.getItem(LEGACY_STORAGE_KEY);
                fromLegacy = Boolean(raw);
            }
            if (!raw) {
                return defaults;
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') {
                return defaults;
            }

            const rawMeta = parsed.meta || {};
            const migratedMeta = {
                exam_type: rawMeta.exam_type === 'PAS' ? 'PAS' : 'PTS',
                subject: String(rawMeta.subject || ''),
                max_score: Number(rawMeta.max_score || rawMeta.total_questions) > 0
                    ? Number(rawMeta.max_score || rawMeta.total_questions)
                    : 60,
                rounding_mode: String(rawMeta.rounding_mode || 'FLOOR').toUpperCase(),
                class_name: String(rawMeta.class_name || ''),
            };

            const migratedEntries = Array.isArray(parsed.entries)
                ? parsed.entries
                    .map((item) => {
                        const rawScore = item.raw_score ?? item.correct;
                        const maxScore = item.max_score ?? item.total_questions ?? migratedMeta.max_score;
                        const calc = calculateFromScore({
                            rawInput: rawScore,
                            maxScore,
                            roundingMode: migratedMeta.rounding_mode,
                        });
                        if (!calc.valid) {
                            return null;
                        }

                        return {
                            id: String(item.id || `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
                            order_no: Number(item.order_no) || 1,
                            exam_type: item.exam_type === 'PAS' ? 'PAS' : 'PTS',
                            subject: String(item.subject || migratedMeta.subject || '-'),
                            student_name: String(item.student_name || ''),
                            raw_score: calc.raw_score,
                            max_score: calc.max_score,
                            final_score: calc.final_score,
                            decimal_score: calc.decimal_score,
                        };
                    })
                    .filter(Boolean)
                : [];

            if (fromLegacy) {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({ meta: migratedMeta, entries: migratedEntries }));
            }

            return {
                meta: migratedMeta,
                entries: migratedEntries,
            };
        } catch {
            return defaults;
        }
    }

    function persistState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Ignore storage restrictions cleanly.
        }
    }

    function activeGroupKey() {
        const examType = state.meta.exam_type === 'PAS' ? 'PAS' : 'PTS';
        const subj = String(subjectInput?.value ?? state.meta.subject ?? '').trim() || 'Umum';

        return `${examType}::${subj.toLowerCase()}`;
    }

    function entryGroupKey(entry) {
        const examType = String(entry.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS';
        const subj = String(entry.subject || '').trim() || 'Umum';

        return `${examType}::${subj.toLowerCase()}`;
    }

    async function syncConnectedExcel(reason = 'updated') {
        if (!fileHandle || !linkedGroupKey) {
            return;
        }

        const groups = groupEntriesBySubject(state.entries, state.meta);
        const targetGroup = groups.find((g) => g.key === linkedGroupKey) || {
            exam_type: state.meta.exam_type,
            subject: state.meta.subject || 'Umum',
            entries: [],
        };

        try {
            await writeWorkbookToHandle(fileHandle, targetGroup, state.meta);
            if (excelStatusEl) {
                excelStatusEl.textContent = `Terhubung ke "${fileHandle.name}" (${targetGroup.exam_type} - ${targetGroup.subject}, tersinkron otomatis).`;
            }
            if (reason === 'connected') {
                showSnackbar(`Terhubung ke file Excel "${fileHandle.name}".`);
            }
        } catch (err) {
            if (excelStatusEl) {
                excelStatusEl.textContent = `Gagal menulis otomatis ke "${fileHandle.name}": ${err.message}.`;
            }
            showSnackbar('Sinkronisasi otomatis ke file Excel gagal.', 'error');
        }
    }

    function nextOrderNo() {
        const activeType = state.meta.exam_type || 'PTS';
        const activeSubj = String(subjectInput?.value ?? state.meta.subject ?? '').trim().toLowerCase();
        const matching = activeSubj
            ? state.entries.filter((item) => {
                const itemType = String(item.exam_type || 'PTS').toUpperCase();
                const itemSubj = String(item.subject || '').trim().toLowerCase();

                return itemType === activeType && itemSubj === activeSubj;
            })
            : state.entries;

        if (matching.length === 0) {
            return 1;
        }
        const maxOrder = matching.reduce((max, item) => Math.max(max, Number(item.order_no) || 0), 0);

        return maxOrder + 1;
    }

    function updateMaxScoreBadge(maxVal) {
        if (!activeMaxBadgeEl) {
            return;
        }
        const num = Number(maxVal);
        if (!Number.isFinite(num) || num <= 0) {
            activeMaxBadgeEl.textContent = 'Aktif: -';

            return;
        }
        activeMaxBadgeEl.textContent = (num === 60 || num === 55) ? `Aktif: ${num}` : `Kustom: ${num}`;
    }

    function syncMetaInputsFromState() {
        document.querySelectorAll('[data-exam-type]').forEach((btn) => {
            const active = btn.getAttribute('data-exam-type') === state.meta.exam_type;
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (previewBadgeEl) {
            previewBadgeEl.textContent = state.meta.exam_type || 'PTS';
        }
        if (subjectInput) {
            subjectInput.value = state.meta.subject || '';
        }
        const activeMax = Number(state.meta.max_score ?? 60);
        if (maxScoreInput) {
            maxScoreInput.value = String(activeMax);
        }
        updateMaxScoreBadge(activeMax);
        document.querySelectorAll('[data-max-preset]').forEach((chip) => {
            const active = Number(chip.getAttribute('data-max-preset')) === activeMax;
            chip.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (activeMax === 55 || activeMax === 60) {
            activeRefMax = activeMax;
        }
        if (roundingSelect) {
            roundingSelect.value = state.meta.rounding_mode || 'FLOOR';
        }
        if (classNameInput) {
            classNameInput.value = state.meta.class_name || '';
        }
        renderConversionReferenceTable();
    }

    function updateLiveCalculatorPreview() {
        const rawVal = rawScoreInput?.value ?? '';
        const maxVal = maxScoreInput?.value ?? state.meta.max_score;
        const mode = state.meta.rounding_mode;

        if (previewBadgeEl) {
            previewBadgeEl.textContent = state.meta.exam_type || 'PTS';
        }
        if (previewFormulaEl) {
            previewFormulaEl.textContent = `Rumus aktif: ${formulaPreviewText(mode, 'Skor Mentah', 'Skor Maks')}`;
        }

        if (String(rawVal).trim() === '') {
            if (previewScoreEl) {
                previewScoreEl.textContent = '-';
            }
            if (previewDecimalEl) {
                previewDecimalEl.textContent = 'Desimal asli: -';
            }
            if (previewRatioEl) {
                previewRatioEl.textContent = maxVal ? `- / ${maxVal}` : '-';
            }
            if (rawHintEl) {
                rawHintEl.textContent = 'Isi skor mentah langsung atau gunakan tanda + untuk menjumlahkan skor bagian.';
                rawHintEl.className = 'text-xs text-on-surface-variant mt-1.5 tabular-nums';
            }

            return;
        }

        const result = calculateFromScore({
            rawInput: rawVal,
            maxScore: maxVal,
            roundingMode: mode,
        });

        if (!result.valid) {
            if (previewScoreEl) {
                previewScoreEl.textContent = '-';
            }
            if (previewDecimalEl) {
                previewDecimalEl.textContent = 'Desimal asli: -';
            }
            if (previewRatioEl) {
                previewRatioEl.textContent = maxVal ? `- / ${maxVal}` : '-';
            }
            if (rawHintEl) {
                rawHintEl.textContent = result.error;
                rawHintEl.className = 'text-xs text-error font-semibold mt-1.5 tabular-nums';
            }

            return;
        }

        if (previewScoreEl) {
            previewScoreEl.textContent = String(result.final_score);
        }
        if (previewDecimalEl) {
            previewDecimalEl.textContent = `Desimal asli: ${result.decimal_score.toFixed(2)}`;
        }
        if (previewRatioEl) {
            previewRatioEl.textContent = `${result.raw_score} / ${result.max_score}`;
        }
        if (previewFormulaEl) {
            previewFormulaEl.textContent = `Rumus aktif: ${formulaPreviewText(mode, String(result.raw_score), String(result.max_score))} = ${result.final_score}`;
        }
        if (rawHintEl) {
            rawHintEl.textContent = result.isExpression
                ? `Hasil penjumlahan: ${result.terms.join(' + ')} = ${result.raw_score} (dari maksimal ${result.max_score})`
                : `Skor mentah: ${result.raw_score} dari maksimal ${result.max_score}`;
            rawHintEl.className = 'text-xs text-primary font-semibold mt-1.5 tabular-nums';
        }
    }

    function renderConversionReferenceTable() {
        if (refTab60) {
            refTab60.setAttribute('aria-pressed', activeRefMax === 60 ? 'true' : 'false');
        }
        if (refTab55) {
            refTab55.setAttribute('aria-pressed', activeRefMax === 55 ? 'true' : 'false');
        }
        if (conversionFormulaEl) {
            conversionFormulaEl.textContent = `Skala ${activeRefMax} | Rumus: ${formulaPreviewText(state.meta.rounding_mode, 'Skor Mentah', String(activeRefMax))}`;
        }
        if (!conversionRefTbody) {
            return;
        }

        const rows = buildConversionTable(activeRefMax, state.meta.rounding_mode);
        conversionRefTbody.innerHTML = rows.map((item) => `
            <tr class="border-b border-outline-variant hover:bg-surface-low transition-colors">
                <td class="px-3 py-2 text-right tabular-nums font-medium text-on-surface">${item.raw_score}</td>
                <td class="px-3 py-2 text-right tabular-nums text-on-surface-variant">${item.max_score}</td>
                <td class="px-3 py-2 text-right tabular-nums text-on-surface-variant">${item.decimal_score.toFixed(2)}</td>
                <td class="px-3 py-2 text-right tabular-nums font-bold text-primary">${item.final_score}</td>
                <td class="px-3 py-2 text-right">
                    <button type="button" data-pick-raw-score="${item.raw_score}" class="m3-btn m3-btn-text text-xs min-h-[44px]">
                        Gunakan
                    </button>
                </td>
            </tr>
        `).join('');

        conversionRefTbody.querySelectorAll('[data-pick-raw-score]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const rawPicked = Number(btn.getAttribute('data-pick-raw-score'));
                if (Number(state.meta.max_score) !== activeRefMax) {
                    state.meta.max_score = activeRefMax;
                    syncMetaInputsFromState();
                    persistState();
                    scheduleMetaSync();
                }
                if (rawScoreInput) {
                    rawScoreInput.value = String(rawPicked);
                    rawScoreInput.focus();
                }
                updateLiveCalculatorPreview();
                showSnackbar(`Skor mentah ${rawPicked}/${activeRefMax} diisi ke kalkulator.`);
            });
        });
    }

    function recalculateStoredEntries() {
        const mode = state.meta.rounding_mode;

        state.entries = state.entries.map((entry) => {
            const recalc = calculateFromScore({
                rawInput: entry.raw_score,
                maxScore: entry.max_score,
                roundingMode: mode,
            });
            if (!recalc.valid) {
                return entry;
            }

            return {
                ...entry,
                final_score: recalc.final_score,
                decimal_score: recalc.decimal_score,
            };
        });
    }

    function filteredEntries() {
        const sorted = [...state.entries].sort((a, b) => {
            const subjCmp = String(a.subject || '').localeCompare(String(b.subject || ''), 'id');
            if (subjCmp !== 0) {
                return subjCmp;
            }
            const typeCmp = String(a.exam_type || '').localeCompare(String(b.exam_type || ''));
            if (typeCmp !== 0) {
                return typeCmp;
            }

            return Number(a.order_no) - Number(b.order_no);
        });
        const q = searchQuery.trim().toLowerCase();

        return sorted.filter((entry) => {
            if (subjectFilter !== '' && entryGroupKey(entry) !== subjectFilter) {
                return false;
            }
            if (q !== '') {
                const hay = `${entry.student_name} ${entry.subject} ${entry.exam_type}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }

    function syncSubjectFilterOptions(groups) {
        if (!subjectFilterSelect) {
            return;
        }
        const previous = subjectFilter;
        const stillExists = groups.some((g) => g.key === previous);
        if (previous !== '' && !stillExists) {
            subjectFilter = '';
        }

        subjectFilterSelect.innerHTML = '<option value="">Semua Mata Pelajaran</option>'
            + groups.map((g) => (
                `<option value="${escapeHtml(g.key)}">${escapeHtml(g.exam_type)} - ${escapeHtml(g.subject)} (${g.entries.length})</option>`
            )).join('');
        subjectFilterSelect.value = subjectFilter;
    }

    function renderPerSubjectDownloads(groups) {
        if (!excelEmptyEl || !excelSubjectListEl) {
            return;
        }

        if (groups.length === 0) {
            excelEmptyEl.hidden = false;
            excelSubjectListEl.hidden = true;
            excelSubjectListEl.innerHTML = '';

            return;
        }

        excelEmptyEl.hidden = true;
        excelSubjectListEl.hidden = false;
        excelSubjectListEl.innerHTML = groups.map((group) => {
            const stats = computeStatistics(group.entries);

            return `
                <div class="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-on-surface truncate">${escapeHtml(group.exam_type)} - ${escapeHtml(group.subject)}</p>
                        <p class="text-xs text-on-surface-variant tabular-nums">
                            ${stats.count} siswa | Rata-rata ${stats.average ?? '-'}
                        </p>
                    </div>
                    <button type="button" data-download-group="${escapeHtml(group.key)}" class="m3-btn m3-btn-filled text-xs shrink-0">
                        Download .xlsx
                    </button>
                </div>
            `;
        }).join('');

        excelSubjectListEl.querySelectorAll('[data-download-group]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const key = btn.getAttribute('data-download-group');
                const targetGroup = groups.find((g) => g.key === key);
                if (!targetGroup) {
                    return;
                }
                try {
                    btn.disabled = true;
                    await downloadSubjectExcel(targetGroup, state.meta);
                    showSnackbar(`File Excel "${suggestedSubjectFilename(targetGroup.exam_type, targetGroup.subject)}" berhasil diunduh.`);
                } catch (err) {
                    showSnackbar(err.message, 'error');
                } finally {
                    btn.disabled = false;
                }
            });
        });
    }

    function renderAll() {
        const totalEntries = state.entries.length;
        const groups = groupEntriesBySubject(state.entries, state.meta);
        syncSubjectFilterOptions(groups);
        renderPerSubjectDownloads(groups);

        const scopeEntries = subjectFilter !== ''
            ? state.entries.filter((entry) => entryGroupKey(entry) === subjectFilter)
            : state.entries;
        const stats = computeStatistics(scopeEntries);

        if (navCountEl) {
            navCountEl.textContent = String(totalEntries);
        }
        if (clearAllBtn) {
            clearAllBtn.hidden = totalEntries === 0;
        }

        if (summaryCountEl) {
            summaryCountEl.textContent = String(stats.count);
        }
        if (summaryAvgEl) {
            summaryAvgEl.textContent = stats.average !== null ? String(stats.average) : '-';
        }
        if (summaryMaxEl) {
            summaryMaxEl.textContent = stats.highest !== null ? String(stats.highest) : '-';
        }
        if (summaryMinEl) {
            summaryMinEl.textContent = stats.lowest !== null ? String(stats.lowest) : '-';
        }

        if (emptyEl) {
            emptyEl.hidden = totalEntries > 0;
        }

        const visible = filteredEntries();
        if (filteredEmptyEl) {
            filteredEmptyEl.hidden = totalEntries === 0 || visible.length > 0;
        }
        if (tableWrapperEl) {
            tableWrapperEl.hidden = visible.length === 0;
        }
        if (mobileListEl) {
            mobileListEl.hidden = visible.length === 0;
        }

        if (tbodyEl) {
            tbodyEl.innerHTML = visible.map((entry) => {
                const dec = entry.decimal_score !== undefined && Number.isFinite(Number(entry.decimal_score))
                    ? Number(entry.decimal_score)
                    : computeDecimalScore(entry.raw_score, entry.max_score);

                return `
                    <tr class="border-b border-outline-variant hover:bg-surface-low transition-colors">
                        <td class="px-3 py-2.5 text-center tabular-nums text-sm text-on-surface-variant">${entry.order_no}</td>
                        <td class="px-3 py-2.5"><span class="m3-badge m3-badge-neutral">${escapeHtml(entry.exam_type)}</span></td>
                        <td class="px-3 py-2.5 text-sm text-on-surface-variant">${escapeHtml(entry.subject || '-')}</td>
                        <td class="px-3 py-2.5 font-semibold text-on-surface">${escapeHtml(entry.student_name)}</td>
                        <td class="px-3 py-2.5 text-right tabular-nums text-sm">${entry.raw_score}</td>
                        <td class="px-3 py-2.5 text-right tabular-nums text-sm text-on-surface-variant">${entry.max_score}</td>
                        <td class="px-3 py-2.5 text-right tabular-nums">
                            <span class="text-base font-bold text-primary block">${entry.final_score}</span>
                            ${dec !== null ? `<span class="text-[11px] text-on-surface-variant block">Desimal: ${dec.toFixed(2)}</span>` : ''}
                        </td>
                        <td class="px-3 py-2.5 text-right whitespace-nowrap">
                            <button type="button" data-edit-entry="${entry.id}" class="m3-btn m3-btn-text text-xs">Edit</button>
                            <button type="button" data-delete-entry="${entry.id}" class="m3-btn m3-btn-text text-xs text-error">Hapus</button>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        if (mobileListEl) {
            mobileListEl.innerHTML = visible.map((entry) => {
                const dec = entry.decimal_score !== undefined && Number.isFinite(Number(entry.decimal_score))
                    ? Number(entry.decimal_score)
                    : computeDecimalScore(entry.raw_score, entry.max_score);

                return `
                    <div class="py-4 border-b border-outline-variant space-y-2.5">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <p class="text-xs text-on-surface-variant tabular-nums">
                                    No. ${entry.order_no} / ${escapeHtml(entry.exam_type)} / ${escapeHtml(entry.subject || '-')}
                                </p>
                                <p class="font-semibold text-base text-on-surface">${escapeHtml(entry.student_name)}</p>
                            </div>
                            <div class="text-right">
                                <span class="font-serif text-2xl font-bold tabular-nums text-primary block">${entry.final_score}</span>
                                ${dec !== null ? `<span class="text-xs text-on-surface-variant tabular-nums">Desimal ${dec.toFixed(2)}</span>` : ''}
                            </div>
                        </div>
                        <div class="flex items-center justify-between gap-2 text-sm tabular-nums text-on-surface-variant">
                            <span>Skor: <strong class="text-on-surface">${entry.raw_score}</strong> / ${entry.max_score}</span>
                            <div class="flex gap-1">
                                <button type="button" data-edit-entry="${entry.id}" class="m3-btn m3-btn-outlined text-xs">Edit</button>
                                <button type="button" data-delete-entry="${entry.id}" class="m3-btn m3-btn-text text-xs text-error">Hapus</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        document.querySelectorAll('[data-edit-entry]').forEach((btn) => {
            btn.addEventListener('click', () => startEditEntry(btn.getAttribute('data-edit-entry')));
        });
        document.querySelectorAll('[data-delete-entry]').forEach((btn) => {
            btn.addEventListener('click', () => deleteEntry(btn.getAttribute('data-delete-entry')));
        });
    }

    function startEditEntry(entryId) {
        const entry = state.entries.find((item) => item.id === entryId);
        if (!entry) {
            return;
        }
        editingId = entry.id;
        state.meta.exam_type = entry.exam_type;
        if (entry.subject && entry.subject !== '-') {
            state.meta.subject = entry.subject;
        }
        state.meta.max_score = entry.max_score;
        syncMetaInputsFromState();

        if (orderNoInput) {
            orderNoInput.value = String(entry.order_no);
        }
        if (studentNameInput) {
            studentNameInput.value = entry.student_name;
        }
        if (rawScoreInput) {
            rawScoreInput.value = String(entry.raw_score);
        }
        if (formHeadingEl) {
            formHeadingEl.textContent = `Edit Data: ${entry.student_name}`;
        }
        if (submitBtn) {
            submitBtn.textContent = 'Simpan Perubahan';
        }
        if (resetBtn) {
            resetBtn.textContent = 'Batal Edit';
        }
        if (formErrorEl) {
            formErrorEl.hidden = true;
        }

        updateLiveCalculatorPreview();
        studentNameInput?.focus();
    }

    function resetEntryForm() {
        editingId = null;
        if (orderNoInput) {
            orderNoInput.value = String(nextOrderNo());
        }
        if (studentNameInput) {
            studentNameInput.value = '';
        }
        if (rawScoreInput) {
            rawScoreInput.value = '';
        }
        if (formHeadingEl) {
            formHeadingEl.textContent = 'Input Skor Siswa';
        }
        if (submitBtn) {
            submitBtn.textContent = '+ Tambah ke Daftar Excel';
        }
        if (resetBtn) {
            resetBtn.textContent = 'Reset';
        }
        if (formErrorEl) {
            formErrorEl.hidden = true;
        }
        updateLiveCalculatorPreview();
    }

    async function deleteEntry(entryId) {
        state.entries = state.entries.filter((item) => item.id !== entryId);
        if (editingId === entryId) {
            resetEntryForm();
        }
        persistState();
        renderAll();
        await Promise.all([
            pushEntryDelete(entryId),
            syncConnectedExcel('deleted'),
        ]);
        showSnackbar('Baris nilai siswa dihapus.');
    }

    // Exam Config Controls
    document.querySelectorAll('[data-exam-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
            state.meta.exam_type = btn.getAttribute('data-exam-type') || 'PTS';
            syncMetaInputsFromState();
            if (!editingId && orderNoInput) {
                orderNoInput.value = String(nextOrderNo());
            }
            persistState();
            updateLiveCalculatorPreview();
            scheduleMetaSync();
        });
    });

    if (subjectInput) {
        subjectInput.addEventListener('input', () => {
            state.meta.subject = subjectInput.value;
            if (!editingId && orderNoInput) {
                orderNoInput.value = String(nextOrderNo());
            }
            persistState();
            scheduleMetaSync();
        });
    }

    document.querySelectorAll('[data-max-preset]').forEach((chip) => {
        chip.addEventListener('click', () => {
            const val = Number(chip.getAttribute('data-max-preset') || 60);
            state.meta.max_score = val;
            if (maxScoreInput) {
                maxScoreInput.value = String(val);
            }
            syncMetaInputsFromState();
            persistState();
            updateLiveCalculatorPreview();
            scheduleMetaSync();
        });
    });

    if (maxScoreInput) {
        maxScoreInput.addEventListener('input', () => {
            const num = Number(maxScoreInput.value);
            if (Number.isFinite(num) && num > 0) {
                state.meta.max_score = num;
            }
            updateMaxScoreBadge(num);
            document.querySelectorAll('[data-max-preset]').forEach((chip) => {
                const active = Number(chip.getAttribute('data-max-preset')) === Number(maxScoreInput.value);
                chip.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            persistState();
            updateLiveCalculatorPreview();
            scheduleMetaSync();
        });
    }

    if (refTab60) {
        refTab60.addEventListener('click', () => {
            activeRefMax = 60;
            renderConversionReferenceTable();
        });
    }
    if (refTab55) {
        refTab55.addEventListener('click', () => {
            activeRefMax = 55;
            renderConversionReferenceTable();
        });
    }

    if (roundingSelect) {
        roundingSelect.addEventListener('change', async () => {
            state.meta.rounding_mode = roundingSelect.value;
            recalculateStoredEntries();
            persistState();
            updateLiveCalculatorPreview();
            renderConversionReferenceTable();
            renderAll();
            await Promise.all([
                pushFullSync(true),
                syncConnectedExcel('recalculated'),
            ]);
        });
    }

    if (classNameInput) {
        classNameInput.addEventListener('input', () => {
            state.meta.class_name = classNameInput.value;
            persistState();
            scheduleMetaSync();
        });
    }

    if (rawScoreInput) {
        rawScoreInput.addEventListener('input', updateLiveCalculatorPreview);
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (formErrorEl) {
            formErrorEl.hidden = true;
            formErrorEl.textContent = '';
        }

        const subject = (subjectInput?.value || '').trim();
        const orderNo = Number(orderNoInput?.value || 1);
        const studentName = (studentNameInput?.value || '').trim();
        const maxScoreVal = maxScoreInput?.value || state.meta.max_score;

        if (!subject) {
            showFormError('Masukkan nama mata pelajaran terlebih dahulu.');
            subjectInput?.focus();

            return;
        }
        if (!Number.isInteger(orderNo) || orderNo < 1) {
            showFormError('No Urut harus berupa angka minimal 1.');
            orderNoInput?.focus();

            return;
        }
        if (!studentName) {
            showFormError('Nama siswa wajib diisi.');
            studentNameInput?.focus();

            return;
        }

        const calc = calculateFromScore({
            rawInput: rawScoreInput?.value,
            maxScore: maxScoreVal,
            roundingMode: state.meta.rounding_mode,
        });

        if (!calc.valid) {
            showFormError(calc.error);
            rawScoreInput?.focus();

            return;
        }

        const record = {
            id: editingId || `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            order_no: orderNo,
            exam_type: state.meta.exam_type,
            subject,
            student_name: studentName,
            raw_score: calc.raw_score,
            max_score: calc.max_score,
            final_score: calc.final_score,
            decimal_score: calc.decimal_score,
            updated_at: new Date().toISOString(),
        };

        if (editingId) {
            state.entries = state.entries.map((item) => (item.id === editingId ? record : item));
            showSnackbar(`Data "${studentName}" diperbarui (Nilai ${calc.final_score}).`);
        } else {
            state.entries.push(record);
            showSnackbar(`"${studentName}" ditambahkan (${calc.raw_score}/${calc.max_score} -> Nilai ${calc.final_score}).`);
        }

        persistState();
        renderAll();
        resetEntryForm();
        studentNameInput?.focus();

        await Promise.all([
            pushEntryUpsert(record),
            syncConnectedExcel('saved'),
        ]);
    });

    function showFormError(message) {
        if (!formErrorEl) {
            return;
        }
        formErrorEl.textContent = message;
        formErrorEl.hidden = false;
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            resetEntryForm();
            studentNameInput?.focus();
        });
    }

    // Excel File System Access API connection (scoped to active subject)
    if (connectBtn) {
        if (typeof window.showSaveFilePicker !== 'function') {
            connectBtn.disabled = true;
            if (connectLabelEl) {
                connectLabelEl.textContent = 'Hubungkan Otomatis (Butuh Chrome/Edge Desktop)';
            }
        }

        connectBtn.addEventListener('click', async () => {
            if (typeof window.showSaveFilePicker !== 'function') {
                showSnackbar('Browser Anda tidak mendukung akses file langsung; gunakan tombol Download .xlsx per mata pelajaran.', 'error');

                return;
            }
            const subj = (subjectInput?.value || state.meta.subject || '').trim() || 'Umum';
            try {
                fileHandle = await window.showSaveFilePicker({
                    suggestedName: suggestedSubjectFilename(state.meta.exam_type, subj),
                    types: [
                        {
                            description: 'Microsoft Excel Workbook (.xlsx)',
                            accept: {
                                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
                            },
                        },
                    ],
                });
                linkedGroupKey = activeGroupKey();
                if (connectLabelEl) {
                    connectLabelEl.textContent = `Terhubung: ${fileHandle.name}`;
                }
                await syncConnectedExcel('connected');
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    return;
                }
                showSnackbar(err?.message || 'Gagal menghubungkan file Excel.', 'error');
            }
        });
    }

    if (importBtn && importFileInput) {
        importBtn.addEventListener('click', () => importFileInput.click());
        importFileInput.addEventListener('change', async () => {
            const file = importFileInput.files?.[0];
            if (!file) {
                return;
            }
            try {
                const parsed = await parseCalculatorExcel(file, state.meta);
                if (parsed.entries.length === 0) {
                    showSnackbar('Tidak ada baris nilai valid di file Excel tersebut.', 'error');

                    return;
                }

                const first = parsed.entries[0];
                state.meta.exam_type = first.exam_type;
                if (first.subject && first.subject !== '-') {
                    state.meta.subject = first.subject;
                }
                state.meta.max_score = first.max_score;
                state.entries = parsed.entries;
                syncMetaInputsFromState();
                persistState();
                resetEntryForm();
                renderAll();
                await Promise.all([
                    pushFullSync(true),
                    syncConnectedExcel('imported'),
                ]);
                showSnackbar(`Berhasil memuat ${parsed.entries.length} data siswa dari Excel.`);
            } catch (err) {
                showSnackbar(err.message, 'error');
            } finally {
                importFileInput.value = '';
            }
        });
    }

    if (subjectFilterSelect) {
        subjectFilterSelect.addEventListener('change', () => {
            subjectFilter = subjectFilterSelect.value;
            renderAll();
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            searchQuery = searchInput.value;
            renderAll();
        });
    }

    if (clearAllBtn) {
        clearAllBtn.addEventListener('click', async () => {
            if (!window.confirm('Kosongkan seluruh daftar nilai siswa yang tersimpan?')) {
                return;
            }
            state.entries = [];
            persistState();
            resetEntryForm();
            renderAll();
            await Promise.all([
                pushFullSync(true),
                syncConnectedExcel('cleared'),
            ]);
            showSnackbar('Daftar nilai dikosongkan.');
        });
    }

    if (dbRefreshBtn) {
        dbRefreshBtn.addEventListener('click', () => hydrateFromCloud(true));
    }
    if (dbRetryBtn) {
        dbRetryBtn.addEventListener('click', () => hydrateFromCloud(true));
    }

    syncMetaInputsFromState();
    if (orderNoInput) {
        orderNoInput.value = String(nextOrderNo());
    }
    updateLiveCalculatorPreview();
    renderAll();
    hydrateFromCloud(false);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
