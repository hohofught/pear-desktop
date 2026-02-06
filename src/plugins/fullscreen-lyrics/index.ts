import style from './style.css?inline';
import { createPlugin } from '@/utils';
import { t } from '@/i18n';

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
        showHangulization: true,
        showAITranslation: true,
        showFurigana: true,
        skipRecommendation: false,
        showTMI: false,
        layoutMode: 'iv-style',
        fontSize: 48,
        lyricsAlignment: 'center',
    } as FullscreenLyricsConfig,

    menu,
    renderer,
    backend,
    stylesheets: [style],
});
