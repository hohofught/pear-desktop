import Kuroshiro from 'kuroshiro';
import KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji';
import { lazy } from 'lazy-var';

/**
 * kuroshiro 인스턴스 지연 초기화
 */
export const kuroshiro = lazy(async () => {
    const _kuroshiro = new Kuroshiro();
    await _kuroshiro.init(
        new KuromojiAnalyzer({
            dictPath: 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/',
        }),
    );
    return _kuroshiro;
});

/**
 * 일본어 가나를 한글 발음으로 변환하는 매핑 (간소화 버전)
 */
const kanaToHangulMap: Record<string, string> = {
    // Hiragana
    'あ': '아', 'い': '이', 'う': '우', 'え': '에', 'お': '오',
    'か': '카', 'き': '키', 'く': '쿠', 'け': '케', 'こ': '코',
    'さ': '사', 'し': '시', 'す': '스', 'せ': '세', 'そ': '소',
    'た': '타', 'ち': '치', 'つ': '츠', 'て': '테', 'と': '토',
    'な': '나', 'に': '니', 'ぬ': '누', 'ね': '네', 'の': '노',
    'は': '하', 'ひ': '히', 'ふ': '후', 'へ': '헤', 'ほ': '호',
    'ま': '마', 'み': '미', 'む': '무', 'め': '메', 'も': '모',
    'や': '야', 'ゆ': '유', 'よ': '요',
    'ら': '라', 'り': '리', 'る': '루', 'れ': '레', 'ろ': '로',
    'わ': '와', 'を': '오', 'ん': '응',
    'が': '가', 'ぎ': '기', 'ぐ': '구', 'げ': '게', 'ご': '고',
    'ざ': '자', 'じ': '지', 'ず': '즈', 'ぜ': '제', 'ぞ': '조',
    'だ': '다', 'ぢ': '지', 'づ': '즈', 'で': '데', 'ど': '도',
    'ば': '바', 'び': '비', 'ぶ': '부', 'べ': '베', 'ぼ': '보',
    'ぱ': '파', 'ぴ': '피', 'ぷ': '푸', 'ぺ': '페', 'ぽ': '포',
    'きゃ': '캬', 'きゅ': '큐', 'きょ': '쿄',
    'しゃ': '샤', 'しゅ': '슈', 'しょ': '쇼',
    'ちゃ': '챠', 'ちゅ': '츄', 'ちょ': '쵸',
    'にゃ': '냐', 'にゅ': '뉴', 'にょ': '뇨',
    'ひゃ': '햐', 'ひゅ': '휴', 'ひょ': '효',
    'みゃ': '먀', 'みゅ': '뮤', 'みょ': '묘',
    'りゃ': '랴', 'りゅ': '류', 'りょ': '료',
    'ぎゃ': '갸', 'ぎゅ': '규', 'ぎょ': '교',
    'じゃ': '쟈', 'じゅ': '쥬', 'じょ': '죠',
    'びゃ': '뱌', 'びゅ': '뷰', 'びょ': '뵤',
    'ぴゃ': '퍄', 'ぴゅ': '퓨', 'ぴょ': '표',

    // Katakana
    'ア': '아', 'イ': '이', 'ウ': '우', 'エ': '에', 'オ': '오',
    'カ': '카', 'キ': '키', 'ク': '쿠', 'ケ': '케', 'コ': '코',
    'サ': '사', 'シ': '시', 'ス': '스', 'セ': '세', 'ソ': '소',
    'タ': '타', 'チ': '치', 'ツ': '츠', 'テ': '테', 'ト': '토',
    'ナ': '나', 'ニ': '니', 'ヌ': '누', 'ネ': '네', 'ノ': '노',
    'ハ': '하', 'ヒ': '히', 'フ': '후', 'ヘ': '헤', 'ホ': 'ホ',
    'マ': '마', 'ミ': '미', 'ム': '무', 'メ': '메', 'モ': '모',
    'ヤ': '야', 'ユ': '유', 'ヨ': '요',
    'ラ': '라', 'リ': '리', 'ル': '루', 'レ': '레', 'ロ': '로',
    'ワ': '와', 'ヲ': '오', 'ン': '응',
    'ガ': '가', 'ギ': '기', 'グ': '구', 'ゲ': '게', 'ゴ': '고',
    'ザ': '자', 'ジ': '지', 'ズ': '즈', 'ゼ': '제', 'ゾ': '조',
    'ダ': '다', 'ヂ': '지', 'ヅ': '즈', 'デ': '데', 'ド': '도',
    'バ': '바', 'ビ': '비', 'ブ': '부', 'ベ': '베', 'ボ': '보',
    'パ': '파', 'ピ': '피', 'プ': '푸', 'ペ': '페', 'ポ': '포',
    'キャ': '캬', 'キュ': '큐', 'キョ': '쿄',
    'シャ': '샤', 'シュ': '슈', 'ショ': '쇼',
    'チャ': '챠', 'チュ': '츄', 'チョ': '쵸',
    'ニャ': '냐', 'ニュ': '뉴', 'ニョ': '뇨',
    'ヒャ': '햐', 'ヒュ': '휴', 'ヒョ': '효',
    'ミャ': '먀', 'ミュ': '뮤', 'ミョ': '묘',
    'リャ': '랴', 'リュ': '류', 'リョ': '료',
    'ギャ': '갸', 'ギュ': '규', 'ギョ': '교',
    'ジャ': '쟈', 'ジュ': '쥬', 'ジョ': '죠',
    'ビャ': '뱌', 'ビュ': '뷰', 'ビョ': '뵤',
    'ピャ': '퍄', 'ピュ': '퓨', 'ピョ': '표',

    'っ': 'っ', 'ッ': 'っ',
};

/**
 * 일본어 텍스트를 한글 발음으로 변환 (정교화된 버전)
 */
export const jaToKo = async (text: string) => {
    try {
        const instance = await kuroshiro.get();
        // 'spaced' 모드를 사용하여 단어 단위를 분리하여 분석
        const hiragana = await instance.convert(text, { to: 'hiragana', mode: 'spaced' });

        let result = '';
        const words = hiragana.split(' ');

        for (let w = 0; w < words.length; w++) {
            let word = words[w];
            let wordResult = '';

            // 조사 처리: 독립된 단어로 분리된 경우 (は->와, を->오, へ->에)
            if (word === 'は') { wordResult = '와'; result += wordResult + (w < words.length - 1 ? ' ' : ''); continue; }
            if (word === 'を') { wordResult = '오'; result += wordResult + (w < words.length - 1 ? ' ' : ''); continue; }
            if (word === 'へ') { wordResult = '에'; result += wordResult + (w < words.length - 1 ? ' ' : ''); continue; }

            for (let i = 0; i < word.length; i++) {
                const char1 = word[i];
                const char2 = word.substring(i, i + 2);

                // 장음 기호 처리 (ー, ｰ) - 가창 시에는 생략하거나 앞 모음을 따라감
                if (char1 === 'ー' || char1 === 'ｰ') continue;

                // 촉음 처리 (っ, ッ)
                if ((char1 === 'っ' || char1 === 'ッ') && i + 1 < word.length) {
                    const nextChar = word[i + 1];
                    const nextHangul = kanaToHangulMap[word.substring(i + 1, i + 3)] || kanaToHangulMap[nextChar];
                    if (nextHangul) {
                        const first = nextHangul[0];
                        // 받침 처리 규칙
                        let patchim = 19; // 기본 'ㅅ' (갓)
                        if (['か', 'き', 'く', 'け', 'こ', 'が', 'ぎ', 'ぐ', '게', 'ご', 'カ', '키', '쿠', '케', '코', '가', '기', '구', '게', '고', 'k', 'g'].some(v => first.includes(v) || (i + 1 < word.length && word[i + 1].includes(v)))) patchim = 1;
                        else if (['ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ', 'ば', 'び', 'ぶ', 'べ', 'ぼ', 'ま', 'み', '무', '메', '모', 'p', 'b'].some(v => first.includes(v))) patchim = 17;
                        else if (['た', 'ち', 'つ', 'て', 'と', 'だ', 'ぢ', 'づ', '데', '도', 't', 'd'].some(v => first.includes(v))) patchim = 7;

                        wordResult = wordResult.replace(/.$/, (m) => {
                            const code = m.charCodeAt(0);
                            if (code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 0) {
                                return String.fromCharCode(code + patchim);
                            }
                            return m;
                        });
                        continue;
                    }
                }

                // 발음 처리 (ん, ン) - 받침화
                if (char1 === 'ん' || char1 === 'ン') {
                    let patchim = 4; // 기본 'ㄴ' (간)
                    if (i + 1 < word.length) {
                        const next = word[i + 1];
                        // b, p, m 앞에서는 'ㅁ' 받침
                        if (['ば', 'び', 'ぶ', 'べ', 'ぼ', 'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ', 'ま', 'み', 'む', 'め', 'も', 'バ', 'ビ', 'ブ', 'ベ', 'ボ', 'パ', 'ピ', 'プ', 'ペ', 'ポ', 'マ', 'ミ', 'ム', 'メ', 'モ'].includes(next)) {
                            patchim = 16;
                        }
                        // k, g 앞에서는 'ㅇ' 받침 (선택 사항이나 보통 'ㅇ'으로 들림)
                        else if (['か', 'き', 'く', 'け', 'こ', 'が', 'ぎ', 'ぐ', 'げ', 'ご', 'カ', 'キ', 'ク', 'ケ', 'コ', 'ガ', 'ギ', 'グ', 'ゲ', 'ゴ'].includes(next)) {
                            patchim = 21;
                        }
                    } else if (w + 1 < words.length) {
                        // 다음 단어의 첫 글자 확인
                        const nextWordFirst = words[w + 1][0];
                        if (['ば', 'び', 'ぶ', 'べ', 'ぼ', 'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ', 'ま', 'み', 'む', 'め', 'も', 'バ', 'ビ', 'ブ', 'ベ', 'ボ', 'パ', 'ピ', 'プ', 'ペ', 'ポ', 'マ', 'ミ', 'ム', 'メ', 'モ'].includes(nextWordFirst)) patchim = 16;
                    }

                    wordResult = wordResult.replace(/.$/, (m) => {
                        const code = m.charCodeAt(0);
                        if (code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 0) {
                            return String.fromCharCode(code + patchim);
                        }
                        return m + '응'; // 앞에 글자가 없거나 받침이 이미 있으면 '응'
                    });
                    continue;
                }

                if (kanaToHangulMap[char2]) {
                    wordResult += kanaToHangulMap[char2];
                    i++;
                } else if (kanaToHangulMap[char1]) {
                    wordResult += kanaToHangulMap[char1];
                } else {
                    wordResult += char1;
                }
            }

            result += wordResult + (w < words.length - 1 ? ' ' : '');
        }
        return result.trim();
    } catch (e) {
        console.error('jaToKo conversion error:', e);
        return text;
    }
};

/**
 * 일본어 텍스트에 후리가나 적용 (HTML 문자열 반환)
 */
export const furiganaize = async (text: string) => {
    try {
        const instance = await kuroshiro.get();
        return await instance.convert(text, { to: 'hiragana', mode: 'furigana' });
    } catch (e) {
        console.error('Furiganaize error:', e);
        return text;
    }
};

/**
 * 한글 발음 표시 (다국어 대응)
 */
export const hangulize = async (line: string, lang: string) => {
    if (!line) return '';
    switch (lang) {
        case 'ja':
            return await jaToKo(line);
        default:
            return line;
    }
};

/**
 * 일본어 포함 여부 확인
 */
export const hasJapanese = (text: string) => {
    return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/.test(text);
};

/**
 * 가사 라인에서 한자 제거 (비교용)
 */
export const simplifyUnicode = (text?: string) =>
    text
        ? text
            .replaceAll(/\u0020|\u00A0|[\u2000-\u200A]|\u202F|\u205F|\u3000/g, ' ')
            .trim()
        : text;
