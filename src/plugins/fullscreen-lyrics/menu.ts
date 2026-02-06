import { type MenuTemplate } from '@/menu';
import { t } from '@/i18n';
import { type FullscreenLyricsConfig } from './types';

export const menu = async ({ getConfig, setConfig }: {
    getConfig: () => Promise<FullscreenLyricsConfig>,
    setConfig: (config: Partial<FullscreenLyricsConfig>) => void
}): Promise<MenuTemplate> => {
    const config = await getConfig() as FullscreenLyricsConfig;

    return [
        {
            label: 'Gemini API Key',
            type: 'normal', // We use a custom prompt for API key usually, but starting simple
            click: async () => {
                const { default: prompt } = await import('custom-electron-prompt');
                const result = await prompt({
                    title: 'Gemini API Key',
                    label: 'Enter your Gemini API Key:',
                    value: config.geminiApiKey,
                    inputAttrs: {
                        type: 'password'
                    },
                    type: 'input',
                });
                if (result !== null) {
                    setConfig({ geminiApiKey: result });
                }
            }
        },
        {
            label: 'Show Hangulization',
            type: 'checkbox',
            checked: config.showHangulization,
            click: (item) => setConfig({ showHangulization: item.checked }),
        },
        {
            label: 'Show AI Translation',
            type: 'checkbox',
            checked: config.showAITranslation,
            click: (item) => setConfig({ showAITranslation: item.checked }),
        },
        {
            label: 'Show TMI',
            type: 'checkbox',
            checked: config.showTMI,
            click: (item) => setConfig({ showTMI: item.checked }),
        },
        {
            label: 'Layout Mode',
            submenu: [
                {
                    label: 'IV Style',
                    type: 'radio',
                    checked: config.layoutMode === 'iv-style',
                    click: () => setConfig({ layoutMode: 'iv-style' }),
                },
                {
                    label: 'Default',
                    type: 'radio',
                    checked: config.layoutMode === 'default',
                    click: () => setConfig({ layoutMode: 'default' }),
                }
            ]
        }
    ];
};
