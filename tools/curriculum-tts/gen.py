"""Tạo sẵn MP3 phát âm cho giáo trình (từ vựng + hội thoại + bài nghe) bằng giọng Edge TTS.

Cách dùng (cần: pip install edge-tts):
    python tools/curriculum-tts/gen.py <giao-trinh.json> [<giao-trinh-2.json> ...]

- File giáo trình là bản xuất "vht-curriculum" (hoặc file bài nghe "vht-curriculum-listening",
  hoặc bài giảng Hán Hàn tools/hanhan/teaching.json).
- Từ vựng đọc bằng SunHi; câu hội thoại phân vai theo speakers.json
  (F = SunHi, M = InJoon).
- MP3 lưu ở public/lesson/audio/<băm>.mp3 (tên băm theo giọng + câu,
  nên chạy lại chỉ tạo file còn thiếu). Bảng tra public/lesson/audio/index.json:
      { "w": { "<từ>": "<file>" }, "d": { "<nhân vật>|<câu>": "<file>" } }
  Trang học (web/src/lesson/player.js) tra bảng này trước, không có thì đọc bằng giọng trình duyệt.
"""
import asyncio, hashlib, json, os, re, sys

import edge_tts

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'lesson', 'audio')
VOICES = {'F': 'ko-KR-SunHiNeural', 'M': 'ko-KR-InJoonNeural'}
NARRATION = re.compile(r'^\(.*\)$')


def spoken(text):
    return re.sub(r'\s{2,}', ' ', re.sub(r'\([^()]*\)', ' ', text)).strip() or text


def fname(voice, text):
    return hashlib.sha1((voice + '|' + text).encode('utf-8')).hexdigest()[:16] + '.mp3'


def hanhan_lesson(pack, index):
    """Bài giảng Hán Hàn (tools/hanhan/teaching.json): đọc âm gốc, từ và câu ví dụ; bỏ những gì đã có MP3."""
    words = {t for r in pack['roots'] for t in [r['root'], *(w['w'] for w in r['words'])]}
    lines = {w['ex'] for r in pack['roots'] for w in r['words']}
    known = lambda t: t in index['w'] or t.rstrip('.?!…~') in index['w'] or '|' + t in index['d']
    return {'words': [{'word': t} for t in sorted(words) if not known(t)],
            'reading': [{'lines': [{'kr': t} for t in sorted(lines) if not known(t)]}]}


async def make(voice, text, path, sem):
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, voice).save(path + '.part')
                os.replace(path + '.part', path)
                return True
            except Exception as e:  # mạng chập chờn → thử lại
                if attempt == 3:
                    print('  LỖI', voice, text, e)
                await asyncio.sleep(1.5 * (attempt + 1))
        return False


async def main(files):
    speakers = json.load(open(os.path.join(os.path.dirname(__file__), 'speakers.json'), encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, 'index.json')
    index = json.load(open(idx_path, encoding='utf-8')) if os.path.exists(idx_path) else {'w': {}, 'd': {}}
    jobs = {}  # file -> (voice, text)
    for f in files:
        cur = json.load(open(f, encoding='utf-8'))
        if cur.get('kind') == 'hanhan-teach':
            cur = {'lessons': [hanhan_lesson(cur, index)]}
        for les in cur['lessons']:
            for w in les.get('words', []):
                t = (w.get('word') or '').strip()
                if t:
                    fn = fname(VOICES['F'], t); index['w'][t] = fn; jobs[fn] = (VOICES['F'], t)
            for d in les.get('dialogues', []) + les.get('listening', []):
                for ln in d.get('lines', []):
                    t = (ln.get('kr') or '').strip()
                    if not t or NARRATION.match(t):
                        continue
                    s = (ln.get('s') or '').strip()
                    v = VOICES[speakers.get(s, 'F')]
                    say = spoken(t)  # lời chỉ dẫn sân khấu "(…)" trong câu không đọc thành tiếng
                    fn = fname(v, say); index['d'][s + '|' + t] = fn; jobs[fn] = (v, say)
            # Đọc / Văn hóa (từng câu) và ví dụ Phát âm — giọng nữ, tra theo khóa "|câu"
            extra = [ln.get('kr') for x in les.get('reading', []) + les.get('culture', []) for ln in x.get('lines', [])]
            extra += [e.get('kr') for x in les.get('pron', []) for e in x.get('examples', [])]
            # câu hỏi "Đọc thế nào?" (bỏ phần ngữ cảnh "(…)" ở đầu); hội thoại một dòng "A — B" đọc từng lượt
            extra += [re.sub(r'^\(.*?\)\s*', '', q.get('q') or '') for x in les.get('pron', []) for q in x.get('quiz', [])]
            extra += [t for x in les.get('pron', []) for e in x.get('examples', []) if '—' in (e.get('kr') or '')
                      for t in re.split(r'\s+—\s+', e['kr'])]
            for t in extra:
                t = (t or '').strip()
                if t:
                    fn = fname(VOICES['F'], t); index['d']['|' + t] = fn; jobs[fn] = (VOICES['F'], t)
    todo = [(fn, v, t) for fn, (v, t) in jobs.items() if not os.path.exists(os.path.join(OUT, fn))]
    print(f'{len(jobs)} câu/từ, cần tạo {len(todo)} file')
    sem = asyncio.Semaphore(4)
    ok = await asyncio.gather(*(make(v, t, os.path.join(OUT, fn), sem) for fn, v, t in todo))
    # bỏ khỏi bảng tra những file không tạo được để trang học dùng giọng dự phòng
    for k in ('w', 'd'):
        index[k] = {key: fn for key, fn in sorted(index[k].items()) if os.path.exists(os.path.join(OUT, fn))}
    with open(idx_path, 'w', encoding='utf-8') as fp:
        json.dump(index, fp, ensure_ascii=False, separators=(',', ':'))
    print(f'Xong: tạo mới {sum(ok)}/{len(todo)}; bảng tra có {len(index["w"])} từ, {len(index["d"])} câu hội thoại')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    asyncio.run(main(sys.argv[1:]))
