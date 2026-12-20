# -*- coding: utf-8 -*-
"""Gom chữ tiếng Việt trên giao diện (HTML + chuỗi trong JS) để dịch cho ui-i18n.js.

  python tools/i18n/ui-extract.py public out.json index.html reading/home.html assets/js/navbar.js ...
  -> {chữ: [file]}; dịch xong gộp vào public/i18n/ui.id.json (giữ nguyên key)."""
import re,sys,json,html
from pathlib import Path
from html.parser import HTMLParser
PUB=Path(sys.argv[1]); out=sys.argv[2]
VI=re.compile(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]',re.I)
segs={}
def add(t,src):
    t=html.unescape(re.sub(r'\s+',' ',t)).strip()
    if len(t)<2 or not VI.search(t): return
    if re.search(r'[가-힣]',t) and len(re.sub(r'[^가-힣]','',t))>len(t)/3: return
    segs.setdefault(t,set()).add(src)
class P(HTMLParser):
    def __init__(s,src): super().__init__(); s.src=src; s.skip=0; s.stack=[]
    def handle_starttag(s,tag,attrs):
        a=dict(attrs)
        if tag in('script','style'): s.skip+=1
        cls=a.get('class') or ''
        for k in ('placeholder','title','aria-label','alt','data-tooltip'):
            if a.get(k): add(a[k],s.src)
    def handle_endtag(s,tag):
        if tag in('script','style'): s.skip=max(0,s.skip-1)
    def handle_data(s,d):
        if not s.skip: add(d,s.src)
def js_literals(code):
    # strip comments roughly
    code=re.sub(r'/\*.*?\*/','',code,flags=re.S)
    code=re.sub(r'(?m)^\s*//.*$','',code)
    for m in re.finditer(r"'((?:\\.|[^'\\\n])*)'|\"((?:\\.|[^\"\\\n])*)\"|`((?:\\.|[^`\\])*)`",code):
        s=m.group(1) or m.group(2) or m.group(3) or ''
        yield s
def from_markup(s,src):
    s=re.sub(r'\$\{[^}]*\}','\x00',s)
    s=s.replace("\\'","'").replace('\\"','"').replace('\\n',' ')
    for part in re.split(r'<[^>]*>|\x00',s):
        add(part,src)
    for am in re.finditer(r'(?:placeholder|title|aria-label|alt)="([^"]*)"',s): add(am.group(1),src)
files=sys.argv[3:]
for f in files:
    p=PUB/f; t=p.read_text('utf8',errors='replace')
    if f.endswith('.html'):
        # drop explanation & question content in exam pages
        if 'topik_ii/topik' in f:
            t=re.sub(r'<div class="question-block".*?(?=<div class="question-block"|</main>|$)','',t,flags=re.S)
        P(f).feed(t)
        for sm in re.finditer(r'<script(?![^>]*src)[^>]*>(.*?)</script>',t,flags=re.S):
            for s in js_literals(sm.group(1)): from_markup(s,f)
    else:
        for s in js_literals(t): from_markup(s,f)
res={k:sorted(v) for k,v in sorted(segs.items())}
json.dump(res,open(out,'w',encoding='utf8'),ensure_ascii=False,indent=0)
print(len(res))
from collections import Counter
print(Counter(s for v in res.values() for s in v).most_common())
