<?php

namespace App\Services\Firebase;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class RealtimeDatabaseService
{
    private const SCOPES = 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';

    /** @var array<string, mixed> */
    private static array $memoryState = [
        'meta' => [
            'exam_type' => 'PTS',
            'subject' => '',
            'max_score' => 60,
            'rounding_mode' => 'FLOOR',
            'class_name' => '',
        ],
        'entries' => [],
    ];

    /** @var array<string, mixed>|null */
    private ?array $credentials = null;

    public static function resetMemory(): void
    {
        self::$memoryState = [
            'meta' => [
                'exam_type' => 'PTS',
                'subject' => '',
                'max_score' => 60,
                'rounding_mode' => 'FLOOR',
                'class_name' => '',
            ],
            'entries' => [],
        ];
    }

    /**
     * @return array{meta: array<string, mixed>, entries: array<int, array<string, mixed>>}
     */
    public function getCalculatorState(): array
    {
        if ($this->isMemoryMode()) {
            return $this->normalizeState(self::$memoryState);
        }

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->timeout(15)
            ->get($this->databaseUrl().'/calculator.json');

        $this->ensureSuccess($response, 'memuat data dari Firebase Realtime Database');
        $raw = $response->json();

        return $this->normalizeState(is_array($raw) ? $raw : []);
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return array<string, mixed>
     */
    public function saveMeta(array $meta): array
    {
        $normalized = $this->normalizeMeta($meta);

        if ($this->isMemoryMode()) {
            self::$memoryState['meta'] = $normalized;

            return $normalized;
        }

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->asJson()
            ->timeout(15)
            ->put($this->databaseUrl().'/calculator/meta.json', $normalized);

        $this->ensureSuccess($response, 'menyimpan pengaturan ujian');

        return $normalized;
    }

    /**
     * @param  array<string, mixed>  $entry
     * @param  array<string, mixed>|null  $meta
     * @return array<string, mixed>
     */
    public function upsertEntry(array $entry, ?array $meta = null): array
    {
        $id = (string) $entry['id'];

        if ($this->isMemoryMode()) {
            if ($meta !== null) {
                self::$memoryState['meta'] = $this->normalizeMeta($meta);
            }
            self::$memoryState['entries'][$id] = $entry;

            return $entry;
        }

        if ($meta !== null) {
            $this->saveMeta($meta);
        }

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->asJson()
            ->timeout(15)
            ->put($this->databaseUrl().'/calculator/entries/'.rawurlencode($id).'.json', $entry);

        $this->ensureSuccess($response, 'menyimpan skor siswa');

        return $entry;
    }

    public function deleteEntry(string $id): void
    {
        if ($this->isMemoryMode()) {
            unset(self::$memoryState['entries'][$id]);

            return;
        }

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->timeout(15)
            ->delete($this->databaseUrl().'/calculator/entries/'.rawurlencode($id).'.json');

        $this->ensureSuccess($response, 'menghapus skor siswa');
    }

    /**
     * Replace full calculator state atomically while storing entries keyed by ID.
     *
     * @param  array<string, mixed>  $meta
     * @param  array<int, array<string, mixed>>  $entries
     * @return array{meta: array<string, mixed>, entries: array<int, array<string, mixed>>}
     */
    public function replaceAll(array $meta, array $entries): array
    {
        $normalizedMeta = $this->normalizeMeta($meta);
        $entryMap = [];
        foreach ($entries as $entry) {
            $id = (string) ($entry['id'] ?? '');
            if ($id !== '') {
                $entryMap[$id] = $entry;
            }
        }

        if ($this->isMemoryMode()) {
            self::$memoryState = [
                'meta' => $normalizedMeta,
                'entries' => $entryMap,
            ];

            return $this->normalizeState(self::$memoryState);
        }

        $payload = [
            'meta' => $normalizedMeta,
            'entries' => $entryMap === [] ? (object) [] : $entryMap,
        ];

        $response = Http::withToken($this->getAccessToken())
            ->acceptJson()
            ->asJson()
            ->timeout(15)
            ->put($this->databaseUrl().'/calculator.json', $payload);

        $this->ensureSuccess($response, 'menyinkronkan seluruh data');

        return $this->normalizeState([
            'meta' => $normalizedMeta,
            'entries' => $entryMap,
        ]);
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array{meta: array<string, mixed>, entries: array<int, array<string, mixed>>}
     */
    private function normalizeState(array $raw): array
    {
        $meta = $this->normalizeMeta(is_array($raw['meta'] ?? null) ? $raw['meta'] : []);
        $rawEntries = is_array($raw['entries'] ?? null) ? $raw['entries'] : [];

        $entries = [];
        foreach ($rawEntries as $key => $item) {
            if (! is_array($item)) {
                continue;
            }
            $item['id'] = (string) ($item['id'] ?? $key);
            if (! isset($item['decimal_score']) && ((float) ($item['max_score'] ?? 0)) > 0) {
                $item['decimal_score'] = round((((float) ($item['raw_score'] ?? 0)) / (float) $item['max_score']) * 100, 2);
            }
            $entries[] = $item;
        }

        usort($entries, function (array $a, array $b): int {
            $subjCmp = strcmp((string) ($a['subject'] ?? ''), (string) ($b['subject'] ?? ''));
            if ($subjCmp !== 0) {
                return $subjCmp;
            }
            $typeCmp = strcmp((string) ($a['exam_type'] ?? ''), (string) ($b['exam_type'] ?? ''));
            if ($typeCmp !== 0) {
                return $typeCmp;
            }

            return ((int) ($a['order_no'] ?? 0)) <=> ((int) ($b['order_no'] ?? 0));
        });

        return [
            'meta' => $meta,
            'entries' => $entries,
        ];
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return array<string, mixed>
     */
    private function normalizeMeta(array $meta): array
    {
        $examType = strtoupper((string) ($meta['exam_type'] ?? 'PTS')) === 'PAS' ? 'PAS' : 'PTS';
        $maxScore = (float) ($meta['max_score'] ?? 60);
        if ($maxScore <= 0) {
            $maxScore = 60;
        }

        return [
            'exam_type' => $examType,
            'subject' => trim((string) ($meta['subject'] ?? '')),
            'max_score' => $maxScore,
            'rounding_mode' => strtoupper((string) ($meta['rounding_mode'] ?? 'FLOOR')),
            'class_name' => trim((string) ($meta['class_name'] ?? '')),
        ];
    }

    private function isMemoryMode(): bool
    {
        return (string) config('firebase.driver', 'firebase') === 'memory';
    }

    private function databaseUrl(): string
    {
        return rtrim((string) config('firebase.database_url'), '/');
    }

    private function getAccessToken(): string
    {
        $creds = $this->loadCredentials();
        $cacheKey = 'firebase_rtdb_token_'.md5((string) ($creds['project_id'] ?? 'default'));

        $cached = Cache::get($cacheKey);
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $tokenUri = (string) ($creds['token_uri'] ?? 'https://oauth2.googleapis.com/token');
        $now = time();
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->base64UrlEncode((string) json_encode([
            'iss' => $creds['client_email'],
            'scope' => self::SCOPES,
            'aud' => $tokenUri,
            'iat' => $now,
            'exp' => $now + 3600,
        ]));

        $unsigned = $header.'.'.$claims;
        $signature = '';
        $ok = openssl_sign($unsigned, $signature, (string) $creds['private_key'], OPENSSL_ALGO_SHA256);
        if (! $ok) {
            throw new RuntimeException('Gagal menandatangani token Firebase service account.');
        }

        $response = Http::asForm()
            ->timeout(15)
            ->post($tokenUri, [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $unsigned.'.'.$this->base64UrlEncode($signature),
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Gagal memperoleh token OAuth Firebase (HTTP '.$response->status().').');
        }

        $token = (string) $response->json('access_token', '');
        if ($token === '') {
            throw new RuntimeException('Respon OAuth Firebase tidak menyertakan access_token.');
        }

        $expiresIn = max(60, (int) $response->json('expires_in', 3600) - 300);
        Cache::put($cacheKey, $token, $expiresIn);

        return $token;
    }

    /**
     * @return array<string, mixed>
     */
    private function loadCredentials(): array
    {
        if ($this->credentials !== null) {
            return $this->credentials;
        }

        $path = (string) config('firebase.credentials_path', 'PRD.json');
        $resolved = preg_match('/^([A-Za-z]:[\\\\\\/]|\\/)/', $path) === 1 ? $path : base_path($path);

        if (! is_file($resolved)) {
            throw new RuntimeException('File kredensial Firebase tidak ditemukan.');
        }

        $raw = file_get_contents($resolved);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (! is_array($decoded) || empty($decoded['private_key']) || empty($decoded['client_email'])) {
            throw new RuntimeException('Format kredensial service account Firebase tidak valid.');
        }

        $this->credentials = $decoded;

        return $this->credentials;
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function ensureSuccess(Response $response, string $context): void
    {
        if ($response->successful()) {
            return;
        }

        $message = (string) ($response->json('error') ?? $response->body());
        throw new RuntimeException("Firebase RTDB gagal saat {$context} (HTTP {$response->status()}): {$message}");
    }
}
