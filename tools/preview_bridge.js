/* Offline research preview: same UI application, browser-local demonstration accounts.
   Account sign-in here is not secure authentication. The Node.js website implements real auth. */
(async function(){
 const packed=async id=>{
  const src=document.getElementById(id).textContent.trim();
  const bytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
  const result=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(result).json();
 };
 const programmes=await packed('packed-programmes');
 const faculty=await packed('packed-faculty');
 const manifest=JSON.parse(document.getElementById('packed-manifest').textContent);
 const byId=new Map(programmes.map(p=>[p.id,p]));
 const KEY='gradmap_v41_demo';
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}};
 const d=read();
 d.accounts??=[];d.user??=null;d.profile??=null;d.saved??=[];d.applications??=[];d.tasks??={};d.requirements??={};
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}};
 const summary=p=>({id:p.id,name:p.name,university:p.university,country:p.country,degree:p.degree,degreeLabel:p.degreeLabel,school:p.school,hasRequirements:!!p.sections?.length,hasFunding:!!p.sections?.some(s=>/fund|scholar/i.test(s.title)),deadline:p.deadlines?.find(x=>x.date>=new Date().toISOString().slice(0,10))||null});
 const stages=['Researching','Preparing documents','Application in progress','Submitted','Interview','Offer','Rejected','Withdrawn'];
 const defaultTasks=[['research','Identify target universities and graduate programmes'],['eligibility','Review academic prerequisites'],['english','Prepare language tests if required'],['transcripts','Prepare transcripts and certificates'],['sop','Draft statement of purpose'],['referees','Contact referees'],['researchfit','For PhD: review supervisor and research fit'],['funding','Review tuition and funding'],['deadlines','Verify programme deadlines'],['application','Submit on university portal']];
 function resp(v,status=200){return new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}})}
 const err=(error,status=400)=>resp({error},status);
 const requireUser=()=>!!d.user;
 const getSaved=()=>d.saved.map(id=>byId.get(id)).filter(Boolean);
 const dates=()=>getSaved().flatMap(p=>(p.deadlines||[]).map(x=>({...x,program:summary(p),days:Math.round((new Date(x.date+'T12:00:00Z')-new Date())/86400000)}))).sort((a,b)=>a.date.localeCompare(b.date));
 const uni=Object.fromEntries([...new Set(programmes.map(p=>p.university))].map(n=>[n,programmes.filter(p=>p.university===n).length]));
 const universityCountries=Object.fromEntries(programmes.map(p=>[p.university,p.country]));
 window.fetch=async function(raw,opt={}){
  const path=String(raw);
  if(!path.startsWith('/api/'))return err('The offline preview cannot access online services',404);
  const u=new URL(path,'http://local.preview');const p=u.pathname;
  const body=opt.body?JSON.parse(opt.body):{};
  const method=opt.method||'GET';
  if(p==='/api/meta')return resp({...manifest,records:programmes.length,universities:uni,universityCountries,stages,defaultTasks});
  if(p==='/api/me')return resp({user:d.user,profile:d.user?d.profile:null});
  if(p==='/api/auth/register'&&method==='POST'){
   if(!/^[^@]+@[^@]+\.[^@]+$/.test(body.email||'')||String(body.password||'').length<10)return err('Enter an email and password of at least 10 characters');
   if(d.accounts.some(x=>x.email===body.email))return err('Account already exists for this email',409);
   const user={id:d.accounts.length+1,name:String(body.name||'Student'),email:String(body.email),role:'student'};
   d.accounts.push({email:user.email,name:user.name,id:user.id});d.user=user;d.profile={name:user.name,degreeGoal:'Both',preferredCountries:['USA','Germany','Canada'],deadlineAlerts:true};save();return resp({user,profile:d.profile},201);
  }
  if(p==='/api/auth/login'&&method==='POST'){
   const x=d.accounts.find(x=>x.email===body.email);if(!x)return err('Create a demonstration account first',401);
   d.user={id:x.id,name:x.name,email:x.email,role:'student'};save();return resp({user:d.user,profile:d.profile});
  }
  if(p==='/api/auth/logout'&&method==='POST'){d.user=null;save();return resp({ok:true})}
  if(p==='/api/programmes'){
   let rows=programmes.filter(x=>!u.searchParams.get('degree')||x.degree===u.searchParams.get('degree'));
   const country=u.searchParams.get('country'),university=u.searchParams.get('university'),q=String(u.searchParams.get('q')||'').toLowerCase(),funding=u.searchParams.get('funding')==='true',matched=u.searchParams.get('matched')==='true';
   rows=rows.filter(x=>(!country||x.country===country)&&(!university||x.university===university)&&(!q||[x.name,x.university,x.school].join(' ').toLowerCase().includes(q))&&(!funding||summary(x).hasFunding)&&(!matched||GradmapMatch.matches(x,d.user?d.profile||{}:{})));
   rows.sort((a,b)=>a.university.localeCompare(b.university)||a.name.localeCompare(b.name));
   const total=rows.length,offset=Number(u.searchParams.get('offset'))||0,limit=Math.min(100,Number(u.searchParams.get('limit'))||24);
   return resp({total,offset,limit,programmes:rows.slice(offset,offset+limit).map(summary)});
  }
  if(p==='/api/faculty'){
   const interests=u.searchParams.has('interests')?String(u.searchParams.get('interests')||''):String(d.profile?.interests||'');
   const ranked=GradmapFacultyMatch.rank(faculty,interests,{
     country:u.searchParams.get('country')||'',
     university:u.searchParams.get('university')||'',
     programmeId:u.searchParams.get('programmeId')||'',
     limit:Number(u.searchParams.get('limit'))||36});
   const result=ranked.matches.map(f=>({...f,relatedProgrammes:(f.programmeIds||[]).map(id=>byId.get(id)).filter(p=>p&&p.degree==='PhD').map(p=>({id:p.id,name:p.name,university:p.university,degree:p.degree})),availability:'Not assessed'}));
   return resp({faculty:result,count:ranked.total,queryTopics:ranked.queryTopics,coverage:{namedProfiles:faculty.length,universities:[...new Set(faculty.map(f=>f.university))].sort()},researchOnly:true});
  }
  if(p.startsWith('/api/programmes/')){const x=byId.get(decodeURIComponent(p.slice('/api/programmes/'.length)));return x?resp(x):err('Programme not found',404)}
  if(!requireUser())return err('Sign in to save your work',401);
  if(p==='/api/profile'&&method==='PUT'){d.profile={...(d.profile||{}),...body};save();return resp({profile:d.profile})}
  if(p==='/api/saved'&&method==='GET')return resp({programmes:getSaved().map(summary)});
  if(p==='/api/saved'&&method==='POST'){if(!d.saved.includes(body.programId))d.saved.unshift(body.programId);save();return resp({ok:true})}
  if(p.startsWith('/api/saved/')&&method==='DELETE'){const id=decodeURIComponent(p.slice('/api/saved/'.length));d.saved=d.saved.filter(x=>x!==id);save();return resp({ok:true})}
  if(p==='/api/applications'&&method==='GET')return resp({applications:d.applications.map(x=>({...x,program:byId.has(x.program_id)?summary(byId.get(x.program_id)):null}))});
  if(p==='/api/applications'&&method==='PUT'){d.applications=d.applications.filter(x=>x.program_id!==body.programId);d.applications.unshift({program_id:body.programId,stage:body.stage||'Researching',notes:body.notes||''});save();return resp({ok:true})}
  if(p==='/api/tasks'&&method==='GET')return resp({tasks:[...defaultTasks.map(([id,label])=>({task_id:id,label,done:d.tasks[id]?.done||0})),...Object.entries(d.tasks).filter(([id])=>id.startsWith('custom-')).map(([id,x])=>({task_id:id,label:x.label,done:x.done}))]});
  if(p==='/api/tasks'&&method==='PUT'){d.tasks[body.taskId]={label:body.label,done:body.done?1:0};save();return resp({ok:true})}
  if(p.startsWith('/api/requirements/progress/')){
   const id=decodeURIComponent(p.split('/').slice(4).join('/'));
   if(method==='GET')return resp({sections:Object.entries(d.requirements[id]||{}).map(([section_title,state])=>({section_title,state}))});
   d.requirements[id]??={};d.requirements[id][body.title]=body.state;save();return resp({ok:true});
  }
  if(p==='/api/deadlines'){const arr=dates();return resp({deadlines:arr,upcoming:arr.filter(x=>x.days>=0)})}
  if(p==='/api/notifications')return resp({notifications:[]});
  if(p==='/api/notifications/read')return resp({ok:true});
  if(p==='/api/account/export')return resp({user:d.user,profile:d.profile,saved:d.saved,applications:d.applications,tasks:d.tasks,requirementProgress:d.requirements});
  return err('Unavailable in the offline preview',404);
 };
 window.__GRADMAP_OFFLINE_PREVIEW__=true;
 const hideDirectLink=()=>{ document.querySelectorAll('.live-account-link').forEach(a=>a.remove()); };
 const observer=new MutationObserver(hideDirectLink);observer.observe(document.getElementById('content'),{childList:true,subtree:true});
 const code=document.getElementById('embedded-app').textContent;
 const script=document.createElement('script');script.textContent=code;document.body.appendChild(script);
})().catch(e=>{console.error(e);document.getElementById('content').textContent='Could not open the preview. Please use an updated Chrome or Edge browser.'});
