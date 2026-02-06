import { FullscreenLyricsConfig } from '../types';

export class AIProvider {
    private config: FullscreenLyricsConfig;

    constructor(config: FullscreenLyricsConfig) {
        this.config = config;
    }

    private async callAI(prompt: string) {
        const providers = this.config.aiProviders || ['gemini', 'openai'];
        const enabled = this.config.enabledAiProviders || ['gemini'];

        for (const provider of providers) {
            if (!enabled.includes(provider)) continue;

            try {
                if (provider === 'gemini') {
                    return await this.callGemini(prompt);
                } else if (provider === 'openai') {
                    return await this.callOpenAI(prompt);
                } else if (provider === 'custom') {
                    return await this.callCustomAI(prompt);
                }
            } catch (e) {
                console.error(`[AIProvider] ${provider} failed:`, e);
            }
        }
        throw new Error('사용 가능한 모든 AI 제공자가 실패했습니다.');
    }

    private async callGemini(prompt: string) {
        if (!this.config.geminiApiKey) throw new Error('Gemini API Key가 없습니다.');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${this.config.geminiApiKey}`;
        const body = {
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 2000 }
        };
        const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        if (status !== 200) throw new Error(`Gemini Error: ${status}`);
        const data = JSON.parse(text) as any;
        return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    private async callOpenAI(prompt: string) {
        if (!this.config.openaiApiKey) throw new Error('OpenAI API Key가 없습니다.');
        const url = 'https://api.openai.com/v1/chat/completions';
        const body = {
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 2000
        };
        const [status, text] = await window.ipcRenderer.invoke('fullscreen-lyrics:fetch', url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.openaiApiKey}`
            },
            body: JSON.stringify(body),
        });
        if (status !== 200) throw new Error(`OpenAI Error: ${status}`);
        const data = JSON.parse(text) as any;
        return data.choices?.[0]?.message?.content || '';
    }

    async translateBatch(lines: string[]) {
        if (lines.length === 0) return [];

        const filteredLines = lines.map(line => {
            if (!line.trim() || this.isKoreanOnly(line)) return '';
            return line;
        });

        if (filteredLines.every(l => !l)) {
            return lines.map(l => this.isKoreanOnly(l) ? l : '');
        }

        const indexedPrompt = this.addIndexTags(filteredLines);
        const prompt = `[N] 태그를 유지한 채 반드시 번역된 가사만 출력할 것. 잡담/해설/추천/제목/서두/설명 절대 금지.
규칙: 입력에 제공된 [N]만 출력, 번호 누락/추가 금지, 번호 순서 유지, 각 [N]은 한 줄(문장 안 줄바꿈 금지), 입력에 없는 줄 생성 금지.
당신은 단순 번역가가 아니라, 원곡의 리듬과 맛을 살려 가장 '한국어 노래답게' 재창작하는 전문 작사가입니다.

INPUT:
${indexedPrompt}`;

        try {
            const response = await this.callAI(prompt);
            const translated = this.removeIndexTags(response, lines.length);

            // Passthrough for already Korean lines
            return lines.map((original, i) => {
                if (this.isKoreanOnly(original)) return original;
                return translated[i] || '';
            });
        } catch (e) {
            return lines.map(l => this.isKoreanOnly(l) ? l : '');
        }
    }

    async hangulizeBatch(lines: string[]) {
        if (lines.length === 0) return [];

        const filteredLines = lines.map(line => {
            if (!line.trim() || this.isKoreanOnly(line)) return '';
            return line;
        });

        if (filteredLines.every(l => !l)) {
            return lines.map(l => this.isKoreanOnly(l) ? l : '');
        }

        const indexedPrompt = this.addIndexTags(filteredLines);
        const prompt = `당신은 노래방 자막 제작 전문가입니다. 일본어나 영어 가사를 한국사람이 노래를 부를 때 가장 자연스럽게 들리도록 '한글 발음'으로 변환(Hangulization)해 주세요.
[N] 태그를 반드시 유지하고, 결과물만 출력하세요. 설명이나 잡담은 금지합니다.

구체적 규칙:
1. 일본어 조사: 'は'는 '와', 'を'는 '오', 'へ'는 '에'로 발음대로 표기.
2. 일본어 받침: 'ん'은 문맥에 따라 'ㄴ, ㅁ, ㅇ' 받침으로, 'っ'은 뒤따르는 자음에 맞춰 'ㄱ, ㅅ, ㅂ, ㄷ' 받침으로 자연스럽게 결합.
3. 장음: 노래 부를 때 어색하지 않게 장음 부호('ー')는 무시하거나 앞 모음을 살짝 유지하는 정도로 처리(보통은 무시하는 것이 깔끔함).
4. 영어 발음: 외래어 표기법이 아닌, 실제 팝송 가창 시의 '들리는 발음'에 가깝게 표기 (예: 'Love' -> '러브' 보다는 '럽'에 가깝게 문맥 고려).
5. 한국어: 입력에 이미 한국어가 섞여 있다면 그대로 유지.

INPUT:
${indexedPrompt}`;

        try {
            const response = await this.callAI(prompt);
            const hangulized = this.removeIndexTags(response, lines.length);

            // Passthrough for Korean
            return lines.map((original, i) => {
                if (this.isKoreanOnly(original)) return original;
                return hangulized[i] || '';
            });
        } catch (e) {
            return lines.map(l => this.isKoreanOnly(l) ? l : '');
        }
    }

    async generateTMI(title: string, artist: string) {
        const prompt = `Provide 3 interesting facts about the song "${title}" by "${artist}" in Korean. Simple list format.`;
        try {
            return await this.callAI(prompt);
        } catch (e) {
            return '';
        }
    }

    private async callCustomAI(prompt: string) {
        const url = this.config.customApiUrl;
        const apiKey = this.config.customApiKey;
        const model = this.config.customApiModel || 'gemini-3.0-flash';

        if (!url) throw new Error('커스텀 API URL이 설정되지 않았습니다.');

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': apiKey ? `Bearer ${apiKey}` : ''
            },
            body: JSON.stringify({
                model: model,
                messages: [{ role: 'user', content: prompt }]
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`커스텀 API 요청 실패: ${response.status} ${error}`);
        }

        const data = await response.json() as any;
        return data.choices?.[0]?.message?.content || '';
    }

    private isKoreanOnly(line: string): boolean {
        if (!line.trim()) return false;
        let hangul = 0;
        let latin = 0;
        let letters = 0;
        for (const ch of line) {
            if ((ch >= '\uAC00' && ch <= '\uD7A3') || (ch >= '\u1100' && ch <= '\u11FF') || (ch >= '\u3130' && ch <= '\u318F')) {
                hangul++;
                letters++;
            } else if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) {
                latin++;
                letters++;
            } else if (/\p{L}/u.test(ch)) {
                letters++;
            }
        }
        if (letters === 0) return false;
        return latin === 0 && (hangul * 100 / letters) >= 60;
    }

    private addIndexTags(lines: string[]): string {
        return lines.map((line, i) => {
            if (!line) return ''; // Skip empty lines in prompt
            return `[${i + 1}] ${line}`;
        }).filter(l => l).join(' ');
    }

    private removeIndexTags(response: string, expectedCount: number): string[] {
        // Remove markdown code blocks and chatter
        let cleaned = response.replace(/```[a-z]*\s*/gi, '').replace(/```/g, '').trim();

        const result: string[] = Array(expectedCount).fill('');

        // [N] 패턴 찾기: 다음 [N+1] 전까지 또는 문자열 끝까지 매칭
        // (?=\s*\[\d+\]|$) = 다음 [번호] 또는 문자열 끝 전까지
        const pattern = /\[(\d+)\]\s*([\s\S]*?)(?=\s*\[\d+\]|$)/g;
        let match;
        let matchedIndices = new Set<number>();

        while ((match = pattern.exec(cleaned)) !== null) {
            const index = parseInt(match[1]) - 1;
            if (index >= 0 && index < expectedCount) {
                // Remove internal newlines to keep it one line per index
                result[index] = match[2].replace(/\s*[\r\n]+\s*/g, ' ').trim();
                matchedIndices.add(index);
            }
        }

        // 만약 인덱스 매칭이 전혀 안 되었다면 줄 단위 폴백 (기본 방식)
        if (matchedIndices.size === 0) {
            const lines = cleaned.split('\n').map(l => l.replace(/^\[\d+\]\s*/, '').trim());
            for (let i = 0; i < Math.min(lines.length, expectedCount); i++) {
                result[i] = lines[i];
            }
        }

        return result;
    }
}
