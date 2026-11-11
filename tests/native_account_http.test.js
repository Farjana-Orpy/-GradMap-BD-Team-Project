'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),os=require('node:os'),path=require('node:path'),fs=require('node:fs'),net=require('node:net');
function port(){return new Promise((ok,no)=>{const s=net.createServer();s.on('error',no);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>ok(p))})})}
async function ready(base){for(let j=0;j<70;j++){try{if((await fetch(base+'/api/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}throw Error('server not ready')}
test('real browser-form flow: token, register, session, logout, login, password show',async()=>{
 const p=await port(),base='http://127.0.0.1:'+p,dir=fs.mkdtempSync(path.join(os.tmpdir(),'gradmap-form-v44-'));
 const child=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(p),GRADMAP_STORAGE_DIR:dir},stdio:'ignore'});
 try{
  await ready(base);
  async function form(path){const res=await fetch(base+path);const html=await res.text();assert.equal(res.status,200);const token=html.match(/name="csrf" value="([a-f0-9]{64})"/)?.[1];assert.ok(token);const cookie=res.headers.get('set-cookie')?.split(';')[0];assert.match(cookie,/^gradmap_form_csrf=/);assert.match(html,/id="toggle-password"/);return {token,cookie,html}}
  const signup=await form('/account/register');
  const fields={name:'Sample Student',email:'sample-'+p+'@example.test',password:'Test-password-2026',csrf:signup.token};
  const submit=(pathname,x,formCookie,headers={})=>fetch(base+pathname,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Cookie:formCookie,...headers},body:new URLSearchParams(x),redirect:'manual'});
  // Origin: null reproduces restrictive environments; the CSRF token still authenticates a legitimate form.
  const r=await submit('/account/register',fields,signup.cookie,{'Origin':'null','Sec-Fetch-Site':'cross-site'});
  assert.equal(r.status,303);assert.equal(r.headers.get('location'),' /#profile'.trim());
  const sess=r.headers.get('set-cookie').split(';')[0];assert.match(sess,/^gmbd_session=/);
  const me=await fetch(base+'/api/me',{headers:{Cookie:sess}});const v=await me.json();assert.equal(v.user.name,'Sample Student');
  const loginForm=await form('/account/login');
  const login=await submit('/account/login',{email:fields.email,password:fields.password,csrf:loginForm.token},loginForm.cookie,{'Origin':'null'});
  assert.equal(login.status,303);
  const again=await form('/account/login');const bad=await submit('/account/login',{email:fields.email,password:'wrong',csrf:again.token},again.cookie);assert.equal(bad.status,401);
  // An unknown site cannot submit without the token (even if Origin/Fetch Metadata is absent).
  const attacker=await submit('/account/register',{name:'Attacker',email:'attacker@example.test',password:'NotReal-123456789'},'');assert.equal(attacker.status,403);
  // Strict Origin protection still applies to JSON API actions.
  const api=await fetch(base+'/api/profile',{method:'PUT',headers:{Origin:'http://evil.example','Content-Type':'application/json'},body:'{}'});assert.equal(api.status,403);
 }finally{child.kill();await new Promise(r=>setTimeout(r,200));fs.rmSync(dir,{recursive:true,force:true})}
});
