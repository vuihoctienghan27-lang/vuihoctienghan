"""
Xuất giáo trình từ Firestore qua REST API (dùng refresh_token của firebase-tools).
Chạy từ thư mục gốc dự án:
    python tools/export-curriculum-rest.py [curId1 curId2 ...]
"""
import json, os, sys, urllib.request, urllib.parse

PROJECT_ID = 'vuihoctienghan2027'
FIRESTORE_BASE = f'https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents'
CONFIG_PATH = os.path.join(os.path.expanduser('~'), '.config', 'configstore', 'firebase-tools.json')

def get_access_token():
    cfg = json.load(open(CONFIG_PATH, encoding='utf-8'))
    tokens = cfg.get('tokens', {})
    refresh_token = tokens.get('refresh_token', '')
    if not refresh_token:
        raise RuntimeError('Không tìm thấy refresh_token. Hãy chạy: firebase login')
    # Lấy access token mới
    data = urllib.parse.urlencode({
        'client_id': '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
        'client_secret': 'j9iVZfS8ggCdONnB8jk0wtJ',
        'refresh_token': refresh_token,
        'grant_type': 'refresh_token',
    }).encode('utf-8')
    req = urllib.request.Request('https://oauth2.googleapis.com/token', data=data)
    resp = json.loads(urllib.request.urlopen(req).read())
    return resp['access_token']

def firestore_get(path, token):
    url = f'{FIRESTORE_BASE}/{path}'
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}'})
    return json.loads(urllib.request.urlopen(req).read())

def firestore_list(path, token):
    """Lấy tất cả documents trong collection (hỗ trợ phân trang)."""
    docs = []
    url = f'{FIRESTORE_BASE}/{path}?pageSize=300'
    while url:
        req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}'})
        data = json.loads(urllib.request.urlopen(req).read())
        docs.extend(data.get('documents', []))
        pt = data.get('nextPageToken')
        url = (f'{FIRESTORE_BASE}/{path}?pageSize=300&pageToken={pt}') if pt else None
    return docs

def parse_value(v):
    """Chuyển Firestore value → Python value."""
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v: return int(v['integerValue'])
    if 'booleanValue' in v: return v['booleanValue']
    if 'doubleValue' in v: return float(v['doubleValue'])
    if 'arrayValue' in v: return [parse_value(x) for x in v['arrayValue'].get('values', [])]
    if 'mapValue' in v: return parse_fields(v['mapValue'].get('fields', {}))
    if 'nullValue' in v: return None
    if 'timestampValue' in v: return v['timestampValue']
    return None

def parse_fields(fields):
    return {k: parse_value(v) for k, v in fields.items()}

def parse_doc(doc):
    name = doc.get('name', '')
    doc_id = name.split('/')[-1] if name else ''
    return {'id': doc_id, **parse_fields(doc.get('fields', {}))}

def export_curriculum(cur_id, token):
    # Lấy doc giáo trình
    try:
        cur_doc = firestore_get(f'curricula/{cur_id}', token)
    except Exception as e:
        print(f'Lỗi khi lấy curricula/{cur_id}: {e}')
        return None
    cur = parse_doc(cur_doc)
    print(f"  Giáo trình: {cur.get('title', cur_id)} ({cur_id})")

    # Lấy tất cả bài học
    lesson_docs = firestore_list(f'curricula/{cur_id}/lessons', token)
    lesson_map = {}
    for ld in lesson_docs:
        l = parse_doc(ld)
        lesson_map[l['id']] = l

    units = cur.get('units', [])
    lessons = [lesson_map[u['id']] for u in units if u.get('id') in lesson_map]

    return {
        'format': 'vht-curriculum',
        'formatVersion': 1,
        'exportedAt': '',
        'id': cur_id,
        'title': cur.get('title', cur_id),
        'level': cur.get('level', ''),
        'lessons': [
            {
                'id': l['id'],
                'title': l.get('title', ''),
                'words': l.get('words', []),
                'grammar': l.get('grammar', []),
                'dialogues': l.get('dialogues', []),
                'listening': l.get('listening', []),
            }
            for l in lessons
        ]
    }

def main():
    token = get_access_token()
    print('Lấy access token thành công')

    args = sys.argv[1:]
    if args:
        cur_ids = args
    else:
        # Lấy tất cả
        docs = firestore_list('curricula', token)
        cur_ids = [parse_doc(d)['id'] for d in docs]
        print(f'Tìm thấy {len(cur_ids)} giáo trình: {cur_ids}')

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for cur_id in cur_ids:
        print(f'\nXuất {cur_id}...')
        data = export_curriculum(cur_id, token)
        if not data:
            continue
        safe = data['title'].replace(' ', '-').replace('/', '-')
        import unicodedata, re
        safe = unicodedata.normalize('NFD', safe)
        safe = ''.join(c for c in safe if not unicodedata.combining(c))
        safe = safe.replace('đ', 'd').replace('Đ', 'D')
        safe = re.sub(r'[^a-zA-Z0-9\-]', '-', safe)
        safe = re.sub(r'-+', '-', safe).strip('-').lower()
        out_path = os.path.join(root, f'giao-trinh-{safe}.json')
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        total_dlg = sum(len(l.get('dialogues', [])) for l in data['lessons'])
        total_lis = sum(len(l.get('listening', [])) for l in data['lessons'])
        print(f'  Đã ghi: {out_path} ({len(data["lessons"])} bài, {total_dlg} hội thoại, {total_lis} bài nghe)')

if __name__ == '__main__':
    main()
