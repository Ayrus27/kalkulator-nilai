export const ROUNDING_MODES = ['FLOOR', 'ROUND', 'CEILING', 'DECIMAL'];

export function formulaPreviewText(mode, scoreLabel = 'Jumlah Skor', maxLabel = 'Skor Maks') {
    switch (String(mode || 'FLOOR').toUpperCase()) {
        case 'ROUND':
            return `ROUND((${scoreLabel} / ${maxLabel}) * 100, 0)`;
        case 'CEILING':
            return `CEILING((${scoreLabel} / ${maxLabel}) * 100, 1)`;
        case 'DECIMAL':
            return `ROUND((${scoreLabel} / ${maxLabel}) * 100, 2)`;
        case 'FLOOR':
        default:
            return `FLOOR((${scoreLabel} / ${maxLabel}) * 100)`;
    }
}

export function parseScoreExpression(input) {
    if (input === null || input === undefined) {
        return { valid: false, empty: true, value: null, terms: [], isExpression: false, error: 'Jumlah skor wajib diisi.' };
    }

    const trimmed = String(input).trim();
    if (trimmed === '') {
        return { valid: false, empty: true, value: null, terms: [], isExpression: false, error: 'Jumlah skor wajib diisi.' };
    }

    const rawParts = trimmed.split('+');
    const terms = [];
    let sum = 0;

    for (const part of rawParts) {
        const token = part.trim().replace(',', '.');
        if (token === '' || !/^\d+(\.\d+)?$/.test(token)) {
            return {
                valid: false,
                empty: false,
                value: null,
                terms: [],
                isExpression: rawParts.length > 1,
                error: 'Masukkan angka positif atau penjumlahan seperti 10+12+10.',
            };
        }

        const num = Number(token);
        if (!Number.isFinite(num) || num < 0) {
            return {
                valid: false,
                empty: false,
                value: null,
                terms: [],
                isExpression: rawParts.length > 1,
                error: 'Nilai komponen skor tidak valid.',
            };
        }

        terms.push(num);
        sum += num;
    }

    const roundedSum = Math.round(sum * 10000) / 10000;

    return {
        valid: true,
        empty: false,
        value: roundedSum,
        terms,
        isExpression: rawParts.length > 1,
        error: null,
    };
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

export function calculateFromScore({
    rawInput,
    maxScore,
    roundingMode = 'FLOOR',
}) {
    const parsedMax = Number(String(maxScore ?? '').trim().replace(',', '.'));
    if (!Number.isFinite(parsedMax) || parsedMax <= 0) {
        return {
            valid: false,
            empty: false,
            error: 'Skor maksimal harus lebih besar dari 0.',
        };
    }

    const parsedScore = parseScoreExpression(rawInput);
    if (!parsedScore.valid) {
        return {
            valid: false,
            empty: parsedScore.empty,
            error: parsedScore.error,
        };
    }

    if (parsedScore.value > parsedMax) {
        return {
            valid: false,
            empty: false,
            raw_score: parsedScore.value,
            max_score: parsedMax,
            terms: parsedScore.terms,
            isExpression: parsedScore.isExpression,
            error: `Jumlah skor (${parsedScore.value}) melebihi skor maksimal (${parsedMax}).`,
        };
    }

    const finalScore = convertScore(parsedScore.value, parsedMax, roundingMode);

    return {
        valid: true,
        empty: false,
        raw_score: parsedScore.value,
        max_score: parsedMax,
        final_score: finalScore,
        terms: parsedScore.terms,
        isExpression: parsedScore.isExpression,
        error: null,
    };
}

export function computeStatistics(entries) {
    const count = entries.length;
    if (count === 0) {
        return {
            count: 0,
            average: null,
            highest: null,
            lowest: null,
        };
    }

    const values = entries.map((item) => Number(item.final_score));
    const sum = values.reduce((acc, item) => acc + item, 0);

    return {
        count,
        average: Math.round((sum / count) * 100) / 100,
        highest: Math.max(...values),
        lowest: Math.min(...values),
    };
}
