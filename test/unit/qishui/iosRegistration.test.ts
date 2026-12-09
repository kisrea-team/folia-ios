import { expect, it, vi } from 'vitest';
import { registerIosHttpSources } from '@/services/onlineMusic/web/androidSources';
import { requestFoliaExtension } from '@/services/foliaExtensionBridge';
import { requestQishui } from '../../../sources/qishui/client/qishuiTransport';

// iOS registration connects the real Qishui transport to the native bridge.
vi.mock('@/services/foliaExtensionBridge', () => ({ requestFoliaExtension: vi.fn() }));
vi.mock('@/services/onlineMusic/web/androidBridgeFetch', () => ({
    androidBridgeBase: (provider: string) => `https://bridge.invalid/${provider}`,
    installAndroidBridgeFetch: vi.fn(),
}));

it('routes Qishui requests through the iOS bridge after registration', async () => {
    const response = { tracks: [{ id: 'song-1' }] };
    vi.mocked(requestFoliaExtension).mockResolvedValueOnce({ ok: true, data: response });

    expect(registerIosHttpSources()).toContain('qishui');
    await expect(requestQishui('search', { keyword: 'test' })).resolves.toEqual(response);
    expect(requestFoliaExtension).toHaveBeenCalledWith({
        provider: 'qishui', operation: 'search', params: { keyword: 'test' },
    });
});
