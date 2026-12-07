import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCOPES = 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
const ROUNDING_MODES = new Set(['FLOOR', 'ROUND', 'CEILING', 'DECIMAL']);

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function loadCredentials() {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (rawJson) {
        const decoded = rawJson.trim().startsWith('{')
            ? rawJson
            : Buffer.from(rawJson, 'base64').toString('utf8');
        const parsed = JSON.parse(decoded);
        if (parsed.private_key && parsed.client_email) {
            return parsed;
        }
    }

    if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
        return {
            project_id: process.env.FIREBASE_PROJECT_ID || 'sistem-nilai-7e68e',
            client_email: process.env.FIREBASE_CLIENT_EMAIL,
            private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            token_uri: 'https://oauth2.googleapis.com/token',
        };
    }

    const localCredsPath = path.resolve(process.cwd(), 'PRD.json');
    if (fs.existsSync(localCredsPath)) {
        return JSON.parse(fs.readFileSync(localCredsPath, 'utf8'));
    }

    throw new Error('Kredensial Firebase belum dikonfigurasi di Environment Variables.');
}

function getDatabaseUrl(creds) {
    const configured = process.env.FIREBASE_DATABASE_URL;
    if (configured && configured.trim() !== '') {
        return configured.trim().replace(/\/+$/, '');
    }

    const projectId = creds.project_id || process.env.FIREBASE_PROJECT_ID || 'sistem-nilai-7e68e';

    return `https://${projectId}-default-rtdb.firebaseio.com`;
}

async function getAccessToken(creds) {
    const now = Math.floor(Date.now() / 1000);
    if (cachedToken && now < cachedTokenExpiresAt - 120) {
        return cachedToken;
    }

    const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claims = Buffer.from(JSON.stringify({
        iss: creds.client_email,
        scope: SCOPES,
        aud: tokenUri,
        iat: now,
        exp: now + 3600,
    })).toString('base64url');

    const unsigned = `${header}.${claims}`;
    const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(creds.private_key, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const response = await fetch(tokenUri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion,
        }),
    });

    const data = await response.json();
    if (!response.ok || !data.access_token) {
        throw new Error(`Gagal autentikasi Firebase (HTTP ${response.status}).`);
    }

    cachedToken = data.access_token;
    cachedTokenExpiresAt = now + Number(data.expires_in || 3600);

    return cachedToken;
}

function computeDecimalScore(rawScore, maxScore) {
    const scaled = Number((((Number(rawScore) / Number(maxScore)) * 100).toPrecision(12)));

    return Math.round(scaled * 100) / 100;
}

function convertScore(rawScore, maxScore, roundingMode = 'FLOOR') {
    const raw = Number(rawScore);
    const max = Number(maxScore);
    if (!Number.isFinite(raw) || !Number.isFinite(max) || max <= 0) {
        throw new Error('Skor maksimal harus lebih besar dari 0.');
    }
    if (raw < 0) {
        throw new Error('Jumlah skor tidak boleh bernilai negatif.');
    }
    if (raw > max) {
        throw new Error(`Jumlah skor (${raw}) melebihi skor maksimal (${max}).`);
    }

    const mode = String(roundingMode || 'FLOOR').toUpperCase();
    const scaled = Number((((raw / max) * 100).toPrecision(12)));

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

function normalizeMeta(input = {}) {
    const examType = String(input.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS';
    const rawRounding = String(input.rounding_mode || 'FLOOR').toUpperCase();
    const roundingMode = ROUNDING_MODES.has(rawRounding) ? rawRounding : 'FLOOR';
    const maxScore = Number(input.max_score ?? 60);
    if (!Number.isFinite(maxScore) || maxScore <= 0) {
        throw new Error('Skor maksimal harus lebih besar dari 0.');
    }

    return {
        exam_type: examType,
        subject: String(input.subject || '').trim(),
        max_score: maxScore,
        rounding_mode: roundingMode,
        class_name: String(input.class_name || '').trim(),
    };
}

function normalizeState(raw = {}) {
    const meta = normalizeMeta(raw && typeof raw.meta === 'object' ? raw.meta : {});
    const entriesObj = raw && raw.entries && typeof raw.entries === 'object' ? raw.entries : {};
    const entries = [];

    for (const [key, item] of Object.entries(entriesObj)) {
        if (!item || typeof item !== 'object') {
            continue;
        }
        const maxVal = Number(item.max_score || 0);
        const rawVal = Number(item.raw_score || 0);
        const decimalScore = item.decimal_score !== undefined && Number.isFinite(Number(item.decimal_score))
            ? Number(item.decimal_score)
            : (maxVal > 0 ? computeDecimalScore(rawVal, maxVal) : 0);
        entries.push({ ...item, id: String(item.id || key), decimal_score: decimalScore });
    }

    entries.sort((a, b) => {
        const subjCmp = String(a.subject || '').localeCompare(String(b.subject || ''), 'id');
        if (subjCmp !== 0) {
            return subjCmp;
        }
        const typeCmp = String(a.exam_type || '').localeCompare(String(b.exam_type || ''));
        if (typeCmp !== 0) {
            return typeCmp;
        }

        return Number(a.order_no || 0) - Number(b.order_no || 0);
    });

    return { meta, entries };
}

async function readJsonBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body;
    }
    if (typeof req.body === 'string' && req.body.trim() !== '') {
        return JSON.parse(req.body);
    }

    const chunks = [];
    for await (const chunk of req) {
        chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString('utf8').trim();

    return text ? JSON.parse(text) : {};
}

async function rtdbRequest(creds, token, pathSuffix, options = {}) {
    const url = `${getDatabaseUrl(creds)}${pathSuffix}`;
    const response = await fetch(url, {
        ...options,
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    });

    const text = await response.text();
    let payload = null;
    try {
        payload = text ? JSON.parse(text) : null;
    } catch {
        payload = text;
    }

    if (!response.ok) {
        const msg = (payload && typeof payload === 'object' && payload.error) ? payload.error : `HTTP ${response.status}`;
        throw new Error(`Firebase RTDB gagal: ${msg}`);
    }

    return payload;
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    try {
        const creds = loadCredentials();
        const token = await getAccessToken(creds);

        if (req.method === 'GET') {
            const raw = await rtdbRequest(creds, token, '/calculator.json', { method: 'GET' });
            const normalized = normalizeState(raw || {});

            return res.status(200).json({
                storage: 'firebase-rtdb',
                ...normalized,
            });
        }

        if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const action = String(body.action || '');

            if (action === 'meta') {
                const meta = normalizeMeta(body.meta || {});
                await rtdbRequest(creds, token, '/calculator/meta.json', {
                    method: 'PUT',
                    body: JSON.stringify(meta),
                });

                return res.status(200).json({ storage: 'firebase-rtdb', meta });
            }

            if (action === 'upsert') {
                const rawEntry = body.entry;
                if (!rawEntry || typeof rawEntry !== 'object' || !rawEntry.id || !rawEntry.student_name || !rawEntry.subject) {
                    return res.status(422).json({ message: 'Data siswa tidak lengkap.' });
                }

                const meta = body.meta ? normalizeMeta(body.meta) : null;
                const roundingMode = meta ? meta.rounding_mode : 'FLOOR';
                const finalScore = convertScore(rawEntry.raw_score, rawEntry.max_score, roundingMode);
                const decimalScore = computeDecimalScore(rawEntry.raw_score, rawEntry.max_score);

                const entry = {
                    id: String(rawEntry.id),
                    order_no: Math.max(1, Number(rawEntry.order_no) || 1),
                    exam_type: String(rawEntry.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS',
                    subject: String(rawEntry.subject).trim(),
                    student_name: String(rawEntry.student_name).trim(),
                    raw_score: Number(rawEntry.raw_score),
                    max_score: Number(rawEntry.max_score),
                    final_score: finalScore,
                    decimal_score: decimalScore,
                    updated_at: new Date().toISOString(),
                };

                if (meta) {
                    await rtdbRequest(creds, token, '/calculator/meta.json', {
                        method: 'PUT',
                        body: JSON.stringify(meta),
                    });
                }

                await rtdbRequest(creds, token, `/calculator/entries/${encodeURIComponent(entry.id)}.json`, {
                    method: 'PUT',
                    body: JSON.stringify(entry),
                });

                return res.status(200).json({ storage: 'firebase-rtdb', entry });
            }

            if (action === 'delete') {
                const id = String(body.id || '').trim();
                if (!id) {
                    return res.status(422).json({ message: 'ID baris tidak valid.' });
                }
                await rtdbRequest(creds, token, `/calculator/entries/${encodeURIComponent(id)}.json`, {
                    method: 'DELETE',
                });

                return res.status(200).json({ storage: 'firebase-rtdb', deleted: id });
            }

            if (action === 'sync') {
                const meta = normalizeMeta(body.meta || {});
                const list = Array.isArray(body.entries) ? body.entries : [];
                const entryMap = {};

                for (const item of list) {
                    if (!item || typeof item !== 'object') {
                        continue;
                    }
                    const id = String(item.id || `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
                    const maxScore = Number(item.max_score ?? meta.max_score);
                    const rawScore = Number(item.raw_score ?? 0);
                    const finalScore = convertScore(rawScore, maxScore, meta.rounding_mode);
                    const decimalScore = computeDecimalScore(rawScore, maxScore);

                    entryMap[id] = {
                        id,
                        order_no: Math.max(1, Number(item.order_no) || 1),
                        exam_type: String(item.exam_type || 'PTS').toUpperCase() === 'PAS' ? 'PAS' : 'PTS',
                        subject: String(item.subject || meta.subject || 'Umum').trim(),
                        student_name: String(item.student_name || '').trim(),
                        raw_score: rawScore,
                        max_score: maxScore,
                        final_score: finalScore,
                        decimal_score: decimalScore,
                        updated_at: item.updated_at || new Date().toISOString(),
                    };
                }

                await rtdbRequest(creds, token, '/calculator.json', {
                    method: 'PUT',
                    body: JSON.stringify({ meta, entries: entryMap }),
                });

                const normalized = normalizeState({ meta, entries: entryMap });

                return res.status(200).json({
                    storage: 'firebase-rtdb',
                    ...normalized,
                });
            }

            return res.status(422).json({ message: 'Aksi API tidak dikenali.' });
        }

        return res.status(405).json({ message: 'Method not allowed.' });
    } catch (err) {
        const message = err?.message || 'Kesalahan server Firebase.';
        const isValidation = message.includes('melebihi') || message.includes('harus lebih besar') || message.includes('negatif');

        return res.status(isValidation ? 422 : 502).json({ message });
    }
}
