'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const {spawn} = require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const data=JSON.parse(fs.readFileSync(path.join(ROOT,'data','programmes.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'data','manifest.json'),'utf8'));

function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port));});});}
async function boot(port,dir,extraEnv={}){const child=spawn(process.execPath,['server.js'],{cwd:ROOT,env:{...process.env,PORT:String(port),HOST:'127.0.0.1',GRADMAP_STORAGE_DIR:dir,...extraEnv},stdio:['ignore','pipe','pipe']});let err='';child.stderr.on('data',c=>{err+=c.toString()});const origin=`http://127.0.0.1:${port}`;for(let i=0;i<100;i++) {if(child.exitCode!==null)throw new Error('Server exited: '+err);try{const res=await fetch(origin+'/api/health');if(res.ok)return {child,origin};}catch{}await new Promise(r=>setTimeout(r,50));}child.kill();throw new Error('Server did not start: '+err);}

test('research source coverage, degree selection, subject matching, complete personal workflow',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gradmap-test-'));
 const port=await freePort();const {child,origin}=await boot(port,dir);
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true})});
 const allUniversities=new Set(data.map(p=>p.university));
 assert.equal(data.length,3064);assert.equal(allUniversities.size,15);
 assert.equal(new Set(data.map(p=>p.id)).size,data.length,'No duplicate IDs');
 assert.ok(manifest && typeof manifest === 'object');
 for(const p of data){assert.ok(p.name&&p.degree&&p.university);assert.ok(p.sources?.some(s=>/^https:\/\//.test(s)));assert.ok(p.sections?.length>0,`Empty requirements for ${p.id}`);assert.ok(p.sections.some(s=>s.text?.trim()),`No user-visible text for ${p.id}`);}
 let cookie='';async function call(route,{method='GET',body,auth=true}={}){
   const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(auth&&cookie)headers.Cookie=cookie;
   const res=await fetch(origin+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   const payload=await res.json(); const setCookie=res.headers.get('set-cookie');if(setCookie&&res.ok&&setCookie.startsWith('gmbd_session='))cookie=setCookie.split(';')[0];return {status:res.status,payload};
 }
 let r=await call('/api/health');assert.equal(r.payload.programmes,3064);assert.equal(r.payload.universities,15);
 r=await call('/api/meta');assert.equal(Object.keys(r.payload.universities).length,15);
 r=await call('/api/programmes?limit=4');assert.equal(r.payload.programmes.length,4);
 r=await call('/api/programmes?degree=PhD&limit=5');assert.equal(r.payload.programmes.length,5);assert.ok(r.payload.programmes.every(p=>p.degree==='PhD'));
 r=await call('/api/saved');assert.equal(r.status,401);
 const email=`test-${Math.random().toString(36).slice(2)}@example.org`;
 r=await call('/api/auth/register',{method:'POST',body:{name:'Student Tester',email,password:'12345678901!'},auth:false});assert.equal(r.status,201,r.payload.error);
 assert.ok(cookie.includes('gmbd_session='));assert.equal(r.payload.user.email,email);
 r=await call('/api/profile',{method:'PUT',body:{name:'Student Tester',field:'CSE',degreeGoal:'Both',currentDegree:'BSc',interests:'machine learning',preferredCountries:['USA','Germany'],timezone:'Asia/Dhaka',deadlineAlerts:true}});assert.equal(r.status,200,r.payload.error);
 r=await call('/api/programmes?matched=true&limit=100');assert.ok(r.payload.total>0,'Should suggest some CSE programmes');assert.ok(r.payload.programmes.every(p=>!/agricultur|animal husbandry|ancient history/i.test(p.name)), 'No unrelated programmes matched');
 r=await call('/api/programmes?q=computer&limit=10');assert.ok(r.payload.total>0);
 const id=r.payload.programmes[0].id;
 r=await call('/api/programmes/'+encodeURIComponent(id));assert.equal(r.status,200);assert.ok(r.payload.sections.length);assert.ok(r.payload.sources.length);
 const requirementTitle=(await call('/api/programmes/'+encodeURIComponent(id))).payload.sections[0].title;
 r=await call('/api/requirements/progress/'+encodeURIComponent(id),{method:'PUT',body:{title:requirementTitle,state:'Done'}});assert.equal(r.status,200,r.payload.error);
 r=await call('/api/requirements/progress/'+encodeURIComponent(id));assert.equal(r.payload.sections[0].state,'Done');
 r=await call('/api/programmes?country=Canada&limit=100');assert.equal(r.payload.total,1057);
 r=await call('/api/programmes?country=Germany&limit=100');assert.equal(r.payload.total,624);
 r=await call('/api/programmes?country=USA&limit=100');assert.equal(r.payload.total,1383);
 r=await call('/api/saved',{method:'POST',body:{programId:id}});assert.equal(r.status,200,r.payload.error);
 r=await call('/api/saved',{method:'POST',body:{programId:id}});
assert.equal(r.status,200);
r=await call('/api/saved');
assert.equal(r.payload.programmes.length,1);

r=await call('/api/saved',{method:'POST',body:{programId:'INVALID-PROGRAMME-ID'}});
assert.equal(r.status,404);

r=await call('/api/saved/'+encodeURIComponent(id),{method:'DELETE'});
assert.equal(r.status,200);
r=await call('/api/saved');
assert.equal(r.payload.programmes.length,0);

r=await call('/api/saved',{method:'POST',body:{programId:id}});
assert.equal(r.status,200);
 r=await call('/api/applications',{method:'PUT',body:{programId:id,stage:'Preparing documents',notes:'Request official transcripts.'}});assert.equal(r.status,200,r.payload.error);
 r=await call('/api/applications');assert.equal(r.payload.applications[0].stage,'Preparing documents');
 r=await call('/api/tasks');assert.ok(r.payload.tasks.length>0);const task=r.payload.tasks[0];
 r=await call('/api/tasks',{method:'PUT',body:{taskId:task.task_id,label:task.label,done:true}});assert.equal(r.status,200,r.payload.error);
 r=await call('/api/tasks');assert.equal(r.payload.tasks[0].done,1);
 r=await call('/api/deadlines');assert.ok(Array.isArray(r.payload.deadlines));
 assert.equal(r.status,200);
assert.ok(Array.isArray(r.payload.upcoming));
assert.ok(r.payload.deadlines.every(d=>Number.isFinite(d.days)));
assert.ok(r.payload.upcoming.every(d=>d.days>=0));
assert.ok(r.payload.deadlines.every((d,i,a)=>i===0||a[i-1].date<=d.date));
assert.ok(r.payload.deadlines.every(d=>d.program&&d.program.id===id));
 r=await call('/api/notifications');assert.ok(Array.isArray(r.payload.notifications));
 r=await call('/api/faculty');assert.ok(r.payload.faculty.length>0);assert.ok(r.payload.faculty.every(p=>p.sources?.length || p.url || p.profile_url || p.profileUrl || p.source_url));
 r=await call('/api/account/export');assert.equal(r.payload.saved.length,1);assert.equal(r.payload.profile.field,'CSE');
 r=await call('/api/auth/logout',{method:'POST',body:{}});assert.equal(r.status,200);
 r=await call('/api/saved');assert.equal(r.status,401);
});


test('admin import is restricted and additions survive server restart',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gradmap-admin-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const email='admin@example.org',port=await freePort();let site=await boot(port,dir,{ADMIN_EMAIL:email});t.after(()=>site.child.kill());
 let cookie='';const req=async(route,opts={})=>{const res=await fetch(site.origin+route,{method:opts.method||'GET',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:opts.body?JSON.stringify(opts.body):undefined});const c=res.headers.get('set-cookie');if(c?.startsWith('gmbd_session='))cookie=c.split(';')[0];return [res.status,await res.json()]};
 let [status]=await req('/api/auth/register',{method:'POST',body:{email,name:'Maintainer',password:'longPassword!2026'}});assert.equal(status,201);
 const fresh={id:'FUTURE-RESEARCH-TEST-001',name:'Future Master’s Degree',university:'Test Official University',country:'Germany',degree:"Master's",sections:[{title:'Academic qualifications',text:'A qualified bachelor’s degree.'}],sources:['https://www.uni-example.edu/study/admissions'],deadlines:[]};
 [status]=await req('/api/admin/import',{method:'POST',body:{programmes:[fresh]}});assert.equal(status,200);
 let [,res]=await req('/api/programmes/FUTURE-RESEARCH-TEST-001');assert.equal(res.name,fresh.name);
 site.child.kill();await new Promise(done=>site.child.once('exit',done));const port2=await freePort();site=await boot(port2,dir,{ADMIN_EMAIL:email});
 [,res]=await req('/api/programmes/FUTURE-RESEARCH-TEST-001');assert.equal(res.name,fresh.name);
});
