/* ko-deconj.js — Đưa từ đã chia đuôi / chia cấu trúc về dạng gốc để tra từ điển.
 * window.KoDeconj.candidates(word) → mảng dạng gốc có thể (ưu tiên từ chính xác nhất).
 *  - Tách âm tiết (초성/중성/종성) để xử lý: 갑니다→가다, 큰→크다, 만듭니다→만들다, 더워요→덥다,
 *    들어요→듣다, 몰라요→모르다, 나았다→낫다, 파란→파랗다, 가셨다→가다, 해요→하다 ...
 *  - Ghép "thân từ + đuôi" bằng ngữ pháp đuôi (không cần liệt kê từng dạng).
 *  - Danh từ: bỏ tiểu từ (kể cả chồng nhiều tiểu từ), 이다 (입니다/이에요/인/…).
 */
(function (root) {
    'use strict';
    var BASE = 0xAC00, NJ = 588, NT = 28;
    // 종성 index: 0 none, 1 ㄱ, 4 ㄴ, 7 ㄷ, 8 ㄹ, 16 ㅁ, 17 ㅂ, 19 ㅅ, 20 ㅆ, 27 ㅎ
    var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    var T = { N: 4, D: 7, R: 8, M: 16, B: 17, S: 19, SS: 20, H: 27 };
    // 중성 index
    var V = { A: 0, AE: 1, YA: 2, YAE: 3, EO: 4, E: 5, YEO: 6, YE: 7, O: 8, WA: 9, WAE: 10, OE: 11, YO: 12, U: 13, WO: 14, WE: 15, WI: 16, YU: 17, EU: 18, YI: 19, I: 20 };
    var L = { G: 0, N: 2, D: 3, R: 5, M: 6, B: 7, S: 9, IEUNG: 11, J: 12, H: 18 };

    function isSyl(c) { var n = c.charCodeAt(0); return n >= 0xAC00 && n <= 0xD7A3; }
    function dec(c) { var n = c.charCodeAt(0) - BASE; return [Math.floor(n / NJ), Math.floor((n % NJ) / NT), n % NT]; }
    function com(l, v, t) { return String.fromCharCode(BASE + l * NJ + v * NT + t); }
    function withT(c, t) { var d = dec(c); return com(d[0], d[1], t); }

    // ---------- 1. Ngữ pháp đuôi ----------
    // Chuẩn hoá: 았/었/였 → ㅆ ; ending có thể bắt đầu bằng jamo (ㅂ니다, ㄴ, ㄹ, ㅁ, ㅆ ...)
    var FIN = [
        '다', 'ㄴ다', '는다', 'ㅂ니다', '습니다', 'ㅂ니까', '습니까', 'ㅂ시다', '읍시다', '요', '어요', '아요', '여요',
        '세요', '으세요', '십시오', '으십시오', '시오', '으시오', '까요', 'ㄹ까요', '을까요', 'ㄹ까', '을까', 'ㄹ게요', '을게요', 'ㄹ게', '을게',
        'ㄹ래요', '을래요', 'ㄹ래', '을래', 'ㄹ걸요', '을걸요', 'ㄹ걸', '을걸', 'ㄹ텐데', '을텐데', 'ㄹ텐데요', '을텐데요',
        'ㄹ거예요', '을거예요', 'ㄹ겁니다', '을겁니다', 'ㄹ거야', '을거야', 'ㄹ것이다', '을것이다', 'ㄹ것입니다', '을것입니다',
        '지만', '지요', '죠', '지', '지도', '지는', '지를', '지않', '지못', '지말', '지마', '지마세요', '지요', '지만은',
        '고', '고서', '고요', '고도', '고는', '고만', '고자', '고서는', '고서도', '고선',
        '는', 'ㄴ', '은', 'ㄹ', '을', 'ㅁ', '음', '기', '기도', '기는', '기가', '기를', '기에', '기에는', '기로', '기로는', '기도', '기만', '기까지', '기부터', '기보다', '기때문에', '기위해', '기위해서', '기위한', '기전에', '기쉽', '기어렵', '기좋', '기싫',
        '게', '게요', '게도', '게는', '게끔', '도록', '면', '으면', '며', '으며', '면서', '으면서', '니까', '으니까', '니', '으니', '므로', '으므로',
        '는데', 'ㄴ데', '은데', '는데도', 'ㄴ데도', '은데도', '는데요', 'ㄴ데요', '은데요', '는군요', '군요', '는구나', '구나', '는군', '군', '네', '네요',
        'ㄴ가', '은가', '는가', 'ㄴ지', '은지', '는지', 'ㄹ지', '을지', 'ㄹ수록', '을수록', 'ㄹ뿐', '을뿐', 'ㄹ정도', '을정도', 'ㄹ만큼', '을만큼', 'ㄹ만한', '을만한',
        '러', '으러', '려고', '으려고', '려면', '으려면', '려는', '으려는', '려', '으려', '려던', '으려던', '려다', '으려다', '려다가',
        '어', '아', '여', '어서', '아서', '여서', '어도', '아도', '여도', '어야', '아야', '여야', '어야지', '어야만', '어라', '아라', '여라', '어요', '어다', '아다',
        '거나', '든지', '든가', '다가', '다고', '다는', '다니', '다면', '다며', '다더니', '자', '자고', '자마자', '자면', '거든', '거든요', '거늘',
        '잖아', '잖아요', '는걸', 'ㄴ걸', '은걸', '는걸요', 'ㄴ걸요', '은걸요', '는지라', 'ㄴ지라', '은지라',
        'ㄴ다고', '는다고', 'ㄴ다는', '는다는', 'ㄴ다면', '는다면', 'ㄴ다며', '는다며', 'ㄴ다니', '는다니', 'ㄴ대', '는대', 'ㄴ대요', '는대요',
        'ㄴ다는데', '는다는데', 'ㄴ다고요', '는다고요',
        '던', '던데', '던데요', '더라', '더라고', '더라고요', '더군요', '더니', '더니까', '더라도', '더라면', '더면', '던지', '던가',
        '는것', 'ㄴ것', '은것', 'ㄹ것', '을것', '는게', 'ㄴ게', '은게', 'ㄹ게', '는건', 'ㄴ건', '은건', 'ㄹ건', '는데', '는바', 'ㄴ바', '은바',
        '는편', 'ㄴ편', '은편', '는중', '는동안', 'ㄴ동안', '은동안', 'ㄴ후', '은후', 'ㄴ뒤', '은뒤', 'ㄴ다음', '은다음', '기전', 'ㄴ적', '은적', 'ㄴ일', '은일',
        'ㄹ수', '을수', 'ㄹ때', '을때', 'ㄴ때', '은때', '는때', 'ㄹ까봐', '을까봐', 'ㄹ뻔', '을뻔', 'ㄹ리', '을리', 'ㄹ듯', '을듯', 'ㄴ듯', '은듯', '는듯',
        'ㄴ채', '은채', '는채', 'ㄴ척', '은척', '는척', '는사이', 'ㄴ사이', 'ㅁ에도', '음에도', 'ㅁ에', '음에', 'ㅁ으로', '음으로', 'ㅁ을', '음을', 'ㅁ이', '음이', 'ㅁ은', '음은', 'ㅁ도', '음도', 'ㅁ과', '음과',
        '게하', '게되', '게만', '지않', '야하', '어야하', '아야하', '여야하', '어야되', '아야되', '야되',
        '어지', '아지', '여지', '다면서', '다던데', '다던', '라던', '라던데', '어야죠', '아야죠', '여야죠', '어야지요', 'ㅂ니다만', '습니다만', '는다면서', 'ㄴ다면서', '으니까요', '으니까', '시라는', '라는', '대', '대요', '건', '건만', '면서도', '으면서도', '면서는', '고서도', '는지도', 'ㄴ지도', '은지도', '는지는', '는지가', 'ㄴ지는', '은지는', '느라', '느라고', '으므로써', 'ㅁ으로써', '음으로써', '곤', '자니', '자니요', '다고는', '다고만', '다고도', '듯이', '듯', '느냐', '느냐는', '으냐', '냐는', '어서도', '아서도', '여서도', '어서는', '아서는', '여서는', '지도', '아도', '더라도'
    ];
    var FIN_SET = Object.create(null);
    FIN.forEach(function (f) { FIN_SET[f] = 1; });
    // Phần đứng trước đuôi chính: (으)시 + ㅆ + 겠 + 더
    function endingOk(e) {
        if (!e) return false;
        e = e.replace(/[았었였]/g, 'ㅆ');
        // tách các tiền tố theo thứ tự
        var rest = e;
        var re = /^(?:으시|시)?/;
        rest = rest.replace(re, '');
        rest = rest.replace(/^ㅆ/, '');
        rest = rest.replace(/^겠/, '');
        if (FIN_SET[rest]) return true;
        if (rest.length > 1 && rest.slice(-1) === '요' && FIN_SET[rest.slice(0, -1)]) return true;
        if (/^[어아여]야겠(?:다|어요|네요|습니다|지요|죠|군요|어|는데|어서|ㄴ다|어요)$/.test(rest)) return true;
        // 더 + đuôi (었더라, 았던...) và ㅆ sau 시
        if (rest.charAt(0) === 'ㅆ') { rest = rest.slice(1); if (FIN_SET[rest]) return true; }
        // trợ động từ nối: 좋아지거든요 = 좋+아지+거든요
        // 어지다 rút gọn: 새겨진=새기+어+진 → 지ㄴ, 져→지어, 졌→지ㅆ
        rest = rest.replace(/^([어아여])([져졌진질짐집])/, function (m0, a0, c0) { return a0 + '지' + { '져': '어', '졌': 'ㅆ', '진': 'ㄴ', '질': 'ㄹ', '짐': 'ㅁ', '집': 'ㅂ' }[c0]; });
        // trợ động từ co rút: 드릴/드려/줘/줬/봐/봤/놔/둬 ...
        rest = rest.replace(/^([어아여])(드릴|드려|드렸|드립|줘|줬|줄|줍|봐|봤|볼|봅|놔|놨|둬|뒀|냈)/, function (m1, a1, c1) {
            var M = { '드릴': '드리ㄹ', '드려': '드리어', '드렸': '드리ㅆ', '드립': '드리ㅂ', '줘': '주어', '줬': '주ㅆ', '줄': '주ㄹ', '줍': '주ㅂ', '봐': '보아', '봤': '보ㅆ', '볼': '보ㄹ', '봅': '보ㅂ', '놔': '놓아', '놨': '놓ㅆ', '둬': '두어', '뒀': '두ㅆ', '냈': '내ㅆ' };
            return a1 + M[c1];
        });
        var mA = rest.match(/^[어아여](?:지|주|보|놓|두|내|가|오|드리|버리|있)(.+)$/);
        if (mA && mA[1] !== rest && (FIN_SET[mA[1].replace(/^ㅆ/, '')] || endingOk(mA[1]))) return true;
        // dạng "ㅆ" đứng một mình (đã đủ nghĩa thân + quá khứ + đuôi rỗng là không hợp lệ)
        return false;
    }

    // ---------- 2. Sinh (thân, đuôi) ----------
    // Mỗi cặp = [thân (chưa có 다), đuôi]
    var HONOR = { '셨': 1, '셔': 1, '세': 1, '시': 0 };
    function splits(word) {
        var out = [];
        var n = word.length;
        function add(stem, ending, pri) { if (stem && ending) out.push([stem, ending, pri || 0]); }
        for (var i = 1; i <= n; i++) {
            var stemW = word.slice(0, i), tail = word.slice(i);
            // (a) cắt thẳng
            if (tail) add(stemW, tail);
            // (a') thân + 아/어 bị lược (가+아서→가서, 서+어서→서서, 켜+어→켜)
            if (tail) { add(stemW, '어' + tail); }
            var s = word[i - 1];
            if (!isSyl(s)) continue;
            var d = dec(s), l = d[0], v = d[1], t = d[2];
            var pre = word.slice(0, i - 1);
            var rest = word.slice(i);
            // (b) âm tiết cuối mang 받침 gộp đuôi: ㅂ니다 / ㄴ / ㄹ / ㅁ / ㅆ
            if ((t === T.B || t === T.N || t === T.R || t === T.M || t === T.SS) && !(l === L.IEUNG && v === V.EU) && s !== '는') {
                var j = JONG[t];
                var base = pre + com(l, v, 0);
                add(base, j + rest);
                // ㄹ-bất quy tắc (만들다: 만듭니다/만드는/만든/만드세요) — thêm ㄹ vào thân
                if (t === T.B || t === T.N || t === T.R || t === T.M) add(pre + com(l, v, T.R), j + rest);
                // ㅎ-bất quy tắc (파란→파랗, 파랄→파랗)
                if (t === T.N || t === T.R || t === T.M) add(pre + com(l, v, T.H), j + rest);
                // ㅂ-bất quy tắc: 더운(운=우+ㄴ) → 덥
                if ((t === T.N || t === T.R || t === T.M) && v === V.U && l === L.IEUNG && i >= 2 && isSyl(word[i - 2])) {
                    var pd = dec(word[i - 2]);
                    if (pd[2] === 0) add(word.slice(0, i - 2) + com(pd[0], pd[1], T.B), j + rest);
                }
                // ㅆ: gộp quá khứ với thân (갔→가, 했→하, 봤→보, 줬→주, 됐→되, 렸→리, 셨→시 ...)
                if (t === T.SS) pastContractions(pre, l, v, rest, add);
            }
            // 신/십/실 = 시+ㄴ/ㅂ/ㄹ (으신가요, 십니다, 가실)
            if (l === L.S && v === V.I && (t === T.N || t === T.B || t === T.R || t === T.M)) add(pre, '시' + JONG[t] + rest);
            // 진/엔 = 지+는 / 에+는 (많진, 처음엔)
            if (s === '진') add(pre, '지는' + rest);
            if (s === '긴') add(pre, '기는' + rest);
            // (c) âm tiết có nguyên âm co rút với 아/어 (해, 와, 봐, 줘, 써, 커, 돼, 마셔 ...)
            if (t === 0) vowelContractions(pre, l, v, rest, add, word, i);
            // (d) âm tiết chính là 아/어/여 đứng sau thân có 받침 → bất quy tắc ㅅ/ㄷ/르
            if (t === 0 && l === L.IEUNG && (v === V.A || v === V.EO || v === V.YEO) && i >= 2 && isSyl(word[i - 2])) {
                var pd2 = dec(word[i - 2]);
                var pp = word.slice(0, i - 2);
                var ev = (v === V.A ? '아' : v === V.EO ? '어' : '여');
                if (pd2[2] === 0) add(pp + com(pd2[0], pd2[1], T.S), ev + rest);          // 나아→낫
                if (pd2[2] === T.R) add(pp + com(pd2[0], pd2[1], T.D), ev + rest);          // 들어→듣
            }
            // ㅅ-bất quy tắc quá khứ: 나았다→낫, 지었다→짓
            if (t === T.SS && l === L.IEUNG && (v === V.A || v === V.EO || v === V.YEO) && i >= 2 && isSyl(word[i - 2])) {
                var pd7 = dec(word[i - 2]);
                if (pd7[2] === 0) add(word.slice(0, i - 2) + com(pd7[0], pd7[1], T.S), 'ㅆ' + rest);
            }
            // (e) 르-bất quy tắc: 몰라/몰랐/불러/흘렀 → 모르/부르/흐르
            if (i >= 2 && isSyl(word[i - 2]) && l === L.R && (v === V.A || v === V.EO || v === V.AE)) {
                var pd3 = dec(word[i - 2]);
                if (pd3[2] === T.R) {
                    var pp3 = word.slice(0, i - 2) + com(pd3[0], pd3[1], 0) + '르';
                    add(pp3, (v === V.A ? '아' : '어') + rest);
                }
            }
            if (i >= 2 && isSyl(word[i - 2]) && l === L.R && t === T.SS && (v === V.A || v === V.EO)) {
                var pd4 = dec(word[i - 2]);
                if (pd4[2] === T.R) add(word.slice(0, i - 2) + com(pd4[0], pd4[1], 0) + '르', 'ㅆ' + rest);
            }
            // (f) ㅂ-bất quy tắc: 더워/더웠/도와/고와 → 덥/돕/곱
            if (i >= 2 && isSyl(word[i - 2]) && l === L.IEUNG && t === 0 && (v === V.WO || v === V.WA || v === V.U)) {
                var pd5 = dec(word[i - 2]);
                if (pd5[2] === 0) add(word.slice(0, i - 2) + com(pd5[0], pd5[1], T.B), (v === V.WA ? '아' : v === V.WO ? '어' : '') + rest);
            }
            if (i >= 2 && isSyl(word[i - 2]) && l === L.IEUNG && t === T.SS && (v === V.WO || v === V.WA)) {
                var pd6 = dec(word[i - 2]);
                if (pd6[2] === 0) add(word.slice(0, i - 2) + com(pd6[0], pd6[1], T.B), 'ㅆ' + rest);
            }
            // (g) ㅎ-bất quy tắc: 파래/그래/어때, 하얘, 빨개 → 파랗/그렇/어떻/하얗/빨갛
            if (t === 0 && (v === V.AE || v === V.YAE || v === V.E)) {
                var v2 = v === V.AE ? V.A : v === V.YAE ? V.YA : V.EO;
                add(pre + com(l, v2, T.H), (v === V.YAE ? '아' : '아') + rest);
                add(pre + com(l, v2, T.H), '어' + rest);
            }
            if (t === T.SS && (v === V.AE || v === V.YAE || v === V.E)) {
                var v3 = v === V.AE ? V.A : v === V.YAE ? V.YA : V.EO;
                add(pre + com(l, v3, T.H), 'ㅆ' + rest);
            }
        }
        return out;
    }

    function pastContractions(pre, l, v, rest, add) {
        // v là nguyên âm của âm tiết có ㅆ; sinh các thân khả dĩ
        var T0 = function (ll, vv) { return pre + com(ll, vv, 0); };
        var e = 'ㅆ' + rest;
        switch (v) {
            case V.A: add(T0(l, V.A), e); add(T0(l, V.EU), e); break;                       // 갔→가, 아팠→아프
            case V.EO: add(T0(l, V.EO), e); add(T0(l, V.EU), e); break;                     // 섰→서, 썼→쓰
            case V.AE: add(T0(l, V.AE), e); if (l === L.H) add(T0(l, V.A), e); break;       // 보냈→보내, 했→하
            case V.WA: add(T0(l, V.O), e); break;                                           // 봤→보, 왔→오
            case V.WO: add(T0(l, V.U), e); break;                                           // 줬→주
            case V.WAE: add(T0(l, V.OE), e); break;                                         // 됐→되
            case V.YEO: add(T0(l, V.I), e); add(T0(l, V.YEO), e); break;                    // 렸→리, 켰→키
            case V.YA: add(T0(l, V.YA), e); break;
            case V.E: add(T0(l, V.E), e); break;
            case V.YE: add(T0(l, V.YE), e); break;
            case V.WE: add(T0(l, V.WE), e); break;
            case V.O: add(T0(l, V.O), e); break;
            case V.U: add(T0(l, V.U), e); break;
            case V.EU: add(T0(l, V.EU), e); break;
            case V.I: add(T0(l, V.I), e); break;
            default: add(T0(l, v), e);
        }
        // 시+었 → 셨 (가셨다)
        if (l === L.S && v === V.YEO) { add(pre, '시ㅆ' + rest); add(pre + '시', 'ㅆ' + rest); }
    }

    function vowelContractions(pre, l, v, rest, add, word, i) {
        var T0 = function (ll, vv) { return pre + com(ll, vv, 0); };
        switch (v) {
            case V.A: add(T0(l, V.EU), '아' + rest, 1); break;                                 // 아파→아프, 바빠→바쁘
            case V.EO: add(T0(l, V.EU), '어' + rest, 1); break;                                // 써→쓰, 커→크, 예뻐→예쁘
            case V.WA: add(T0(l, V.O), '아' + rest); break;                                 // 와→오, 봐→보
            case V.WO: add(T0(l, V.U), '어' + rest); break;                                 // 줘→주, 배워→배우
            case V.YEO: add(T0(l, V.I), '어' + rest); add(T0(l, V.YEO), '어' + rest); break; // 마셔→마시, 켜→켜
            case V.WAE: add(T0(l, V.OE), '어' + rest); break;                               // 돼→되
            case V.AE: if (l === L.H) add(T0(l, V.A), '여' + rest); add(T0(l, V.AE), '어' + rest); break; // 해→하
            case V.YEO + 100: break;
        }
        // 시+어 → 셔/세 (가세요, 가셔서)
        if (l === L.S && v === V.YEO) add(pre, '시어' + rest);
        if (l === L.S && v === V.E) add(pre, '시어' + rest);
        // 드세요/주무세요 …: 시 thuộc thân từ (드시다, 주무시다, 계시다)
        if (l === L.S && (v === V.E || v === V.YEO)) add(pre + '시', '어' + rest);
    }

    // ---------- 3. Danh từ: tiểu từ / 이다 ----------
    var PART = [
        '에서부터', '으로부터', '에게서', '한테서', '으로서', '으로써', '에게는', '한테는', '에서는', '에서도', '에서의', '에게도', '한테도', '으로는', '으로도', '으로만', '에는', '에도', '에만', '에의',
        '까지는', '까지도', '까지의', '까지만', '부터는', '부터도', '보다는', '보다도', '보다', '처럼', '같이', '만큼', '밖에', '조차', '마저', '대로', '마다', '이라도', '이나마', '이라고', '이라는', '이란', '이라',
        '께서는', '께서도', '께서', '에게', '한테', '으로', '부터', '까지', '하고', '이랑', '이며', '이나', '이야', '이든', '든지', '라고', '라는', '라도', '이다', '인',
        '들은', '들이', '들을', '들의', '들도', '들에', '들과', '들로', '들만', '들',
        '은', '는', '이', '가', '을', '를', '에', '의', '와', '과', '도', '만', '로', '랑', '나', '께', '야', '요', '은요', '는요',
        '에서', '적', '적인', '적으로', '적이', '적이다', '적으로는', '화', '성', '씨', '님', '들께', '쯤', '씩', '엔', '에선', '서', '로서', '로써', '뿐', '란', '이든', '든'
    ];
    PART.sort(function (a, b) { return b.length - a.length; });
    var COPULA = ['였지만', '이었지만', '였고', '였는데', '이었는데', '이었다는', '였다는', '이었다고', '였다고', '일까요', '일까', '이었을까요', '이었을까', '인지도', '인지는', '인지', '곳인지', '라서요', '라서', '라면', '라며', '라고요', '이라서요', '이라서', '인데요', '이지요', '이죠', '이네요', '이군요', '이거든요', '입니다', '입니다만', '입니까', '이에요', '예요', '이었다', '였다', '이었', '였', '이다', '이야', '이고', '이며', '이지만', '이라서', '이니까', '이므로', '인데', '이라면', '이라', '일', '인'];

    function nounCands(word) {
        var out = [];
        var seen = Object.create(null);
        function push(w) { if (w && w !== word && !seen[w]) { seen[w] = 1; out.push(w); } }
        function strip(w, depth) {
            if (depth > 2) return;
            for (var i = 0; i < PART.length; i++) {
                var p = PART[i];
                if (w.length > p.length && w.slice(-p.length) === p) { var s = w.slice(0, -p.length); push(s); strip(s, depth + 1); }
            }
        }
        strip(word, 0);
        for (var i = 0; i < COPULA.length; i++) {
            var c = COPULA[i];
            if (word.length > c.length && word.slice(-c.length) === c) { var s2 = word.slice(0, -c.length); push(s2); strip(s2, 1); }
        }
        return out;
    }

    // ---------- 4. Xếp thứ tự ứng viên + API ----------
    var RIEUL_BEFORE = /^(?:시|세|셔|셨|십|신|실|니|는|네|ㄴ|ㅂ|오|ㅅ|ㅆ시)/;   // ㄹ rụng trước các đuôi này (만드세요, 만드는)
    var HIEUT_BEFORE = /^(?:시|세|셔|셨|십|신|실)/;                          // ㅎ rụng trước (으)시 (어떠세요)
    function verbCands(word) {
        var sp = splits(word), out = [], seen = Object.create(null);
        out.der = Object.create(null);     // danh từ gốc → dạng động từ (준비 → 준비하다)
        function lastSyl(st) { return st.charAt(st.length - 1); }
        var valid = [];
        sp.forEach(function (p) {
            var st = p[0], en = p[1];
            if (!endingOk(en)) return;
            var pen = 0;
            if (/[세셔]$/.test(st) && /^(요|서)/.test(en)) pen = 1;
            if (en === '요' && st !== '이' && st !== '아니') pen = 1;                    // 가지요 = 가+지요, không phải 가지+요       // 드세+요 hiếm hơn 드시+어요
            valid.push({ st: st, en: en, pen: pen + (p[2] || 0) });
            // 받으셔야 → 받 + (으)시어야
            if (st.length >= 2 && st.slice(-1) === '으' && /^시/.test(en)) valid.push({ st: st.slice(0, -1), en: en, pen: 0 });
            // ㄷ-bất quy tắc: 들었어요/걸어요/물어요 → 듣/걷/묻
            var c0 = lastSyl(st);
            if (isSyl(c0) && dec(c0)[2] === T.R && /^(?:[았었였아어여으])/.test(en)) valid.push({ st: st.slice(0, -1) + withT(c0, T.D), en: en, pen: 0.5 });
            // biến thể ㄹ/ㅎ bị lược trước đuôi
            var c = lastSyl(st);
            if (isSyl(c) && dec(c)[2] === 0) {
                var enN = en.replace(/[았었였]/g, 'ㅆ');
                if (RIEUL_BEFORE.test(enN)) valid.push({ st: st.slice(0, -1) + withT(c, T.R), en: en, pen: 0 });
                if (HIEUT_BEFORE.test(enN)) valid.push({ st: st.slice(0, -1) + withT(c, T.H), en: en, pen: 0 });
            }
        });
        valid.sort(function (a, b) { return (a.pen - b.pen) || (b.st.length - a.st.length); });
        function push(w) { if (w && !seen[w]) { seen[w] = 1; out.push(w); } }
        valid.forEach(function (v) {
            var st = v.st;
            push(st + '다');
            var m = st.match(/^(.+?)(하|되|시키)$/);
            if (m) { push(m[1]); if (!out.der[m[1]]) out.der[m[1]] = m[1] + m[2] + '다'; }
            // X-어하다 (싶어하다→싶다, 부러워하다→부럽다)
            if (st.length >= 3 && st.slice(-1) === '하') {
                splits(st.slice(0, -1) + '요').forEach(function (q) { if (endingOk(q[1])) push(q[0] + '다'); });
            }
            // 지원받다/발급받다/평가받다 → 지원/발급/평가 (danh từ)
            if (st.length > 2 && /받$/.test(st)) { push(st.slice(0, -1)); if (!out.der[st.slice(0, -1)]) out.der[st.slice(0, -1)] = st + '다'; }
            if (st.length > 2 && /당하$/.test(st)) { push(st.slice(0, -2)); if (!out.der[st.slice(0, -2)]) out.der[st.slice(0, -2)] = st + '다'; }
            // 안내드리다 → 안내하다 / 안내
            if (st.length > 2 && /드리$/.test(st)) { push(st.slice(0, -2) + '하다'); push(st.slice(0, -2)); }
        });
        return out;
    }

    var STOP1 = Object.create(null);
    '우리 저희 너희 나 너 저 수 것 거 때 데 일 집 짐 봄 돈 말 책 옷 꽃 물 밤 낮 길 방 문 손 발 눈 입 귀 곳 몸 맛 값 점 뜻 힘 밥 산 강 해 달 팀 편 분 중 전 후 안 밖 위 앞 뒤 옆 더'.split(' ').forEach(function (w) { STOP1[w] = 1; });
    var STRONG = /^(?:은|는|이|가|을|를|에|에서|에서는|에서도|에서의|에서부터|에게|에게서|에게는|에게도|한테|한테서|한테는|한테도|의|와|과|도|만|으로|으로는|으로도|으로만|으로서|으로써|로|로는|로도|로서|로써|부터|부터는|까지|까지는|까지도|까지의|처럼|보다|보다는|마다|들|들은|들이|들을|들의|들도|들에|들과|들로|들만|께서|께서는|께서도|이나|이라도|하고|이랑|랑|이며|에는|에도|에만|쯤|쯤은|씩|엔|에선|뿐|조차|마저|밖에|대로|만큼|같이|이라고|이라는|이란|란)$/;

    var HON = { '드시다': '먹다', '잡수시다': '먹다', '주무시다': '자다', '계시다': '있다', '편찮으시다': '아프다', '돌아가시다': '죽다' };

    function nounInfo(word) {
        var out = [], seen = Object.create(null);
        function push(w, part, kind) { if (w && w !== word && !seen[w]) { seen[w] = 1; out.push({ w: w, part: part, kind: kind }); } }
        function strip(w, depth, first) {
            if (depth > 2) return;
            for (var i = 0; i < PART.length; i++) {
                var p = PART[i];
                if (w.length > p.length && w.slice(-p.length) === p) { var s = w.slice(0, -p.length); push(s, first || p, 'p'); strip(s, depth + 1, first || p); }
            }
        }
        strip(word, 0, '');
        for (var i = 0; i < COPULA.length; i++) {
            var c = COPULA[i];
            if (word.length > c.length && word.slice(-c.length) === c) { var s2 = word.slice(0, -c.length); push(s2, c, 'c'); strip(s2, 1, c); }
        }
        return out;
    }
    function nounLike(ent, key) {
        if (!ent) return false;
        if (ent.t) return /명사|수사|부사|관형사|감탄사/.test(ent.t);
        return !/다$/.test(key);
    }

    // Từ điển có từ trùng mặt chữ nhưng hầu như luôn gặp ở dạng chia: 빈 방 (비다, không phải Vienna), 그릴 거예요 (그리다)
    var VERB_FORM = { '빈': 1, '그릴': 1 };
    // Danh từ mà khi gắn 는/도/만 thì gần như luôn là động từ: 소리를 내는 (내다), 보고는 (보다)
    var VERB_STEM = { '내': 1, '보고': 1 };

    // get(key) → mục từ hoặc null. Trả về { entry, key } hoặc null.
    function resolve(word, get) {
        word = String(word || '').replace(/\s+/g, '');
        var e = get(word); if (e && !VERB_FORM[word]) return { entry: e, key: word };
        var nouns = nounInfo(word), vc = verbCands(word), i;
        // 1) danh từ + tiểu từ/이다 khi chắc chắn là danh từ
        for (i = 0; i < nouns.length; i++) {
            var n = nouns[i], ent = get(n.w);
            if (!ent || !nounLike(ent, n.w)) continue;
            var firstP = n.part;
            var strong = n.kind === 'c' ? n.w.length >= 2 : STRONG.test(firstP);
            if (!strong || (VERB_STEM[n.w] && /^[는도만]$/.test(firstP))) continue;
            var topic = firstP === '는' || firstP === '은' || firstP === '을';
            var verbToo = !!get(n.w + '다');
            var pron = ent.t === '대명사';
            if (n.w.length === 1) {
                var okP = /^(?:이|가|를|에|에서|의|와|과)$/.test(firstP) || (!verbToo && /^(?:을|도|만|은|는)$/.test(firstP));
                if (!(okP || STOP1[n.w] || pron)) continue;
            } else if (topic && verbToo && !STOP1[n.w] && !pron) continue;       // 배우는 → 배우다
            return { entry: ent, key: n.w };
        }
        // 2) động từ / tính từ đã chia
        for (i = 0; i < vc.length; i++) {
            var ev = get(vc[i]); if (ev) return { entry: ev, key: vc[i], derived: vc.der[vc[i]] || '' };
            var hb = HON[vc[i]]; if (hb && (ev = get(hb))) return { entry: ev, key: hb };   // 드시다→먹다 ...
        }
        // 3) các danh từ còn lại
        for (i = 0; i < nouns.length; i++) { var e3 = get(nouns[i].w); if (e3) return { entry: e3, key: nouns[i].w }; }
        return e ? { entry: e, key: word } : null;
    }

    // Tất cả dạng gốc hợp lệ (để chọn theo ngữ cảnh/bản dịch khi mơ hồ)
    function resolveAll(word, get) {
        word = String(word || '').replace(/\s+/g, '');
        var out = [], seen = Object.create(null);
        function add(k) { if (seen[k]) return; var e = get(k); if (e) { seen[k] = 1; out.push({ entry: e, key: k }); } else { var h = HON[k]; if (h && !seen[h] && (e = get(h))) { seen[h] = 1; out.push({ entry: e, key: h }); } } }
        var first = resolve(word, get);
        if (first) { seen[first.key] = 1; out.push(first); }
        verbCands(word).forEach(add);
        nounInfo(word).forEach(function (n) { add(n.w); });
        return out.slice(0, 6);
    }

    function candidates(word) {
        word = String(word || '').replace(/\s+/g, '');
        var out = [], seen = Object.create(null);
        verbCands(word).concat(nounInfo(word).map(function (n) { return n.w; })).forEach(function (w) { if (!seen[w]) { seen[w] = 1; out.push(w); } });
        return out;
    }

    var api = { VERB_FORM: VERB_FORM, resolve: resolve, resolveAll: resolveAll, candidates: candidates, _splits: splits, _endingOk: endingOk };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KoDeconj = api;
})(typeof window !== 'undefined' ? window : globalThis);
