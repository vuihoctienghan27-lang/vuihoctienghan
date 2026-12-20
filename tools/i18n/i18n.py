# -*- coding: utf-8 -*-
"""Dịch phần giải thích đề đọc/nghe sang ngôn ngữ khác (mặc định: tiếng Indonesia).

  python tools/i18n/i18n.py batch  <trang.html> [--from 1 --to 5 --size 5]
      -> tách giải thích các câu, gom thành lô tools/i18n/work/<tên>/batch-XX.txt (prompt + JSON)
  python tools/i18n/i18n.py check  <trang.html> <kết-quả.txt>
      -> đọc câu trả lời của AI, so với bản gốc (thẻ HTML, chữ Hàn, đủ câu),
         ghi các câu đạt vào tools/i18n/work/<tên>/id.json

Thuộc tính style="..." được thay bằng mã ngắn (§N) trước khi gửi để đỡ tốn chữ, và gắn lại khi ghép.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / 'public'
WORK = Path(__file__).resolve().parent / 'work'
LANG = 'id'

HANGUL = re.compile(r'[가-힣ㄱ-ㆎ]+')
TAG = re.compile(r'<\s*(/?)\s*([a-zA-Z0-9]+)([^>]*)>')
ATTR = re.compile(r'([a-zA-Z_:-]+)\s*=\s*"([^"]*)"')
FREE_ATTRS = {'data-meaning', 'title', 'alt', 'placeholder', 'aria-label'}


def page_key(page: Path) -> str:
    rel = page.resolve().relative_to(PUBLIC).with_suffix('')
    return str(rel).replace('\\', '/')


def find_explanations(html: str):
    """Trả về {qid: innerHTML} của các khối explanation-content (đếm div để tìm thẻ đóng)."""
    out = {}
    for m in re.finditer(r'<div class="explanation-content"[^>]*>', html):
        start = m.end()
        depth, i = 1, start
        for t in re.finditer(r'<div\b|</div\s*>', html[start:]):
            depth += 1 if t.group().startswith('<div') else -1
            if depth == 0:
                i = start + t.start()
                break
        q = None
        for qm in re.finditer(r'class="question-block"[^>]*id="(q\d+)"', html[:m.start()]):
            q = qm.group(1)
        if q and q not in out:
            out[q] = html[start:i]
    return out


def compact(inner: str, styles: dict) -> str:
    def rep(m):
        s = m.group(1)
        if s not in styles:
            styles[s] = '§%d' % (len(styles) + 1)
        return 'style="%s"' % styles[s]
    inner = re.sub(r'\s+', ' ', inner).strip()
    return re.sub(r'style="([^"]*)"', rep, inner)


def expand(inner: str, styles: dict) -> str:
    back = {v: k for k, v in styles.items()}
    return re.sub(r'style="(§\d+)"', lambda m: 'style="%s"' % back.get(m.group(1), ''), inner)


def tag_signature(s: str):
    sig = []
    for close, name, rest in TAG.findall(s):
        attrs = tuple(sorted((k.lower(), v) for k, v in ATTR.findall(rest) if k.lower() not in FREE_ATTRS))
        sig.append((close, name.lower(), attrs))
    return sig


def korean(s: str):
    return sorted(HANGUL.findall(re.sub(r'<[^>]+>', ' ', s)))


PROMPT = """You are translating study notes for Indonesian learners preparing for the TOPIK Korean exam.
Below is a JSON object. Each value is an HTML fragment explaining one exam question; its explanatory text is in Vietnamese.

Translate every piece of Vietnamese text into natural, clear Indonesian (Bahasa Indonesia).
Strict rules:
- Keep EVERY HTML tag and attribute exactly as it is (same tags, same order, same class and style values like "§3").
- Do NOT translate or change any Korean text (Hangul), numbers, circled numbers ①②③④, or emoji.
- Translate the grammar meanings too (e.g. "Để... / Định..." -> "Untuk... / Berniat...").
- Keep the same keys. Do not add, merge or drop entries. No commentary.

Return ONLY one JSON object in a single ```json code block, with the same keys and the translated HTML as values.

```json
{payload}
```"""


def load_state(key):
    d = WORK / key.replace('/', '__')
    d.mkdir(parents=True, exist_ok=True)
    sp = d / 'styles.json'
    styles = json.loads(sp.read_text('utf8')) if sp.exists() else {}
    return d, sp, styles


def cmd_batch(page: Path, q_from=1, q_to=None, size=5):
    html = page.read_text('utf8')
    exps = find_explanations(html)
    key = page_key(page)
    d, sp, styles = load_state(key)
    qs = [q for q in exps if q_from <= int(q[1:]) <= (q_to or 10 ** 6)]
    files = []
    for n in range(0, len(qs), size):
        chunk = {q: compact(exps[q].strip(), styles) for q in qs[n:n + size]}
        payload = json.dumps(chunk, ensure_ascii=False, indent=1)
        f = d / ('batch-%s-%s.txt' % (qs[n], qs[min(n + size, len(qs)) - 1]))
        f.write_text(PROMPT.replace('{payload}', payload), 'utf8')
        files.append(f)
    sp.write_text(json.dumps(styles, ensure_ascii=False, indent=1), 'utf8')
    for f in files:
        print(f, f.stat().st_size, 'bytes')


def parse_answer(text: str) -> dict:
    m = re.search(r'```(?:json)?\s*(\{.*\})\s*```', text, re.S)
    body = m.group(1) if m else text[text.find('{'):text.rfind('}') + 1]
    return json.loads(body)


def cmd_check(page: Path, answer: Path):
    html = page.read_text('utf8')
    exps = find_explanations(html)
    key = page_key(page)
    d, sp, styles = load_state(key)
    raw = answer.read_text('utf8', errors='replace').lstrip('﻿')
    try:
        ans = parse_answer(raw)
    except Exception as e:  # noqa
        print('KHÔNG ĐỌC ĐƯỢC JSON:', e)
        sys.exit(1)
    outp = d / (LANG + '.json')
    done = json.loads(outp.read_text('utf8')) if outp.exists() else {}
    ok, bad = 0, []
    for q, tr in ans.items():
        if q not in exps:
            bad.append((q, 'không có câu này trong trang'))
            continue
        src = compact(exps[q].strip(), dict(styles))
        problems = []
        if tag_signature(src) != tag_signature(tr):
            problems.append('thẻ HTML khác bản gốc')
        if korean(src) != korean(tr):
            miss = set(korean(src)) ^ set(korean(tr))
            problems.append('chữ Hàn bị đổi: ' + ', '.join(sorted(miss)[:6]))
        viet = re.findall(r'[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]', re.sub(r'<[^>]+>', ' ', tr), re.I)
        if len(viet) > 3:
            problems.append('còn sót tiếng Việt (%d ký tự có dấu)' % len(viet))
        if problems:
            bad.append((q, '; '.join(problems)))
        else:
            done[q] = expand(tr, styles)
            ok += 1
    outp.write_text(json.dumps(done, ensure_ascii=False, indent=1), 'utf8')
    print('Đạt: %d câu, lỗi: %d câu -> %s (tổng %d câu đã dịch)' % (ok, len(bad), outp, len(done)))
    for q, why in bad:
        print('  ✗', q, '-', why)


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] not in ('batch', 'check'):
        print(__doc__)
        sys.exit(1)
    opt = {}
    pos = []
    i = 1
    while i < len(a):
        if a[i].startswith('--'):
            opt[a[i][2:]] = int(a[i + 1])
            i += 2
        else:
            pos.append(a[i])
            i += 1
    page = Path(pos[0])
    if not page.is_absolute():
        page = (ROOT / pos[0]) if (ROOT / pos[0]).exists() else Path.cwd() / pos[0]
    if a[0] == 'batch':
        cmd_batch(page, opt.get('from', 1), opt.get('to'), opt.get('size', 5))
    else:
        cmd_check(page, Path(pos[1]))
