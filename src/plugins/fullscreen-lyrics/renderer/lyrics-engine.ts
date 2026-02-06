import { createSignal, Accessor, Setter } from 'solid-js';
import { furiganaize, hangulize, hasJapanese } from './utils';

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

    // 추천 메시지 노출 여부
    public showRecommendation: Accessor<boolean>;
    private setShowRecommendation: Setter<boolean>;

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

    public setVolume(value: number) {
        const video = document.querySelector('video');
        if (video) {
            video.volume = value / 100;
            this.setVolumeSignal(value);
        }
    }

    private startObserver() {
        setInterval(() => {
            const playerBar = document.querySelector('ytmusic-player-bar');
            if (!playerBar) return;

            const title = playerBar.querySelector('.title')?.textContent?.trim() || '';
            const artist = playerBar.querySelector('.byline')?.textContent?.trim() || '';
            const albumArt = document.querySelector('#song-image img')?.getAttribute('src') || '';

            const bylineLinks = playerBar.querySelectorAll('.byline a');
            const album = bylineLinks.length > 1 ? bylineLinks[bylineLinks.length - 1].textContent?.trim() || '' : '';

            const likeButtonRenderer = document.querySelector('#like-button-renderer');
            const isLiked = likeButtonRenderer?.getAttribute('like-status') === 'LIKE';
            this.setIsLiked(isLiked);

            const playlist = document.querySelector('.ytmusic-browse-response .title')?.textContent?.trim() || '';
            this.setPlaylistName(playlist);

            const video = document.querySelector('video');
            if (video) {
                this.setProgress(video.currentTime * 1000);
                this.setDuration(video.duration * 1000);
                this.setIsPaused(video.paused);
                this.setVolumeSignal(video.volume * 100);
            }

            if (title !== this.title() || artist !== this.artist()) {
                console.log('[FullscreenLyrics] Track changed:', title, '-', artist);
                this.setTitle(title);
                this.setArtist(artist);
                this.setAlbum(album);
                this.setAlbumArt(albumArt);
                this.fetchLyrics(title, artist);
            }
        }, 500);
    }

    private async fetchLyrics(title: string, artist: string) {
        if (!title) return;

        // synced-lyrics 활성화 여부 대략적 확인 (DOM 기반)
        const syncedLyricsContainer = document.querySelector('#synced-lyrics-container');
        if (!syncedLyricsContainer || !syncedLyricsContainer.hasChildNodes()) {
            this.setShowRecommendation(true);
            setTimeout(() => this.setShowRecommendation(false), 5000); // 5초 후 메시지 숨김
        } else {
            this.setShowRecommendation(false);
        }

        try {
            // 일차적으로 LRCLib에서 시도 (가장 깔끔한 소스)
            const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
            const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {});

            if (status === 200) {
                const data = JSON.parse(text) as any;
                if (data.syncedLyrics) {
                    const lines = await this.processLyrics(this.parseLRCLyrics(data.syncedLyrics as string));
                    this.setLyrics(lines);
                    return;
                }
            }

            // 시차 폴백: 유튜브 뮤직 기본 자막(DOM) 시도
            const plainLyrics = this.fetchPlainLyricsFromDOM();
            if (plainLyrics.length > 0) {
                const lines = await this.processLyrics(plainLyrics);
                this.setLyrics(lines);
                return;
            }

            this.setLyrics([]);
        } catch (e) {
            console.error('Lyrics fetch error:', e);
            this.setLyrics([]);
        }
    }

    /**
     * DOM에서 유튜브 뮤직의 기본 일반 자막을 긁어옴
     */
    private fetchPlainLyricsFromDOM(): LyricLine[] {
        const lyricsRenderer = document.querySelector('ytmusic-description-shelf-renderer');
        if (!lyricsRenderer) return [];

        const description = lyricsRenderer.querySelector('#description');
        if (!description) return [];

        const lines: LyricLine[] = [];
        const text = description.textContent || '';
        text.split('\n').forEach((line, index) => {
            if (line.trim()) {
                lines.push({
                    time: index * 4000, // 일반 자막은 싱크가 없으므로 가상의 시간 배정 (추후 스크롤용)
                    text: line.trim()
                });
            }
        });
        return lines;
    }

    /**
     * 가사 데이터에 후리가나, 발음 등 추가 레이어 처리
     */
    private async processLyrics(lines: LyricLine[]): Promise<LyricLine[]> {
        const processed = await Promise.all(lines.map(async (line) => {
            const isJa = hasJapanese(line.text);
            return {
                ...line,
                furigana: isJa ? await furiganaize(line.text) : undefined,
                hangul: isJa ? await hangulize(line.text, 'ja') : undefined,
                // translation은 추후 AI 연동 시 추가
            };
        }));
        return processed;
    }

    private parseLRCLyrics(lrc: string): LyricLine[] {
        const lines: LyricLine[] = [];
        const regex = /\[(\d+):(\d+\.\d+)\](.*)/;

        lrc.split('\n').forEach(line => {
            const match = line.match(regex);
            if (match) {
                const minutes = parseInt(match[1]);
                const seconds = parseFloat(match[2]);
                const time = (minutes * 60 + seconds) * 1000;
                const text = match[3].trim();
                lines.push({ time, text });
            }
        });

        return lines;
    }
}

export const lyricsEngine = new LyricsEngine();
