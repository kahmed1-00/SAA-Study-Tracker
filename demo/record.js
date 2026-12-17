const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const S = process.env.WORK || __dirname + '/work/';
const F = S + 'node_modules/@fontsource/';
const fontFiles = {
  'pirata.woff2': F + 'pirata-one/files/pirata-one-latin-400-normal.woff2',
  'fell.woff2': F + 'im-fell-english/files/im-fell-english-latin-400-normal.woff2',
  'fell-i.woff2': F + 'im-fell-english/files/im-fell-english-latin-400-italic.woff2',
  'inter4.woff2': F + 'inter/files/inter-latin-400-normal.woff2',
  'inter6.woff2': F + 'inter/files/inter-latin-600-normal.woff2',
  'inter7.woff2': F + 'inter/files/inter-latin-700-normal.woff2',
};
const css = `
@font-face{font-family:"Pirata One";src:url(/__fonts/pirata.woff2)}
@font-face{font-family:"IM Fell English";font-style:normal;src:url(/__fonts/fell.woff2)}
@font-face{font-family:"IM Fell English";font-style:italic;src:url(/__fonts/fell-i.woff2)}
@font-face{font-family:"Inter";font-weight:400;src:url(/__fonts/inter4.woff2)}
@font-face{font-family:"Inter";font-weight:600;src:url(/__fonts/inter6.woff2)}
@font-face{font-family:"Inter";font-weight:700;src:url(/__fonts/inter7.woff2)}`;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 },
    recordVideo: { dir: S + 'rec', size: { width: 1280, height: 720 } } });
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: css }));
  await ctx.route('**/__fonts/*', r => r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(fontFiles[path.basename(r.request().url())]) }));
  const p = await ctx.newPage();
  const t0 = Date.now();
  const marks = [];
  const mark = (n) => { marks.push([n, (Date.now() - t0) / 1000]); };
  const w = (ms) => p.waitForTimeout(ms);
  const open = async (v) => { await p.click(`nav button[data-open="${v}"], .dock button[data-open="${v}"], button[data-open="${v}"]`, { force: true }); };

  await p.goto('http://localhost:8765/');
  await p.evaluate(() => document.fonts.ready);
  await w(800); mark('intro');
  await w(4500);
  mark('sail'); await p.click('#setSail', { force: true }); await w(4000);
  mark('deck'); await p.mouse.move(300, 300); await w(1500); await p.mouse.move(1000, 400, { steps: 30 }); await w(3500);

  // Flashcards
  mark('flash'); await open('flashcards'); await w(2500);
  for (let i = 0; i < 3; i++) {
    await p.click('#fcShow'); await w(2300);
    await p.click(i === 1 ? '#fcAgain' : '#fcGood'); await w(1500);
  }
  // Quiz
  mark('quiz'); await p.click('#panelClose'); await w(900); await open('quiz'); await w(2500);
  await p.click('#startQuiz'); await w(1800);
  for (let i = 0; i < 3; i++) {
    const right = await p.evaluate(() => quiz[qi].card.a);
    const btns = await p.$$('#quizChoices button');
    for (const bt of btns) { if ((await bt.innerText()).trim() === right.trim()) { await bt.click(); break; } }
    await w(2600);
    if (i < 2) { await p.click('#quizNext'); await w(1500); }
  }
  // AI generator (show the feature, do not call it)
  mark('ai'); await p.click('#panelClose'); await w(800); await open('quiz'); await w(1500);
  await p.evaluate(() => { const s = document.querySelector('#quizStart'); s && s.closest('.view').classList.contains('active'); });
  await p.evaluate(() => { document.getElementById('quizBody').classList.add('hidden'); document.getElementById('quizStart').classList.remove('hidden'); });
  await p.$eval('#aiGen', el => el.scrollIntoView({ behavior: 'smooth', block: 'center' })); await w(5500);
  // Notes
  mark('notes'); await p.click('#panelClose'); await w(800); await open('notes'); await w(1500);
  await p.click('#noteText');
  await p.keyboard.type('IAM: least privilege. Use roles, not access keys, for EC2 and Lambda.', { delay: 45 });
  await w(2000);
  // Dashboard
  mark('dash'); await p.click('#panelClose'); await w(800); await open('dashboard'); await w(3000);
  await w(1000); await p.mouse.wheel(0, 260); await w(3500); await p.mouse.wheel(0, 700); await w(3500);
  // Day mode
  mark('day'); await p.click('#panelClose'); await w(800); await p.click('#dayNight'); await w(4500);
  mark('end');
  await ctx.close(); await b.close();
  fs.writeFileSync(S + 'marks.json', JSON.stringify(marks));
  console.log(JSON.stringify(marks));
})();
