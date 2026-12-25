'use strict';
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const live = process.argv.includes('remote');
const browsers = [
  ['chromium', chromium, process.env.CHROMIUM_PATH || undefined, [320, 390, 768, 1280]]
];
if (process.env.WEBKIT_PATH) browsers.push(['webkit', webkit, process.env.WEBKIT_PATH, [390]]);
// Coordinates selected from the rendered coffee counter screenshots (840 x 530).
// No answer-key coordinates, session state or app code are read by this test.
const latte = [213, 314], oatMilk = [143, 451], saveChanges = [633, 471];
const americano = [201, 195], matcha = [224, 447], coconut = [526, 456];

async function play(browser, kind, width, lang) {
  const zh = lang === 'zh';
  const t = (cn, en) => zh ? cn : en;
  const file = path.join(__dirname, '../docs/coffee-' + lang + '.html');
  const url = live ? 'https://wang-builds.github.io/clickdrill/coffee-' + lang + '.html' : pathToFileURL(file).href;
  const mobile = width < 500;
  const p = await browser.newPage({
    viewport: {width, height: width === 320 ? 640 : 844},
    isMobile: mobile, hasTouch: mobile, locale: t('en-US', 'zh-CN'), offline: !live, acceptDownloads: true
  });
  const errors = [], requests = [];
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  p.on('dialog', async d => { errors.push(d.message()); await d.dismiss(); });
  p.on('request', r => { if (!/^(data|blob):/.test(r.url())) requests.push(r.url()); });
  const at = sel => p.locator(sel);
  const text = sel => at(sel).textContent();
  const count = sel => at(sel).count();
  const action = re => at('.resultTools button').filter({hasText:re}).click();
  const check = async stage => {
    const over = await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.trainer,.pbar,.brief,.finished,.resultTools,.review')]
        .filter(n => n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.className || n.nodeName, n.scrollWidth, n.clientWidth]));
    assert.deepEqual(over, [], 'horizontal overflow ' + stage + ': ' + JSON.stringify(over));
    assert.deepEqual(errors, [], stage + ' errors: ' + errors.join(', '));
    assert.deepEqual(requests, [url]);
  };
  const board = async ([u,v]) => {
    const el = at('.board');
    await el.locator('img').evaluate(img => img.decode());
    const size = await el.boundingBox();
    assert.ok(size && size.width > 180 && size.height > 110);
    const position = {x:size.width * u / 840, y:size.height * v / 530};
    if (mobile) await el.tap({position});
    else await el.click({position});
  };
  const report = async (kind, original=false) => {
    const [d] = await Promise.all([
      p.waitForEvent('download'),
      action(original ? /首次挑战记录|Original challenge report/ : /本轮记录|Download this round/)
    ]);
    assert.equal(d.suggestedFilename(), 'ClickDrill-' + kind + '.txt');
    const bytes = fs.readFileSync(await d.path());
    assert.ok(bytes.length > 100 && bytes.length < 2200);
    const body = bytes.toString('utf8');
    assert.doesNotMatch(body, /data:image|base64|<img|\.png|[\d]\.\d{4}|[A-Za-z0-9+/]{80,}|\u0000|\uFFFD/);
    assert.match(body, t(/不能作为能力认证/, /not a certification/));
    return body;
  };
  try {
    const resp = await p.goto(url,{timeout:30000});
    if (live) assert.equal(resp.status(),200);
    await at('.board').waitFor();
    assert.equal(await at('html').getAttribute('lang'),t('zh-CN','en'));
    assert.match(await text('.task'),t(/拿铁/, /latte/));
    assert.equal(await count('.target'),1);
    await check('guide');
    await board(latte);
    assert.match(await text('.task'),t(/燕麦奶/, /oat milk/));
    await board(oatMilk);
    assert.match(await text('.task'),t(/保存/, /save/));
    await board(saveChanges);
    await check('guide finished');
    assert.match(await text('.scoreTitle'),t(/跟练完成/, /on your own/));
    const guide = await report('guide');
    assert.equal((guide.match(t(/未评估/g, /Not assessed/g)) || []).length,3);
    await action(/开始独立挑战|Start challenge/);
    assert.equal(await count('.target'),0);
    await check('challenge');
    await board(americano);
    assert.match(await text('.status'),/× 1/);
    await board(matcha);
    assert.match(await text('.status'),/× 2/);
    assert.equal(await count('.target'),0);
    await check('two misses');
    await board(latte);
    assert.equal(await count('.miss'),0);
    await at('[data-hint]').click();
    assert.equal(await count('.target'),1);
    assert.ok(await at('[data-hint]').isDisabled());
    await board(oatMilk);
    assert.equal(await count('.target'),0);
    await board(saveChanges);
    await check('first results');
    assert.match(await text('.scoreTitle'),/1 \/ 3/);
    assert.equal(await count('.reveal .miss'),2);
    await at('.pick').nth(1).click();
    assert.equal(await count('.reveal .miss'),0);
    assert.match(await at('.pick').nth(1).textContent(),t(/用过提示/,/Hint used/));
    const original = await report('test');
    assert.match(original,t(/点错 2 次 · 主动查看提示 否/,/Misses 2 · Hint requested No/));
    assert.match(original,t(/点错 0 次 · 主动查看提示 是/,/Misses 0 · Hint requested Yes/));
    assert.match(original,t(/独立首击命中 是/,/First hit without hints Yes/));
    const retry = /只练错题|Retry missed/;
    await action(retry);
    assert.match(await text('.counter'), /01 \/ 02/);
    assert.equal(await count('.target'),0);
    await board(latte);
    await board(coconut);
    await board(oatMilk);
    await check('retry 1');
    assert.match(await text('.scoreTitle'),/1 \/ 2/);
    assert.equal(await count('.pick'),2);
    const second = await report('retry');
    assert.doesNotMatch(second,t(/第 3 步/, /Step 3/));
    assert.equal(await report('test',true),original);
    await action(retry);
    assert.match(await text('.counter'),/01 \/ 01/);
    assert.match(await text('.task'),t(/燕麦奶/, /oat milk/));
    await board(oatMilk);
    await check('retry 2');
    assert.match(await text('.scoreTitle'),/1 \/ 1/);
    assert.equal(await at('.resultTools button').filter({hasText:retry}).count(),0);
    assert.equal(await text('.pick .number'),'02');
    assert.equal(await report('test',true),original);
    await action(/再挑战一次|New challenge/);
    assert.match(await text('.counter'), /01 \/ 03/);
    assert.equal(await count('.target'),0);
    await check('new challenge');
    console.log(JSON.stringify({kind,width,lang,live,requests:requests.length,errors,guide:'unscored',test:'1/3',retries:['1/2','1/1'],original:'unchanged'}));
  } catch (error) {
    console.error({kind,width,lang,live,errors,requests});
    throw error;
  } finally { await p.close(); }
}

(async () => {
  for (const [kind, engine, executable, widths] of browsers) {
    if (live && kind === 'webkit') continue;
    const browser = await engine.launch({headless:true,executablePath:executable});
    try {
      for (const width of widths) for (const lang of ['zh','en']) await play(browser,kind,width,lang);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
