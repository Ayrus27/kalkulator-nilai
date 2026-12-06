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
     * Calculate final score and KKM status from correct and wrong counts.
     *
     * @return array{correct: int, wrong: int, total_questions: int, final_score: float|int, status: string}
     */
    public function convertFromCorrectWrong(
        int $correct,
        int $wrong,
        ?int $totalQuestions = null,
        string $roundingMode = self::MODE_FLOOR,
        float $kkm = 75,
    ): array {
        if ($correct < 0 || $wrong < 0) {
            throw new InvalidArgumentException('Jumlah benar dan jumlah salah tidak boleh negatif.');
        }

        $effectiveTotal = $totalQuestions ?? ($correct + $wrong);
        if ($effectiveTotal <= 0) {
            throw new InvalidArgumentException('Total soal harus lebih besar dari 0.');
        }

        if (($correct + $wrong) > $effectiveTotal) {
            throw new InvalidArgumentException(
                "Jumlah benar ({$correct}) + salah ({$wrong}) melebihi total soal ({$effectiveTotal}).",
            );
        }

        $finalScore = $this->convert((float) $correct, (float) $effectiveTotal, $roundingMode);

        return [
            'correct' => $correct,
            'wrong' => $wrong,
            'total_questions' => $effectiveTotal,
            'final_score' => $finalScore,
            'status' => $this->determineStatus((float) $finalScore, $kkm),
        ];
    }

    public function validateRawScore(float $rawScore, float $maxScore): void
    {
        if ($maxScore <= 0) {
            throw new InvalidArgumentException('Skor maksimal harus lebih besar dari 0.');
        }

        if ($rawScore < 0) {
            throw new InvalidArgumentException('Skor mentah tidak boleh bernilai negatif.');
        }

        if ($rawScore > $maxScore) {
            throw new InvalidArgumentException("Skor mentah ({$rawScore}) melebihi skor maksimal ({$maxScore}).");
        }
    }

    public function determineStatus(?float $finalScore, float $kkm): string
    {
        if ($finalScore === null) {
            return 'Belum Dinilai';
        }

        return $finalScore >= $kkm ? 'Tuntas' : 'Remedial';
    }
}
