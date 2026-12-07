<?php

namespace App\Http\Controllers;

use App\Services\Firebase\RealtimeDatabaseService;
use App\Services\ScoreCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use Throwable;

class ScoreApiController extends Controller
{
    public function __construct(
        private readonly RealtimeDatabaseService $rtdb,
        private readonly ScoreCalculator $calculator,
    ) {}

    public function index(): JsonResponse
    {
        try {
            $state = $this->rtdb->getCalculatorState();

            return response()->json([
                'storage' => 'firebase-rtdb',
                'meta' => $state['meta'],
                'entries' => $state['entries'],
            ]);
        } catch (Throwable $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 502);
        }
    }

    public function store(Request $request): JsonResponse
    {
        $action = (string) $request->input('action', '');

        try {
            if ($action === 'meta') {
                $meta = $this->validateMeta($request->input('meta', []));
                $savedMeta = $this->rtdb->saveMeta($meta);

                return response()->json([
                    'storage' => 'firebase-rtdb',
                    'meta' => $savedMeta,
                ]);
            }

            if ($action === 'upsert') {
                $validated = $request->validate([
                    'entry' => ['required', 'array'],
                    'entry.id' => ['required', 'string', 'max:80'],
                    'entry.order_no' => ['required', 'integer', 'min:1'],
                    'entry.exam_type' => ['required', Rule::in(['PTS', 'PAS'])],
                    'entry.subject' => ['required', 'string', 'max:120'],
                    'entry.student_name' => ['required', 'string', 'max:150'],
                    'entry.raw_score' => ['required', 'numeric', 'min:0'],
                    'entry.max_score' => ['required', 'numeric', 'gt:0'],
                ]);

                $meta = $request->has('meta') ? $this->validateMeta($request->input('meta', [])) : null;
                $roundingMode = (string) ($meta['rounding_mode'] ?? ScoreCalculator::MODE_FLOOR);
                $calc = $this->calculator->calculateFromScore(
                    (float) $validated['entry']['raw_score'],
                    (float) $validated['entry']['max_score'],
                    $roundingMode,
                );

                $entry = [
                    'id' => (string) $validated['entry']['id'],
                    'order_no' => (int) $validated['entry']['order_no'],
                    'exam_type' => (string) $validated['entry']['exam_type'],
                    'subject' => trim((string) $validated['entry']['subject']),
                    'student_name' => trim((string) $validated['entry']['student_name']),
                    'raw_score' => $calc['raw_score'],
                    'max_score' => $calc['max_score'],
                    'final_score' => $calc['final_score'],
                    'decimal_score' => $calc['decimal_score'],
                    'updated_at' => now()->toIso8601String(),
                ];

                $saved = $this->rtdb->upsertEntry($entry, $meta);

                return response()->json([
                    'storage' => 'firebase-rtdb',
                    'entry' => $saved,
                ]);
            }

            if ($action === 'delete') {
                $validated = $request->validate([
                    'id' => ['required', 'string', 'max:80'],
                ]);

                $this->rtdb->deleteEntry((string) $validated['id']);

                return response()->json([
                    'storage' => 'firebase-rtdb',
                    'deleted' => (string) $validated['id'],
                ]);
            }

            if ($action === 'sync') {
                $meta = $this->validateMeta($request->input('meta', []));
                $rawEntries = $request->input('entries', []);
                if (! is_array($rawEntries)) {
                    return response()->json(['message' => 'Format daftar nilai tidak valid.'], 422);
                }

                $normalizedEntries = [];
                foreach ($rawEntries as $item) {
                    if (! is_array($item)) {
                        continue;
                    }
                    $calc = $this->calculator->calculateFromScore(
                        (float) ($item['raw_score'] ?? 0),
                        (float) ($item['max_score'] ?? $meta['max_score']),
                        (string) $meta['rounding_mode'],
                    );

                    $normalizedEntries[] = [
                        'id' => (string) ($item['id'] ?? uniqid('std_', true)),
                        'order_no' => max(1, (int) ($item['order_no'] ?? 1)),
                        'exam_type' => strtoupper((string) ($item['exam_type'] ?? 'PTS')) === 'PAS' ? 'PAS' : 'PTS',
                        'subject' => trim((string) ($item['subject'] ?? $meta['subject'] ?: 'Umum')),
                        'student_name' => trim((string) ($item['student_name'] ?? '')),
                        'raw_score' => $calc['raw_score'],
                        'max_score' => $calc['max_score'],
                        'final_score' => $calc['final_score'],
                        'decimal_score' => $calc['decimal_score'],
                        'updated_at' => (string) ($item['updated_at'] ?? now()->toIso8601String()),
                    ];
                }

                $saved = $this->rtdb->replaceAll($meta, $normalizedEntries);

                return response()->json([
                    'storage' => 'firebase-rtdb',
                    'meta' => $saved['meta'],
                    'entries' => $saved['entries'],
                ]);
            }

            return response()->json(['message' => 'Aksi API tidak dikenali.'], 422);
        } catch (InvalidArgumentException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        } catch (ValidationException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'errors' => $exception->errors(),
            ], 422);
        } catch (Throwable $exception) {
            return response()->json(['message' => $exception->getMessage()], 502);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateMeta(mixed $input): array
    {
        $data = is_array($input) ? $input : [];
        $examType = strtoupper((string) ($data['exam_type'] ?? 'PTS')) === 'PAS' ? 'PAS' : 'PTS';
        $roundingMode = strtoupper((string) ($data['rounding_mode'] ?? ScoreCalculator::MODE_FLOOR));
        if (! in_array($roundingMode, ScoreCalculator::ROUNDING_MODES, true)) {
            $roundingMode = ScoreCalculator::MODE_FLOOR;
        }

        $maxScore = (float) ($data['max_score'] ?? 60);
        if ($maxScore <= 0) {
            throw new InvalidArgumentException('Skor maksimal harus lebih besar dari 0.');
        }

        return [
            'exam_type' => $examType,
            'subject' => trim((string) ($data['subject'] ?? '')),
            'max_score' => $maxScore,
            'rounding_mode' => $roundingMode,
            'class_name' => trim((string) ($data['class_name'] ?? '')),
        ];
    }
}
