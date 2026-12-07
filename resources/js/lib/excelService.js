import ExcelJSBundle from 'exceljs/dist/exceljs.min.js';
import {
    calculateFromScore,
    computeDecimalScore,
    computeStatistics,
    formulaPreviewText,
} from './scoreCalculator.js';

function getExcelJS() {
    if (ExcelJSBundle && ExcelJSBundle.Workbook) {
        return ExcelJSBundle;
    }
    if (typeof window !== 'undefined' && window.ExcelJS && window.ExcelJS.Workbook) {
        return window.ExcelJS;
    }
    throw new Error('Pustaka ExcelJS gagal dimuat di browser.');
}

function applyHeaderStyle(cell) {
    cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E5C4E' },
    };
    cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
        top: { style: 'thin', color: { argb: 'FF9AA39C' } },
        bottom: { style: 'thin', color: { argb: 'FF9AA39C' } },
        left: { style: 'thin', color: { argb: 'FF9AA39C' } },
        right: { style: 'thin', color: { argb: 'FF9AA39C' } },
    };
}

function applyCellBorder(cell, align = 'left') {
    cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF1C1F1B' } };
    cell.alignment = { vertical: 'middle', horizontal: align };
    cell.border = {
        top: { style: 'thin', color: { argb: 'FFD2CEC4' } },
        bottom: { style: 'thin', color: { argb: 'FFD2CEC4' } },
        left: { style: 'thin', color: { argb: 'FFD2CEC4' } },
        right: { style: 'thin', color: { argb: 'FFD2CEC4' } },
    };
}

function excelScoreFormula(rowNum, mode) {
    const m = String(mode || 'FLOOR').toUpperCase();
    switch (m) {
        case 'ROUND':
            return `IF(F${rowNum}=0,"",ROUND((E${rowNum}/F${rowNum})*100,0))`;
        case 'CEILING':
            return `IF(F${rowNum}=0,"",ROUNDUP((E${rowNum}/F${rowNum})*100,0))`;
        case 'DECIMAL':
            return `IF(F${rowNum}=0,"",ROUND((E${rowNum}/F${rowNum})*100,2))`;
        case 'FLOOR':
        default:
            return `IF(F${rowNum}=0,"",ROUNDDOWN((E${rowNum}/F${rowNum})*100,0))`;
    }
}

export function groupEntriesBySubject(entries, meta = {}) {
    const groupsMap = new Map();
    const fallbackType = String(meta.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS';
    const fallbackSubject = String(meta.subject || '').trim() || 'Umum';

    for (const entry of entries || []) {
        const examType = String(entry.exam_type || fallbackType).toUpperCase() === 'PAS' ? 'PAS' : 'PTS';
        const rawSubject = String(entry.subject || '').trim();
        const subject = rawSubject && rawSubject !== '-' ? rawSubject : fallbackSubject;
        const key = `${examType}::${subject.toLowerCase()}`;

        if (!groupsMap.has(key)) {
            groupsMap.set(key, {
                key,
                exam_type: examType,
                subject,
                entries: [],
            });
        }
        groupsMap.get(key).entries.push(entry);
    }

    const groups = Array.from(groupsMap.values());
    for (const group of groups) {
        group.entries.sort((a, b) => Number(a.order_no) - Number(b.order_no));
    }

    return groups;
}

function makeUniqueSheetName(examType, subject, usedNames) {
    const cleanSubject = String(subject || 'Umum')
        .replace(/[\\/?*[\]:]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || 'Umum';
    const base = `${examType} - ${cleanSubject}`.slice(0, 31).trim();

    let candidate = base;
    let suffix = 2;
    while (usedNames.has(candidate.toLowerCase())) {
        const tag = ` (${suffix})`;
        candidate = `${base.slice(0, 31 - tag.length).trim()}${tag}`;
        suffix += 1;
    }
    usedNames.add(candidate.toLowerCase());

    return candidate;
}

function writeSubjectWorksheet(workbook, group, meta, usedNames) {
    const sheetName = makeUniqueSheetName(group.exam_type, group.subject, usedNames);
    const sheet = workbook.addWorksheet(sheetName, {
        views: [{ state: 'frozen', ySplit: 5 }],
    });

    const examType = group.exam_type || 'PTS';
    const subject = group.subject || '-';
    const className = meta.class_name || '-';
    const roundingMode = String(meta.rounding_mode || 'FLOOR').toUpperCase();
    const today = new Date().toISOString().slice(0, 10);

    sheet.mergeCells('A1:H1');
    sheet.getCell('A1').value = `REKAP NILAI ${examType} - ${subject}`;
    sheet.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E5C4E' } };

    sheet.getCell('A2').value = 'Jenis Nilai';
    sheet.getCell('B2').value = examType;
    sheet.getCell('C2').value = 'Mata Pelajaran';
    sheet.getCell('D2').value = subject;
    sheet.getCell('E2').value = 'Tanggal';
    sheet.getCell('F2').value = today;

    sheet.getCell('A3').value = 'Pembulatan';
    sheet.getCell('B3').value = roundingMode;
    sheet.getCell('C3').value = 'Kelas';
    sheet.getCell('D3').value = className;
    sheet.getCell('E3').value = 'Rumus';
    sheet.mergeCells('F3:H3');
    sheet.getCell('F3').value = formulaPreviewText(roundingMode, 'Skor Mentah', 'Skor Maks');
    sheet.getCell('F3').font = { name: 'Calibri', size: 10, color: { argb: 'FF4D534B' } };
    sheet.getCell('F3').alignment = { vertical: 'middle', horizontal: 'left' };

    for (const ref of ['A2', 'C2', 'E2', 'A3', 'C3', 'E3']) {
        sheet.getCell(ref).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4D534B' } };
    }

    const headers = [
        'No Urut',
        'Jenis Nilai',
        'Mata Pelajaran',
        'Nama Siswa',
        'Skor Mentah',
        'Skor Maksimal',
        'Nilai Akhir',
        'Nilai Desimal Asli',
    ];
    const headerRow = sheet.getRow(5);
    headers.forEach((title, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = title;
        applyHeaderStyle(cell);
    });
    headerRow.height = 26;

    const sorted = group.entries;
    const firstDataRow = 6;

    sorted.forEach((entry, idx) => {
        const r = firstDataRow + idx;
        const row = sheet.getRow(r);
        const rawScore = Number(entry.raw_score);
        const maxScore = Number(entry.max_score);
        const decScore = entry.decimal_score !== undefined && Number.isFinite(Number(entry.decimal_score))
            ? Number(entry.decimal_score)
            : (maxScore > 0 ? computeDecimalScore(rawScore, maxScore) : 0);

        row.getCell(1).value = Number(entry.order_no);
        row.getCell(2).value = examType;
        row.getCell(3).value = subject;
        row.getCell(4).value = entry.student_name;
        row.getCell(5).value = rawScore;
        row.getCell(6).value = maxScore;
        row.getCell(7).value = {
            formula: excelScoreFormula(r, roundingMode),
            result: Number(entry.final_score),
        };
        row.getCell(8).value = {
            formula: `IF(F${r}=0,"",(E${r}/F${r})*100)`,
            result: decScore,
        };

        applyCellBorder(row.getCell(1), 'center');
        applyCellBorder(row.getCell(2), 'center');
        applyCellBorder(row.getCell(3), 'left');
        applyCellBorder(row.getCell(4), 'left');
        applyCellBorder(row.getCell(5), 'right');
        applyCellBorder(row.getCell(6), 'right');
        applyCellBorder(row.getCell(7), 'right');
        applyCellBorder(row.getCell(8), 'right');

        row.getCell(7).numFmt = roundingMode === 'DECIMAL' ? '0.00' : '0';
        row.getCell(7).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1C1F1B' } };
        row.getCell(8).numFmt = '0.00';
        row.getCell(8).font = { name: 'Calibri', size: 11, color: { argb: 'FF4D534B' } };
        row.height = 21;
    });

    const lastDataRow = Math.max(firstDataRow, firstDataRow + sorted.length - 1);

    if (sorted.length > 0) {
        const stats = computeStatistics(sorted);
        const summaryStart = lastDataRow + 2;
        const summaryRows = [
            [
                'Rata-rata Kelas',
                {
                    formula: `IF(COUNT(G${firstDataRow}:G${lastDataRow})=0,"-",ROUND(AVERAGE(G${firstDataRow}:G${lastDataRow}),2))`,
                    result: stats.average ?? '-',
                },
                true,
            ],
            [
                'Nilai Tertinggi',
                {
                    formula: `IF(COUNT(G${firstDataRow}:G${lastDataRow})=0,"-",MAX(G${firstDataRow}:G${lastDataRow}))`,
                    result: stats.highest ?? '-',
                },
                false,
            ],
            [
                'Nilai Terendah',
                {
                    formula: `IF(COUNT(G${firstDataRow}:G${lastDataRow})=0,"-",MIN(G${firstDataRow}:G${lastDataRow}))`,
                    result: stats.lowest ?? '-',
                },
                false,
            ],
        ];

        summaryRows.forEach(([label, formulaObj, isDecimal], offset) => {
            const sRow = sheet.getRow(summaryStart + offset);
            sRow.getCell(4).value = label;
            sRow.getCell(5).value = formulaObj;
            applyCellBorder(sRow.getCell(4), 'left');
            applyCellBorder(sRow.getCell(5), 'right');
            sRow.getCell(4).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E5C4E' } };
            sRow.getCell(5).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1C1F1B' } };
            if (isDecimal && typeof formulaObj.result === 'number') {
                sRow.getCell(5).numFmt = '0.00';
            }
        });
    }

    sheet.columns = [
        { width: 14 },
        { width: 12 },
        { width: 24 },
        { width: 30 },
        { width: 14 },
        { width: 15 },
        { width: 14 },
        { width: 18 },
    ];
}

export async function buildSubjectWorkbookBuffer(group, meta) {
    const ExcelJS = getExcelJS();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'NilaiSiswa';
    workbook.created = new Date();
    workbook.calcProperties.fullCalcOnLoad = true;

    const usedNames = new Set();
    writeSubjectWorksheet(workbook, group, meta, usedNames);

    return workbook.xlsx.writeBuffer();
}

export function suggestedSubjectFilename(examType, subject) {
    const clean = (val) => String(val || 'Umum')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'Umum';

    return `Nilai_${clean(examType || 'PTS')}_${clean(subject || 'Mapel')}.xlsx`;
}

export async function downloadSubjectExcel(group, meta) {
    const buffer = await buildSubjectWorkbookBuffer(group, meta);
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = suggestedSubjectFilename(group.exam_type, group.subject);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function writeWorkbookToHandle(fileHandle, group, meta) {
    const buffer = await buildSubjectWorkbookBuffer(group, meta);
    const writable = await fileHandle.createWritable();
    await writable.write(buffer);
    await writable.close();
}

function readNumericCell(cell) {
    const rawVal = cell.value;
    if (rawVal && typeof rawVal === 'object' && 'result' in rawVal) {
        return Number(rawVal.result);
    }

    return Number(rawVal);
}

export async function parseCalculatorExcel(file, defaults = {}) {
    const ExcelJS = getExcelJS();
    const workbook = new ExcelJS.Workbook();
    const buffer = await file.arrayBuffer();
    await workbook.xlsx.load(buffer);

    if (!workbook.worksheets || workbook.worksheets.length === 0) {
        throw new Error('File Excel tidak memiliki lembar kerja.');
    }

    const entries = [];
    const errors = [];

    workbook.worksheets.forEach((sheet, sheetIdx) => {
        const sheetExamType = String(sheet.getCell('B2').text || defaults.exam_type || 'PTS').trim().toUpperCase();
        const sheetSubject = String(sheet.getCell('D2').text || defaults.subject || '').trim();

        sheet.eachRow((row, rowNumber) => {
            if (rowNumber < 6) {
                return;
            }
            const orderText = String(row.getCell(1).text || '').trim();
            if (!/^\d+$/.test(orderText)) {
                return;
            }

            const orderNo = Number(orderText);
            const examType = String(row.getCell(2).text || sheetExamType || 'PTS').trim().toUpperCase();
            const subject = String(row.getCell(3).text || sheetSubject || '').trim();
            const studentName = String(row.getCell(4).text || '').trim();
            const rawScore = readNumericCell(row.getCell(5));
            const maxScore = readNumericCell(row.getCell(6));

            if (!studentName) {
                errors.push(`${sheet.name} baris ${rowNumber}: Nama siswa kosong.`);

                return;
            }

            const calc = calculateFromScore({
                rawInput: rawScore,
                maxScore: Number.isFinite(maxScore) && maxScore > 0 ? maxScore : defaults.max_score,
                roundingMode: defaults.rounding_mode || 'FLOOR',
            });

            if (!calc.valid) {
                errors.push(`${sheet.name} baris ${rowNumber} (${studentName}): ${calc.error}`);

                return;
            }

            entries.push({
                id: `row_${Date.now()}_${sheetIdx}_${rowNumber}_${Math.random().toString(36).slice(2, 7)}`,
                order_no: orderNo,
                exam_type: examType === 'PAS' ? 'PAS' : 'PTS',
                subject: subject || '-',
                student_name: studentName,
                raw_score: calc.raw_score,
                max_score: calc.max_score,
                final_score: calc.final_score,
                decimal_score: calc.decimal_score,
            });
        });
    });

    return { entries, errors };
}
