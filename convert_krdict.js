/**
 * convert_krdict.js
 * Node.js script — đọc các file JSON KRDict trong Dict Json/, 
 * trích xuất từ + tất cả nghĩa Việt + định nghĩa + POS + ví dụ,
 * xuất ra public/assets/js/vocab-dictionary-full.js
 *
 * Mỗi từ là MỘT mục { w, m, d?, x?, k?, t?, l?, s?, h? }:
 *   m = mọi nghĩa nối bằng "; " · s = danh sách nghĩa [{m,d,x}] khi có từ 2 nghĩa · t = loại từ · k = định nghĩa tiếng Hàn
 *   l = cấp độ (1 sơ cấp, 2 trung cấp, 3 cao cấp; không có = chưa phân cấp)
 *   h = chỉ có ở từ đồng âm (배: bụng / thuyền / quả lê): [{ n, t, k, l }], n = số nghĩa liên tiếp trong s thuộc từ đó.
 *       Từ dễ xếp trước; t, k, l của cả mục lấy theo từ đầu tiên.
 *
 * Usage: node convert_krdict.js        → nghĩa tiếng Việt  (vocab-dictionary-full.js)
 *        node convert_krdict.js id     → nghĩa tiếng Indonesia (vocab-dictionary-full.id.js, cho tài khoản lang=id)
 */

const fs = require('fs');
const path = require('path');

const INPUT_DIR = path.join(__dirname, 'Dict Json');
const LANGS = { vi: '베트남어', id: '인도네시아어' };
const TARGET = process.argv[2] || 'vi';
if (!LANGS[TARGET]) { console.error('Ngôn ngữ không hỗ trợ: ' + TARGET); process.exit(1); }
const OUTPUT_FILE = path.join(__dirname, 'public', 'assets', 'js', TARGET === 'vi' ? 'vocab-dictionary-full.js' : `vocab-dictionary-full.${TARGET}.js`);

function featList(obj) {
    if (!obj) return [];
    return Array.isArray(obj) ? obj : [obj];
}

function getFeatVal(feats, att) {
    const f = feats.find(x => x.att === att);
    return f ? f.val : '';
}

function clean(text) {
    return text.replace(/\s+/g, ' ').trim();
}

const files = fs.readdirSync(INPUT_DIR)
    .filter(f => f.endsWith('.json'))
    .sort();

const LEVELS = { '초급': 1, '중급': 2, '고급': 3 };
const words = new Map(); // từ → các mục đồng âm, theo thứ tự trong KRDict

// Lemma là một khối, hoặc danh sách [writtenForm, variant…] khi từ có cách viết khác (thường là từ mượn: 체크인)
function headword(lemma) {
    const forms = featList(lemma).flatMap(l => featList(l.feat));
    const main = forms.find(f => f.att === 'writtenForm') || forms[0];
    return main ? main.val : '';
}

for (const file of files) {
    const raw = fs.readFileSync(path.join(INPUT_DIR, file), 'utf8');
    const data = JSON.parse(raw);
    const lexicalEntries = data?.LexicalResource?.Lexicon?.LexicalEntry;
    if (!lexicalEntries) continue;

    for (const entry of lexicalEntries) {
        const baseWord = headword(entry?.Lemma);
        if (!baseWord) continue;

        const entryFeats = featList(entry.feat);
        const pos = getFeatVal(entryFeats, 'partOfSpeech') || '';

        const senses = featList(entry.Sense);
        const sensePairs = [];  // [{m, d, x: []}]
        let koDef = '';

        for (const sense of senses) {
            const senseFeats = featList(sense.feat);
            const kd = getFeatVal(senseFeats, 'definition');
            if (kd && !koDef) koDef = clean(kd);

            // Vietnamese meanings
            const eqs = featList(sense.Equivalent);
            let viLemma = '', viDef = '';
            for (const eq of eqs) {
                const fs2 = featList(eq.feat);
                const lang = getFeatVal(fs2, 'language');
                if (lang === LANGS[TARGET]) {
                    viLemma = clean(getFeatVal(fs2, 'lemma')) || viLemma;
                    viDef = clean(getFeatVal(fs2, 'definition')) || viDef;
                }
            }

            // Examples for THIS sense
            const senseExamples = [];
            const exs = featList(sense.SenseExample);
            for (const ex of exs) {
                const exFeats = featList(ex.feat);
                const type = getFeatVal(exFeats, 'type');
                const example = getFeatVal(exFeats, 'example');
                if (example && type === '문장' && !senseExamples.includes(example)) {
                    senseExamples.push(example);
                }
            }

            if (viLemma) {
                if (!sensePairs.some(sp => sp.m === viLemma)) {
                    const sp = { m: viLemma };
                    if (viDef) sp.d = viDef;
                    if (senseExamples.length > 0) sp.x = senseExamples.slice(0, 2);
                    sensePairs.push(sp);
                }
            }
        }

        if (sensePairs.length === 0) continue;

        const group = { senses: sensePairs, k: koDef, t: pos, l: LEVELS[getFeatVal(entryFeats, 'vocabularyLevel')] || 0 };
        if (words.has(baseWord)) words.get(baseWord).push(group);
        else words.set(baseWord, [group]);
    }
}

function info(target, { t, k, l }) {
    if (k) target.k = k;
    if (t) target.t = t;
    if (l) target.l = l;
    return target;
}

const allEntries = [...words].map(([w, list]) => {
    // Từ dễ trước, chưa phân cấp sau cùng (sort giữ nguyên thứ tự khi bằng nhau)
    const groups = [...list].sort((a, b) => (a.l || 9) - (b.l || 9));
    // Nghĩa trùng hẳn với từ đồng âm trước thì bỏ: khoá lưu sổ từ là "từ::nghĩa" nên nghĩa phải khác nhau
    const seen = new Set();
    for (const g of groups) g.senses = g.senses.filter(s => !seen.has(s.m) && seen.add(s.m));
    const kept = groups.filter(g => g.senses.length);
    const senses = kept.flatMap(g => g.senses);

    const entry = { w, m: senses.map(s => s.m).join('; ') };
    if (senses.length > 1) entry.s = senses;
    else {
        if (senses[0].d) entry.d = senses[0].d;
        if (senses[0].x) entry.x = senses[0].x;
    }
    info(entry, kept[0]);
    if (kept.length > 1) entry.h = kept.map(g => info({ n: g.senses.length }, g));
    return entry;
});

// Generate compact JS output
const json = JSON.stringify(allEntries);

const output = `// Auto-generated by convert_krdict.js — ${allEntries.length} entries
// Source: KRDict 한국어기초사전 (krdict.korean.go.kr)
// Generated: ${new Date().toISOString()}
window.AutoVocabDictFull = ${json};
window.dispatchEvent(new CustomEvent('fulldictready'));
`;

fs.writeFileSync(OUTPUT_FILE, output, 'utf8');

const outputSize = Buffer.byteLength(output, 'utf8');
console.log(`Converted ${files.length} files → ${allEntries.length} entries`);
console.log(`Output: ${OUTPUT_FILE}`);
console.log(`Size: ${(outputSize / 1024 / 1024).toFixed(2)} MB (raw), ~${(outputSize / 1024 / 1024 * 0.25).toFixed(2)} MB (est. gzipped)`);

// Stats
const withDef = allEntries.filter(e => e.d || (e.s && e.s.some(sp => sp.d))).length;
const withKo = allEntries.filter(e => e.k).length;
const multi = allEntries.filter(e => e.s).length;
console.log(`With VN definition: ${withDef}`);
console.log(`With KR definition: ${withKo}`);
console.log(`Multiple meanings: ${multi}`);
console.log(`Homonyms: ${allEntries.filter(e => e.h).length}`);
