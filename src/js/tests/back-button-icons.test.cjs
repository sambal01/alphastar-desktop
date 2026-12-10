'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../../..');
const files=['src/app.js','src/js/clinical-workspace.js','src/js/desktop-pin-recovery.js'];
const buttons=files.flatMap(file=>[...fs.readFileSync(path.join(root,file),'utf8').matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(match=>({file,html:match[0],label:match[0].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim()})));

test('all Back navigation and Inventory return buttons opt into the shared arrow',()=>{
  const back=buttons.filter(button=>/^Back(?:\s|$)/.test(button.label)||(button.label==='Inventory'&&button.html.includes('data-back-list')));
  assert.equal(back.length,17);
  for(const button of back) assert.match(button.html,/class="clinic-back-button /,button.file+': '+button.label);
  assert.ok(back.some(button=>button.html.includes('data-clinical-back-services')));
  assert.ok(back.some(button=>button.html.includes('data-smpe-current')));
  assert.ok(back.some(button=>button.html.includes('data-pin-recovery-back')));
});

test('Cancel, Close and Keep chatting never acquire a misleading Back arrow',()=>{
  const excluded=buttons.filter(button=>/^(Cancel|Close|Keep chatting)$/.test(button.label));
  assert.ok(excluded.length>10);
  for(const button of excluded)assert.doesNotMatch(button.html,/clinic-back-button/,button.file+': '+button.label);
});

test('shared Back styling uses one fixed-size local left arrow and hides old font glyphs',()=>{
  const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');
  assert.match(css,/button\.clinic-back-button\s*\{[^}]*display: inline-flex;[^}]*align-items: center;[^}]*gap: 7px;/);
  assert.match(css,/button\.clinic-back-button::before\s*\{[^}]*width: 16px;[^}]*height: 16px;[^}]*flex: 0 0 16px;[^}]*background-color: currentColor;[^}]*mask: url\("data:image\/svg\+xml,/);
  assert.match(css,/button\.clinic-back-button > i\s*\{ display: none; \}/);
  assert.doesNotMatch(css.match(/button\.clinic-back-button::before\s*\{[^}]*\}/)[0],/url\("https?:/);
});
