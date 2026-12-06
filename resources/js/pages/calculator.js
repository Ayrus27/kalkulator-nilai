import {
    downloadCalculatorExcel,
    groupEntriesBySubject,
    parseCalculatorExcel,
    suggestedExcelFilename,
    writeWorkbookToHandle,
} from '../lib/excelService.js';
import {
    calculateFromCorrectWrong,
    computeStatistics,
    formulaPreviewText,
} from '../lib/scoreCalculator.js';

const STORAGE_KEY = 'nilaisiswa_calculator_state_v1';

export function initCalculatorPage(showSnackbar) {
    const form = document.getElementById('calculator-form');
    if (!form) {
        return;
    }

    let state = loadState();
    let editingId = null;
    let fileHandle = null;
    let filterMode = 'all';
    let subjectFilter = '';
    let searchQuery = '';

    const subjectInput = document.getElementById('calc-subject');
    const totalQuestionsInput = document.getElementById('calc-total-questions');
    const roundingSelect = document.getElementById('calc-rounding');
    const kkmInput = document.getElementById('calc-kkm');
    const classNameInput = document.getElementById('calc-class-name');

    const orderNoInput = document.getElementById('calc-order-no');
    const studentNameInput = document.getElementById('calc-student-name');
    const correctInput = document.getElementById('calc-correct');
    const wrongInput = document.getElementById('calc-wrong');
    const formErrorEl = document.getElementById('calc-form-error');
    const formHeadingEl = document.getElementById('form-mode-heading');
    const submitBtn = document.getElementById('calc-submit-btn');
    const resetBtn = document.getElementById('calc-reset-btn');

    const previewScoreEl = document.getElementById('preview-score');
    const previewTotalEl = document.getElementById('preview-total');
    const previewStatusEl = document.getElementById('preview-status');
    const previewFormulaEl = document.getElementById('preview-formula');

    const connectBtn = document.getElementById('connect-excel-btn');
    const connectLabelEl = document.getElementById('connect-excel-label');
    const excelStatusEl = document.getElementById('excel-connection-status');
    const excelSheetsNoteEl = document.getElementById('excel-sheets-note');
    const downloadBtn = document.getElementById('download-excel-btn');
    const downloadFilteredBtn = document.getElementById('download-filtered-excel-btn');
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
    const summaryPassEl = document.getElementById('summary-pass');

    function loadState() {
        const defaults = {
            meta: {
                exam_type: 'PTS',
                subject: '',
                total_questions: '',
                rounding_mode: 'FLOOR',
                kkm: 75,
                class_name: '',
            },
            entries: [],
        };

        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return defaults;
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') {
                return defaults;
            }

            return {
                meta: { ...defaults.meta, ...(parsed.meta || {}) },
                entries: Array.isArray(parsed.entries) ? parsed.entries : [],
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

    async function syncConnectedExcel(reason = 'updated') {
        if (!fileHandle) {
            return;
        }

        try {
            await writeWorkbookToHandle(fileHandle, state.entries, state.meta);
            if (excelStatusEl) {
                excelStatusEl.textContent = `Terhubung ke "${fileHandle.name}" (tersinkron otomatis).`;
            }
            if (reason === 'connected') {
                showSnackbar(`Terhubung ke file Excel "${fileHandle.name}".`);
            }
        } catch (err) {
            if (excelStatusEl) {
                excelStatusEl.textContent = `Gagal menulis otomatis ke "${fileHandle.name}": ${err.message}. Gunakan Download Excel sebagai cadangan.`;
            }
            showSnackbar('Sinkronisasi otomatis ke file Excel gagal.', 'error');
        }
    }

    function entryGroupKey(entry) {
        const examType = String(entry.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS';
        const subj = String(entry.subject || '').trim() || 'Umum';

        return `${examType}::${subj.toLowerCase()}`;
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

    function syncMetaInputsFromState() {
        document.querySelectorAll('[data-exam-type]').forEach((btn) => {
            const active = btn.getAttribute('data-exam-type') === state.meta.exam_type;
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (subjectInput) {
            subjectInput.value = state.meta.subject || '';
        }
        if (totalQuestionsInput) {
            totalQuestionsInput.value = state.meta.total_questions || '';
        }
        document.querySelectorAll('[data-total-preset]').forEach((chip) => {
            const active = (chip.getAttribute('data-total-preset') || '') === String(state.meta.total_questions || '');
            chip.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (roundingSelect) {
            roundingSelect.value = state.meta.rounding_mode || 'FLOOR';
        }
        if (kkmInput) {
            kkmInput.value = String(state.meta.kkm ?? 75);
        }
        if (classNameInput) {
            classNameInput.value = state.meta.class_name || '';
        }
    }

    function updateLiveCalculatorPreview() {
        const cVal = correctInput?.value ?? '';
        const wVal = wrongInput?.value ?? '';
        const totalSetting = totalQuestionsInput?.value ?? '';
        const mode = state.meta.rounding_mode;
        const kkm = Number(state.meta.kkm ?? 75);

        if (previewFormulaEl) {
            previewFormulaEl.textContent = `Rumus aktif: ${formulaPreviewText(mode, 'Benar', 'Total Soal')}`;
        }

        if (String(cVal).trim() === '' && String(wVal).trim() === '') {
            if (previewScoreEl) {
                previewScoreEl.textContent = '-';
            }
            if (previewTotalEl) {
                previewTotalEl.textContent = totalSetting ? String(totalSetting) : '-';
            }
            if (previewStatusEl) {
                previewStatusEl.textContent = 'Menunggu input';
                previewStatusEl.className = 'm3-badge m3-badge-neutral';
            }

            return;
        }

        const result = calculateFromCorrectWrong({
            correct: cVal === '' ? 0 : Number(cVal),
            wrong: wVal === '' ? 0 : Number(wVal),
            totalQuestions: totalSetting,
            roundingMode: mode,
            kkm,
        });

        if (!result.valid) {
            if (previewScoreEl) {
                previewScoreEl.textContent = '-';
            }
            if (previewTotalEl) {
                previewTotalEl.textContent = totalSetting ? String(totalSetting) : '-';
            }
            if (previewStatusEl) {
                previewStatusEl.textContent = 'Periksa input';
                previewStatusEl.className = 'm3-badge m3-badge-remedial';
            }

            return;
        }

        if (previewScoreEl) {
            previewScoreEl.textContent = String(result.final_score);
        }
        if (previewTotalEl) {
            previewTotalEl.textContent = String(result.total_questions);
        }
        if (previewStatusEl) {
            if (result.status === 'Tuntas') {
                previewStatusEl.innerHTML = '<span aria-hidden="true">&#10003;</span> Tuntas';
                previewStatusEl.className = 'm3-badge m3-badge-success';
            } else {
                previewStatusEl.innerHTML = '<span aria-hidden="true">!</span> Remedial';
                previewStatusEl.className = 'm3-badge m3-badge-remedial';
            }
        }
        if (previewFormulaEl) {
            previewFormulaEl.textContent = `Rumus aktif: ${formulaPreviewText(mode, String(result.correct), String(result.total_questions))} = ${result.final_score}`;
        }
    }

    function recalculateStoredEntries() {
        const mode = state.meta.rounding_mode;
        const kkm = Number(state.meta.kkm ?? 75);

        state.entries = state.entries.map((entry) => {
            const recalc = calculateFromCorrectWrong({
                correct: entry.correct,
                wrong: entry.wrong,
                totalQuestions: entry.total_questions,
                roundingMode: mode,
                kkm,
            });
            if (!recalc.valid) {
                return entry;
            }

            return {
                ...entry,
                final_score: recalc.final_score,
                status: recalc.status,
            };
        });
    }

    function statusBadgeHtml(status) {
        if (status === 'Tuntas') {
            return '<span class="m3-badge m3-badge-success"><span aria-hidden="true">&#10003;</span> Tuntas</span>';
        }

        return '<span class="m3-badge m3-badge-remedial"><span aria-hidden="true">!</span> Remedial</span>';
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
            if (filterMode === 'tuntas' && entry.status !== 'Tuntas') {
                return false;
            }
            if (filterMode === 'remedial' && entry.status !== 'Remedial') {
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

    function renderAll() {
        const totalEntries = state.entries.length;
        const groups = groupEntriesBySubject(state.entries, state.meta);
        syncSubjectFilterOptions(groups);

        const scopeEntries = subjectFilter !== ''
            ? state.entries.filter((entry) => entryGroupKey(entry) === subjectFilter)
            : state.entries;
        const stats = computeStatistics(scopeEntries, state.meta.kkm);

        if (excelSheetsNoteEl) {
            if (groups.length > 1) {
                excelSheetsNoteEl.textContent = `${groups.length} mata pelajaran/jenis nilai akan dipisahkan ke ${groups.length} sheet berbeda saat diunduh ke Excel.`;
                excelSheetsNoteEl.hidden = false;
            } else {
                excelSheetsNoteEl.hidden = true;
                excelSheetsNoteEl.textContent = '';
            }
        }

        if (downloadFilteredBtn) {
            downloadFilteredBtn.hidden = subjectFilter === '' || scopeEntries.length === 0;
        }

        if (navCountEl) {
            navCountEl.textContent = String(totalEntries);
        }
        if (downloadBtn) {
            downloadBtn.disabled = totalEntries === 0;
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
        if (summaryPassEl) {
            summaryPassEl.textContent = stats.pass_rate !== null
                ? `${stats.pass_rate}% (${stats.tuntas_count} Tuntas, ${stats.remedial_count} Remedial)`
                : '-';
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
            tbodyEl.innerHTML = visible.map((entry) => `
                <tr class="border-b border-outline-variant hover:bg-surface-low transition-colors">
                    <td class="px-3 py-2.5 text-center tabular-nums text-sm text-on-surface-variant">${entry.order_no}</td>
                    <td class="px-3 py-2.5"><span class="m3-badge m3-badge-neutral">${escapeHtml(entry.exam_type)}</span></td>
                    <td class="px-3 py-2.5 text-sm text-on-surface-variant">${escapeHtml(entry.subject || '-')}</td>
                    <td class="px-3 py-2.5 font-semibold text-on-surface">${escapeHtml(entry.student_name)}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums text-sm">${entry.correct}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums text-sm">${entry.wrong}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums text-sm text-on-surface-variant">${entry.total_questions}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums text-base font-bold text-on-surface">${entry.final_score}</td>
                    <td class="px-3 py-2.5">${statusBadgeHtml(entry.status)}</td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap">
                        <button type="button" data-edit-entry="${entry.id}" class="m3-btn m3-btn-text text-xs">Edit</button>
                        <button type="button" data-delete-entry="${entry.id}" class="m3-btn m3-btn-text text-xs text-error">Hapus</button>
                    </td>
                </tr>
            `).join('');
        }

        if (mobileListEl) {
            mobileListEl.innerHTML = visible.map((entry) => `
                <div class="py-4 border-b border-outline-variant space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <p class="text-xs text-on-surface-variant tabular-nums">
                                No. ${entry.order_no} / ${escapeHtml(entry.exam_type)} / ${escapeHtml(entry.subject || '-')}
                            </p>
                            <p class="font-semibold text-base text-on-surface">${escapeHtml(entry.student_name)}</p>
                        </div>
                        ${statusBadgeHtml(entry.status)}
                    </div>
                    <div class="flex items-center justify-between gap-2 text-sm tabular-nums">
                        <span class="text-on-surface-variant">Benar <strong>${entry.correct}</strong> / Salah <strong>${entry.wrong}</strong> (Total ${entry.total_questions})</span>
                        <span class="text-xl font-bold text-on-surface">${entry.final_score}</span>
                    </div>
                    <div class="flex justify-end gap-2">
                        <button type="button" data-edit-entry="${entry.id}" class="m3-btn m3-btn-outlined text-xs">Edit</button>
                        <button type="button" data-delete-entry="${entry.id}" class="m3-btn m3-btn-text text-xs text-error">Hapus</button>
                    </div>
                </div>
            `).join('');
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
        syncMetaInputsFromState();

        if (orderNoInput) {
            orderNoInput.value = String(entry.order_no);
        }
        if (studentNameInput) {
            studentNameInput.value = entry.student_name;
        }
        if (correctInput) {
            correctInput.value = String(entry.correct);
        }
        if (wrongInput) {
            wrongInput.value = String(entry.wrong);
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
        if (correctInput) {
            correctInput.value = '';
        }
        if (wrongInput) {
            wrongInput.value = '';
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
        await syncConnectedExcel('deleted');
        showSnackbar('Baris nilai siswa dihapus.');
    }

    // Bind Exam Config Controls
    document.querySelectorAll('[data-exam-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
            state.meta.exam_type = btn.getAttribute('data-exam-type') || 'PTS';
            syncMetaInputsFromState();
            if (!editingId && orderNoInput) {
                orderNoInput.value = String(nextOrderNo());
            }
            persistState();
            updateLiveCalculatorPreview();
        });
    });

    if (subjectInput) {
        subjectInput.addEventListener('input', () => {
            state.meta.subject = subjectInput.value;
            if (!editingId && orderNoInput) {
                orderNoInput.value = String(nextOrderNo());
            }
            persistState();
        });
    }

    document.querySelectorAll('[data-total-preset]').forEach((chip) => {
        chip.addEventListener('click', () => {
            const val = chip.getAttribute('data-total-preset') || '';
            state.meta.total_questions = val;
            if (totalQuestionsInput) {
                totalQuestionsInput.value = val;
            }
            syncMetaInputsFromState();
            persistState();
            if (val && correctInput && correctInput.value !== '') {
                const c = Number(correctInput.value);
                const t = Number(val);
                if (Number.isInteger(c) && c >= 0 && c <= t && wrongInput) {
                    wrongInput.value = String(t - c);
                }
            }
            updateLiveCalculatorPreview();
        });
    });

    if (totalQuestionsInput) {
        totalQuestionsInput.addEventListener('input', () => {
            state.meta.total_questions = totalQuestionsInput.value.trim();
            document.querySelectorAll('[data-total-preset]').forEach((chip) => {
                const active = (chip.getAttribute('data-total-preset') || '') === state.meta.total_questions;
                chip.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            persistState();
            updateLiveCalculatorPreview();
        });
    }

    if (roundingSelect) {
        roundingSelect.addEventListener('change', async () => {
            state.meta.rounding_mode = roundingSelect.value;
            recalculateStoredEntries();
            persistState();
            updateLiveCalculatorPreview();
            renderAll();
            await syncConnectedExcel('recalculated');
        });
    }

    if (kkmInput) {
        kkmInput.addEventListener('change', async () => {
            state.meta.kkm = Math.max(0, Math.min(100, Number(kkmInput.value) || 75));
            recalculateStoredEntries();
            persistState();
            updateLiveCalculatorPreview();
            renderAll();
            await syncConnectedExcel('recalculated');
        });
    }

    if (classNameInput) {
        classNameInput.addEventListener('input', () => {
            state.meta.class_name = classNameInput.value;
            persistState();
        });
    }

    // Auto-fill wrong count when Total Soal is set and user enters Correct count.
    if (correctInput) {
        correctInput.addEventListener('input', () => {
            const totalSetting = Number(totalQuestionsInput?.value || '');
            const c = Number(correctInput.value);
            if (totalSetting > 0 && Number.isInteger(c) && c >= 0 && c <= totalSetting && wrongInput) {
                wrongInput.value = String(totalSetting - c);
            }
            updateLiveCalculatorPreview();
        });
    }

    if (wrongInput) {
        wrongInput.addEventListener('input', updateLiveCalculatorPreview);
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
        const totalSetting = totalQuestionsInput?.value || '';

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

        const calc = calculateFromCorrectWrong({
            correct: correctInput?.value,
            wrong: wrongInput?.value,
            totalQuestions: totalSetting,
            roundingMode: state.meta.rounding_mode,
            kkm: state.meta.kkm,
        });

        if (!calc.valid) {
            showFormError(calc.error);
            correctInput?.focus();

            return;
        }

        const record = {
            id: editingId || `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            order_no: orderNo,
            exam_type: state.meta.exam_type,
            subject,
            student_name: studentName,
            correct: calc.correct,
            wrong: calc.wrong,
            total_questions: calc.total_questions,
            final_score: calc.final_score,
            status: calc.status,
        };

        if (editingId) {
            state.entries = state.entries.map((item) => (item.id === editingId ? record : item));
            showSnackbar(`Data "${studentName}" diperbarui (${calc.final_score}).`);
        } else {
            state.entries.push(record);
            showSnackbar(`"${studentName}" ditambahkan (${calc.final_score} - ${calc.status}).`);
        }

        persistState();
        renderAll();
        resetEntryForm();
        await syncConnectedExcel('saved');
        studentNameInput?.focus();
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

    // Excel File System Access API connection
    if (connectBtn) {
        if (typeof window.showSaveFilePicker !== 'function') {
            connectBtn.disabled = true;
            if (connectLabelEl) {
                connectLabelEl.textContent = 'Hubungkan Otomatis (Butuh Chrome/Edge Desktop)';
            }
        }

        connectBtn.addEventListener('click', async () => {
            if (typeof window.showSaveFilePicker !== 'function') {
                showSnackbar('Browser Anda tidak mendukung akses file langsung; gunakan Download Excel (.xlsx).', 'error');

                return;
            }
            try {
                fileHandle = await window.showSaveFilePicker({
                    suggestedName: suggestedExcelFilename(state.entries, state.meta),
                    types: [
                        {
                            description: 'Microsoft Excel Workbook (.xlsx)',
                            accept: {
                                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
                            },
                        },
                    ],
                });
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

    if (downloadBtn) {
        downloadBtn.addEventListener('click', async () => {
            if (state.entries.length === 0) {
                return;
            }
            try {
                downloadBtn.disabled = true;
                await downloadCalculatorExcel(state.entries, state.meta);
                showSnackbar('File Excel (.xlsx) berumus aktif berhasil diunduh.');
            } catch (err) {
                showSnackbar(err.message, 'error');
            } finally {
                downloadBtn.disabled = state.entries.length === 0;
            }
        });
    }

    if (downloadFilteredBtn) {
        downloadFilteredBtn.addEventListener('click', async () => {
            if (!subjectFilter) {
                return;
            }
            const group = groupEntriesBySubject(state.entries, state.meta).find((g) => g.key === subjectFilter);
            if (!group) {
                return;
            }
            try {
                downloadFilteredBtn.disabled = true;
                await downloadCalculatorExcel(group.entries, {
                    ...state.meta,
                    exam_type: group.exam_type,
                    subject: group.subject,
                });
                showSnackbar(`File Excel untuk ${group.exam_type} - ${group.subject} berhasil diunduh.`);
            } catch (err) {
                showSnackbar(err.message, 'error');
            } finally {
                downloadFilteredBtn.disabled = false;
            }
        });
    }

    if (subjectFilterSelect) {
        subjectFilterSelect.addEventListener('change', () => {
            subjectFilter = subjectFilterSelect.value;
            renderAll();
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
                state.entries = parsed.entries;
                syncMetaInputsFromState();
                persistState();
                resetEntryForm();
                renderAll();
                await syncConnectedExcel('imported');
                showSnackbar(`Berhasil memuat ${parsed.entries.length} data siswa dari Excel.`);
            } catch (err) {
                showSnackbar(err.message, 'error');
            } finally {
                importFileInput.value = '';
            }
        });
    }

    document.querySelectorAll('[data-filter-chip]').forEach((chip) => {
        chip.addEventListener('click', () => {
            filterMode = chip.getAttribute('data-filter-chip') || 'all';
            document.querySelectorAll('[data-filter-chip]').forEach((c) => {
                c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
            });
            renderAll();
        });
    });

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
            await syncConnectedExcel('cleared');
            showSnackbar('Daftar nilai dikosongkan.');
        });
    }

    syncMetaInputsFromState();
    if (orderNoInput) {
        orderNoInput.value = String(nextOrderNo());
    }
    updateLiveCalculatorPreview();
    renderAll();
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
