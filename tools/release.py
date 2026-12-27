"""發布前執行：重建字型子集、更新 sw.js 的版本與檔案清單、產生 zip。
需要 Python 3 與 fonttools、brotli（pip install fonttools brotli），字型來源為 Noto Sans TC 可變字型。"""
import hashlib, re, sys, zipfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
NAME = ROOT.name
FONTS = {'sans': 'NotoSansTC-VF.ttf', 'serif': 'NotoSerifTC-VF.ttf'}
RANGE = {'sans': (400, 800), 'serif': (700, 900)}
def font():
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
    except ImportError:
        print('略過字型：未安裝 fonttools'); return
    txt = set(map(chr, range(32, 127)))
    for p in [ROOT / 'index.html', *ROOT.glob('js/**/*.js')]:
        txt |= set(p.read_text(encoding='utf8'))
    css = ''.join(p.read_text(encoding='utf8') for p in ROOT.glob('css/*.css'))
    for k, f in FONTS.items():
        if f'{k}.woff2' not in css: continue
        src = next((p for p in [ROOT / 'tools' / f, Path('C:/Windows/Fonts') / f] if p.exists()), None)
        if not src: print('找不到', f, '，沿用現有字型'); continue
        t = TTFont(src)
        o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'palt', 'tnum']; o.name_IDs = ['*']
        s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in txt]); s.subset(t); t = instancer.instantiateVariableFont(t, {'wght': RANGE[k]}); t.flavor = 'woff2'
        out = ROOT / 'fonts' / f'{k}.woff2'; out.parent.mkdir(exist_ok=True); t.save(out); print(out.name, out.stat().st_size // 1024, 'KB')
def files():
    skip = {'tools', 'dist', 'node_modules', '.git', '.claude'}
    return sorted(p for p in ROOT.rglob('*') if p.is_file() and p.relative_to(ROOT).parts[0] not in skip and p.name not in {'sw.js', 'README.md', 'LICENSES.md', '.nojekyll', '.gitignore'})
def sw():
    fs = files(); h = hashlib.sha1()
    for p in fs: h.update(p.read_bytes())
    p = ROOT / 'sw.js'; s = p.read_text(encoding='utf8'); L = ['./'] + ['./' + f.relative_to(ROOT).as_posix() for f in fs]
    s = re.sub(r"const VERSION = '.*?';", f"const VERSION = '{NAME}@{h.hexdigest()[:10]}';", s); s = re.sub(r'const FILES = \[.*?\];', 'const FILES = ' + repr(L) + ';', s, flags=re.S); p.write_text(s, encoding='utf8'); print('sw', h.hexdigest()[:10], len(L), '個檔案')
def pack():
    d = ROOT / 'dist'; d.mkdir(exist_ok=True); z = d / f'{NAME}.zip'
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as o:
        for p in sorted(ROOT.rglob('*')):
            r = p.relative_to(ROOT)
            if p.is_file() and r.parts[0] not in {'dist', 'node_modules', '.git', '.claude'} and p.suffix != '.ttf': o.write(p, f'{NAME}/{r.as_posix()}')
    print(z, z.stat().st_size // 1024, 'KB')
if '--nofont' not in sys.argv: font()
sw(); pack()
