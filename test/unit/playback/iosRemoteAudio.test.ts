import { afterEach, expect, it, vi } from 'vitest';
import { proxyNativeRemoteAudioUrl } from '../../../src/services/nativeRemoteAudio';
import { iosAudioLoadStillWanted, startPlay } from '../../../src/components/app/playback/currentSong';

// The bridge promises stand in for two concurrent iOS downloads.
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

it('cancels only the superseded download and removes both timers once settled', async () => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_IOS_NATIVE_SOURCES', 'true');
    const pending = new Map<string, (value: { url: string }) => void>();
    const registerRemoteAudio = vi.fn(({ requestId }: { requestId: string }) =>
        new Promise<{ url: string }>(resolve => pending.set(requestId, resolve)));
    const cancelRemoteAudio = vi.fn(async ({ requestId }: { requestId: string }) => {
        pending.get(requestId)!({ url: '' });
    });
    vi.stubGlobal('window', { Capacitor: {
        getPlatform: () => 'ios', Plugins: { FoliaNative: { registerRemoteAudio, cancelRemoteAudio } },
    } });
    const first = proxyNativeRemoteAudioUrl('http://music.163.com/one', iosAudioLoadStillWanted(() => true));
    await vi.advanceTimersByTimeAsync(0);
    const second = proxyNativeRemoteAudioUrl('http://music.163.com/two', startPlay());
    await vi.advanceTimersByTimeAsync(0);
    const [firstId, secondId] = [...pending.keys()];
    await vi.advanceTimersByTimeAsync(200);
    expect(cancelRemoteAudio.mock.calls).toEqual([[{ requestId: firstId }]]);
    pending.get(secondId)!({ url: 'local-two' });
    expect(await second).toBe('local-two');
    await first;
    expect(vi.getTimerCount()).toBe(0);
});
