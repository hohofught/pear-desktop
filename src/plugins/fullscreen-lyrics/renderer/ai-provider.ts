import { FullscreenLyricsConfig } from '../types';

export class GeminiAIProvider {
    private config: FullscreenLyricsConfig;

    constructor(config: FullscreenLyricsConfig) {
        this.config = config;
    }

    private async callGemini(prompt: string) {
        if (!this.config.geminiApiKey) {
            throw new Error('Gemini API Key가 설정되지 않았습니다.');
        }

        const model = 'gemini-2.0-flash'; // Default model
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.config.geminiApiKey}`;

        const body = {
            contents: [{
                role: 'user',
                parts: [{ text: prompt }]
            }],
            generationConfig: {
                maxOutputTokens: 2000
            }
        };

        // Use IPC for fetching to avoid CORS and keep backend minimal
        const [status, text, headers] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        if (status !== 200) {
            throw new Error(`Gemini API Error: ${status} - ${text}`);
        }

        const data = JSON.parse(text) as any;
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return rawText;
    }

    async translateBatch(lines: string[]) {
        if (lines.length === 0) return [];
        const lyrics = lines.join('\n');
        const prompt = `Translate these song lyrics to Korean.
Output EXACTLY ${lines.length} lines.
Keep empty lines as empty.
Just output the translated lines, nothing else.

INPUT:
${lyrics}`;

        try {
            const response = await this.callGemini(prompt);
            const translated = response.trim().split('\n');
            while (translated.length < lines.length) translated.push('');
            return translated.slice(0, lines.length);
        } catch (e) {
            console.error('Gemini translate error:', e);
            return lines.map(() => '');
        }
    }

    async hangulizeBatch(lines: string[]) {
        if (lines.length === 0) return [];
        const lyrics = lines.join('\n');
        const prompt = `Convert these song lyrics to Korean pronunciation (Hangulization).
Output EXACTLY ${lines.length} lines.
Keep empty lines as empty.
Example: "こんにちは" -> "콘니치와", "Hello" -> "헬로"
Just output the pronunciations, nothing else.

INPUT:
${lyrics}`;

        try {
            const response = await this.callGemini(prompt);
            const hangulized = response.trim().split('\n');
            while (hangulized.length < lines.length) hangulized.push('');
            return hangulized.slice(0, lines.length);
        } catch (e) {
            console.error('Gemini hangulize error:', e);
            return lines.map(() => '');
        }
    }

    async generateTMI(title: string, artist: string) {
        const prompt = `Provide 3 interesting facts about the song "${title}" by "${artist}" in Korean.
Output as a simple list.

OUTPUT:`;

        const response = await this.callGemini(prompt);
        return response.trim();
    }
}
