import ExcelJSBundle from 'exceljs/dist/exceljs.min.js';
import { calculateFromCorrectWrong, computeStatistics } from './scoreCalculator.js';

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
            return `IF(G${rowNum}=0,"",ROUND((E${rowNum}/G${rowNum})*100,0))`;
        case 'CEILING':
            return `IF(G${rowNum}=0,"",ROUNDUP((E${rowNum}/G${rowNum})*100,0))`;
        case 'DECIMAL':
            return `IF(G${rowNum}=0,"",ROUND((E${rowNum}/G${rowNum})*100,2))`;
        case 'FLOOR':
        default:
            return `IF(G${rowNum}=0,"",ROUNDDOWN((E${rowNum}/G${rowNum})*100,0))`;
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
    // Strip characters forbidden by Excel worksheet names and enforce 31-char limit.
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
    const kkm = Number(meta.kkm ?? 75);
    const roundingMode = String(meta.rounding_mode || 'FLOOR').toUpperCase();
    const today = new Date().toISOString().slice(0, 10);

    sheet.mergeCells('A1:I1');
    sheet.getCell('A1').value = `REKAP NILAI ${examType} - ${subject}`;
    sheet.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E5C4E' } };

    sheet.getCell('A2').value = 'Jenis Nilai';
    sheet.getCell('B2').value = examType;
    sheet.getCell('C2').value = 'Mata Pelajaran';
    sheet.getCell('D2').value = subject;
    sheet.getCell('F2').value = 'Kelas';
    sheet.getCell('G2').value = className;
    sheet.getCell('H2').value = 'Tanggal';
    sheet.getCell('I2').value = today;

    // Place numeric KKM at $G$3 for active Status KKM formulas and Conditional Formatting.
    sheet.getCell('A3').value = 'Pembulatan';
    sheet.getCell('B3').value = roundingMode;
    sheet.getCell('F3').value = 'KKM';
    sheet.getCell('G3').value = kkm;
    sheet.getCell('G3').font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF9A4B1E' } };

    for (const ref of ['A2', 'C2', 'F2', 'H2', 'A3', 'F3']) {
        sheet.getCell(ref).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4D534B' } };
    }

    const headers = [
        'No Urut',
        'Jenis Nilai',
        'Mata Pelajaran',
        'Nama Siswa',
        'Jumlah Benar',
        'Jumlah Salah',
        'Total Soal',
        'Nilai Akhir',
        'Status KKM',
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
        const isExplicitTotal = Number(entry.total_questions) > (Number(entry.correct) + Number(entry.wrong));

        row.getCell(1).value = Number(entry.order_no);
        row.getCell(2).value = examType;
        row.getCell(3).value = subject;
        row.getCell(4).value = entry.student_name;
        row.getCell(5).value = Number(entry.correct);
        row.getCell(6).value = Number(entry.wrong);
        row.getCell(7).value = isExplicitTotal
            ? Number(entry.total_questions)
            : { formula: `E${r}+F${r}`, result: Number(entry.total_questions) };
        row.getCell(8).value = {
            formula: excelScoreFormula(r, roundingMode),
            result: Number(entry.final_score),
        };
        row.getCell(9).value = {
            formula: `IF(H${r}="","",IF(H${r}>=$G$3,"Tuntas","Remedial"))`,
            result: entry.status,
        };

        applyCellBorder(row.getCell(1), 'center');
        applyCellBorder(row.getCell(2), 'center');
        applyCellBorder(row.getCell(3), 'left');
        applyCellBorder(row.getCell(4), 'left');
        applyCellBorder(row.getCell(5), 'right');
        applyCellBorder(row.getCell(6), 'right');
        applyCellBorder(row.getCell(7), 'right');
        applyCellBorder(row.getCell(8), 'right');
        applyCellBorder(row.getCell(9), 'center');

        row.getCell(8).numFmt = roundingMode === 'DECIMAL' ? '0.00' : '0';
        row.getCell(8).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1C1F1B' } };
        row.height = 21;
    });

    const lastDataRow = Math.max(firstDataRow, firstDataRow + sorted.length - 1);

    if (sorted.length > 0) {
        sheet.addConditionalFormatting({
            ref: `H${firstDataRow}:I${lastDataRow}`,
            rules: [
                {
                    type: 'expression',
                    formulae: [`AND($H${firstDataRow}<>"",$H${firstDataRow}<$G$3)`],
                    style: {
                        fill: {
                            type: 'pattern',
                            pattern: 'solid',
                            bgColor: { argb: 'FFFCE4E2' },
                        },
                        font: {
                            color: { argb: 'FF5C110C' },
                            bold: true,
                        },
                    },
                },
            ],
        });

        const stats = computeStatistics(sorted, kkm);
        const summaryStart = lastDataRow + 2;
        const summaryRows = [
            [
                'Rata-rata Kelas',
                {
                    formula: `IF(COUNT(H${firstDataRow}:H${lastDataRow})=0,"-",ROUND(AVERAGE(H${firstDataRow}:H${lastDataRow}),2))`,
                    result: stats.average ?? '-',
                },
                true,
            ],
            [
                'Nilai Tertinggi',
                {
                    formula: `IF(COUNT(H${firstDataRow}:H${lastDataRow})=0,"-",MAX(H${firstDataRow}:H${lastDataRow}))`,
                    result: stats.highest ?? '-',
                },
                false,
            ],
            [
                'Nilai Terendah',
                {
                    formula: `IF(COUNT(H${firstDataRow}:H${lastDataRow})=0,"-",MIN(H${firstDataRow}:H${lastDataRow}))`,
                    result: stats.lowest ?? '-',
                },
                false,
            ],
            [
                'Jumlah Tuntas',
                {
                    formula: `COUNTIF(I${firstDataRow}:I${lastDataRow},"Tuntas")`,
                    result: stats.tuntas_count,
                },
                false,
            ],
            [
                'Jumlah Remedial',
                {
                    formula: `COUNTIF(I${firstDataRow}:I${lastDataRow},"Remedial")`,
                    result: stats.remedial_count,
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
        { width: 22 },
        { width: 30 },
        { width: 14 },
        { width: 14 },
        { width: 12 },
        { width: 13 },
        { width: 15 },
    ];
}

export async function buildCalculatorWorkbookBuffer(entries, meta) {
    const ExcelJS = getExcelJS();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'NilaiSiswa';
    workbook.created = new Date();
    workbook.calcProperties.fullCalcOnLoad = true;

    const groups = groupEntriesBySubject(entries, meta);
    const usedNames = new Set();

    if (groups.length === 0) {
        writeSubjectWorksheet(
            workbook,
            {
                exam_type: meta.exam_type || 'PTS',
                subject: meta.subject || 'Umum',
                entries: [],
            },
            meta,
            usedNames,
        );
    } else {
        for (const group of groups) {
            writeSubjectWorksheet(workbook, group, meta, usedNames);
        }
    }

    return workbook.xlsx.writeBuffer();
}

export function suggestedExcelFilename(entriesOrMeta, maybeMeta) {
    const entries = Array.isArray(entriesOrMeta) ? entriesOrMeta : [];
    const meta = Array.isArray(entriesOrMeta) ? (maybeMeta || {}) : (entriesOrMeta || {});

    const clean = (val) => String(val || 'Umum')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'Umum';

    const groups = groupEntriesBySubject(entries, meta);
    if (groups.length > 1) {
        const types = new Set(groups.map((g) => g.exam_type));
        const typeLabel = types.size === 1 ? Array.from(types)[0] : 'PTS_PAS';

        return `Rekap_Nilai_${typeLabel}_${groups.length}_Mapel.xlsx`;
    }

    const single = groups[0] || {
        exam_type: meta.exam_type || 'PTS',
        subject: meta.subject || 'Mapel',
    };

    return `Nilai_${clean(single.exam_type)}_${clean(single.subject)}.xlsx`;
}

export async function downloadCalculatorExcel(entries, meta) {
    const buffer = await buildCalculatorWorkbookBuffer(entries, meta);
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = suggestedExcelFilename(entries, meta);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function writeWorkbookToHandle(fileHandle, entries, meta) {
    const buffer = await buildCalculatorWorkbookBuffer(entries, meta);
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
            const correct = readNumericCell(row.getCell(5));
            const wrong = readNumericCell(row.getCell(6));
            const totalQuestions = readNumericCell(row.getCell(7));

            if (!studentName) {
                errors.push(`${sheet.name} baris ${rowNumber}: Nama siswa kosong.`);

                return;
            }

            const calc = calculateFromCorrectWrong({
                correct,
                wrong,
                totalQuestions: Number.isInteger(totalQuestions) && totalQuestions > 0 ? totalQuestions : null,
                roundingMode: defaults.rounding_mode || 'FLOOR',
                kkm: defaults.kkm ?? 75,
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
                correct: calc.correct,
                wrong: calc.wrong,
                total_questions: calc.total_questions,
                final_score: calc.final_score,
                status: calc.status,
            });
        });
    });

    return { entries, errors };
}
