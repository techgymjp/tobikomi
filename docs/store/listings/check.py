"""掲載文の字数と決まりを確かめ、listings.json にまとめる。1行目＝アプリ名、2行目＝簡単な説明、3行目から＝詳しい説明"""
import json, glob, os, re, sys
os.chdir(os.path.dirname(os.path.abspath(__file__))); out, ng = {}, 0
for f in sorted(glob.glob('*.txt')):
    t, s, full = open(f, encoding='utf-8').read().strip().split('\n', 2); full = full.strip(); k = f[:-4]; e = []
    if len(t) > 30: e.append(f'アプリ名{len(t)}')
    if len(s) > 80: e.append(f'簡単{len(s)}')
    if not 3300 <= len(full) <= 4000: e.append(f'詳しい{len(full)}')
    if re.search(r'[\U0001F000-\U0001FAFF]|No\. ?1|オリンピック|olymp', t + s + full, re.I): e.append('使えない言葉')
    ng += bool(e); out[k] = dict(title=t, short=s, full=full); print(k, len(t), len(s), len(full), full.count('■'), *e)
json.dump(out, open('listings.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); sys.exit(ng > 0)
