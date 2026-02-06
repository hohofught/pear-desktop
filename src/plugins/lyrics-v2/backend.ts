import { net } from 'electron';
import { createBackend } from '@/utils';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const buildTMIPrompt = (title: string, artist: string) => `
You are a music expert. Provide interesting "Too Much Information" (TMI) about the song "${title}" by "${artist}".
The response must be in JSON format with the following fields in Korean:
- "summary": A brief description of the song (2-3 sentences).
- "trivia": A list of 3-4 interesting facts or background stories about the song.
- "sources": A list of relevant links (e.g., Melon, Genie, Wikipedia, YouTube) if possible.

Format:
{
  "summary": "...",
  "trivia": ["...", "...", "..."],
  "sources": [
    {"name": "Melon", "url": "..."},
    {"name": "YouTube", "url": "..."}
  ]
}
`;

export const backend = createBackend({
    start(ctx) {
        ctx.ipc.handle('lyrics-v2:generate-tmi', async (title: string, artist: string) => {
            const config = await ctx.getConfig();
            const apiKey = config.geminiApiKey;
            if (!apiKey) throw new Error('Gemini API Key is missing');

            const prompt = buildTMIPrompt(title, artist);
            const url = `${GEMINI_BASE_URL}/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

            const response = await net.fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json' }
                }),
            });

            if (!response.ok) {
                throw new Error(`Gemini API error: ${response.status}`);
            }

            const data = await response.json();
            return JSON.parse(data.candidates[0].content.parts[0].text);
        });
    },
    stop(ctx) {
        ctx.ipc.removeHandler('lyrics-v2:generate-tmi');
    },
});
