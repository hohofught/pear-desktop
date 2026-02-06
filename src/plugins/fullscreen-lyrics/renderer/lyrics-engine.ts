import { createSignal, Accessor, Setter } from 'solid-js';
import { jaroWinkler } from '@skyra/jaro-winkler';
import { LRC } from './parsers/lrc';
import { furiganaize, hangulize, hasJapanese } from './utils';

import type { MusicPlayer } from '@/types/music-player';

export type LyricLine = {
    time: number;
    duration?: number;
    text: string;
    furigana?: string; // HTML string with <ruby>
    translation?: string;
    hangul?: string;
};

export class LyricsEngine {
    public lyrics: Accessor<LyricLine[]>;
    private setLyrics: Setter<LyricLine[]>;

    public title: Accessor<string>;
    private setTitle: Setter<string>;

    public artist: Accessor<string>;
    private setArtist: Setter<string>;

    public album: Accessor<string>;
    private setAlbum: Setter<string>;

    public albumArt: Accessor<string>;
    private setAlbumArt: Setter<string>;

    public playlistName: Accessor<string>;
    private setPlaylistName: Setter<string>;

    public progress: Accessor<number>;
    private setProgress: Setter<number>;

    public duration: Accessor<number>;
    private setDuration: Setter<number>;

    public isPaused: Accessor<boolean>;
    private setIsPaused: Setter<boolean>;

    public isLiked: Accessor<boolean>;
    private setIsLiked: Setter<boolean>;

    public volume: Accessor<number>;
    private setVolumeSignal: Setter<number>;

    private api: MusicPlayer | null = null;
    private lastManualVolumeTime = 0;

    // 추천 메시지 노출 여부
    public showRecommendation: Accessor<boolean>;
    private setShowRecommendation: Setter<boolean>;

    private config: any = null;
    private currentFetchId = 0;
    private lastVideoId = '';

    constructor() {
        const [l, sl] = createSignal<LyricLine[]>([]);
        this.lyrics = l;
        this.setLyrics = sl;

        const [t, st] = createSignal('');
        this.title = t;
        this.setTitle = st;

        const [a, sa] = createSignal('');
        this.artist = a;
        this.setArtist = sa;

        const [al, sal] = createSignal('');
        this.album = al;
        this.setAlbum = sal;

        const [aa, saa] = createSignal('');
        this.albumArt = aa;
        this.setAlbumArt = saa;

        const [pn, spn] = createSignal('');
        this.playlistName = pn;
        this.setPlaylistName = spn;

        const [p, sp] = createSignal(0);
        this.progress = p;
        this.setProgress = sp;

        const [d, sd] = createSignal(0);
        this.duration = d;
        this.setDuration = sd;

        const [ip, sip] = createSignal(true);
        this.isPaused = ip;
        this.setIsPaused = sip;

        const [il, sil] = createSignal(false);
        this.isLiked = il;
        this.setIsLiked = sil;

        const [v, sv] = createSignal(100);
        this.volume = v;
        this.setVolumeSignal = sv;

        const [sr, ssr] = createSignal(false);
        this.showRecommendation = sr;
        this.setShowRecommendation = ssr;

        this.startObserver();
    }

    public setApi(api: MusicPlayer) {
        this.api = api;
    }

    public updateConfig(config: any) {
        this.config = config;
    }

    public setVolume(value: number) {
        this.lastManualVolumeTime = Date.now();
        this.setVolumeSignal(value);

        // 1. Official API (Value is 0-100)
        // Note: MusicPlayer.setVolume usually handles its own curve, 
        // but video.volume is linear amplitude.
        if (this.api) {
            this.api.setVolume(value);
            if (value > 0 && typeof (this.api as any).unMute === 'function') {
                (this.api as any).unMute();
            }
        } else {
            const video = document.querySelector('video');
            if (video) {
                // Apply Square Curve: YTM uses non-linear volume
                video.volume = Math.pow(value / 100, 2);
            }
        }

        // 2. Sync with YTM Player Bar
        const playerBar = document.querySelector<HTMLElement & { updateVolume: (v: number) => void }>('ytmusic-player-bar');
        if (playerBar && typeof playerBar.updateVolume === 'function') {
            playerBar.updateVolume(value);
        }

        // 3. Sync with native sliders (YTM uses 0-100)
        ['#volume-slider', '#expand-volume-slider'].forEach(selector => {
            const slider = document.querySelector<HTMLInputElement>(selector);
            if (slider) {
                slider.value = String(value);
                slider.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });

        // 4. Notify app-wide state
        window.ipcRenderer.send('peard:volume-changed', {
            state: value,
            isMuted: value === 0,
        });
    }

    private startObserver() {
        setInterval(() => {
            const playerBar = document.querySelector('ytmusic-player-bar');
            if (!playerBar) return;

            const title = playerBar.querySelector('.title')?.textContent?.trim()?.normalize('NFC') || '';
            const artist = playerBar.querySelector('.byline')?.textContent?.trim()?.normalize('NFC') || '';
            const albumArt = document.querySelector('#song-image img')?.getAttribute('src') || '';

            const bylineLinks = playerBar.querySelectorAll('.byline a');
            const album = bylineLinks.length > 1 ? bylineLinks[bylineLinks.length - 1].textContent?.trim()?.normalize('NFC') || '' : '';

            const likeButtonRenderer = document.querySelector('#like-button-renderer');
            const isLiked = likeButtonRenderer?.getAttribute('like-status') === 'LIKE';
            this.setIsLiked(isLiked);

            const playlist = document.querySelector('.ytmusic-browse-response .title')?.textContent?.trim() || '';
            this.setPlaylistName(playlist);

            const video = document.querySelector('video');
            let videoId = '';
            if (video) {
                this.setProgress(video.currentTime * 1000);
                this.setDuration(video.duration * 1000);
                this.setIsPaused(video.paused);

                if (Date.now() - this.lastManualVolumeTime > 1500) {
                    // Convert video.volume (linear) back to UI volume (0-100) using sqrt
                    const currentVol = Math.round(Math.sqrt(video.volume) * 100);
                    if (Math.abs(this.volume() - currentVol) > 1) { // 1% 이상의 소폭 변화만 반영하여 진동 방지
                        this.setVolumeSignal(currentVol);
                    }
                }

                const urlParams = new URLSearchParams(window.location.search);
                videoId = urlParams.get('v') || '';
            }

            if (title !== this.title() || artist !== this.artist() || (videoId && videoId !== this.lastVideoId)) {
                console.log('[FullscreenLyrics] Track changed:', title, '-', artist, ' (ID:', videoId, ')');
                this.setTitle(title);
                this.setArtist(artist);
                this.setAlbum(album);
                this.setAlbumArt(albumArt);
                this.lastVideoId = videoId;

                // 새로운 곡 시작 시 페칭 ID 증가 및 가사 초기화
                const fetchId = ++this.currentFetchId;
                this.fetchLyrics(title, artist, album, this.duration(), videoId, fetchId);
            }
        }, 500);
    }

    private async fetchLyrics(title: string, artist: string, album?: string, duration?: number, videoId?: string, fetchId?: number) {
        if (!title) return;

        // fetchId가 주어지지 않은 경우(수동 호출 등) 현재 최신 ID 사용
        const targetFetchId = fetchId ?? this.currentFetchId;

        const syncedLyricsContainer = document.querySelector('#synced-lyrics-container');
        this.setShowRecommendation(!syncedLyricsContainer || !syncedLyricsContainer.hasChildNodes());
        if (this.showRecommendation()) {
            setTimeout(() => this.setShowRecommendation(false), 5000);
        }

        try {
            // 공급자 순서 및 활성화 여부 확인
            const providers = this.config?.lyricsProviders || ['ytmusic', 'musixmatch', 'lrclib'];
            const enabled = this.config?.enabledLyricsProviders || ['ytmusic', 'musixmatch', 'lrclib'];

            for (const provider of providers) {
                if (!enabled.includes(provider)) continue;

                // 도중 곡이 바뀌었는지 체크
                if (targetFetchId !== this.currentFetchId) return;

                if (provider === 'ytmusic' && videoId) {
                    const ytLyrics = await this.fetchYTMusicLyrics(videoId);
                    if (targetFetchId !== this.currentFetchId) return;
                    if (ytLyrics && ytLyrics.length > 0 && ytLyrics.some(l => l.time > 0)) {
                        this.setLyrics(ytLyrics);
                        return;
                    }
                } else if (provider === 'musixmatch') {
                    const mxmLyrics = await this.fetchMusixMatchLyrics(title, artist, album, duration);
                    if (targetFetchId !== this.currentFetchId) return;
                    if (mxmLyrics) {
                        this.setLyrics(mxmLyrics);
                        return;
                    }
                } else if (provider === 'lrclib') {
                    const lrcLibLyrics = await this.fetchLRCLibLyrics(title, artist, album, duration);
                    if (targetFetchId !== this.currentFetchId) return;
                    if (lrcLibLyrics) {
                        this.setLyrics(lrcLibLyrics);
                        return;
                    }
                }
            }

            // 모든 공급자가 실패한 경우 가사 초기화
            if (targetFetchId === this.currentFetchId) {
                this.setLyrics([]);
            }
        } catch (e) {
            console.error('[FullscreenLyrics] Fetch error:', e);
            if (targetFetchId === this.currentFetchId) {
                this.setLyrics([]);
            }
        }
    }

    public async reprocessLyrics() {
        // 현재 가사가 없으면 패스
        if (this.lyrics().length === 0) return;

        // 원본 텍스트 유지를 위해 현재 상태를 복사하거나 새로 처리
        // processLyrics는 어차피 원본 text를 기반으로 재생성하므로 바로 호출해도 됨.
        // 다만 furigana/hangul 필드는 덮어씌워지므로 상관없음.
        const current = this.lyrics();
        const processed = await this.processLyrics(current);
        this.setLyrics(processed);
    }

    private async fetchMusixMatchLyrics(title: string, artist: string, album?: string, duration?: number): Promise<LyricLine[] | null> {
        try {
            const baseUrl = 'https://apic-desktop.musixmatch.com/ws/1.1/';
            const appId = 'web-desktop-app-v1.0';

            const [tStatus, tText] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', `${baseUrl}token.get?app_id=${appId}`, {});
            if (tStatus !== 200 || !tText) return null;

            let token;
            try {
                const tokenRes: any = JSON.parse(tText);
                token = tokenRes?.message?.body?.user_token;
            } catch (e) {
                console.warn('[FullscreenLyrics] MusixMatch token parse error:', e);
                return null;
            }
            if (!token) return null;

            const query = new URLSearchParams({
                app_id: appId,
                format: 'json',
                usertoken: token,
                q_track: title,
                q_artist: artist,
                ...(album ? { q_album: album } : {}),
                ...(duration ? { q_duration: (duration / 1000).toString() } : {}),
                namespace: 'lyrics_richsynched',
                subtitle_format: 'lrc',
            });

            const [sStatus, sText] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', `${baseUrl}macro.subtitles.get?${query}`, {});
            if (sStatus !== 200 || !sText) return null;

            let macroCalls;
            try {
                const data: any = JSON.parse(sText);
                macroCalls = data?.message?.body?.macro_calls;
            } catch (e) {
                console.warn('[FullscreenLyrics] MusixMatch search parse error:', e);
                return null;
            }
            const subtitle = macroCalls?.['track.subtitles.get']?.message?.body?.subtitle_list?.[0]?.subtitle?.subtitle_body;
            const plainBody = macroCalls?.['track.lyrics.get']?.message?.body?.lyrics?.lyrics_body;

            if (subtitle) {
                const parsed = LRC.parse(subtitle);
                return await this.processLyrics(parsed.lines.map(l => ({ time: l.timeInMs, text: l.text })));
            } else if (plainBody) {
                return await this.processLyrics(this.parsePlainLyrics(plainBody));
            }
            return null;
        } catch (e) {
            console.error('[FullscreenLyrics] MusixMatch error:', e);
            return null;
        }
    }

    private async fetchLRCLibLyrics(title: string, artist: string, album?: string, duration?: number): Promise<LyricLine[] | null> {
        try {
            const query = new URLSearchParams({
                artist_name: artist,
                track_name: title,
                ...(album ? { album_name: album } : {}),
            });
            const url = `https://lrclib.net/api/search?${query.toString()}`;
            const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {});
            if (status !== 200 || !text) return null;

            let results;
            try {
                results = JSON.parse(text);
            } catch (e) {
                console.warn('[FullscreenLyrics] LRCLib parse error:', e);
                return null;
            }
            if (!Array.isArray(results) || results.length === 0) return null;

            const sorted = results.filter((r: any) => {
                const ratio = jaroWinkler(artist.toLowerCase(), (r.artistName || '').toLowerCase());
                return ratio > 0.8;
            }).sort((a: any, b: any) => {
                if (duration) {
                    const diffA = Math.abs((a.duration || 0) - (duration / 1000));
                    const diffB = Math.abs((b.duration || 0) - (duration / 1000));
                    return diffA - diffB;
                }
                return 0;
            });

            const best = sorted[0] as any;
            if (!best || (duration && Math.abs((best.duration || 0) - (duration / 1000)) > 15)) return null;

            if (best.syncedLyrics) {
                const parsed = LRC.parse(best.syncedLyrics);
                return await this.processLyrics(parsed.lines.map(l => ({ time: l.timeInMs, text: l.text })));
            } else if (best.plainLyrics) {
                return await this.processLyrics(this.parsePlainLyrics(best.plainLyrics));
            }
            return null;
        } catch (e) {
            console.error('[FullscreenLyrics] LRCLib error:', e);
            return null;
        }
    }

    private async fetchYTMusicLyrics(videoId: string): Promise<LyricLine[] | null> {
        try {
            const proxiedEndpoint = 'https://ytmbrowseproxy.zvz.be/';
            const app = document.querySelector<any>('ytmusic-app');
            if (!app) return null;

            const nextData = await app.networkManager.fetch('/next', { videoId }) as any;
            const tabs = nextData?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
                ?.watchNextTabbedResultsRenderer?.tabs;

            if (!Array.isArray(tabs)) return null;

            const lyricsTab = tabs.find((it: any) => {
                const pageType = it?.tabRenderer?.endpoint?.browseEndpoint
                    ?.browseEndpointContextSupportedConfigs
                    ?.browseEndpointContextMusicConfig?.pageType;
                return pageType === 'MUSIC_PAGE_TYPE_TRACK_LYRICS';
            });

            if (!lyricsTab) return null;

            const browseId = (lyricsTab as any)?.tabRenderer?.endpoint?.browseEndpoint?.browseId;
            if (!browseId) return null;

            const browseUrl = `${proxiedEndpoint}browse`;
            const browseBody = {
                browseId,
                context: { client: { clientName: '26', clientVersion: '7.01.05' } }
            };

            const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', browseUrl, {
                method: 'POST',
                body: JSON.stringify(browseBody),
                headers: { 'Content-Type': 'application/json' }
            });

            if (status !== 200 || !text) return null;

            let resData;
            try {
                const resDataRaw: any = JSON.parse(text);
                resData = resDataRaw;
            } catch (e) {
                console.warn('[FullscreenLyrics] YTMusic parse error:', e);
                return null;
            }
            const contents = resData?.contents;
            if (!contents) return null;

            const syncedLines = contents?.elementRenderer?.newElement?.type
                ?.componentType?.model?.timedLyricsModel?.lyricsData?.timedLyricsData;

            if (Array.isArray(syncedLines) && syncedLines.length > 0) {
                const lines: LyricLine[] = syncedLines.map((it: any) => ({
                    time: parseInt(it.cueRange.startTimeMilliseconds),
                    text: it.lyricLine.trim() === '♪' ? '' : it.lyricLine.trim()
                }));
                return await this.processLyrics(lines);
            }

            const plainContent = contents?.messageRenderer?.text?.runs?.map((it: any) => it.text).join('\n') ||
                contents?.sectionListRenderer?.contents?.[0]?.musicDescriptionShelfRenderer?.description?.runs?.map((it: any) => it.text).join('\n');

            if (plainContent) {
                return await this.processLyrics(this.parsePlainLyrics(plainContent));
            }

            return null;
        } catch (e) {
            console.error('YTMusic Lyrics fetch error:', e);
            return null;
        }
    }

    private parsePlainLyrics(plain: string): LyricLine[] {
        return plain.split('\n')
            .filter(line => line.trim())
            .map((line, index) => ({
                time: index * 4000,
                text: line.trim()
            }));
    }


    private async processLyrics(lines: LyricLine[]): Promise<LyricLine[]> {
        const mode = this.config?.pronunciationMode || 'local';
        const processed = await Promise.all(lines.map(async (line) => {
            const isJa = hasJapanese(line.text);
            return {
                ...line,
                furigana: isJa ? await furiganaize(line.text) : undefined,
                hangul: (isJa && mode === 'local') ? await hangulize(line.text, 'ja') : undefined,
            };
        }));
        return processed;
    }
}

export const lyricsEngine = new LyricsEngine();
