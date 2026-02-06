import { render } from 'solid-js/web';
import { createSignal, onCleanup, onMount, For, Show, createEffect } from 'solid-js';

import { createRenderer } from '@/utils';
import { lyricsEngine } from './lyrics-engine';
import { AIProvider } from './ai-provider';

import type { RendererContext } from '@/types/contexts';
import type { FullscreenLyricsConfig } from '../types';

type LyricsDisplayMode = 'synced' | 'unsynced' | 'karaoke';

const [config, setConfig] = createSignal<FullscreenLyricsConfig | null>(null);
const [displayMode, setDisplayMode] = createSignal<LyricsDisplayMode>('synced');
const [isSettingsOpen, setIsSettingsOpen] = createSignal(false);
const [isFocused, setIsFocused] = createSignal(true);
const [isIdle, setIsIdle] = createSignal(false);
const [isAIProcessing, setIsAIProcessing] = createSignal(false);
const [isVisible, setIsVisible] = createSignal(false); // 추가: 전체 화면 표시 여부
const [queueItems, setQueueItems] = createSignal<any[]>([]);
const [isQueueVisible, setIsQueueVisible] = createSignal(false);
const [translatedLines, setTranslatedLines] = createSignal<string[]>([]);
const [hangulizedLines, setHangulizedLines] = createSignal<string[]>([]);
const [triggerAI, setTriggerAI] = createSignal(0);
let idleTimer: any;
let queueInterval: any;
let queueTriggerTimer: any;

const FullscreenClock = () => {
    const [time, setTime] = createSignal(new Date());
    onMount(() => {
        const interval = setInterval(() => setTime(new Date()), 1000);
        onCleanup(() => clearInterval(interval));
    });

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return <div class="iv-fullscreen-clock">{formatTime(time())}</div>;
};

const PlaylistInfo = () => {
    return (
        <Show when={lyricsEngine.playlistName()}>
            <div class="iv-playlist-info">
                <div class="iv-playlist-label">플레이리스트</div>
                <div class="iv-playlist-name">{lyricsEngine.playlistName()}</div>
            </div>
        </Show>
    );
};

const ProgressBar = () => {
    const formatTime = (ms: number) => {
        if (isNaN(ms) || ms < 0) return '0:00';
        const totalSeconds = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')} `;
    };

    const handleSeek = (e: MouseEvent) => {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        const video = document.querySelector('video');
        if (video && video.duration) {
            video.currentTime = video.duration * percent;
        }
    };

    return (
        <div class="iv-progress-container">
            <div class="iv-progress-bar-wrapper" onClick={handleSeek}>
                <div
                    class="iv-progress-bar-fill"
                    style={{ width: `${(lyricsEngine.progress() / lyricsEngine.duration()) * 100}% ` }}
                ></div>
            </div>
            <div class="iv-time-info">
                <span>{formatTime(lyricsEngine.progress())}</span>
                <span>{formatTime(lyricsEngine.duration())}</span>
            </div>
        </div>
    );
};

const PlayerControls = () => {
    const togglePlay = () => {
        const video = document.querySelector('video');
        if (video) video.paused ? video.play() : video.pause();
    };

    const skipForward = () => {
        const nextBtn = document.querySelector('.next-button') as HTMLElement;
        if (nextBtn) nextBtn.click();
    };

    const skipBack = () => {
        const prevBtn = document.querySelector('.previous-button') as HTMLElement;
        if (prevBtn) prevBtn.click();
    };

    const toggleLike = () => {
        const likeBtn =
            document.querySelector('ytmusic-like-button-renderer #button-shape-like button') ||
            document.querySelector('ytmusic-like-button-renderer button[aria-label*="좋아요"]') ||
            document.querySelector('ytmusic-like-button-renderer button[aria-label*="Like"]') as HTMLElement;

        if (likeBtn) (likeBtn as HTMLElement).click();
    };

    const toggleShuffle = () => {
        const shuffleBtn = document.querySelector('ytmusic-player-bar .shuffle') as HTMLElement;
        if (shuffleBtn) shuffleBtn.click();
    };

    const toggleRepeat = () => {
        const repeatBtn = document.querySelector('ytmusic-player-bar .repeat') as HTMLElement;
        if (repeatBtn) repeatBtn.click();
    };

    const shareTrack = () => {
        // YT Music's share logic or just a fallback
        const shareBtn = document.querySelector('ytmusic-player-bar .share-button, [aria-label="공유"], [aria-label="Share"]') as HTMLElement;
        if (shareBtn) shareBtn.click();
    };

    return (
        <div class="iv-controls">
            {/* Heart (Like) */}
            <button class="iv-control-btn" classList={{ liked: lyricsEngine.isLiked() }} onClick={toggleLike}>
                <Show when={lyricsEngine.isLiked()} fallback={
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.78-8.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                    </svg>
                }>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.78-8.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                    </svg>
                </Show>
            </button>

            {/* Shuffle */}
            <button class="iv-control-btn" onClick={toggleShuffle}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="16 3 21 3 21 8"></polyline>
                    <line x1="4" y1="20" x2="21" y2="3"></line>
                    <polyline points="21 16 21 21 16 21"></polyline>
                    <line x1="15" y1="15" x2="21" y2="21"></line>
                    <line x1="4" y1="4" x2="9" y2="9"></line>
                </svg>
            </button>

            {/* Previous */}
            <button class="iv-control-btn" onClick={skipBack}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                </svg>
            </button>

            {/* Play/Pause */}
            <button class="iv-control-btn play-pause" onClick={togglePlay}>
                <Show when={lyricsEngine.isPaused()} fallback={
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                    </svg>
                }>
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" style="margin-left: 4px;">
                        <path d="M8 5v14l11-7z" />
                    </svg>
                </Show>
            </button>

            {/* Next */}
            <button class="iv-control-btn" onClick={skipForward}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                </svg>
            </button>

            {/* Repeat */}
            <button class="iv-control-btn" onClick={toggleRepeat}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="17 1 21 5 17 9"></polyline>
                    <path d="M3 11V9a4 4 0 0 1 4-4h14"></path>
                    <polyline points="7 23 3 19 7 15"></polyline>
                    <path d="M21 13v2a4 4 0 0 1-4 4H3"></path>
                </svg>
            </button>

            {/* Share */}
            <button class="iv-control-btn" onClick={shareTrack}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="18" cy="5" r="3"></circle>
                    <circle cx="6" cy="12" r="3"></circle>
                    <circle cx="18" cy="19" r="3"></circle>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
            </button>
        </div>
    );
};

const VolumeControl = () => {
    const handleVolumeChange = (e: any) => {
        lyricsEngine.setVolume(parseInt(e.target.value));
    };

    return (
        <div class="iv-volume-container">
            <div class="iv-volume-icon-wrapper">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <Show when={lyricsEngine.volume() > 50}>
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                    </Show>
                    <Show when={lyricsEngine.volume() > 0 && lyricsEngine.volume() <= 50}>
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                    </Show>
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <Show when={lyricsEngine.volume() === 0}>
                        <line x1="23" y1="9" x2="17" y2="15"></line>
                        <line x1="17" y1="9" x2="23" y2="15"></line>
                    </Show>
                </svg>
            </div>
            <div class="iv-volume-slider-wrapper">
                <input
                    type="range"
                    min="0"
                    max="100"
                    value={lyricsEngine.volume()}
                    onInput={handleVolumeChange}
                    class="iv-volume-slider"
                />
                <div class="iv-volume-percentage">{lyricsEngine.volume()}%</div>
            </div>
        </div>
    );
};

const saveConfig = (newConfig: Partial<FullscreenLyricsConfig>) => {
    const current = config();
    if (!current) return;
    const updated = { ...current, ...newConfig };
    setConfig(updated);
    window.ipcRenderer.send('fullscreen-lyrics:save-config', updated);
};

const [settingsTab, setSettingsTab] = createSignal<'general' | 'lyrics' | 'ai'>('general');

const QueueDrawer = () => {
    const handleMouseEnter = () => {
        if (queueTriggerTimer) clearTimeout(queueTriggerTimer);
        queueTriggerTimer = setTimeout(() => {
            setIsQueueVisible(true);
        }, 1500);
    };

    const handleMouseLeaveTrigger = () => {
        if (queueTriggerTimer) {
            clearTimeout(queueTriggerTimer);
            queueTriggerTimer = null;
        }
    };

    const handleMouseLeaveDrawer = () => {
        handleMouseLeaveTrigger();
        setIsQueueVisible(false);
    };

    return (
        <>
            <div
                class="iv-queue-trigger"
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeaveTrigger}
            ></div>
            <div
                class="iv-queue-drawer"
                classList={{ visible: isQueueVisible() }}
                onMouseLeave={handleMouseLeaveDrawer}
            >
                <div class="iv-queue-header">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <line x1="8" y1="6" x2="21" y2="6"></line>
                        <line x1="8" y1="12" x2="21" y2="12"></line>
                        <line x1="8" y1="18" x2="21" y2="18"></line>
                        <line x1="3" y1="6" x2="3.01" y2="6"></line>
                        <line x1="3" y1="12" x2="3.01" y2="12"></line>
                        <line x1="3" y1="18" x2="3.01" y2="18"></line>
                    </svg>
                    대기열
                </div>
                <div class="iv-queue-content">
                    <div class="iv-queue-section-title">재생 목록</div>
                    <For each={queueItems()}>
                        {(item: any, index) => {
                            const renderer = item.playlistPanelVideoRenderer || item.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
                            if (!renderer) return null;

                            const isSelected = renderer.selected;
                            const title = renderer.title?.runs?.[0]?.text || 'Unknown';
                            const artist = renderer.longBylineText?.runs?.[0]?.text || 'Unknown';
                            const thumb = renderer.thumbnail?.thumbnails?.[0]?.url;

                            return (
                                <div
                                    class="iv-queue-item"
                                    classList={{ current: isSelected }}
                                    onClick={() => {
                                        // 더 견고한 검색: 제목과 아티스트가 정확히 일치하는 요소를 찾아 클릭
                                        const allRenderers = document.querySelectorAll('ytmusic-playlist-panel-video-renderer');
                                        let found = false;
                                        allRenderers.forEach((el) => {
                                            const itemTitle = (el.querySelector('.title') as HTMLElement)?.innerText?.trim();
                                            // 제목이 일치하면 클릭 (아티스트까지 체크하면 더 정확하지만, 제목만으로도 대부분 유일함)
                                            if (itemTitle === title.trim()) {
                                                (el as HTMLElement).click();
                                                found = true;
                                            }
                                        });

                                        // 실패 시 인덱스 기반 시도 (폴백)
                                        if (!found && allRenderers[index()]) {
                                            (allRenderers[index()] as HTMLElement).click();
                                        }
                                    }}
                                >
                                    <div class="iv-queue-item-thumb">
                                        <img src={thumb} alt={title} />
                                    </div>
                                    <div class="iv-queue-item-info">
                                        <div class="iv-queue-item-title" title={title}>{title}</div>
                                        <div class="iv-queue-item-artist" title={artist}>{artist}</div>
                                    </div>
                                </div>
                            );
                        }}
                    </For>
                </div>
            </div>
        </>
    );
};

const SidebarControls = () => {
    const togglePlay = () => {
        const video = document.querySelector('video');
        if (video) video.paused ? video.play() : video.pause();
    };

    const skipForward = () => {
        const nextBtn = document.querySelector('.next-button') as HTMLElement;
        if (nextBtn) nextBtn.click();
    };

    const skipBack = () => {
        const prevBtn = document.querySelector('.previous-button') as HTMLElement;
        if (prevBtn) prevBtn.click();
    };

    const toggleLike = () => {
        const likeBtn =
            document.querySelector('ytmusic-like-button-renderer #button-shape-like button') ||
            document.querySelector('ytmusic-like-button-renderer button[aria-label*="좋아요"]') ||
            document.querySelector('ytmusic-like-button-renderer button[aria-label*="Like"]') as HTMLElement;

        if (likeBtn) (likeBtn as HTMLElement).click();
    };

    return (
        <div class="iv-sidebar-controls" classList={{ 'hidden': isIdle() }}>
            <button class="iv-sidebar-btn" onClick={skipBack} title="이전 곡">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" /></svg>
            </button>
            <button class="iv-sidebar-btn play-pause" onClick={togglePlay} title={lyricsEngine.isPaused() ? "재생" : "일시정지"}>
                <Show when={lyricsEngine.isPaused()} fallback={
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                }>
                    <svg viewBox="0 0 24 24" fill="currentColor" style="margin-left: 2px;"><path d="M8 5v14l11-7z" /></svg>
                </Show>
            </button>
            <button class="iv-sidebar-btn" onClick={skipForward} title="다음 곡">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
            </button>
            <div class="iv-sidebar-separator"></div>
            <button class="iv-sidebar-btn" classList={{ liked: lyricsEngine.isLiked() }} onClick={toggleLike} title="좋아요">
                <svg viewBox="0 0 24 24" fill={lyricsEngine.isLiked() ? "currentColor" : "none"} stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.78-8.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                </svg>
            </button>
        </div>
    );
};

const SettingsPanel = () => {
    const moveProvider = (type: 'lyrics' | 'ai', index: number, direction: 'up' | 'down') => {
        const conf = config();
        if (!conf) return;

        const providers = type === 'lyrics' ? [...conf.lyricsProviders] : [...conf.aiProviders];
        const newIndex = direction === 'up' ? index - 1 : index + 1;

        if (newIndex < 0 || newIndex >= providers.length) return;

        [providers[index], providers[newIndex]] = [providers[newIndex], providers[index]];

        if (type === 'lyrics') {
            saveConfig({ lyricsProviders: providers });
        } else {
            saveConfig({ aiProviders: providers as any });
        }
    };

    const toggleProvider = (type: 'lyrics' | 'ai', id: string) => {
        const conf = config();
        if (!conf) return;

        const enabled = type === 'lyrics' ? [...conf.enabledLyricsProviders] : [...conf.enabledAiProviders];
        const newEnabled = enabled.includes(id)
            ? enabled.filter(p => p !== id)
            : [...enabled, id];

        if (type === 'lyrics') {
            saveConfig({ enabledLyricsProviders: newEnabled });
        } else {
            saveConfig({ enabledAiProviders: newEnabled as any });
        }
    };

    return (
        <Show when={isSettingsOpen()}>
            <div class="iv-settings-panel">
                <div class="iv-settings-header">
                    <span>설정</span>
                    <button class="iv-settings-close" onClick={() => setIsSettingsOpen(false)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>

                <div class="iv-settings-tabs">
                    <button classList={{ active: settingsTab() === 'general' }} onClick={() => setSettingsTab('general')}>일반</button>
                    <button classList={{ active: settingsTab() === 'lyrics' }} onClick={() => setSettingsTab('lyrics')}>가사 공급자</button>
                    <button classList={{ active: settingsTab() === 'ai' }} onClick={() => setSettingsTab('ai')}>AI 공급자</button>
                </div>

                <div class="iv-settings-body">
                    <Show when={settingsTab() === 'general'}>
                        <div class="iv-settings-item">
                            <div class="iv-settings-label">가사 크기 ({config()?.fontSize || 48}px)</div>
                            <input
                                type="range"
                                min="24"
                                max="72"
                                value={config()?.fontSize || 48}
                                onInput={(e) => saveConfig({ fontSize: parseInt(e.target.value) })}
                                class="iv-settings-slider"
                            />
                        </div>
                        <div class="iv-settings-item">
                            <div class="iv-settings-label">가사 정렬</div>
                            <div class="iv-settings-options">
                                <For each={['left', 'center', 'right'] as const}>
                                    {(align) => (
                                        <button
                                            class="iv-settings-opt-btn"
                                            classList={{ active: config()?.lyricsAlignment === align }}
                                            onClick={() => saveConfig({ lyricsAlignment: align })}
                                        >
                                            {align === 'left' ? '좌측' : align === 'center' ? '중앙' : '우측'}
                                        </button>
                                    )}
                                </For>
                            </div>
                        </div>
                        <div class="iv-settings-separator"></div>
                        <div class="iv-settings-item toggle">
                            <div class="iv-settings-label">후리가나(일본어) 표시</div>
                            <button
                                class="iv-settings-toggle"
                                classList={{ active: config()?.showFurigana }}
                                onClick={() => saveConfig({ showFurigana: !config()?.showFurigana })}
                            >
                                <div class="toggle-knob"></div>
                            </button>
                        </div>
                        <div class="iv-settings-item toggle">
                            <div class="iv-settings-label">AI 가사 번역</div>
                            <button
                                class="iv-settings-toggle"
                                classList={{ active: config()?.showAITranslation }}
                                onClick={() => saveConfig({ showAITranslation: !config()?.showAITranslation })}
                            >
                                <div class="toggle-knob"></div>
                            </button>
                        </div>
                        <div class="iv-settings-item toggle">
                            <div class="iv-settings-label">한글 발음 표시</div>
                            <button
                                class="iv-settings-toggle"
                                classList={{ active: config()?.showHangulization }}
                                onClick={() => saveConfig({ showHangulization: !config()?.showHangulization })}
                            >
                                <div class="toggle-knob"></div>
                            </button>
                        </div>
                        <Show when={config()?.showHangulization}>
                            <div class="iv-settings-item">
                                <div class="iv-settings-label">발음 생성 방식</div>
                                <div class="iv-settings-options">
                                    <button
                                        class="iv-settings-opt-btn"
                                        classList={{ active: config()?.pronunciationMode === 'local' }}
                                        onClick={() => saveConfig({ pronunciationMode: 'local' })}
                                    >
                                        로컬
                                    </button>
                                    <button
                                        class="iv-settings-opt-btn"
                                        classList={{ active: config()?.pronunciationMode === 'ai' }}
                                        onClick={() => saveConfig({ pronunciationMode: 'ai' })}
                                    >
                                        AI
                                    </button>
                                </div>
                            </div>
                        </Show>
                        <div class="iv-settings-item toggle">
                            <div class="iv-settings-label">추천 메시지 숨기기</div>
                            <button
                                class="iv-settings-toggle"
                                classList={{ active: config()?.skipRecommendation }}
                                onClick={() => saveConfig({ skipRecommendation: !config()?.skipRecommendation })}
                            >
                                <div class="toggle-knob"></div>
                            </button>
                        </div>

                        <div class="iv-settings-item toggle">
                            <div class="iv-settings-label">사이드바 컨트롤 표시</div>
                            <button
                                class="iv-settings-toggle"
                                classList={{ active: config()?.showSidebarControls }}
                                onClick={() => saveConfig({ showSidebarControls: !config()?.showSidebarControls })}
                            >
                                <div class="toggle-knob"></div>
                            </button>
                        </div>
                    </Show>

                    <Show when={settingsTab() === 'lyrics'}>
                        <div class="iv-provider-list">
                            <For each={config()?.lyricsProviders || []}>
                                {(id, index) => (
                                    <div class="iv-provider-item">
                                        <div class="iv-provider-main">
                                            <button
                                                class="iv-settings-toggle mini"
                                                classList={{ active: config()?.enabledLyricsProviders?.includes(id) }}
                                                onClick={() => toggleProvider('lyrics', id)}
                                            >
                                                <div class="toggle-knob"></div>
                                            </button>
                                            <span class="iv-provider-name">{id.toUpperCase()}</span>
                                        </div>
                                        <div class="iv-provider-actions">
                                            <button onClick={() => moveProvider('lyrics', index(), 'up')} disabled={index() === 0}>▲</button>
                                            <button onClick={() => moveProvider('lyrics', index(), 'down')} disabled={index() === (config()?.lyricsProviders.length || 0) - 1}>▼</button>
                                        </div>
                                    </div>
                                )}
                            </For>
                        </div>
                    </Show>

                    <Show when={settingsTab() === 'ai'}>
                        <div class="iv-provider-list">
                            <For each={config()?.aiProviders || []}>
                                {(id, index) => (
                                    <div class="iv-provider-item complex">
                                        <div class="iv-provider-row">
                                            <div class="iv-provider-main">
                                                <button
                                                    class="iv-settings-toggle mini"
                                                    classList={{ active: config()?.enabledAiProviders?.includes(id) }}
                                                    onClick={() => toggleProvider('ai', id)}
                                                >
                                                    <div class="toggle-knob"></div>
                                                </button>
                                                <span class="iv-provider-name">{id.toUpperCase()}</span>
                                            </div>
                                            <div class="iv-provider-actions">
                                                <button onClick={() => moveProvider('ai', index(), 'up')} disabled={index() === 0}>▲</button>
                                                <button onClick={() => moveProvider('ai', index(), 'down')} disabled={index() === (config()?.aiProviders.length || 0) - 1}>▼</button>
                                            </div>
                                        </div>
                                        <div class="iv-provider-config">
                                            <Show when={id === 'custom'} fallback={
                                                <input
                                                    type="password"
                                                    placeholder={`${id.toUpperCase()} API Key`}
                                                    value={id === 'gemini' ? config()?.geminiApiKey : config()?.openaiApiKey || ''}
                                                    onBlur={(e) => saveConfig({ [id === 'gemini' ? 'geminiApiKey' : 'openaiApiKey']: e.target.value })}
                                                />
                                            }>
                                                <div class="iv-custom-api-config" style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                                                    <input
                                                        type="text"
                                                        placeholder="API Endpoint URL"
                                                        value={config()?.customApiUrl || ''}
                                                        onBlur={(e) => saveConfig({ customApiUrl: e.target.value })}
                                                    />
                                                    <input
                                                        type="password"
                                                        placeholder="API Key (Optional)"
                                                        value={config()?.customApiKey || ''}
                                                        onBlur={(e) => saveConfig({ customApiKey: e.target.value })}
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="Model (e.g. gemini-3.0-flash)"
                                                        value={config()?.customApiModel || ''}
                                                        onBlur={(e) => saveConfig({ customApiModel: e.target.value })}
                                                    />
                                                </div>
                                            </Show>
                                        </div>
                                    </div>
                                )}
                            </For>
                        </div>
                    </Show>
                </div>
            </div>
        </Show>
    );
};

const FloatingActionMenu = () => {
    const [isOpen, setIsOpen] = createSignal(false);

    const regenerateAI = () => {
        setTranslatedLines([]);
        setHangulizedLines([]);
        setTriggerAI(t => t + 1);
    };

    const exitFullscreen = (e: MouseEvent) => {
        e.stopPropagation();
        setIsVisible(false);
    };

    const toggleDisplayMode = () => {
        const modes: LyricsDisplayMode[] = ['synced', 'unsynced', 'karaoke'];
        const current = displayMode();
        const nextIndex = (modes.indexOf(current) + 1) % modes.length;
        setDisplayMode(modes[nextIndex]);
    };

    return (
        <div class="iv-floating-menu-container" classList={{ open: isOpen() }}>
            <Show when={isOpen()}>
                <div class="iv-floating-menu-panel">
                    {/* 1. Global (AI Translation Toggle) */}
                    <button
                        class="iv-menu-item"
                        style={{ color: config()?.showAITranslation ? '#4CAF50' : 'white' }}
                        onClick={() => saveConfig({ showAITranslation: !config()?.showAITranslation })}
                        title="AI 번역"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="2" y1="12" x2="22" y2="12"></line>
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                        </svg>
                    </button>

                    {/* 2. Refresh (Regenerate Translation/Hangul) */}
                    <button class="iv-menu-item" onClick={regenerateAI} title="번역 재생성">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M23 4v6h-6"></path>
                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                        </svg>
                    </button>

                    {/* 3. Clock (Sync Offset - UI Placeholder for now) */}
                    <button class="iv-menu-item" title="싱크 오프셋 조절">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                    </button>

                    {/* 4. Player+ (Video Select / Search) */}
                    <button class="iv-menu-item" title="다른 영상 검색" onClick={() => window.open(`https://music.youtube.com/search?q=${encodeURIComponent(lyricsEngine.title() + ' ' + lyricsEngine.artist())}`, '_blank')}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                            <path d="M8 21h8"></path>
                            <path d="M12 17v4"></path>
                            <path d="M10 8l4 3-4 3V8z"></path>
                            <path d="M16 3l3-3"></path>
                            <path d="M19 5l3-3"></path>
                        </svg>
                    </button>

                    {/* 5. Image (Background/TMI Toggle - Placeholder) */}
                    <button class="iv-menu-item" title="이미지/TMI 설정">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                        </svg>
                    </button>

                    {/* 6. Settings */}
                    <button
                        class="iv-menu-item"
                        classList={{ active: isSettingsOpen() }}
                        onClick={() => setIsSettingsOpen(!isSettingsOpen())}
                        title="설정"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="3"></circle>
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                        </svg>
                    </button>

                    {/* 7. Fullscreen Toggle (ivLyrics Style) */}
                    <button class="iv-menu-item" onClick={exitFullscreen} title="전체화면 종료">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M4 14l6-6m0 0H4m6 0v6M20 10l-6 6m0 0h6m-6 0v-6"></path>
                        </svg>
                    </button>

                    <div class="iv-menu-separator"></div>

                    {/* 8. Music Mode (Cycle toggle) */}
                    <button
                        class="iv-menu-item"
                        onClick={toggleDisplayMode}
                        title={`가사 모드: ${displayMode() === 'synced' ? '싱크' : displayMode() === 'unsynced' ? '텍스트' : '노래방'}`}
                        style={{ color: '#00e676' }}
                    >
                        <Show when={displayMode() === 'synced'}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M9 18V5l12-2v13"></path>
                                <circle cx="6" cy="18" r="3"></circle>
                                <circle cx="18" cy="16" r="3"></circle>
                            </svg>
                        </Show>
                        <Show when={displayMode() === 'unsynced'}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="3" y1="12" x2="21" y2="12"></line>
                                <line x1="3" y1="6" x2="21" y2="6"></line>
                                <line x1="3" y1="18" x2="21" y2="18"></line>
                            </svg>
                        </Show>
                        <Show when={displayMode() === 'karaoke'}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                            </svg>
                        </Show>
                    </button>
                </div>
            </Show>

            {/* Float Trigger Icon */}
            <div class="iv-floating-trigger" onClick={() => setIsOpen(!isOpen())}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="3" y1="12" x2="21" y2="12"></line>
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
            </div>
        </div>
    );
};

const AmbientBackground = () => {
    return (
        <>
            <div id="iv-ambient-background" style={{ "background-image": `url(${lyricsEngine.albumArt()})` }}></div>
            <div id="iv-ambient-overlay"></div>
        </>
    );
};

const IVStyleFullscreen = () => {
    let lyricsListRef: HTMLDivElement | undefined;

    // 유휴 상태 감지 (마우스 이동 기반)
    const resetIdleTimer = () => {
        setIsIdle(false);
        clearTimeout(idleTimer);
        // 전체 화면이 보일 때만 타이머 작동
        if (isVisible()) {
            idleTimer = setTimeout(() => setIsIdle(true), 5000); // 5초간 움직임 없으면 유휴 모드
        }
    };

    // Window Focus & Mouse Movement Detection
    onMount(() => {
        const handleFocus = () => setIsFocused(true);
        const handleBlur = () => setIsFocused(false);
        window.addEventListener('focus', handleFocus);
        window.addEventListener('blur', handleBlur);
        window.addEventListener('mousemove', resetIdleTimer);
        window.addEventListener('mousedown', resetIdleTimer);
        window.addEventListener('keydown', resetIdleTimer);

        resetIdleTimer();

        // 대기열 데이터 폴링 시작
        const updateQueue = () => {
            try {
                const playerBar = document.querySelector('ytmusic-player-bar') as any;
                if (playerBar && playerBar.getState) {
                    const queue = playerBar.getState().queue;
                    if (queue && queue.items) {
                        setQueueItems(queue.items);
                    }
                }
            } catch (e) {
                // Ignore errors during polling
            }
        };
        updateQueue();
        queueInterval = setInterval(updateQueue, 2000);

        onCleanup(() => {
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener('blur', handleBlur);
            window.removeEventListener('mousemove', resetIdleTimer);
            window.removeEventListener('mousedown', resetIdleTimer);
            window.removeEventListener('keydown', resetIdleTimer);
            clearTimeout(idleTimer);
            clearInterval(queueInterval);
        });
    });

    // Auto-scroll logic (Disabled in Unsynced mode)
    createEffect(() => {
        const index = activeIndex();
        const mode = displayMode();
        if (mode !== 'unsynced' && lyricsListRef && index !== -1) {
            const lines = lyricsListRef.querySelectorAll('.synced-line');
            const target = lines[index] as HTMLElement;
            if (target) {
                // 부드러운 중앙 정렬 스크롤
                const containerHeight = lyricsListRef.offsetHeight;
                const targetTop = target.offsetTop;
                const targetHeight = target.offsetHeight;

                lyricsListRef.scrollTo({
                    top: targetTop - containerHeight / 2 + targetHeight / 2,
                    behavior: 'smooth'
                });
            }
        }
    });

    // AI Processing
    let lastLyricsSignature = '';

    createEffect(async () => {
        triggerAI(); // Track manual re-trigger
        const lines = lyricsEngine.lyrics();
        const conf = config();

        if (!lines.length || !conf) {
            setTranslatedLines([]);
            setHangulizedLines([]);
            setIsAIProcessing(false);
            lastLyricsSignature = '';
            return;
        }

        // Generate signature based on text and timestamps to detect content changes
        const signature = lines.map(l => l.time + ':' + l.text).join('|');
        const isContentSame = signature === lastLyricsSignature;
        lastLyricsSignature = signature;

        // 곡 변경 시 (내용이 다르면) 상태 초기화
        if (!isContentSame) {
            setTranslatedLines([]);
            setHangulizedLines([]);
            setIsAIProcessing(false);
        }

        // 번역 또는 (AI 발음 모드인 상태에서 한글화 켜짐) 확인
        const needsTranslation = conf.showAITranslation;
        const needsAIHangul = conf.showHangulization && conf.pronunciationMode === 'ai';

        if (!needsTranslation && !needsAIHangul) return;

        const ai = new AIProvider(conf);
        lyricsEngine.updateConfig(conf);
        const texts = lines.map(l => l.text);
        const currentLineCount = lines.length;

        setIsAIProcessing(true);
        try {
            if (needsTranslation) {
                // 이미 번역된 결과가 있고 내용이 같다면 재요청 스킵
                if (isContentSame && translatedLines().length === currentLineCount) {
                    // Skip
                } else {
                    const results = await ai.translateBatch(texts);
                    // 비동기 작업 후에도 현재 가사 라인 수와 일치하는지 확인
                    if (results.length === currentLineCount && lyricsEngine.lyrics().length === currentLineCount) {
                        setTranslatedLines(results);
                    }
                }
            }
            if (needsAIHangul) {
                // 이미 한글화된 결과가 있고 내용이 같다면 재요청 스킵
                if (isContentSame && hangulizedLines().length === currentLineCount) {
                    // Skip
                } else {
                    const results = await ai.hangulizeBatch(texts);
                    if (results.length === currentLineCount && lyricsEngine.lyrics().length === currentLineCount) {
                        setHangulizedLines(results);
                    }
                }
            }
        } catch (e) {
            console.error('[FullscreenLyrics] AI Processing error:', e);
        } finally {
            // 마지막으로 가사 라인 수가 유지되고 있다면 로딩 종료
            if (lyricsEngine.lyrics().length === currentLineCount) {
                setIsAIProcessing(false);
            }
        }
    });

    // 설정 변경 감지 및 가사 재처리 (Furigana, Local Hangul 등)
    let prevDepsKey = '';
    createEffect(() => {
        const conf = config();
        if (!conf) return;

        // 종속성 추적용 (설정값만 추적)
        const depsKey = JSON.stringify([
            conf.pronunciationMode,
            conf.showFurigana,
            conf.showHangulization,
        ]);

        // 설정이 실제로 변경된 경우에만 재처리
        if (depsKey !== prevDepsKey) {
            prevDepsKey = depsKey;
            // untrack으로 lyrics 시그널 추적 방지 (무한 루프 방지)
            import('solid-js').then(({ untrack }) => {
                if (untrack(() => lyricsEngine.lyrics().length) > 0) {
                    lyricsEngine.reprocessLyrics();
                }
            });
        }
    });


    const activeIndex = () => {
        const time = lyricsEngine.progress();
        const lines = lyricsEngine.lyrics();
        for (let i = lines.length - 1; i >= 0; i--) {
            if (time >= lines[i].time) return i;
        }
        return -1;
    };

    return (
        <div
            id="fullscreen-lyrics-overlay"
            classList={{
                'visible': isVisible(),
                'is-inactive': !isFocused(),
                'is-idle': isIdle(),
                'no-lyrics': lyricsEngine.lyrics().length === 0
            }}
        >
            <AmbientBackground />
            <FullscreenClock />
            <PlaylistInfo />
            <Show when={config()?.showSidebarControls}>
                <SidebarControls />
            </Show>
            <QueueDrawer />

            <Show when={isAIProcessing()}>
                <div class="iv-ai-loading">
                    <div class="spinner"></div>
                    <span>AI 처리 중...</span>
                </div>
            </Show>


            <div class="iv-layout-left">
                <img class="iv-album-art" src={lyricsEngine.albumArt()} alt="Album Art" />
                <div class="iv-song-info">
                    <div class="iv-song-title">{lyricsEngine.title()}</div>
                    <div class="iv-song-artist">{lyricsEngine.artist()}</div>
                    <Show when={lyricsEngine.album()}>
                        <div class="iv-song-album">{lyricsEngine.album()}</div>
                    </Show>
                </div>
                <ProgressBar />
                <PlayerControls />
                <VolumeControl />
            </div>

            <div class="iv-layout-right">
                <div
                    class="iv-lyrics-container"
                    ref={lyricsListRef}
                    classList={{ 'unsynced-mode': displayMode() === 'unsynced' }}
                    style={{
                        'font-size': `${config()?.fontSize || 48}px`,
                        'text-align': config()?.lyricsAlignment || 'center',
                        'align-items': config()?.lyricsAlignment === 'left' ? 'flex-start' : config()?.lyricsAlignment === 'right' ? 'flex-end' : 'center',
                        'padding-right': config()?.lyricsAlignment === 'right' ? '10%' : '5%',
                        'padding-left': config()?.lyricsAlignment === 'left' ? '10%' : '5%'
                    }}
                >
                    <For each={lyricsEngine.lyrics()}>
                        {(line, index) => (
                            <div
                                class="synced-line"
                                classList={{
                                    current: displayMode() === 'unsynced' || index() === activeIndex()
                                }}
                                onClick={() => {
                                    if (displayMode() !== 'unsynced') {
                                        const video = document.querySelector('video');
                                        if (video) video.currentTime = line.time / 1000;
                                    }
                                }}
                            >
                                <div class="text-lyrics">
                                    <Show when={config()?.showFurigana && line.furigana} fallback={line.text}>
                                        <div innerHTML={line.furigana!} />
                                    </Show>
                                </div>
                                <Show when={config()?.showHangulization && (line.hangul || hangulizedLines()[index()])}>
                                    <div class="text-hangul">
                                        {line.hangul || hangulizedLines()[index()]}
                                    </div>
                                </Show>
                                <Show when={config()?.showAITranslation && (line.translation || translatedLines()[index()])}>
                                    <div class="text-translation">
                                        {line.translation || translatedLines()[index()]}
                                    </div>
                                </Show>
                            </div>
                        )}
                    </For>
                </div>
            </div>

            <Show when={isIdle() || lyricsEngine.lyrics().length === 0}>
                <div class="iv-footer">
                    가사 제공자: {lyricsEngine.lyrics().length > 0 ? 'LRCLib' : 'YouTube Music'}
                </div>
            </Show>

            <SettingsPanel />
            <FloatingActionMenu />
        </div>
    );
};

export const injectButton = async () => {
    const interval = setInterval(() => {
        const toggle = document.querySelector('ytmusic-av-toggle') ||
            document.querySelector('.av-container') ||
            document.querySelector('ytmusic-player-bar .right-controls-buttons');

        if (toggle) {
            clearInterval(interval);
            if (document.getElementById('ytmd-fullscreen-lyrics-button')) return;

            const button = document.createElement('div');
            button.id = 'ytmd-fullscreen-lyrics-button';
            button.innerText = '전체 화면';
            button.onclick = (e) => {
                e.stopPropagation();
                setIsVisible(!isVisible());
            };

            if (toggle.tagName.toLowerCase() === 'ytmusic-av-toggle') {
                toggle.before(button);
            } else {
                toggle.prepend(button);
            }
        }
    }, 100);
};

export const injectOverlay = () => {
    if (document.getElementById('fullscreen-lyrics-overlay-wrapper')) return;
    const overlayContainer = document.createElement('div');
    overlayContainer.id = 'fullscreen-lyrics-overlay-wrapper';
    document.body.appendChild(overlayContainer);
    render(() => <IVStyleFullscreen />, overlayContainer);
};

export const renderer = createRenderer<{}, FullscreenLyricsConfig>({
    onConfigChange(newConfig) {
        setConfig(newConfig);
    },

    onPlayerApiReady(api) {
        lyricsEngine.setApi(api);
    },

    async start(ctx: RendererContext<FullscreenLyricsConfig>) {
        setConfig(await ctx.getConfig());
        injectButton();
        injectOverlay();
    },
});
