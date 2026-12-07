<?php

namespace Tests\Unit;

use App\Services\ScoreCalculator;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ScoreCalculatorTest extends TestCase
{
    private ScoreCalculator $calculator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->calculator = new ScoreCalculator;
    }

    #[DataProvider('prdReferenceProvider')]
    public function test_converts_all_prd_reference_scores_with_floor(
        float $raw,
        float $max,
        int $expectedFinal,
        float $expectedDecimal,
    ): void {
        $this->assertSame($expectedFinal, $this->calculator->convert($raw, $max, ScoreCalculator::MODE_FLOOR));
        $this->assertSame($expectedDecimal, $this->calculator->convertDecimal($raw, $max));
    }

    /**
     * All 47 workbook benchmark rows (23 for max 60, 24 for max 55) plus exact float guard.
     *
     * @return array<string, array{float, float, int, float}>
     */
    public static function prdReferenceProvider(): array
    {
        return [
            'max 60 raw 32' => [32, 60, 53, 53.33],
            'max 60 raw 31' => [31, 60, 51, 51.67],
            'max 60 raw 22' => [22, 60, 36, 36.67],
            'max 60 raw 25' => [25, 60, 41, 41.67],
            'max 60 raw 53' => [53, 60, 88, 88.33],
            'max 60 raw 46' => [46, 60, 76, 76.67],
            'max 60 raw 36' => [36, 60, 60, 60.0],
            'max 60 raw 39' => [39, 60, 65, 65.0],
            'max 60 raw 30' => [30, 60, 50, 50.0],
            'max 60 raw 42' => [42, 60, 70, 70.0],
            'max 60 raw 49' => [49, 60, 81, 81.67],
            'max 60 raw 47' => [47, 60, 78, 78.33],
            'max 60 raw 48' => [48, 60, 80, 80.0],
            'max 60 raw 51' => [51, 60, 85, 85.0],
            'max 60 raw 52' => [52, 60, 86, 86.67],
            'max 60 raw 55' => [55, 60, 91, 91.67],
            'max 60 raw 44' => [44, 60, 73, 73.33],
            'max 60 raw 45' => [45, 60, 75, 75.0],
            'max 60 raw 23' => [23, 60, 38, 38.33],
            'max 60 raw 35' => [35, 60, 58, 58.33],
            'max 60 raw 50' => [50, 60, 83, 83.33],
            'max 60 raw 37' => [37, 60, 61, 61.67],
            'max 60 raw 54' => [54, 60, 90, 90.0],
            'max 55 raw 23' => [23, 55, 41, 41.82],
            'max 55 raw 37' => [37, 55, 67, 67.27],
            'max 55 raw 42' => [42, 55, 76, 76.36],
            'max 55 raw 46' => [46, 55, 83, 83.64],
            'max 55 raw 50' => [50, 55, 90, 90.91],
            'max 55 raw 39' => [39, 55, 70, 70.91],
            'max 55 raw 43' => [43, 55, 78, 78.18],
            'max 55 raw 47' => [47, 55, 85, 85.45],
            'max 55 raw 44' => [44, 55, 80, 80.0],
            'max 55 raw 48' => [48, 55, 87, 87.27],
            'max 55 raw 49' => [49, 55, 89, 89.09],
            'max 55 raw 34' => [34, 55, 61, 61.82],
            'max 55 raw 52' => [52, 55, 94, 94.55],
            'max 55 raw 38' => [38, 55, 69, 69.09],
            'max 55 raw 16' => [16, 55, 29, 29.09],
            'max 55 raw 20' => [20, 55, 36, 36.36],
            'max 55 raw 35' => [35, 55, 63, 63.64],
            'max 55 raw 14' => [14, 55, 25, 25.45],
            'max 55 raw 29' => [29, 55, 52, 52.73],
            'max 55 raw 22' => [22, 55, 40, 40.0],
            'max 55 raw 26' => [26, 55, 47, 47.27],
            'max 55 raw 28' => [28, 55, 50, 50.91],
            'max 55 raw 31' => [31, 55, 56, 56.36],
            'max 55 raw 27' => [27, 55, 49, 49.09],
            'floating point exact ratio 29/100' => [29, 100, 29, 29.0],
        ];
    }

    public function test_calculates_score_from_addition_expression(): void
    {
        $res = $this->calculator->calculateFromScore('10+12+10', 60, ScoreCalculator::MODE_FLOOR);
        $this->assertSame(32.0, $res['raw_score']);
        $this->assertSame(60.0, $res['max_score']);
        $this->assertSame(53, $res['final_score']);
        $this->assertSame(53.33, $res['decimal_score']);

        $decimalRes = $this->calculator->calculateFromScore('15,5 + 14.5', 55, ScoreCalculator::MODE_FLOOR);
        $this->assertSame(30.0, $decimalRes['raw_score']);
        $this->assertSame(54, $decimalRes['final_score']);
        $this->assertSame(54.55, $decimalRes['decimal_score']);
    }

    public function test_supports_round_ceiling_and_decimal_modes(): void
    {
        $this->assertSame(53, $this->calculator->convert(32, 60, ScoreCalculator::MODE_ROUND));
        $this->assertSame(54, $this->calculator->convert(32, 60, ScoreCalculator::MODE_CEILING));
        $this->assertSame(53.33, $this->calculator->convert(32, 60, ScoreCalculator::MODE_DECIMAL));
    }

    public function test_rejects_score_exceeding_max_score(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calculator->calculateFromScore('40+25', 60);
    }

    public function test_rejects_invalid_expression_syntax(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calculator->calculateFromScore('10+abc', 60);
    }
}
