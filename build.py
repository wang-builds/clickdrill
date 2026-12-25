"""Create the offline authoring tool, the standalone player and the public demos."""
import base64
import json
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from pathlib import Path

root = Path(__file__).resolve().parent
src = root / "src"
out = root / "docs"
out.mkdir(exist_ok=True)
def read(name):
    return (src / name).read_text(encoding="utf-8")

def safe(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')

def sample(lang):
    base = root / "example"
    course = json.loads((base / (lang + ".json")).read_text(encoding="utf-8"))
    for step in course["steps"]:
        data = (base / step["image"]).read_bytes()
        step["image"] = 'data:image/png;base64,' + base64.b64encode(data).decode("ascii")
    return {"version":1, "lessonId":"c0ffee0000000000000000" + ("01" if lang=="zh" else "02"), "lang":lang, **course}

def render(kind, nav, body, content, extra, meta=''):
    page = read("page.html")
    code = '\n;\n'.join([read('core.js'),read('returns.js'),read('shared.js'),extra])
    assert '</script' not in code.lower()
    for slot, val in [('<!-- NAV -->',nav),('<!-- META -->',meta),('<!-- BODY -->',body),
                      ('/* KIND */',kind),('/* STYLE */',read('base.css')+(read('desk.css') if kind=='app' else '')),
                      ('/* CODE */',code),('/* CONTENT */',content)]:
        assert page.count(slot)==1
        page = page.replace(slot, val)
    return page

reader = render('reader','<p data-zh="离线练习 · 记录仅留在本机" data-en="Offline drill · Local results"></p>',
    '<div id="drill"></div><p class="caption" data-zh="只操作截图。刷新会清空记录，完成后可下载文字复盘。" data-en="Screenshots only. Download a text report before refreshing."></p>',
    '@@DRILL@@',"""const lesson=JSON.parse(el('content').textContent);
lang=lesson.lang;labels();document.title=lesson.title+' · ClickDrill';
startPlayer(el('drill'),lesson,lesson.mode==='test'?'test':'guide');""")
demos = {lang:sample(lang) for lang in ['zh','en']}
for lang,demo in demos.items():
    (out / f'coffee-{lang}.html').write_text(reader.replace('@@DRILL@@',safe(demo)),encoding='utf-8')
nav = """<div class="row top"><button id="help" data-zh="怎么用" data-en="Help"></button><button id="lang" data-zh="English" data-en="中文"></button><a class="btn quiet" href="https://github.com/wang-builds/clickdrill" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5 5 1.1 7-6.1-3.3-6.1 3.3 1.1-7-5-5 7-1z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/></svg>GitHub</a></div>"""
meta = """<meta name="description" content="用截图做离线点击练习，跟练、挑战、只重练错题。Turn screenshots into interactive software practice. Local redaction and offline HTML export.">
<meta property="og:title" content="ClickDrill 点练 · Turn screenshots into practice">
<meta property="og:description" content="Try a café order challenge, then create your own offline training.">
<meta property="og:image" content="https://wang-builds.github.io/clickdrill/media/demo.png">
<meta name="twitter:card" content="summary_large_image">"""
page = render('app',nav,read('desk.html'),safe({'demos':demos,'reader':reader}),
              read('pictures.js')+'\n;\n'+read('app.js'),meta)
(out / "index.html").write_text(page,encoding="utf-8")
print(f"Standalone editor: {len(page.encode())} bytes")

# Pack only generated pages and the quick start. Never include private project data.
with ZipFile(out / 'ClickDrill-1.0.zip', 'w') as bundle:
    for name, path in [('START.txt', src / 'START.txt'), ('ClickDrill.html', out / 'index.html'),
                       ('coffee-zh.html', out / 'coffee-zh.html'), ('coffee-en.html', out / 'coffee-en.html')]:
        entry = ZipInfo(name, (2026, 12, 25, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        bundle.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)

# Two customer-facing worked examples exported by the editor itself.
# The links and sizing belong only to these public tutorials, never user exports.
for language in ['zh', 'en']:
    example = json.loads((root / 'example' / f'cutword-{language}.json').read_text(encoding='utf-8'))
    assert example['lang'] == language and len(example['steps']) == 5
    cn = language == 'zh'
    callout = '现在去剪字实操 ↗' if cn else 'Try the real edit ↗'
    create = '用点练做自己的教程' if cn else 'Make a drill with ClickDrill'
    notice = ('这是截图练习，最后一步不会真的下载字幕。可随时打开剪字，在示例里做一次。'
              if cn else 'Screenshot practice. The last click simulates a download. Open CutWord to get real files.')
    aside = f"""<div class="handoff">
    <p>{notice}</p>
    <a class="btn primary" id="real" href="https://wang-builds.github.io/cutword/#{language}" target="_blank" rel="noopener noreferrer">{callout}</a>
    <a href="https://wang-builds.github.io/clickdrill/#{language}" id="make">{create}</a>
    </div>"""
    styles = """<style>
    .handoff{display:flex;align-items:center;gap:15px;flex-wrap:wrap;padding:14px 0 26px;font-size:14px}
    .handoff p{flex:1;min-width:210px;color:var(--soft)}
    .reader .view:not(.zoom) .board{max-width:454px}
    .reader .view:not(.zoom){max-height:none;min-height:315px}
    .reader .brief{min-height:300px}
    .reader .target:after{top:0;left:98%}
    .reader .reveal .picture{max-width:454px}
    .reader .bar{margin-bottom:0}
    @media(max-width:780px){
      .reader .brief,.reader .view:not(.zoom){min-height:0}
      .handoff{gap:10px;padding-block:12px 16px}
      .handoff p{flex-basis:100%;font-size:13px}
      .handoff a{font-size:13px}
    }
    </style>"""
    page = reader.replace('@@DRILL@@', safe(example)).replace('</head>',styles+'</head>')
    page = page.replace('<div id="drill">',aside+'<div id="drill">')
    (out / f'cutword-{language}.html').write_text(page,encoding='utf-8')
