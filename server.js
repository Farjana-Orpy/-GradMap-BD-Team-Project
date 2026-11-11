#!/usr/bin/env node
'use strict';
/** GradMap BD, zero-third-party-dependency Node 22+ API and web server. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const matchRules=require('./match_rules');
const facultyRules=require('./faculty_match_rules');
const {DatabaseSync} = require('node:sqlite');
// Account forms carry a signed anti-CSRF token issued with a SameSite cookie.
// This is more reliable for local browser submissions than depending on Origin headers.
const ACCOUNT_CSRF_SECRET=crypto.randomBytes(32);
const ROOT=__dirname, PORT=Number(process.env.PORT||8080);
const data=JSON.parse(fs.readFileSync(path.join(ROOT,'data','programmes.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'data','manifest.json'),'utf8'));
const byId=new Map(data.map(r=>[r.id,r]));
const faculty=JSON.parse(fs.readFileSync(path.join(ROOT,'data','faculty_profiles.json'),'utf8'));
const storage=process.env.GRADMAP_STORAGE_DIR || path.join(ROOT,'storage');
fs.mkdirSync(storage,{recursive:true});
const db=new DatabaseSync(path.join(storage,'gradmap.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, hash TEXT NOT NULL, salt TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP, role TEXT DEFAULT 'student');
 CREATE TABLE IF NOT EXISTS sessions(tokenhash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS saved(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, program_id TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,program_id));
 CREATE TABLE IF NOT EXISTS applications(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, program_id TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'Researching', notes TEXT NOT NULL DEFAULT '', updated TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,program_id));
 CREATE TABLE IF NOT EXISTS tasks(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, task_id TEXT NOT NULL, label TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, updated TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,task_id));
 CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, program_id TEXT NOT NULL, date TEXT NOT NULL, offset_days INTEGER NOT NULL, title TEXT NOT NULL, read INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,program_id,date,offset_days));
 CREATE TABLE IF NOT EXISTS added_programmes(id TEXT PRIMARY KEY, payload TEXT NOT NULL, added TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS requirement_progress(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, program_id TEXT NOT NULL, section_title TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'To do', updated TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,program_id,section_title));
 CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id,read);
`);
for(const v of db.prepare('SELECT payload FROM added_programmes').all()) {try {const p=JSON.parse(v.payload);const index=data.findIndex(r=>r.id===p.id);if(index>=0)data[index]=p;else data.push(p);byId.set(p.id,p);} catch {}}
const defaultTasks=[['research','Identify target universities and graduate programmes'],['eligibility','Review degree equivalency and academic prerequisites'],['english','Plan English proficiency tests if applicable'],['transcripts','Prepare transcripts, certificates and translations'],['sop','Draft a programme-specific statement of purpose'],['referees','Contact academic/professional referees'],['researchfit','For PhD: identify official faculty research areas and supervisor rules'],['funding','Review tuition, scholarships and funding conditions'],['deadlines','Confirm admission deadlines and individual time zones'],['application','Submit through the official university application portal']];
const degreeTypes=['Master\'s','PhD'];
const countries=['USA','Germany','Canada','UK','Australia'];
const stages=['Researching','Shortlisted','Preparing documents','Ready to apply','Submitted','Interview','Decision received','Accepted','Declined'];
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function json(res,obj,status=200,head={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...head});res.end(JSON.stringify(obj));}
function error(res,msg,status=400){json(res,{error:msg},status)}
function cookie(req,name){const raw=req.headers.cookie||'';const m=raw.match(new RegExp('(?:^|;\\s*)'+name+'=([^;]+)'));return m?m[1]:''}
function readUser(req){const token=cookie(req,'gmbd_session');if(!/^[a-f0-9]{64}$/.test(token))return null;let row=db.prepare('SELECT users.id,users.email,users.name,users.role FROM sessions JOIN users ON sessions.user_id=users.id WHERE sessions.tokenhash=? AND sessions.expires>?').get(crypto.createHash('sha256').update(token).digest('hex'),Date.now());return row||null;}
function auth(req,res){const u=readUser(req);if(!u)error(res,'Sign in to continue',401);return u}
function session(req,res,u){const t=crypto.randomBytes(32).toString('hex'),h=crypto.createHash('sha256').update(t).digest('hex');db.prepare('INSERT INTO sessions(tokenhash,user_id,expires) VALUES(?,?,?)').run(h,u.id,Date.now()+30*86400*1000);res.setHeader('Set-Cookie',`gmbd_session=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${process.env.COOKIE_SECURE==='true'?'; Secure':''}`);}
function hash(pass,salt){return crypto.scryptSync(pass,salt,64).toString('hex')}
function body(req,limit=1024*1024){return new Promise((resolve,reject)=>{const chunks=[];let len=0;req.on('data',c=>{len+=c.length;if(len>limit){reject(Object.assign(new Error('Request too large'),{status:413}));req.destroy();} else chunks.push(c)});req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}'))}catch{reject(new Error('Invalid JSON'))}});req.on('error',reject)})}
function summary(p){return {id:p.id,name:p.name,university:p.university,country:p.country,degree:p.degree,degreeLabel:p.degreeLabel,school:p.school,hasRequirements:!!p.sections?.length,hasFunding:!!p.sections?.find(s=>/funding|scholarship/i.test(s.title)&&!/^no /i.test(s.text)),deadline:p.deadlines?.filter(x=>x.date>=today()).sort((a,b)=>a.date.localeCompare(b.date))[0]||null,source:p.sources?.[0]||null};}
function safeProfile(x){const fields=['name','currentDegree','field','graduationYear','interests','cgpa','cgpaScale','englishTest','englishScore','preferredCountries','degreeGoal','targetIntake','nationality','budget','researchInterests','timezone','deadlineAlerts','emailAlerts'];const p={};for(const k of fields)if(Object.prototype.hasOwnProperty.call(x,k))p[k]=typeof x[k]==='string'?x[k].slice(0,300):x[k];if(!['Master\'s','PhD','Both'].includes(p.degreeGoal))p.degreeGoal='Both';if(!Array.isArray(p.preferredCountries))p.preferredCountries=['USA','Germany','Canada'];p.preferredCountries=p.preferredCountries.filter(x=>countries.includes(x));if(typeof p.deadlineAlerts!=='boolean')p.deadlineAlerts=true;p.timezone=validTZ(p.timezone)?p.timezone:'Asia/Dhaka';return p;}
function validTZ(t){try{Intl.DateTimeFormat('en-US',{timeZone:t});return true}catch{return false}}
function getProfile(id){const row=db.prepare('SELECT data FROM profiles WHERE user_id=?').get(id);return safeProfile(row?JSON.parse(row.data):{})}
function today(timezone='Asia/Dhaka'){const parts=Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>parts.find(v=>v.type===t)?.value;return `${get('year')}-${get('month')}-${get('day')}`;}
function deltaDays(d,now){return Math.round((Date.parse(d+'T12:00:00Z')-Date.parse(now+'T12:00:00Z'))/86400000)}
function createNotifications(userId){const p=getProfile(userId);if(p.deadlineAlerts===false)return;const todayHere=today(p.timezone);const saves=db.prepare('SELECT program_id FROM saved WHERE user_id=?').all(userId);let stmt=db.prepare('INSERT OR IGNORE INTO notifications(user_id,program_id,date,offset_days,title) VALUES(?,?,?,?,?)');for(const s of saves){const rec=byId.get(s.program_id);if(!rec)continue;for(const d of rec.deadlines||[]){const days=deltaDays(d.date,todayHere);if(days===30||days===7||days===0)stmt.run(userId,rec.id,d.date,days,`${d.label||'Deadline'}: ${rec.name} · ${d.date}`);}}}
function norm(s){return String(s||'').normalize('NFKD').toLowerCase()}
function getSearch(params,u){const prof=u?getProfile(u.id):{};const term=norm(params.get('q')||'').trim(), country=params.get('country')||'',uni=params.get('university')||'',level=params.get('degree')||'',matched=params.get('matched')==='true',funded=params.get('funding')==='true';const terms=matchRules.family(prof.field||prof.currentDegree);
 let results=data.filter(p=>(!country||p.country===country)&&(!uni||p.university===uni)&&(!level||p.degree===level)&&(!term||(norm(p.name).includes(term)||norm(p.university).includes(term)||norm(p.school).includes(term)))&&(!funded||summary(p).hasFunding)&&(!matched||matchRules.matches(p,prof)));
 if(matched&&prof.degreeGoal&&prof.degreeGoal!=='Both')results=results.filter(p=>p.degree===prof.degreeGoal);
 if(matched&&prof.preferredCountries?.length)results=results.filter(p=>prof.preferredCountries.includes(p.country));
 results.sort((a,b)=>a.university.localeCompare(b.university)||a.name.localeCompare(b.name));
 const total=results.length,offset=Math.min(Math.max(Number(params.get('offset'))||0,0),100000),limit=Math.min(Math.max(Number(params.get('limit'))||24,1),100);
 return {total,offset,limit,programmes:results.slice(offset,offset+limit).map(summary),profileHasBackground:!!terms};}
function secureStatic(req,res,p){let file=p==='/'?'/index.html':p; if(!/^\/[a-zA-Z0-9_/.\-]+$/.test(file)||file.includes('..'))return error(res,'Invalid path',404);let full=path.join(ROOT,'public',file);
 if(!full.startsWith(path.join(ROOT,'public')))return error(res,'Not found',404);
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
 try{const buf=fs.readFileSync(full);res.writeHead(200,{'Content-Type':types[path.extname(full)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",'Cache-Control':(file==='/index.html'||file.endsWith('.js')||file.endsWith('.css'))?'no-store':'public, max-age=3600'});res.end(buf)}catch{error(res,'Not found',404)}
}
// Protect state-changing requests without falsely rejecting equivalent loopback
// addresses (localhost / 127.0.0.1 / [::1]) on the SAME port.
// File:// origins (Origin: null), foreign sites, and other ports remain blocked.
function checkSameOrigin(req){
 if(!['POST','PATCH','DELETE','PUT'].includes(req.method))return true;
 const origin=req.headers.origin;
 const fetchSite=req.headers['sec-fetch-site'];
 if(!origin)return !fetchSite||fetchSite==='same-origin'||fetchSite==='none';
 if(origin==='null')return false;
 try{
  const provided=new URL(origin);
  if(!['http:','https:'].includes(provided.protocol))return false;
  const host=new URL('http://'+String(req.headers.host||''));
  if(provided.host===host.host && provided.protocol==='http:')return true;
  const isLoopback=h=>['localhost','127.0.0.1','[::1]'].includes(h.toLowerCase());
  const port=u=>u.port||(u.protocol==='https:'?'443':'80');
  return provided.protocol==='http:' && isLoopback(provided.hostname) && isLoopback(host.hostname) && port(provided)===port(host);
 }catch{return false}
}
// Account access uses standard HTML forms, independent of frontend JavaScript.
// This remains a local-development account system; do not expose publicly as-is.
function htmlEscape(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function accountDocument(mode='register',message='',details={},csrfToken=''){
 const register=mode==='register',title=register?'Create Account':'Sign In',name=htmlEscape(details.name||''),email=htmlEscape(details.email||'');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · GradMap BD</title><style>
 :root{font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#302e3a;background:#faf9fc}*{box-sizing:border-box}body{margin:0}.shell{display:grid;grid-template-columns:1fr 1fr;min-height:100vh}.hero{background:#30254b;color:#fff;padding:clamp(34px,6vw,90px);display:flex;flex-direction:column;justify-content:center}.hero .brand{font-weight:800;font-size:18px;color:#ded4f6;margin-bottom:54px}.hero h1{font-size:clamp(32px,4vw,49px);line-height:1.15;letter-spacing:-.04em;margin:0 0 19px}.hero p{max-width:480px;line-height:1.75;color:#d6cee8}.hero ul{display:flex;flex-wrap:wrap;gap:9px;list-style:none;padding:0;margin-top:28px}.hero li{border:1px solid #635477;padding:10px;border-radius:6px;font-size:12px}.panel{display:flex;align-items:center;justify-content:center;padding:34px}.content{width:100%;max-width:410px}.eyebrow{color:#6f5599;text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:800}.content h2{font-size:29px;letter-spacing:-.03em;margin:13px 0}.sub{color:#797683;font-size:13px;margin:0 0 31px}.field{margin:0 0 18px}label{display:block;font-size:13px;font-weight:650;margin-bottom:9px}input{display:block;width:100%;padding:13px 14px;border:1px solid #d9d6df;border-radius:7px;font:inherit;font-size:14px;background:white}input:focus{outline:2px solid #8c78ad;outline-offset:1px}button.primary{width:100%;padding:14px;background:#59487c;color:#fff;border:0;border-radius:7px;font:inherit;font-weight:700;cursor:pointer}button.primary:hover{background:#443360}.help{font-size:12px;color:#797683;margin:-4px 0 24px}.alert{color:#8b2340;background:#fdf0f2;border:1px solid #f3c7d0;padding:14px;border-radius:7px;margin-bottom:19px;font-size:13px}.links{display:flex;justify-content:space-between;gap:12px;font-size:13px;margin-top:24px;flex-wrap:wrap}a{color:#604b86;font-weight:650;text-decoration:none}a:hover{text-decoration:underline}.password-input-wrap{position:relative}.password-input-wrap input{padding-right:88px}.password-input-wrap button{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:transparent;border:0;border-radius:5px;padding:8px 10px;min-width:62px;color:#554474;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.password-input-wrap button:focus-visible{outline:2px solid #755f9e}.back{display:block;margin-top:36px;color:#81798c;font-size:12px}@media(max-width:700px){.shell{display:block}.hero{padding:24px 26px}.hero .brand{margin-bottom:15px}.hero h1{font-size:25px}.hero p{font-size:12px}.hero ul{display:none}.panel{padding:36px 22px}}
 </style><script src="/account-helper.js" defer></script></head><body><div class="shell"><section class="hero"><div class="brand">GRADMAP BD</div><div class="eyebrow" style="color:#c9bee6">GRADUATE STUDY MENTOR</div><h1>Plan your next academic step with more clarity.</h1><p>Discover graduate programmes, match your research interests with faculty, and organise your applications.</p><ul><li>Programme matching</li><li>Supervisor matching</li><li>Application roadmap</li></ul></section><main class="panel"><div class="content"><div class="eyebrow">YOUR GRADUATE WORKSPACE</div><h2>${title}</h2><p class="sub">${register?'Set up your profile and save programmes.':'Welcome back. Continue your graduate study plan.'}</p>${message?`<div class="alert" role="alert">${htmlEscape(message)}</div>`:''}<form method="POST" action="/account/${register?'register':'login'}" autocomplete="on"><input type="hidden" name="csrf" value="${csrfToken}">
 ${register?`<div class="field"><label for="name">Full name</label><input id="name" name="name" value="${name}" autocomplete="name" required minlength="2"></div>`:''}
 <div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" value="${email}" autocomplete="email" required></div><div class="field"><label for="password">Password</label><div class="password-input-wrap"><input id="password" name="password" type="password" required minlength="${register?10:1}" autocomplete="${register?'new-password':'current-password'}" aria-describedby="password-help"><button type="button" id="toggle-password" aria-label="Show password" aria-pressed="false">Show</button></div></div><div class="help" id="password-help">${register?'Use at least 10 characters.':'Enter your account password.'}</div><button class="primary" type="submit">${title}</button></form><div class="links">${register?'<span>Already registered? <a href="/account/login">Sign In</a></span>':'<span>New here? <a href="/account/register">Create Account</a></span>'}<a href="/">Explore website</a></div><a class="back" href="/">← Return to GradMap BD</a></div></main></div></body></html>`;
}
function sendAccount(res,mode,message='',details={},status=200){
 const nonce=crypto.randomBytes(24).toString('hex');
 const token=crypto.createHmac('sha256',ACCOUNT_CSRF_SECRET).update(nonce).digest('hex');
 res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':`gradmap_form_csrf=${nonce}; Path=/account; HttpOnly; SameSite=Strict; Max-Age=1800`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
 res.end(accountDocument(mode,message,details,token));
}
function checkAccountFormToken(req,form){
 const nonce=cookie(req,'gradmap_form_csrf'),provided=String(form.csrf||'');
 if(!/^[a-f0-9]{48}$/.test(nonce)||!/^[a-f0-9]{64}$/.test(provided))return false;
 const expected=crypto.createHmac('sha256',ACCOUNT_CSRF_SECRET).update(nonce).digest('hex');
 return crypto.timingSafeEqual(Buffer.from(provided,'hex'),Buffer.from(expected,'hex'));
}
function formBody(req){return new Promise((resolve,reject)=>{let size=0,parts=[];req.on('data',b=>{size+=b.length;if(size>16384){reject(new Error('Form submission too large'));req.destroy();return;}parts.push(b)});req.on('end',()=>{try{resolve(Object.fromEntries(new URLSearchParams(Buffer.concat(parts).toString('utf8'))))}catch(e){reject(e)}});req.on('error',reject)})}
async function accountRequest(req,res,mode){
 if(req.method==='GET')return sendAccount(res,mode);
 if(req.method!=='POST')return sendAccount(res,mode,'Please use the account form.',{},405);
 let x;try{x=await formBody(req);}catch{return sendAccount(res,mode,'Unable to read your form. Please try again.',{},400)}
 if(!checkAccountFormToken(req,x))return sendAccount(res,mode,'Your form expired. Please enter your details again.',{},403);
 const name=String(x.name||'').trim().slice(0,100),email=norm(x.email).trim(),pass=String(x.password||'');
 if(!emailPattern.test(email)||email.length>200)return sendAccount(res,mode,'Enter a valid email address.',{name,email},400);
 if(mode==='register'){
  if(name.length<2)return sendAccount(res,mode,'Enter your full name.',{name,email},400);
  if(pass.length<10||pass.length>128)return sendAccount(res,mode,'Use a password between 10 and 128 characters.',{name,email},400);
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return sendAccount(res,mode,'This email already has an account. Please sign in.',{name,email},409);
  const salt=crypto.randomBytes(24).toString('hex'),pw=hash(pass,salt),role=(process.env.ADMIN_EMAIL&&norm(process.env.ADMIN_EMAIL)===email)?'admin':'student';
  const id=Number(db.prepare('INSERT INTO users(email,name,hash,salt,role) VALUES(?,?,?,?,?)').run(email,name,pw,salt,role).lastInsertRowid);
  db.prepare('INSERT INTO profiles(user_id,data) VALUES(?,?)').run(id,JSON.stringify(safeProfile({name,degreeGoal:'Both',deadlineAlerts:true})));
  session(req,res,{id,email,name,role});res.writeHead(303,{'Location':'/#profile','Cache-Control':'no-store'});res.end();return;
 }
 const row=db.prepare('SELECT * FROM users WHERE email=?').get(email);
 if(!row||!crypto.timingSafeEqual(Buffer.from(hash(pass,row.salt),'hex'),Buffer.from(row.hash,'hex')))return sendAccount(res,mode,'Incorrect email or password.',{email},401);
 session(req,res,{id:row.id,email:row.email,name:row.name,role:row.role});res.writeHead(303,{'Location':'/#dashboard','Cache-Control':'no-store'});res.end();
}

async function request(req,res){try{
 const url=new URL(req.url,'http://127.0.0.1');const p=url.pathname;
 // Native account forms use a signed cookie-bound form token instead of Origin-based validation.
 // Other state-changing API requests retain the strict Origin validation.
 const isNativeAccountPost=req.method==='POST'&&(p==='/account/register'||p==='/account/login');
 if(!isNativeAccountPost&&!checkSameOrigin(req))return error(res,'Cross-origin action blocked',403);
 if(p==='/account/register'||p==='/account/login')return accountRequest(req,res,p.endsWith('register')?'register':'login');
 if(!p.startsWith('/api/'))return secureStatic(req,res,p);
 if(p==='/api/health')return json(res,{ok:true,programmes:data.length,universities:new Set(data.map(v=>v.university)).size});
 if(p==='/api/meta')return json(res,{...manifest,archiveInputs:undefined,records:data.length,universities:Object.fromEntries([...new Set(data.map(p=>p.university))].map(n=>[n,data.filter(p=>p.university===n).length])),universityCountries:Object.fromEntries(data.map(p=>[p.university,p.country])),stages,defaultTasks});
 if(p==='/api/programmes'&&req.method==='GET')return json(res,getSearch(url.searchParams,readUser(req)));
 if(p.startsWith('/api/requirements/progress/') && (req.method==='GET'||req.method==='PUT')){
  const u=auth(req,res);if(!u)return;
  const id=decodeURIComponent(p.slice('/api/requirements/progress/'.length));const rec=byId.get(id);
  if(!rec)return error(res,'Programme not found',404);
  if(req.method==='GET')return json(res,{programmeId:id,sections:db.prepare('SELECT section_title,state FROM requirement_progress WHERE user_id=? AND program_id=?').all(u.id,id)});
  const x=await body(req),title=String(x.title||'').trim(),state=String(x.state||'');
  if(!rec.sections.some(s=>s.title===title)||!['To do','In progress','Done'].includes(state))return error(res,'Choose a valid published requirement section and progress status');
  db.prepare(`INSERT INTO requirement_progress(user_id,program_id,section_title,state) VALUES(?,?,?,?) ON CONFLICT(user_id,program_id,section_title) DO UPDATE SET state=excluded.state,updated=CURRENT_TIMESTAMP`).run(u.id,id,title,state);
  return json(res,{ok:true,programmeId:id,title,state});
 }

 if(p==='/api/faculty'&&req.method==='GET'){
   const user=readUser(req),prof=user?getProfile(user.id):{},
     interests=url.searchParams.has('interests')?String(url.searchParams.get('interests')||''):(prof.interests||''),
     country=String(url.searchParams.get('country')||''),university=String(url.searchParams.get('university')||''),
     programmeId=String(url.searchParams.get('programmeId')||''),limit=Number(url.searchParams.get('limit'))||36;
   if(programmeId&&(!byId.has(programmeId)||byId.get(programmeId).degree!=='PhD'))return error(res,'Select a valid PhD programme',400);
   const ranked=facultyRules.rank(faculty,interests,{country,university,programmeId,limit});
   const results=ranked.matches.map(f=>({...f,
     relatedProgrammes:(f.programmeIds||[]).map(id=>byId.get(id)).filter(p=>p&&p.degree==='PhD').map(p=>({id:p.id,name:p.name,university:p.university,degree:p.degree})),
     availability:'Not assessed'}));
   return json(res,{faculty:results,count:ranked.total,queryTopics:ranked.queryTopics,
     coverage:{namedProfiles:faculty.length,universities:[...new Set(faculty.map(f=>f.university))].sort(),scope:'Saved official faculty profiles; not an exhaustive faculty directory'},
     researchOnly:true});
 }
 if(p.startsWith('/api/programmes/')&&req.method==='GET'){
  const id=decodeURIComponent(p.slice('/api/programmes/'.length));const program=byId.get(id);return program?json(res,program):error(res,'Programme not found',404);
 }
 if(p==='/api/auth/register'&&req.method==='POST'){
  const x=await body(req),email=norm(x.email).trim(),pass=String(x.password||''),name=String(x.name||'').trim().slice(0,100);
  if(!emailPattern.test(email)||email.length>200||pass.length<10||pass.length>128)return error(res,'Enter a valid email and a password with at least 10 characters');
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return error(res,'An account already exists for that email',409);
  const salt=crypto.randomBytes(24).toString('hex'),pw=hash(pass,salt),role=(process.env.ADMIN_EMAIL&&norm(process.env.ADMIN_EMAIL)===email)?'admin':'student';
  const id=Number(db.prepare('INSERT INTO users(email,name,hash,salt,role) VALUES(?,?,?,?,?)').run(email,name,pw,salt,role).lastInsertRowid);
  db.prepare('INSERT INTO profiles(user_id,data) VALUES(?,?)').run(id,JSON.stringify(safeProfile({name,degreeGoal:'Both',deadlineAlerts:true})));
  const user={id,email,name,role};session(req,res,user);return json(res,{user,profile:getProfile(id)},201);
 }
 if(p==='/api/auth/login'&&req.method==='POST'){
  const x=await body(req),email=norm(x.email).trim(),pw=String(x.password||'');const row=db.prepare('SELECT * FROM users WHERE email=?').get(email);if(!row||!crypto.timingSafeEqual(Buffer.from(hash(pw,row.salt),'hex'),Buffer.from(row.hash,'hex')))return error(res,'Incorrect email or password',401);
  const user={id:row.id,email:row.email,name:row.name,role:row.role};session(req,res,user);return json(res,{user,profile:getProfile(row.id)});
 }
 if(p==='/api/auth/logout'&&req.method==='POST'){
  const t=cookie(req,'gmbd_session');if(t)db.prepare('DELETE FROM sessions WHERE tokenhash=?').run(crypto.createHash('sha256').update(t).digest('hex'));
  res.setHeader('Set-Cookie','gmbd_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');return json(res,{ok:true});
 }
 if(p==='/api/me'&&req.method==='GET'){
  const u=readUser(req);if(!u)return json(res,{user:null,profile:null});createNotifications(u.id);return json(res,{user:u,profile:getProfile(u.id)});
 }
 if(p==='/api/profile'&&req.method==='PUT'){
  const u=auth(req,res);if(!u)return;const x=await body(req);const old=getProfile(u.id);const next=safeProfile({...old,...x});db.prepare('INSERT INTO profiles(user_id,data) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data').run(u.id,JSON.stringify(next));return json(res,{profile:next});
 }
 if(p==='/api/saved'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;return json(res,{programmes:db.prepare('SELECT program_id FROM saved WHERE user_id=? ORDER BY created DESC').all(u.id).map(x=>byId.get(x.program_id)).filter(Boolean).map(summary)});
 }
 if(p==='/api/saved'&&req.method==='POST'){
  const u=auth(req,res);if(!u)return;const x=await body(req);if(!byId.has(x.programId))return error(res,'Programme not found',404);db.prepare('INSERT OR IGNORE INTO saved(user_id,program_id) VALUES(?,?)').run(u.id,x.programId);createNotifications(u.id);return json(res,{ok:true});
 }
 if(p.startsWith('/api/saved/')&&req.method==='DELETE'){
  const u=auth(req,res);if(!u)return;const id=decodeURIComponent(p.split('/').slice(3).join('/'));db.prepare('DELETE FROM saved WHERE user_id=? AND program_id=?').run(u.id,id);return json(res,{ok:true});
 }
 if(p==='/api/applications'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;return json(res,{applications:db.prepare('SELECT * FROM applications WHERE user_id=? ORDER BY updated DESC').all(u.id).map(a=>({...a,program:byId.get(a.program_id)?summary(byId.get(a.program_id)):null}))});
 }
 if(p==='/api/applications'&&req.method==='PUT'){
  const u=auth(req,res);if(!u)return;const x=await body(req);if(!byId.has(x.programId))return error(res,'Programme not found',404);if(!stages.includes(x.stage))return error(res,'Invalid application stage');const notes=String(x.notes||'').slice(0,4000);
  db.prepare(`INSERT INTO applications(user_id,program_id,stage,notes) VALUES(?,?,?,?) ON CONFLICT(user_id,program_id) DO UPDATE SET stage=excluded.stage,notes=excluded.notes,updated=CURRENT_TIMESTAMP`).run(u.id,x.programId,x.stage,notes);return json(res,{ok:true});
 }
 if(p==='/api/tasks'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;const saved=db.prepare('SELECT task_id,label,done FROM tasks WHERE user_id=?').all(u.id);const byTask=new Map(saved.map(r=>[r.task_id,r]));return json(res,{tasks:[...defaultTasks.map(([id,label])=>byTask.get(id)||{task_id:id,label,done:0}),...saved.filter(t=>!defaultTasks.some(d=>d[0]===t.task_id))]});
 }
 if(p==='/api/tasks'&&req.method==='PUT'){
  const u=auth(req,res);if(!u)return;const x=await body(req);const id=String(x.taskId||'').slice(0,100),label=String(x.label||'').trim().slice(0,250);if(!id||!label)return error(res,'Invalid checklist item');db.prepare('INSERT INTO tasks(user_id,task_id,label,done) VALUES(?,?,?,?) ON CONFLICT(user_id,task_id) DO UPDATE SET label=excluded.label,done=excluded.done,updated=CURRENT_TIMESTAMP').run(u.id,id,label,x.done?1:0);return json(res,{ok:true});
 }
 if(p==='/api/deadlines'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;const todayHere=today(getProfile(u.id).timezone);const arr=[];for(const x of db.prepare('SELECT program_id FROM saved WHERE user_id=?').all(u.id)){
   const prog=byId.get(x.program_id);if(!prog)continue;for(const d of prog.deadlines||[])arr.push({...d,program:summary(prog),days:deltaDays(d.date,todayHere)});
  }arr.sort((a,b)=>a.date.localeCompare(b.date));return json(res,{deadlines:arr,upcoming:arr.filter(d=>d.days>=0)});
 }
 if(p==='/api/notifications'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;createNotifications(u.id);return json(res,{notifications:db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created DESC,id DESC LIMIT 100').all(u.id)});
 }
 if(p==='/api/notifications/read'&&req.method==='POST'){
  const u=auth(req,res);if(!u)return;const x=await body(req);if(x.id)db.prepare('UPDATE notifications SET read=1 WHERE id=? AND user_id=?').run(x.id,u.id);else db.prepare('UPDATE notifications SET read=1 WHERE user_id=?').run(u.id);return json(res,{ok:true});
 }
 if(p==='/api/account/export'&&req.method==='GET'){
  const u=auth(req,res);if(!u)return;return json(res,{user:u,profile:getProfile(u.id),saved:db.prepare('SELECT * FROM saved WHERE user_id=?').all(u.id),applications:db.prepare('SELECT * FROM applications WHERE user_id=?').all(u.id),tasks:db.prepare('SELECT * FROM tasks WHERE user_id=?').all(u.id),notifications:db.prepare('SELECT * FROM notifications WHERE user_id=?').all(u.id),requirementProgress:db.prepare('SELECT program_id,section_title,state FROM requirement_progress WHERE user_id=?').all(u.id)});
 }
 if(p==='/api/admin/import'&&req.method==='POST'){
  const u=auth(req,res);if(!u)return;if(u.role!=='admin')return error(res,'Admin access required',403);
  const x=await body(req,12*1024*1024);if(!Array.isArray(x.programmes)||x.programmes.length>500)return error(res,'Supply an array of up to 500 normalized programmes');
  const valid=x.programmes.every(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.university==='string'&&countries.includes(r.country)&&degreeTypes.includes(r.degree)&&Array.isArray(r.sections)&&Array.isArray(r.sources)&&r.sources.length&&r.sources.every(s=>typeof s==='string'&&/^https:\/\//.test(s))&&r.sections.every(s=>typeof s.title==='string'&&typeof s.text==='string'));
  if(!valid)return error(res,'Import needs valid programme records and official HTTPS sources');
  const cmd=db.prepare('INSERT INTO added_programmes(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload');
  for(const r of x.programmes){const cleaned={id:r.id.slice(0,150),name:r.name.slice(0,250),university:r.university.slice(0,150),country:r.country,degree:r.degree,degreeLabel:String(r.degreeLabel||r.degree).slice(0,150),school:String(r.school||'').slice(0,200),sections:r.sections.slice(0,30).map(v=>({title:v.title.slice(0,150),text:v.text.slice(0,15000)})),sources:r.sources.slice(0,60),deadlines:(r.deadlines||[]).filter(d=>/^20\d\d-\d\d-\d\d$/.test(d.date)).map(d=>({date:d.date,label:String(d.label||'Application deadline').slice(0,100)})),reviewed:String(r.reviewed||'').slice(0,100),dataOrigin:'Admin official-source import'};
   cmd.run(cleaned.id,JSON.stringify(cleaned));if(byId.has(cleaned.id)){const idx=data.findIndex(p=>p.id===cleaned.id);if(idx>=0)data[idx]=cleaned;}else data.push(cleaned);byId.set(cleaned.id,cleaned)}
  return json(res,{ok:true,imported:x.programmes.length,total:data.length});
 }
 return error(res,'API endpoint not found',404);
 }catch(e){console.error('Request error',req.url,e);if(!res.headersSent)error(res,e.message||'Unexpected error',e.status||500)}}
const server=http.createServer(request);
server.listen(PORT,process.env.HOST||'0.0.0.0',()=>{
 console.log(`GradMap BD serving ${data.length} routes / ${new Set(data.map(p=>p.university)).size} universities at http://localhost:${PORT}`);
 if(process.env.AUTO_OPEN_BROWSER==='1' && process.platform==='win32'){
  try{const {spawn}=require('node:child_process');spawn('powershell.exe',['-NoProfile','-Command',`Start-Process 'http://localhost:${PORT}${process.env.AUTO_OPEN_ACCOUNT_FORM==='1'?'/account/register':''}'`],{detached:true,stdio:'ignore'}).unref();}catch(e){console.warn('Open browser manually at http://localhost:'+PORT)}
 }
});
// Keep in-app reminders up to date while service runs. Browser can poll for notifications.
setInterval(()=>{try{for(const x of db.prepare('SELECT id FROM users').all())createNotifications(x.id)}catch(e){console.error(e)}},60*60*1000).unref();
