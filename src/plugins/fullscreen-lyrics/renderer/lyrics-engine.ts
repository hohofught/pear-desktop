import { createSignal, Accessor, Setter } from 'solid-js';

export type LyricLine = {
    time: number;
    text: string;
};

export class LyricsEngine {
    public lyrics: Accessor<LyricLine[]>;
    private setLyrics: Setter<LyricLine[]>;

    public title: Accessor<string>;
    private setTitle: Setter<string>;

    public artist: Accessor<string>;
    private setArtist: Setter<string>;

    public albumArt: Accessor<string>;
    private setAlbumArt: Setter<string>;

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

        const [aa, saa] = createSignal('');
        this.albumArt = aa;
        this.setAlbumArt = saa;

        this.startObserver();
    }

    private startObserver() {
        setInterval(() => {
            const title = document.querySelector('.title.ytmusic-player-bar')?.textContent?.trim() || '';
            const artist = document.querySelector('.byline.ytmusic-player-bar')?.textContent?.trim() || '';
            const albumArt = document.querySelector('#song-image img')?.getAttribute('src') || '';

            if (title !== this.title() || artist !== this.artist()) {
                this.setTitle(title);
                this.setArtist(artist);
                this.setAlbumArt(albumArt);
                this.fetchLyrics(title, artist);
            }
        }, 1000);
    }

    private async fetchLyrics(title: string, artist: string) {
        if (!title) return;

        try {
            const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
            const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {});

            if (status === 200) {
                const data = JSON.parse(text) as any;
                if (data.syncedLyrics) {
                    const lines = this.parseLRCLyrics(data.syncedLyrics as string);
                    this.setLyrics(lines);
                    return;
                }
            }
            this.setLyrics([]);
        } catch (e) {
            console.error('Lyrics fetch error:', e);
            this.setLyrics([]);
        }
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
