const { chromium } = require('playwright'); const fs=require('fs');
const F=(process.env.WORK||__dirname+'/work/')+'node_modules/@fontsource/';
const b64=f=>fs.readFileSync(F+f).toString('base64');
const css=`@font-face{font-family:P;src:url(data:font/woff2;base64,${b64('pirata-one/files/pirata-one-latin-400-normal.woff2')})}
@font-face{font-family:Fe;font-style:italic;src:url(data:font/woff2;base64,${b64('im-fell-english/files/im-fell-english-latin-400-italic.woff2')})}
@font-face{font-family:I;src:url(data:font/woff2;base64,${b64('inter/files/inter-latin-400-normal.woff2')})}
body{margin:0;width:1280px;height:720px;background:radial-gradient(ellipse at 50% 40%,#16305a,#070d1c 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f3e6c4;font-family:I}
.k{font-family:Fe;font-style:italic;font-size:30px;color:#cfe8f3}
h1{font-family:P;font-weight:400;font-size:110px;margin:8px 0;color:#f0b93a;text-shadow:4px 4px 0 #000;letter-spacing:2px}
.s{font-size:28px;opacity:.9;margin:4px}.m{font-family:P;font-size:44px;color:#f0b93a;margin-top:26px}
.l{font-size:30px;margin:10px;font-family:I}.l b{color:#f0b93a;font-weight:400}`;
const pages={
 title:`<div class=k>Artifact 5 · The Moonshot</div><h1>SAA Study Tracker</h1><div class=s>A study app for the AWS Solutions Architect – Associate exam</div><div class=m>Khalil Ahmednoor</div><div class=s>TCSS 490 · UW Tacoma · Autumn 2026</div>`,
 end:`<h1 style="font-size:84px">Fair winds, sailor</h1><div class=l><b>Live:</b> kahmed1-00.github.io/SAA-Study-Tracker</div><div class=l><b>Code:</b> github.com/kahmed1-00/SAA-Study-Tracker</div><div class=k style="margin-top:30px">Built by Khalil Ahmednoor with Claude Code for TCSS 490</div>`};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});
for(const [n,h] of Object.entries(pages)){await p.setContent(`<style>${css}</style>${h}`);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:(process.env.WORK||__dirname+'/work/')+n+'.png'});}
await b.close();})();
