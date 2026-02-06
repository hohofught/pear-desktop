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
    'あ': '아', 'い': '이', 'う': '우', 'え': '에', 'お': '오',
    'か': '카', 'き': '키', 'く': '쿠', 'け': '케', 'こ': '코',
    'さ': '사', 'し': '시', 'す': '스', 'せ': '세', 'そ': '소',
    'た': '타', 'ち': '치', 'つ': '츠', 'て': '테', 'と': '토',
    'な': '나', 'に': '니', 'ぬ': '누', 'ね': '네', '노': '노',
    'は': '하', 'ひ': '히', 'ふ': '후', 'へ': '헤', 'ほ': '호',
    'ま': '마', 'み': '미', 'む': '무', 'め': '메', 'も': '모',
    'や': '야', 'ゆ': '유', 'よ': '요',
    'ら': '라', 'り': '리', 'る': '루', 'れ': '레', 'ろ': '로',
    'わ': '와', 'を': '오', 'ん': '응',
    'が': '가', 'ぎ': '기', 'ぐ': '구', 'げ': '게', '고': '고',
    'ざ': '자', 'じ': '지', 'ず': '즈', 'ぜ': '제', 'ぞ': '조',
    'だ': '다', 'ぢ': '지', 'づ': '즈', 'で': '데', 'ど': '도',
    'ば': '바', 'び': '비', 'ぶ': '부', 'べ': '베', 'ぼ': '보',
    'ぱ': '파', 'ぴ': '피', 'ぷ': '푸', 'ぺ': '페', 'ぽ': '포',
    'きゃ': '캬', 'きゅ': '큐', 'きょ': '쿄',
    'しゃ': '샤', 'しゅ': '슈', 'しょ': '쇼',
    'ちゃ': '챠', 'ちゅ': '츄', 'ちょ': '쵸',
    'にゃ': '냐', 'にゅ': '뉴', 'にょ': '뇨',
    'ひゃ': '탸', 'ひゅ': '튜', 'ひょ': '툐',
    'みゃ': '먀', 'みゅ': '뮤', 'みょ': '묘',
    'りゃ': '랴', 'りゅ': '류', 'りょ': '료',
    'ぎゃ': '갸', 'ぎゅ': '규', 'ぎょ': '교',
    'じゃ': '쟈', 'じゅ': '쥬', 'じょ': '죠',
    'びゃ': '뱌', 'びゅ': '뷰', 'びょ': '뵤',
    'ぴゃ': '퍄', 'ぴゅ': '퓨', 'ぴょ': '표',
};

/**
 * 일본어 텍스트를 한글 발음으로 변환
 */
export const jaToKo = async (text: string) => {
    try {
        const instance = await kuroshiro.get();
        const hiragana = await instance.convert(text, { to: 'hiragana', mode: 'normal' });

        let result = '';
        for (let i = 0; i < hiragana.length; i++) {
            const char2 = hiragana.substring(i, i + 2);
            const char1 = hiragana.substring(i, i + 1);

            if (kanaToHangulMap[char2]) {
                result += kanaToHangulMap[char2];
                i++;
            } else if (kanaToHangulMap[char1]) {
                result += kanaToHangulMap[char1];
            } else {
                result += char1;
            }
        }
        return result;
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
