import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleQishuiRequest } from '../../../src/nativeBridge/api/qishui.js';
import { resolveQishuiPublicAudio } from '../../../src/nativeBridge/api/qishuiPublicAudio.js';

// Public metadata and player responses must agree on the song and identify playable audio.
const playerUrl = 'https://media.example.com/player';
const standardUrl = 'https://media.example.com/standard.mp3';
const highUrl = 'https://media.example.com/high.mp3';
const seo = (overrides: Record<string, unknown> = {}) => ({
    seo_track: {
        track: { id: '123', duration: 180000, preview: { vid: 'preview-video' }, ...overrides },
    },
    track_player: { video_model: { video_id: 'full-video' }, url_player_info: playerUrl },
});
const entry = (url: string, quality = 'medium', duration = 180, extra: Record<string, unknown> = {}) => ({
    MainPlayUrl: url, BackupPlayUrl: [], Duration: duration, Format: 'mp3', Encrypt: 0,
    PlayAuth: '', Bitrate: quality === 'higher' ? 320000 : 128000, Quality: quality, ...extra,
});
const setup = (metadata: unknown, entries: unknown[]) => {
    const readJson = vi.fn(async (url: string) => url === playerUrl
        ? { Result: { Data: { PlayInfoList: entries } } }
        : metadata);
    const validate = vi.fn((url: string) => {
        if (!url.startsWith('https://media.example.com/')) throw new Error('untrusted URL');
        return url;
    });
    return { readJson, validate };
};

describe('Qishui public audio fallback', () => {
    it('fetches matching metadata and chooses the requested full-length quality', async () => {
        const { readJson, validate } = setup(seo(), [entry(standardUrl), entry(highUrl, 'higher')]);
        const result = await resolveQishuiPublicAudio('123', 'high', readJson, validate);
        expect(readJson.mock.calls[0][0]).toBe('https://beta-luna.douyin.com/luna/h5/seo_track?device_platform=web&track_id=123');
        expect(validate).toHaveBeenCalledWith(playerUrl);
        expect(readJson).toHaveBeenCalledWith(playerUrl);
        expect(result).toMatchObject({ url: highUrl, quality: 'high', preview: false, fetchedAt: expect.any(Number) });
    });

    it('marks a short-only stream as a preview and prefers full length over higher quality previews', async () => {
        const shortOnly = setup(seo(), [entry(highUrl, 'higher', 30)]);
        expect(await resolveQishuiPublicAudio('123', 'high', shortOnly.readJson, shortOnly.validate))
            .toMatchObject({ url: highUrl, preview: true });
        const mixed = setup(seo(), [entry(highUrl, 'higher', 30), entry(standardUrl)]);
        expect(await resolveQishuiPublicAudio('123', 'high', mixed.readJson, mixed.validate))
            .toMatchObject({ url: standardUrl, preview: false });
    });

    it('marks matching preview video IDs as previews even when duration is unavailable', async () => {
        const metadata = seo();
        metadata.track_player.video_model.video_id = 'preview-video';
        const { readJson, validate } = setup(metadata, [entry(standardUrl, 'medium', 180)]);
        expect(await resolveQishuiPublicAudio('123', 'standard', readJson, validate)).toMatchObject({ preview: true });
    });

    it('rejects a mismatched song before fetching player information', async () => {
        const { readJson, validate } = setup(seo({ id: '456' }), [entry(standardUrl)]);
        expect(await resolveQishuiPublicAudio('123', 'standard', readJson, validate)).toBeNull();
        expect(readJson).toHaveBeenCalledTimes(1);
    });

    it('rejects protected streams and untrusted media addresses', async () => {
        const { readJson, validate } = setup(seo(), [
            entry(standardUrl, 'medium', 180, { Encrypt: 1 }),
            entry(highUrl, 'higher', 180, { PlayAuth: 'secret' }),
            entry('https://evil.example/audio.mp3'),
        ]);
        expect(await resolveQishuiPublicAudio('123', 'high', readJson, validate)).toBeNull();
    });

    it('uses a trusted backup when the main address is unavailable', async () => {
        const { readJson, validate } = setup(seo(), [entry('https://evil.example/audio.mp3', 'medium', 180, {
            BackupPlayUrl: ['https://evil.example/backup.mp3', standardUrl],
        })]);
        expect(await resolveQishuiPublicAudio('123', 'standard', readJson, validate)).toMatchObject({ url: standardUrl });
    });

    it('rejects an untrusted player endpoint before fetching it', async () => {
        const metadata = seo();
        metadata.track_player.url_player_info = 'https://evil.example/player';
        const { readJson, validate } = setup(metadata, [entry(standardUrl)]);
        await expect(resolveQishuiPublicAudio('123', 'standard', readJson, validate)).rejects.toThrow('untrusted URL');
        expect(readJson).toHaveBeenCalledTimes(1);
    });
});

describe('Qishui bridge public audio fallback', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

    it('falls back from missing player info without sending credentials to public endpoints', async () => {
        const publicPlayer = 'https://v3-dy-o.zjcdn.com/player-info';
        const audio = 'https://v3-dy-o.zjcdn.com/audio.mp3';
        const metadata = seo();
        metadata.track_player.url_player_info = publicPlayer;
        const fetch = vi.fn<(url: string, options?: RequestInit) => Promise<Response>>(async url => {
            const path = new URL(url).pathname;
            if (path.endsWith('/client/token/get/')) return Response.json({ client_token: 'fixture-private-token' });
            if (path.endsWith('/media/mget/')) return Response.json({ data: { media_list: [{ media_id: '123', track_entity: {} }] } });
            if (path.endsWith('/seo_track')) return Response.json(metadata);
            if (url === publicPlayer) return Response.json({ Result: { Data: { PlayInfoList: [entry(audio)] } } });
            throw new Error(`Unexpected request: ${url}`);
        });
        vi.stubGlobal('fetch', fetch);
        expect(await handleQishuiRequest('audio', { id: '123', quality: 'standard' }))
            .toMatchObject({ ok: true, data: { url: audio, preview: false } });
        const publicCalls = fetch.mock.calls.filter(([url]) => new URL(url).pathname.endsWith('/seo_track') || url === publicPlayer);
        expect(publicCalls).toHaveLength(2);
        for (const [, options] of publicCalls) {
            expect(options?.credentials).toBe('omit');
            const headers = new Headers(options?.headers);
            expect(headers.has('cookie')).toBe(false);
            expect(headers.has('authorization')).toBe(false);
            expect(JSON.stringify(options)).not.toContain('fixture-private-token');
        }
    });
});

it('allows native audio fallback to respond after the normal bridge timeout', async () => {
    vi.useFakeTimers();
    const messaging = new EventTarget();
    const receive = (data: Record<string, unknown>) => messaging.dispatchEvent(
        Object.assign(new Event('message'), { source: messaging, data: { source: 'folia-extension-bridge', ...data } }),
    );
    Object.assign(messaging, {
        setTimeout,
        clearTimeout,
        postMessage(message: { type: string; id?: string }) {
            if (message.type === 'FOLIA_BRIDGE_PING') {
                receive({ type: 'FOLIA_BRIDGE_PONG', extId: 'folia-native-ios' });
            } else {
                setTimeout(() => receive({ type: 'FOLIA_API_RESPONSE', id: message.id, ok: true, data: 'audio' }), 166_000);
            }
        },
    });
    vi.stubGlobal('window', messaging);
    try {
        const { requestFoliaExtension } = await import('../../../src/services/foliaExtensionBridge');
        const result = expect(requestFoliaExtension({ provider: 'qishui', operation: 'audio' })).resolves.toBe('audio');
        await vi.advanceTimersByTimeAsync(166_000);
        await result;
    } finally {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    }
});
