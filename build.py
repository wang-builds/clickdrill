"""Create the offline authoring tool, the standalone player and the public demos."""
import base64
import html
import json
import sys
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

release_editor = page
# Keep the 1.0 release unchanged. Only the web home links to the new case.
block = '<div class="heroActions row">'
case_link = """<div class="caseLink"><a href="https://wang-builds.github.io/clickdrill/support-zh.html" lang="zh-CN" target="_blank" rel="noreferrer noopener">接四通模拟售后来电 ↗</a><a href="https://wang-builds.github.io/clickdrill/support-en.html" lang="en" target="_blank" rel="noreferrer noopener">Try a customer support call ↗</a></div>"""
web_style = """<style>
.hero{position:relative}
.caseLink{position:absolute;bottom:2px;left:0;font-weight:630;font-size:14px}
.hero{padding-bottom:35px;margin-bottom:14px}
html:lang(zh) .caseLink a[lang=en],html:lang(en) .caseLink a[lang=zh-CN]{display:none}
@media(max-width:900px){.caseLink{position:static;margin-top:-8px}.hero{padding-bottom:14px;margin-bottom:0}}
</style>"""
assert page.count(block) == 1
home = page.replace(block, case_link + block).replace('</head>', web_style+'</head>')
(out/'index.html').write_text(home,encoding='utf-8')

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
# Publish the standalone support exercise and a trainer kit. Its screenshot
# project can be opened in the frozen 1.0 editor, including the returns panel.
for lang in ['zh','en']:
    case = json.loads(read('support/'+lang+'.json'))
    assert case['lang']==lang and len(case['steps'])==4
    title = html.escape(case['title'])
    summary = html.escape(case['summary'])
    alternate = 'en' if lang=='zh' else 'zh'
    nav = '<nav class="row"><a id="toCoach" href="#coach" data-zh="带练" data-en="Trainer"></a><a id="toWork" href="#workWith" data-zh="联系" data-en="Contact"></a>'
    nav += f'<a href="https://wang-builds.github.io/clickdrill/support-{alternate}.html" target="_blank" rel="noreferrer noopener">{"English" if lang=="zh" else "中文"}</a></nav>'
    body = read('support/body.html').replace('@@TITLE@@',title).replace('@@SUMMARY@@',summary).replace('@@LANG@@',lang)
    meta = f"""<meta name="description" content="{summary}">
<meta property="og:title" content="{title} · ClickDrill">
<meta property="og:description" content="{summary}">
<meta property="og:image" content="https://wang-builds.github.io/clickdrill/media/support-{lang}.png">
<meta property="og:url" content="https://wang-builds.github.io/clickdrill/support-{lang}.html">
<meta name="twitter:card" content="summary_large_image">"""
    case_page = render('support',nav,body,safe(case),read('support/case.js'),meta)
    case_page = case_page.replace('ClickDrill 点练 · Screenshot practice',title+' · ClickDrill')
    if lang=='en':
        case_page = case_page.replace('<html lang="zh-CN">','<html lang="en">')
    case_page = case_page.replace('</head>','<style>'+read('support/case.css')+'</style></head>',1)
    source = out / f'support-{lang}.html'
    source.write_text(case_page,encoding='utf-8')
    if '--support-screens' in sys.argv:
        continue
    projection = json.loads((root/'example'/f'support-{lang}.json').read_text(encoding='utf-8'))
    assert projection['lessonId']==case['lessonId'] and len(projection['steps'])==len(case['steps'])
    assert projection['prompts']==case['steps'], 'Recapture the changed support screens and review version IDs'
    lesson={"version":1,"lessonId":case['lessonId'],"lang":lang,"title":case['title'],"steps":[]}
    for question,frame in zip(case['steps'],projection['steps']):
        png=(root/'example'/frame['file']).read_bytes()
        lesson['steps'].append({'prompt':question['prompt'],'hint':question['hint'],
            'target':frame['target'],'image':'data:image/png;base64,'+base64.b64encode(png).decode()})
    with ZipFile(out/f'support-kit-{lang}.zip','w') as bundle:
        for name,data in [('START.txt',read(f'support/coach-{lang}.txt')), (source.name,case_page),
                          (f'support-{lang}.json',safe(lesson)),('ClickDrill.html',release_editor)]:
            entry=ZipInfo(name,(2026,12,29,0,0,0))
            entry.create_system=3
            entry.external_attr=0o100644<<16
            bundle.writestr(entry,data.encode('utf-8'),compress_type=ZIP_DEFLATED,compresslevel=9)
    print('Support exercise and trainer kit:',lang)
