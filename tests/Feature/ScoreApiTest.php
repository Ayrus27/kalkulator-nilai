<?php

namespace Tests\Feature;

use App\Services\Firebase\RealtimeDatabaseService;
use Tests\TestCase;

class ScoreApiTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        RealtimeDatabaseService::resetMemory();
    }

    public function test_can_read_upsert_sync_and_delete_scores_via_api(): void
    {
        $this->getJson('/api/scores')
            ->assertOk()
            ->assertJsonPath('storage', 'firebase-rtdb')
            ->assertJsonPath('meta.max_score', 60)
            ->assertJsonCount(0, 'entries');

        $this->postJson('/api/scores', [
            'action' => 'upsert',
            'meta' => [
                'exam_type' => 'PTS',
                'subject' => 'Matematika',
                'max_score' => 60,
                'rounding_mode' => 'FLOOR',
            ],
            'entry' => [
                'id' => 'std_1',
                'order_no' => 1,
                'exam_type' => 'PTS',
                'subject' => 'Matematika',
                'student_name' => 'Aulia Rahman',
                'raw_score' => 32,
                'max_score' => 60,
            ],
        ])->assertOk()
            ->assertJsonPath('entry.final_score', 53)
            ->assertJsonPath('entry.decimal_score', 53.33);

        $this->getJson('/api/scores')
            ->assertOk()
            ->assertJsonCount(1, 'entries')
            ->assertJsonPath('entries.0.student_name', 'Aulia Rahman')
            ->assertJsonPath('entries.0.decimal_score', 53.33);

        $this->postJson('/api/scores', [
            'action' => 'sync',
            'meta' => [
                'exam_type' => 'PAS',
                'subject' => 'IPA',
                'max_score' => 55,
                'rounding_mode' => 'FLOOR',
            ],
            'entries' => [
                [
                    'id' => 'std_sync_1',
                    'order_no' => 1,
                    'exam_type' => 'PAS',
                    'subject' => 'IPA',
                    'student_name' => 'Budi Santoso',
                    'raw_score' => 29,
                    'max_score' => 55,
                ],
            ],
        ])->assertOk()
            ->assertJsonPath('entries.0.final_score', 52)
            ->assertJsonPath('entries.0.decimal_score', 52.73);

        $this->postJson('/api/scores', [
            'action' => 'delete',
            'id' => 'std_sync_1',
        ])->assertOk()->assertJsonPath('deleted', 'std_sync_1');

        $this->getJson('/api/scores')
            ->assertOk()
            ->assertJsonCount(0, 'entries');
    }

    public function test_rejects_raw_score_exceeding_max_score(): void
    {
        $this->postJson('/api/scores', [
            'action' => 'upsert',
            'meta' => [
                'exam_type' => 'PAS',
                'subject' => 'IPA',
                'max_score' => 55,
                'rounding_mode' => 'FLOOR',
            ],
            'entry' => [
                'id' => 'std_bad',
                'order_no' => 1,
                'exam_type' => 'PAS',
                'subject' => 'IPA',
                'student_name' => 'Budi',
                'raw_score' => 60,
                'max_score' => 55,
            ],
        ])->assertStatus(422);
    }
}
