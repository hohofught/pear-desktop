export type AIProviderType = 'gemini' | 'openai' | 'custom';
export type PronunciationMode = 'local' | 'ai';

export type FullscreenLyricsConfig = {
    enabled: boolean;
    geminiApiKey: string;
    openaiApiKey?: string;
    customApiUrl?: string; // 추가됨
    customApiKey?: string; // 추가됨
    customApiModel?: string; // 추가됨
    aiProvider?: AIProviderType; // 기본 AI 제공자

    // 공급자 설정
    lyricsProviders: string[]; // ['ytmusic', 'musixmatch', 'lrclib']
    enabledLyricsProviders: string[];
    aiProviders: AIProviderType[]; // AIProviderType[]로 변경
    enabledAiProviders: AIProviderType[]; // AIProviderType[]로 변경

    showHangulization: boolean;
    pronunciationMode: PronunciationMode;
    showAITranslation: boolean;
    showFurigana: boolean;
    skipRecommendation: boolean;
    showTMI: boolean;
    layoutMode: 'iv-style' | 'default';
    fontSize: number;
    lyricsAlignment: 'left' | 'center' | 'right';
    showSidebarControls?: boolean;
};
