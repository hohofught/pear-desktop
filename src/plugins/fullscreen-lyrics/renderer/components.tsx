import { render } from 'solid-js/web';
import { createSignal, onCleanup, onMount, For, Show, createEffect } from 'solid-js';

import { createRenderer } from '@/utils';
import { waitForElement } from '@/utils/wait-for-element';
import { type FullscreenLyricsConfig } from '../types';
import { lyricsEngine } from './lyrics-engine';
import { GeminiAIProvider } from './ai-provider';

import type { RendererContext } from '@/types/contexts';

const [config, setConfig] = createSignal<FullscreenLyricsConfig | null>(null);

const FullscreenClock = () => {
    const [time, setTime] = createSignal(new Date());
    onMount(() => {
        const interval = setInterval(() => setTime(new Date()), 1000);
        onCleanup(() => clearInterval(interval));
    });

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div style={{
            position: 'absolute',
            top: '40px',
            right: '60px',
            'font-size': '48px',
            'font-weight': '700',
            opacity: '0.8'
        }}>
            {formatTime(time())}
        </div>
    );
};

const IVStyleFullscreen = () => {
    const [currentTime, setCurrentTime] = createSignal(0);
    const [translatedLines, setTranslatedLines] = createSignal<string[]>([]);
    const [hangulizedLines, setHangulizedLines] = createSignal<string[]>([]);

    onMount(() => {
        const video = document.querySelector('video');
        const updateTime = () => {
            if (video) setCurrentTime(video.currentTime * 1000);
            requestAnimationFrame(updateTime);
        };
        const raf = requestAnimationFrame(updateTime);
        onCleanup(() => cancelAnimationFrame(raf));
    });

    // Trigger AI features when lyrics change
    createEffect(async () => {
        const lines = lyricsEngine.lyrics();
        const conf = config();
        console.log('[FullscreenLyrics] Lyrics changed:', lines.length, 'Config:', conf);

        if (!lines.length || !conf || (!conf.showAITranslation && !conf.showHangulization)) {
            setTranslatedLines([]);
            setHangulizedLines([]);
            return;
        }

        const ai = new GeminiAIProvider(conf);
        const texts = lines.map(l => l.text);

        try {
            if (conf.showAITranslation) {
                const results = await ai.translateBatch(texts);
                setTranslatedLines(results);
            }
            if (conf.showHangulization) {
                const results = await ai.hangulizeBatch(texts);
                setHangulizedLines(results);
            }
        } catch (e) {
            console.error('[FullscreenLyrics] AI Processing error:', e);
        }
    });

    const activeIndex = () => {
        const time = currentTime();
        const lines = lyricsEngine.lyrics();
        for (let i = lines.length - 1; i >= 0; i--) {
            if (time >= lines[i].time) return i;
        }
        return -1;
    };

    return (
        <div id="fullscreen-lyrics-overlay">
            <FullscreenClock />
            <div class="iv-layout-left">
                <img class="iv-album-art" src={lyricsEngine.albumArt()} alt="Album Art" />
                <div class="iv-song-info">
                    <div class="iv-song-title">{lyricsEngine.title()}</div>
                    <div class="iv-song-artist">{lyricsEngine.artist()}</div>
                </div>
            </div>
            <div class="iv-layout-right">
                <div class="iv-lyrics-container">
                    <For each={lyricsEngine.lyrics()}>
                        {(line, index) => (
                            <div
                                class="synced-line"
                                classList={{ current: index() === activeIndex() }}
                                onClick={() => {
                                    const video = document.querySelector('video');
                                    if (video) video.currentTime = line.time / 1000;
                                }}
                            >
                                <div class="text-lyrics">{line.text}</div>
                                <Show when={config()?.showAITranslation && translatedLines()[index()]}>
                                    <div class="text-translation">{translatedLines()[index()]}</div>
                                </Show>
                                <Show when={config()?.showHangulization && hangulizedLines()[index()]}>
                                    <div class="text-hangul">{hangulizedLines()[index()]}</div>
                                </Show>
                            </div>
                        )}
                    </For>
                </div>
            </div>
            {/* Close button */}
            <button
                style={{
                    position: 'absolute',
                    top: '20px',
                    left: '20px',
                    background: 'none',
                    border: 'none',
                    color: 'white',
                    'font-size': '24px',
                    cursor: 'pointer',
                    opacity: '0.5'
                }}
                onClick={() => document.getElementById('fullscreen-lyrics-overlay')?.classList.remove('visible')}
            >
                ✕ 닫기
            </button>
        </div>
    );
};

// Inject button and overlay
const injectButton = async () => {
    console.log('[FullscreenLyrics] Waiting for toggle button...');
    // ytmusic-av-toggle is explicitly accessible in other plugins
    const toggle = await waitForElement('ytmusic-av-toggle');
    if (!toggle || document.getElementById('ytmd-fullscreen-lyrics-button')) {
        console.log('[FullscreenLyrics] Toggle not found or button already exists');
        return;
    }

    console.log('[FullscreenLyrics] Found toggle, injecting button before it');
    const button = document.createElement('div');
    button.id = 'ytmd-fullscreen-lyrics-button';
    button.innerText = '전체 화면';
    button.onclick = (e) => {
        e.stopPropagation();
        const overlay = document.getElementById('fullscreen-lyrics-overlay');
        if (overlay) {
            overlay.classList.toggle('visible');
        }
    };

    toggle.before(button);
};

const injectOverlay = () => {
    if (document.getElementById('fullscreen-lyrics-overlay-wrapper')) return;
    console.log('[FullscreenLyrics] Injecting overlay...');
    const overlayContainer = document.createElement('div');
    overlayContainer.id = 'fullscreen-lyrics-overlay-wrapper';
    document.body.appendChild(overlayContainer);
    render(() => <IVStyleFullscreen />, overlayContainer);
};

// Use createRenderer like synced-lyrics
export const renderer = createRenderer<{}, FullscreenLyricsConfig>({
    onConfigChange(newConfig) {
        setConfig(newConfig);
    },

    async start(ctx: RendererContext<FullscreenLyricsConfig>) {
        console.log('[FullscreenLyrics] Renderer starting...');
        setConfig(await ctx.getConfig());

        injectButton();
        injectOverlay();
    },
});
