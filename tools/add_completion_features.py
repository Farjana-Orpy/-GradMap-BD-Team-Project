from pathlib import Path
p=Path(__file__).resolve().parents[1];s=p/'server.js';t=s.read_text()
t=t.replace(" CREATE TABLE IF NOT EXISTS added_programmes(id TEXT PRIMARY KEY, payload TEXT NOT NULL, added TEXT DEFAULT CURRENT_TIMESTAMP);", " CREATE TABLE IF NOT EXISTS added_programmes(id TEXT PRIMARY KEY, payload TEXT NOT NULL, added TEXT DEFAULT CURRENT_TIMESTAMP);\n CREATE TABLE IF NOT EXISTS requirement_progress(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, program_id TEXT NOT NULL, section_title TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'To do', updated TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,program_id,section_title));")
t=t.replace("universities:new Set(data.map(v=>v.university)).size", "universities:new Set(data.map(v=>v.university)).size")
t=t.replace("stages,defaultTasks});", "universityCountries:Object.fromEntries(data.map(p=>[p.university,p.country])),stages,defaultTasks});")
marker=" if(p==='/api/programmes'&&req.method==='GET')return json(res,getSearch(url.searchParams,readUser(req)));"
endpoints=''' if(p.startsWith('/api/requirements/progress/') && (req.method==='GET'||req.method==='PUT')){
  const u=auth(req,res);if(!u)return;
  const id=decodeURIComponent(p.slice('/api/requirements/progress/'.length));const rec=byId.get(id);
  if(!rec)return error(res,'Programme not found',404);
  if(req.method==='GET')return json(res,{programmeId:id,sections:db.prepare('SELECT section_title,state FROM requirement_progress WHERE user_id=? AND program_id=?').all(u.id,id)});
  const x=await body(req),title=String(x.title||'').trim(),state=String(x.state||'');
  if(!rec.sections.some(s=>s.title===title)||!['To do','In progress','Done'].includes(state))return error(res,'Choose a valid published requirement section and progress status');
  db.prepare(`INSERT INTO requirement_progress(user_id,program_id,section_title,state) VALUES(?,?,?,?) ON CONFLICT(user_id,program_id,section_title) DO UPDATE SET state=excluded.state,updated=CURRENT_TIMESTAMP`).run(u.id,id,title,state);
  return json(res,{ok:true,programmeId:id,title,state});
 }
'''
assert marker in t
t=t.replace(marker,marker+'\n'+endpoints)
t=t.replace("notifications:db.prepare('SELECT * FROM notifications WHERE user_id=?').all(u.id)});", "notifications:db.prepare('SELECT * FROM notifications WHERE user_id=?').all(u.id),requirementProgress:db.prepare('SELECT program_id,section_title,state FROM requirement_progress WHERE user_id=?').all(u.id)});")
t=t.replace('10 universities at http://localhost:', '${new Set(data.map(p=>p.university)).size} universities at http://localhost:') # within JS template string, okay
s.write_text(t)

s=p/'public/app.js';t=s.read_text()
old="""function countryOfUniversity(u){
 const germany=['University of Bonn','University of Göttingen','RWTH Aachen University','TU Dresden','University of Hamburg'];
 const usa=['Columbia University','Stanford University','Harvard University','The University of Texas at Austin','Cornell University'];
 return germany.includes(u)?'Germany':usa.includes(u)?'USA':'Canada';
}"""
new="""function countryOfUniversity(u){
 return S.meta?.universityCountries?.[u]||'Canada';
}"""
assert old in t;t=t.replace(old,new)
t=t.replace("['Germany','USA','Canada'].map(x=>", "[...new Set(Object.values(S.meta?.universityCountries||{}))].sort().map(x=>")
t=t.replace("p.preferredCountries||['USA','Germany','Canada']", "p.preferredCountries||['USA','Germany','Canada']")
# Change page detail to load data once, then progress as optional
start='async function detail(id){const p=await getDetail(id),saved=S.savedIds.has(id);'
repl='async function detail(id){const p=await getDetail(id),saved=S.savedIds.has(id);const progress=S.user?(await api(\'/api/requirements/progress/\'+encodeURIComponent(id))).sections:[];const doneMap=new Map(progress.map(x=>[x.section_title,x.state]));'
assert start in t;t=t.replace(start,repl)
frompart="""<article class=\"card req-block\"><h3><span>${getSectionIcon(s.title)}</span>${esc(s.title)}</h3><ul class=\"req-list\">"""
topart="""<article class=\"card req-block\"><div class=\"requirement-heading\"><h3><span>${getSectionIcon(s.title)}</span>${esc(s.title)}</h3>${S.user?`<select class=\"req-status\" data-requirement-program=\"${attr(id)}\" data-requirement-section=\"${attr(s.title)}\" aria-label=\"Progress for ${attr(s.title)}\">${['To do','In progress','Done'].map(x=>`<option value=\"${x}\" ${doneMap.get(s.title)===x?'selected':''}>${x}</option>`).join('')}</select>`:''}</div><ul class=\"req-list\">"""
assert frompart in t;t=t.replace(frompart,topart)
# Admin page
insert="""
function admin(){
 if(S.user?.role!=='admin')return boxEmpty('🔒','Admin only','Sign in as the configured research maintainer to import official-source programme data.');
 return `${header('Research data importer','Add approved programme records to this same website, including future UK and Australian universities.','ADMIN · DATA MAINTENANCE')}<div class="content-columns"><section class="stack"><div class="card"><h3>Import normalized university data</h3><p>Choose a JSON file containing a <code>programmes</code> array (maximum 500 records per upload). Existing IDs are updated; new IDs are inserted. All records must carry at least one official HTTPS source.</p><form id="admin-import" class="form-panel"><div class="form-field"><label>Approved programme JSON file</label><input type="file" name="importFile" accept=".json,application/json" required></div><button class="btn" type="submit">Import into existing website</button></form><p id="admin-import-message" role="status"></p></div></section><aside class="card"><h3>Expand from 15 to 25 universities</h3><p>Import university data for the UK and Australia in batches, keeping the existing application and student accounts unchanged. The country filters and university directory will update automatically after reload.</p><p>Important: import only official-source research that your team has approved for the website.</p></aside></div>`;
}
"""
pos="function sources(){"
assert pos in t;t=t.replace(pos,insert+'\n'+pos)
# navigation action when signed in admin
old="case 'programme':html=await detail(S.viewId);break;"
new="case 'programme':html=await detail(S.viewId);break;case 'admin':html=admin();break;"
assert old in t;t=t.replace(old,new)
# Navigation link visible after sign-in
old="$('top-avatar').textContent=display[0]?.toUpperCase()||'G';$('notification-dot')"
new="$('top-avatar').textContent=display[0]?.toUpperCase()||'G';const adminLink=$('admin-link');if(adminLink)adminLink.hidden=S.user?.role!=='admin';$('notification-dot')"
assert old in t;t=t.replace(old,new)
# handle admin form
needle="if(!['auth-form','profile-form','new-task','notes-form'].includes(f.id))return;"
assert needle in t;t=t.replace(needle,"if(!['auth-form','profile-form','new-task','notes-form','admin-import'].includes(f.id))return;")
needle=" if(f.id==='auth-form'){"
repl=""" if(f.id==='admin-import'){
  const file=f.querySelector('[name=importFile]')?.files?.[0];if(!file)throw new Error('Choose a JSON file first');
  const parsed=JSON.parse(await file.text());const records=Array.isArray(parsed)?parsed:parsed.programmes;
  if(!Array.isArray(records))throw new Error('Expected a JSON object with a programmes array');
  const imported=await post('/api/admin/import',{programmes:records});
  S.meta=await api('/api/meta');toast(`${imported.imported} programme records imported.`);await render();
 }
 if(f.id==='auth-form'){"""
assert needle in t;t=t.replace(needle,repl)
# requirement status change
needle=" if(t.hasAttribute('data-task')){"
repl=""" if(t.hasAttribute('data-requirement-program')){
   await post('/api/requirements/progress/'+encodeURIComponent(t.dataset.requirementProgram),{title:t.dataset.requirementSection,state:t.value},'PUT');
   toast('Your preparation status has been saved.');
 }
 if(t.hasAttribute('data-task')){"""
assert needle in t;t=t.replace(needle,repl)
s.write_text(t)

s=p/'public/index.html';t=s.read_text()
needle='<a href="#sources" data-page="sources">ⓘ &nbsp;Data & official sources</a>'
assert needle in t
t=t.replace(needle,needle+'\n    <a href="#admin" id="admin-link" data-page="admin" hidden>♧ &nbsp;Admin data importer</a>')
s.write_text(t)

s=p/'public/styles.css';t=s.read_text()+'''
.requirement-heading{display:flex;justify-content:space-between;align-items:center;gap:13px;flex-wrap:wrap;margin-bottom:9px}
.requirement-heading h3{margin-bottom:0}
.req-status{color:#553595;border:1px solid #dcd0ef;border-radius:8px;background:#f5efff;padding:7px 10px;font-size:12px;min-width:105px}
#admin-link[hidden]{display:none}
#admin-import{padding:17px;margin-top:15px}
''';s.write_text(t)
print('Added personal per-programme requirement tracking and admin import UI')
