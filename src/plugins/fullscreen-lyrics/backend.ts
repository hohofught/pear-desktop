import { net } from 'electron';
import { createBackend } from '@/utils';

export const backend = createBackend({
    start(ctx) {
        ctx.ipc.handle('fullscreen-lyrics:fetch', async (url: string, init: RequestInit) => {
            const res = await net.fetch(url, init);
            return [
                res.status,
                await res.text(),
                Object.fromEntries(res.headers.entries()),
            ];
        });
    },
    stop(ctx) {
        ctx.ipc.removeHandler('fullscreen-lyrics:fetch');
    },
});
