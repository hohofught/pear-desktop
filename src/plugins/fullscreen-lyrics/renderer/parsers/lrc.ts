interface LRCTag {
    tag: string;
    value: string;
}

interface LRCLine {
    timeInMs: number;
    text: string;
}

interface LRC {
    tags: LRCTag[];
    lines: LRCLine[];
}

const tagRegex = /^\[(?<tag>\w+):\s*(?<value>.+?)\s*\]$/;
const timestampRegex = /^\[(?<minutes>\d+):(?<seconds>\d+)(?:\.(?<milliseconds>\d+))?\]/m;

export const LRC = {
    parse: (text: string): LRC => {
        const lrc: LRC = {
            tags: [],
            lines: [],
        };

        let offset = 0;

        for (let line of text.split('\n')) {
            line = line.trim();
            if (!line.startsWith('[')) continue;

            const timestamps = [];
            let match: any;

            // Extract multiple timestamps if they exist (e.g. [00:12.34][00:56.78] Lyric)
            let currentLine = line;
            while ((match = currentLine.match(timestampRegex))) {
                const { minutes, seconds, milliseconds } = match.groups;
                let ms = 0;
                if (milliseconds) {
                    // 2자리면 centiseconds (10ms 단위), 3자리면 milliseconds
                    ms = parseInt(milliseconds.padEnd(3, '0').substring(0, 3));
                }
                const timeInMs =
                    parseInt(minutes) * 60 * 1000 +
                    parseInt(seconds) * 1000 +
                    ms;

                timestamps.push(timeInMs);
                currentLine = currentLine.replace(timestampRegex, '');
            }

            if (!timestamps.length) {
                const tag = line.match(tagRegex)?.groups;
                if (tag) {
                    if (tag.tag === 'offset') {
                        offset = parseInt(tag.value) || 0;
                        continue;
                    }
                    lrc.tags.push({ tag: tag.tag, value: tag.value });
                }
                continue;
            }

            const textOnly = currentLine.trim();
            for (const timeInMs of timestamps) {
                lrc.lines.push({
                    timeInMs: timeInMs + offset,
                    text: textOnly,
                });
            }
        }

        lrc.lines.sort((a, b) => a.timeInMs - b.timeInMs);

        // Add empty line at start if needed
        if (lrc.lines.length > 0 && lrc.lines[0].timeInMs > 1000) {
            lrc.lines.unshift({ timeInMs: 0, text: '' });
        }

        return lrc;
    },
};
