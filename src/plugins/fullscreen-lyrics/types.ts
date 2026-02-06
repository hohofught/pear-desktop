export type FullscreenLyricsConfig = {
    enabled: boolean;
    geminiApiKey: string;
    showHangulization: boolean;
    showAITranslation: boolean;
    showFurigana: boolean; // 추가: 후리가나 표시 여부
    skipRecommendation: boolean; // 추가: 추천 메시지 다시 보지 않기
    showTMI: boolean;
    layoutMode: 'iv-style' | 'default';
    fontSize: number; // in pixels
    lyricsAlignment: 'left' | 'center' | 'right';
};
