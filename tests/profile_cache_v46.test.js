const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'public','app.js'),'utf8');
const index=fs.readFileSync(path.join(root,'public','index.html'),'utf8');
const server=fs.readFileSync(path.join(root,'server.js'),'utf8');
test('profile submit no longer dereferences missing deadline checkbox',()=>{
  const handler=app.match(/if\(f\.id==='profile-form'\)[\s\S]*?await render\(\);\}/);
  assert.ok(handler,'profile submit handler');
  assert.doesNotMatch(handler[0],/querySelector\(['"]\[name=[^)]*deadlineAlerts/);
  assert.match(handler[0],/S\.profile\?\.deadlineAlerts/);
});
test('new frontend script version prevents old V4.3 cached script',()=>{
  assert.match(index,/\/app\.js\?v=4\.6\.0-profile-save-fixed/);
  assert.doesNotMatch(index,/app\.js\?v=4\.3\.0/);
});
test('JavaScript and CSS served uncached',()=>{
  assert.match(server, /file\.endsWith\('\.js'\)/);
  assert.match(server, /file\.endsWith\('\.css'\)/);
  assert.match(server, /\?'no-store':/);
});
