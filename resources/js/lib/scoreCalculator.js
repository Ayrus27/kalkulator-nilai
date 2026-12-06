export const ROUNDING_MODES = ['FLOOR', 'ROUND', 'CEILING', 'DECIMAL'];

export function formulaPreviewText(mode, correctLabel = 'Benar', totalLabel = 'Total Soal') {
    switch (String(mode || 'FLOOR').toUpperCase()) {
        case 'ROUND':
            return `ROUND((${correctLabel} / ${totalLabel}) * 100, 0)`;
        case 'CEILING':
            return `CEILING((${correctLabel} / ${totalLabel}) * 100, 1)`;
        case 'DECIMAL':
            return `ROUND((${correctLabel} / ${totalLabel}) * 100, 2)`;
        case 'FLOOR':
        default:
            return `FLOOR((${correctLabel} / ${totalLabel}) * 100)`;
    }
}

export function convertScore(rawScore, maxScore, roundingMode = 'FLOOR') {
    const raw = Number(rawScore);
    const max = Number(maxScore);
    if (!Number.isFinite(raw) || !Number.isFinite(max) || max <= 0 || raw < 0 || raw > max) {
        return null;
    }

    // Normalize binary floating-point noise before floor/ceil.
    const scaled = Number((((raw / max) * 100).toPrecision(12)));
    const mode = String(roundingMode || 'FLOOR').toUpperCase();

    switch (mode) {
        case 'ROUND':
            return Math.round(scaled);
        case 'CEILING':
            return Math.ceil(scaled);
        case 'DECIMAL':
            return Math.round(scaled * 100) / 100;
        case 'FLOOR':
        default:
            return Math.floor(scaled);
    }
}

export function determineStatus(finalScore, kkm = 75) {
    if (finalScore === null || finalScore === undefined || finalScore === '') {
        return 'Belum Dinilai';
    }

    return Number(finalScore) >= Number(kkm) ? 'Tuntas' : 'Remedial';
}

export function calculateFromCorrectWrong({
    correct,
    wrong,
    totalQuestions = null,
    roundingMode = 'FLOOR',
    kkm = 75,
}) {
    if (correct === '' || correct === null || correct === undefined || wrong === '' || wrong === null || wrong === undefined) {
        return { valid: false, empty: true, error: 'Isi jumlah benar dan jumlah salah.' };
    }

    const c = Number(correct);
    const w = Number(wrong);
    if (!Number.isInteger(c) || !Number.isInteger(w) || c < 0 || w < 0) {
        return { valid: false, empty: false, error: 'Jumlah benar dan salah harus berupa bilangan bulat >= 0.' };
    }

    const hasExplicitTotal = totalQuestions !== null && totalQuestions !== undefined && String(totalQuestions).trim() !== '';
    const explicitTotal = hasExplicitTotal ? Number(totalQuestions) : null;

    if (hasExplicitTotal && (!Number.isInteger(explicitTotal) || explicitTotal <= 0)) {
        return { valid: false, empty: false, error: 'Total soal harus berupa bilangan bulat > 0.' };
    }

    const effectiveTotal = hasExplicitTotal ? explicitTotal : (c + w);
    if (effectiveTotal <= 0) {
        return { valid: false, empty: false, error: 'Total soal (Benar + Salah) harus lebih dari 0.' };
    }

    if ((c + w) > effectiveTotal) {
        return {
            valid: false,
            empty: false,
            error: `Jumlah benar (${c}) + salah (${w}) = ${c + w} melebihi total soal (${effectiveTotal}).`,
        };
    }

    const finalScore = convertScore(c, effectiveTotal, roundingMode);
    const status = determineStatus(finalScore, kkm);

    return {
        valid: true,
        empty: false,
        correct: c,
        wrong: w,
        total_questions: effectiveTotal,
        final_score: finalScore,
        status,
        error: null,
    };
}

export function computeStatistics(entries, kkm = 75) {
    const count = entries.length;
    if (count === 0) {
        return {
            count: 0,
            average: null,
            highest: null,
            lowest: null,
            tuntas_count: 0,
            remedial_count: 0,
            pass_rate: null,
        };
    }

    const values = entries.map((item) => Number(item.final_score));
    let tuntasCount = 0;
    let remedialCount = 0;

    for (const v of values) {
        if (v >= Number(kkm)) {
            tuntasCount += 1;
        } else {
            remedialCount += 1;
        }
    }

    const sum = values.reduce((acc, item) => acc + item, 0);

    return {
        count,
        average: Math.round((sum / count) * 100) / 100,
        highest: Math.max(...values),
        lowest: Math.min(...values),
        tuntas_count: tuntasCount,
        remedial_count: remedialCount,
        pass_rate: Math.round((tuntasCount / count) * 1000) / 10,
    };
}
