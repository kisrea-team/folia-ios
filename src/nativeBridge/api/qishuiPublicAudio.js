// Public, credential-free playback route based on music-lib's Soda provider (AGPL-3.0).
// Reference: https://github.com/guohuiyuan/music-lib/tree/c7e268f/soda
const PUBLIC_TRACK_URL = 'https://beta-luna.douyin.com/luna/h5/seo_track';

export const LEVELS = { medium: 'standard', higher: 'high', highest: 'high', lossless: 'lossless', hi_res: 'hires' };
export const rank = value => ['standard', 'high', 'lossless', 'hires'].indexOf(value);

const readVideoModel = (value) => {
    if (typeof value !== 'string') return value;
    try { return JSON.parse(value); } catch { return null; }
};

const isPreview = (track, model, entry) => {
    if (track.preview?.vid && track.preview.vid === model?.video_id) return true;
    const fullDuration = Number(track.duration) / 1000;
    const duration = Number(entry.Duration);
    if (duration > 0 && fullDuration > duration + 5) return true;
    if (/preview|试听/i.test(entry.Quality || '')) return true;
    const bitrate = Number(entry.Bitrate);
    const kbps = bitrate >= 1000 ? bitrate / 1000 : bitrate;
    if (kbps > 0 && kbps < 32) return true;
    const effectiveKbps = Number(entry.Size) * 8 / 1000 / (duration || fullDuration);
    return effectiveKbps > 0 && effectiveKbps < 32;
};

export const resolveQishuiPublicAudio = async (id, requestedQuality, readJson, validateMediaUrl) => {
    const query = new URLSearchParams({ device_platform: 'web', track_id: id });
    const data = await readJson(`${PUBLIC_TRACK_URL}?${query}`);
    const track = data?.seo_track?.track;
    const player = data?.track_player;
    if (Number(data?.status_code ?? 0) !== 0 || String(track?.id) !== id || !player?.url_player_info) return null;

    const media = await readJson(validateMediaUrl(player.url_player_info));
    const entries = media?.Result?.Data?.PlayInfoList;
    if (!Array.isArray(entries)) return null;
    const model = readVideoModel(player.video_model);
    const candidates = [];
    for (const entry of entries) {
        if (!entry || entry.PlayAuth || entry.play_auth || entry.SpadeA || entry.spade_a
      || Number(entry.Encrypt || 0) !== 0) continue;
        let url;
        for (const raw of [entry.MainPlayUrl, entry.BackupPlayUrl].flat()) {
            if (typeof raw !== 'string' || !raw) continue;
            try { url = validateMediaUrl(raw); break; } catch { /* Try the backup URL. */ }
        }
        if (!url) continue;
        const quality = Object.hasOwn(LEVELS, entry.Quality) ? LEVELS[entry.Quality] : 'standard';
        candidates.push({ url, quality, bitrate: Number(entry.Bitrate) || 0,
            preview: isPreview(track, model, entry) });
    }

    const full = candidates.filter(entry => !entry.preview);
    const playable = full.length ? full : candidates;
    const allowed = playable.filter(entry => rank(entry.quality) <= rank(requestedQuality));
    const selected = (allowed.length ? allowed : playable)
        .sort((a, b) => rank(b.quality) - rank(a.quality) || b.bitrate - a.bitrate)[0];
    if (!selected) return null;
    const clipStartMs = Number(track.preview?.start);
    const expiresAt = Number(player.expire_at) * 1000;
    const fetchedAt = Date.now();
    return { url: selected.url, quality: selected.quality, preview: selected.preview, fetchedAt,
        ...(expiresAt > fetchedAt ? { expiresAt } : {}),
        ...(selected.preview && clipStartMs > 0 ? { clipStartMs } : {}) };
};
