import { type MenuTemplate } from '@/menu';
import { type FullscreenLyricsConfig } from './types';
import { type MenuContext } from '@/types/contexts';

export const menu = async (ctx: MenuContext<FullscreenLyricsConfig>): Promise<MenuTemplate> => {
    const config = await ctx.getConfig() as FullscreenLyricsConfig;

    return [
        {
            label: 'Gemini API Key',
            type: 'normal',
            click: async () => {
                const { default: prompt } = await import('custom-electron-prompt');
                const result = await prompt({
                    title: 'Gemini API Key',
                    label: 'Enter your Gemini API Key:',
                    value: config.geminiApiKey || '',
                    inputAttrs: {
                        type: 'password'
                    },
                    type: 'input',
                });
                if (result !== null) {
                    ctx.setConfig({ geminiApiKey: result });
                }
            }
        },
        {
            label: '후리가나(일본어) 표시',
            type: 'checkbox',
            checked: config.showFurigana,
            click: (item) => ctx.setConfig({ showFurigana: item.checked }),
        },
        {
            label: '한글 발음 표시',
            type: 'checkbox',
            checked: config.showHangulization,
            click: (item) => ctx.setConfig({ showHangulization: item.checked }),
        },
        {
            label: '발음 생성 방식',
            submenu: [
                {
                    label: '로컬 (속도 우선)',
                    type: 'radio',
                    checked: config.pronunciationMode === 'local',
                    click: () => ctx.setConfig({ pronunciationMode: 'local' }),
                },
                {
                    label: 'AI (정확도 우선)',
                    type: 'radio',
                    checked: config.pronunciationMode === 'ai',
                    click: () => ctx.setConfig({ pronunciationMode: 'ai' }),
                }
            ]
        },
        {
            label: 'AI 가사 번역',
            type: 'checkbox',
            checked: config.showAITranslation,
            click: (item) => ctx.setConfig({ showAITranslation: item.checked }),
        },
        {
            label: '추천 플러그인 안내 숨기기',
            type: 'checkbox',
            checked: config.skipRecommendation,
            click: (item) => ctx.setConfig({ skipRecommendation: item.checked }),
        },
        {
            label: '레이아웃 모드',
            submenu: [
                {
                    label: 'IV Style',
                    type: 'radio',
                    checked: config.layoutMode === 'iv-style',
                    click: () => ctx.setConfig({ layoutMode: 'iv-style' }),
                },
                {
                    label: '기본(Default)',
                    type: 'radio',
                    checked: config.layoutMode === 'default',
                    click: () => ctx.setConfig({ layoutMode: 'default' }),
                }
            ]
        }
    ];
};
