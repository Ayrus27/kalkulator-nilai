<?php

namespace App\Services;

use InvalidArgumentException;

class ScoreCalculator
{
    public const MODE_FLOOR = 'FLOOR';

    public const MODE_ROUND = 'ROUND';

    public const MODE_CEILING = 'CEILING';

    public const MODE_DECIMAL = 'DECIMAL';

    /** @var array<int, string> */
    public const ROUNDING_MODES = [
        self::MODE_FLOOR,
        self::MODE_ROUND,
        self::MODE_CEILING,
        self::MODE_DECIMAL,
    ];

    /**
     * Safely parse either a single number or an addition expression (e.g. "10+12+10").
     */
    public function parseScoreExpression(string $expression): float
    {
        $trimmed = trim($expression);
        if ($trimmed === '') {
            throw new InvalidArgumentException('Jumlah skor wajib diisi.');
        }

        $parts = explode('+', $trimmed);
        $sum = 0.0;

        foreach ($parts as $part) {
            $token = str_replace(',', '.', trim($part));
            if ($token === '' || ! is_numeric($token)) {
                throw new InvalidArgumentException("Format penjumlahan skor tidak valid: {$expression}");
            }

            $value = (float) $token;
            if ($value < 0) {
                throw new InvalidArgumentException('Komponen skor tidak boleh bernilai negatif.');
            }

            $sum += $value;
        }

        return round($sum, 4);
    }

    /**
     * Convert a raw score to a 0-100 final score according to the rounding mode.
     */
    public function convert(float $rawScore, float $maxScore, string $roundingMode = self::MODE_FLOOR): float|int
    {
        $this->validateRawScore($rawScore, $maxScore);

        $mode = strtoupper(trim($roundingMode));
        if (! in_array($mode, self::ROUNDING_MODES, true)) {
            throw new InvalidArgumentException("Mode pembulatan tidak valid: {$roundingMode}");
        }

        // Normalize binary float noise so exact ratios like (29 / 100) * 100 never floor to 28.
        $scaled = round(($rawScore / $maxScore) * 100, 10);

        return match ($mode) {
            self::MODE_FLOOR => (int) floor($scaled),
            self::MODE_ROUND => (int) round($scaled, 0, PHP_ROUND_HALF_UP),
            self::MODE_CEILING => (int) ceil($scaled),
            self::MODE_DECIMAL => round($scaled, 2),
        };
    }

    /**
     * Convert a raw score to an unrounded 2-decimal score on a 0-100 scale.
     */
    public function convertDecimal(float $rawScore, float $maxScore): float
    {
        $this->validateRawScore($rawScore, $maxScore);
        $scaled = round(($rawScore / $maxScore) * 100, 10);

        return round($scaled, 2);
    }

    /**
     * Calculate final score from a numeric score or addition expression against max score.
     *
     * @return array{raw_score: float, max_score: float, final_score: float|int, decimal_score: float}
     */
    public function calculateFromScore(
        float|int|string $rawScoreInput,
        float $maxScore,
        string $roundingMode = self::MODE_FLOOR,
    ): array {
        $rawScore = is_string($rawScoreInput)
            ? $this->parseScoreExpression($rawScoreInput)
            : (float) $rawScoreInput;

        $finalScore = $this->convert($rawScore, $maxScore, $roundingMode);
        $decimalScore = $this->convertDecimal($rawScore, $maxScore);

        return [
            'raw_score' => $rawScore,
            'max_score' => $maxScore,
            'final_score' => $finalScore,
            'decimal_score' => $decimalScore,
        ];
    }

    public function validateRawScore(float $rawScore, float $maxScore): void
    {
        if ($maxScore <= 0) {
            throw new InvalidArgumentException('Skor maksimal harus lebih besar dari 0.');
        }

        if ($rawScore < 0) {
            throw new InvalidArgumentException('Jumlah skor tidak boleh bernilai negatif.');
        }

        if ($rawScore > $maxScore) {
            throw new InvalidArgumentException("Jumlah skor ({$rawScore}) melebihi skor maksimal ({$maxScore}).");
        }
    }
}
