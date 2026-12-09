import { afterEach, describe, expect, it, vi } from 'vitest';

const cdnUrl = 'https://m10.music.126.net/track.mp3';
const playableUrl = 'capacitor://localhost/_capacitor_file_/track.mp3';

const bridgeWith = async (mode: string, playable: boolean) => {
    vi.resetModules();
    vi.stubEnv('VITE_IOS_NATIVE_SOURCES', mode);
    const fetch = vi.fn().mockImplementation(async () => {
        if (!playable) throw new TypeError('CORS');
        return new Response(null, { status: 206 });
    });
    const registerRemoteAudio = vi.fn().mockResolvedValue({ url: playableUrl });
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('window', {
        Capacitor: { getPlatform: () => 'ios', Plugins: { FoliaNative: { registerRemoteAudio } } },
    });
    vi.stubGlobal('localStorage', { getItem: () => null });
    const { proxyNativeRemoteAudioUrl } = await import('../../../src/services/nativeRemoteAudio');
    return { fetch, registerRemoteAudio, proxyNativeRemoteAudioUrl };
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('iOS CDN audio fallback', () => {
    it('streams an external source directly when its CDN supports CORS', async () => {
        const bridge = await bridgeWith('false', true);
        expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl)).toBe(cdnUrl);
        expect(bridge.fetch).toHaveBeenCalled();
        expect(bridge.registerRemoteAudio).not.toHaveBeenCalled();
    });

    it('uses native audio for an external source when its CDN blocks CORS', async () => {
        const bridge = await bridgeWith('false', false);
        expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl)).toBe(playableUrl);
        expect(bridge.registerRemoteAudio).toHaveBeenCalledWith({ url: cdnUrl });
    });

    it('preserves local playback URLs without probing or downloading', async () => {
        const bridge = await bridgeWith('false', false);
        for (const url of [playableUrl, 'blob:capacitor://localhost/track', 'data:audio/mpeg;base64,AA==']) {
            expect(await bridge.proxyNativeRemoteAudioUrl(url)).toBe(url);
        }
        expect(bridge.fetch).not.toHaveBeenCalled();
        expect(bridge.registerRemoteAudio).not.toHaveBeenCalled();
    });

    it('does not start an external source download after a newer play request', async () => {
        const bridge = await bridgeWith('false', false);
        let current = true;
        bridge.fetch.mockImplementationOnce(async () => {
            current = false;
            throw new TypeError('CORS');
        });
        expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl, () => current)).toBe(cdnUrl);
        expect(bridge.registerRemoteAudio).not.toHaveBeenCalled();
    });

    it('keeps the original URL if the native bridge rejects the destination', async () => {
        const bridge = await bridgeWith('false', false);
        const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            bridge.registerRemoteAudio.mockRejectedValueOnce(new Error('Destination unavailable'));
            expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl)).toBe(cdnUrl);
            expect(warning).toHaveBeenCalled();
        } finally {
            warning.mockRestore();
        }
    });

    it('streams directly if the WebView can read an anonymous range response', async () => {
        const bridge = await bridgeWith('true', true);
        expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl)).toBe(cdnUrl);
        expect(bridge.fetch).toHaveBeenCalledWith(cdnUrl, expect.objectContaining({
            headers: { Range: 'bytes=0-0' },
            credentials: 'omit',
        }));
        expect(bridge.registerRemoteAudio).not.toHaveBeenCalled();
    });

    it('uses native audio when the browser range request fails', async () => {
        const bridge = await bridgeWith('true', false);
        expect(await bridge.proxyNativeRemoteAudioUrl(cdnUrl)).toBe(playableUrl);
        expect(bridge.registerRemoteAudio).toHaveBeenCalledWith({ url: cdnUrl });
    });
});
