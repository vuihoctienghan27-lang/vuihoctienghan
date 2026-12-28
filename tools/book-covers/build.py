"""Xuất bìa sách từ covers.html ra public/assets/img/{tonghop,yonsei}/*.jpg (420x560).
Chạy: python tools/book-covers/build.py   (cần Edge hoặc Chrome, Pillow, có mạng để nạp phông)"""
import os, shutil, subprocess, tempfile
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
IMG = HERE.parents[1] / 'public' / 'assets' / 'img'
BROWSERS = [shutil.which('msedge'), shutil.which('chrome'),
            r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Google\Chrome\Application\chrome.exe']
NAMES = [f'tonghop/{i}' for i in range(1, 7)] + [f'yonsei/{a}-{b}' for a in range(1, 7) for b in (1, 2)]

browser = next(b for b in BROWSERS if b and os.path.exists(b))
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    shot = Path(tmp) / 'all.png'
    subprocess.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={tmp}/p', '--window-size=3600,2400',
                    '--virtual-time-budget=15000', f'--screenshot={shot}', (HERE / 'covers.html').as_uri()], check=True, timeout=90, capture_output=True)
    sheet = Image.open(shot).convert('RGB')
assert sheet.size == (3600, 2400), sheet.size
for i, name in enumerate(NAMES):
    x, y = i % 6 * 600, i // 6 * 800
    out = IMG / f'{name}.jpg'
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.crop((x, y, x + 600, y + 800)).resize((420, 560), Image.LANCZOS).save(out, quality=88, optimize=True)
print('Xong', len(NAMES), 'bìa')
