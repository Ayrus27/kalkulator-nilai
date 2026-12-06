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
    public function test_converts_all_prd_reference_scores_with_floor(float $raw, float $max, int $expected): void
    {
        $this->assertSame($expected, $this->calculator->convert($raw, $max, ScoreCalculator::MODE_FLOOR));
    }

    /**
     * @return array<string, array{float, float, int}>
     */
    public static function prdReferenceProvider(): array
    {
        return [
            'max 60 raw 32' => [32, 60, 53],
            'max 60 raw 31' => [31, 60, 51],
            'max 60 raw 53' => [53, 60, 88],
            'max 60 raw 49' => [49, 60, 81],
            'max 60 raw 55' => [55, 60, 91],
            'max 55 raw 23' => [23, 55, 41],
            'max 55 raw 37' => [37, 55, 67],
            'max 55 raw 46' => [46, 55, 83],
            'max 55 raw 52' => [52, 55, 94],
            'max 55 raw 14' => [14, 55, 25],
            'max 55 raw 29' => [29, 55, 52],
            'floating point exact ratio 29/100' => [29, 100, 29],
        ];
    }

    public function test_calculates_score_from_correct_and_wrong_counts(): void
    {
        // Auto total: 32 benar + 28 salah = 60 soal => floor((32/60)*100) = 53 (Remedial)
        $res1 = $this->calculator->convertFromCorrectWrong(32, 28);
        $this->assertSame(60, $res1['total_questions']);
        $this->assertSame(53, $res1['final_score']);
        $this->assertSame('Remedial', $res1['status']);

        // Explicit total: 52 benar + 3 salah = 55 soal => floor((52/55)*100) = 94 (Tuntas)
        $res2 = $this->calculator->convertFromCorrectWrong(52, 3, 55, ScoreCalculator::MODE_FLOOR, 75);
        $this->assertSame(55, $res2['total_questions']);
        $this->assertSame(94, $res2['final_score']);
        $this->assertSame('Tuntas', $res2['status']);
    }

    public function test_supports_round_ceiling_and_decimal_modes(): void
    {
        $this->assertSame(53, $this->calculator->convert(32, 60, ScoreCalculator::MODE_ROUND));
        $this->assertSame(54, $this->calculator->convert(32, 60, ScoreCalculator::MODE_CEILING));
        $this->assertSame(53.33, $this->calculator->convert(32, 60, ScoreCalculator::MODE_DECIMAL));
    }

    public function test_rejects_correct_plus_wrong_exceeding_total_questions(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calculator->convertFromCorrectWrong(40, 25, 60);
    }

    public function test_rejects_zero_total_questions(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calculator->convertFromCorrectWrong(0, 0);
    }
}
