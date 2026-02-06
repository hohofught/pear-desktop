import style from './style.css?inline';
import { createPlugin } from '@/utils';

import { menu } from './menu';
import { renderer } from './renderer';
import { backend } from './backend';

import type { FullscreenLyricsConfig } from './types';

export default createPlugin({
    name: () => 'Fullscreen Lyrics', // TODO: Add to i18n if possible, but keeping it simple for now
    description: () => 'Provides an IV-style fullscreen lyrics experience with AI translation and Hangulization.',
    authors: ['Antigravity'],
    restartNeeded: false,
    config: {
        enabled: false,
        geminiApiKey: '',
        openaiApiKey: '',
        customApiUrl: 'http://localhost:5000/v1/chat/completions',
        customApiKey: '',
        customApiModel: 'gemini-3.0-flash',
        aiProvider: 'gemini',
        lyricsProviders: ['ytmusic', 'musixmatch', 'lrclib'],
        enabledLyricsProviders: ['ytmusic', 'musixmatch', 'lrclib'],
        aiProviders: ['custom', 'gemini', 'openai'],
        enabledAiProviders: ['custom'],
        showHangulization: true,
        pronunciationMode: 'local',
        showAITranslation: true,
        showFurigana: true,
        skipRecommendation: false,
        showTMI: false,
        layoutMode: 'iv-style',
        fontSize: 48,
        lyricsAlignment: 'center',
        showSidebarControls: false,
    } as FullscreenLyricsConfig,

    menu,
    renderer,
    backend,
    stylesheets: [style],
});
