'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const nodes={};
function node(id){if(!nodes[id])nodes[id]={id,innerHTML:'',textContent:'',hidden:false,addEventListener(){},classList:{add(){},remove(){},toggle(){}},querySelector:()=>({textContent:'',classList:{}})};return nodes[id]}
const doc={getElementById:node,addEventListener(){},querySelectorAll:()=>[],body:{classList:{toggle(){}}}};
const meta={universityCountries:{'Stanford University':'USA'},universities:{'Stanford University':100},records:3064,withDatedMilestones:100,stages:['Researching'],defaultTasks:[]};
const c=vm.createContext({document:doc,window:{addEventListener(){},scrollTo(){}},location:{hash:'#account'},URL,URLSearchParams,console,setTimeout(){},clearTimeout(){},setInterval(){},navigator:{},fetch:async(url)=>({ok:true,json:async()=>url==='/api/meta'?meta:{user:null,profile:null}})});
vm.runInContext(fs.readFileSync(path.join(ROOT,'public/app.js'),'utf8'),c);
(async()=>{
 await new Promise(r=>setImmediate(r));
 const login=vm.runInContext('accountPage()',c);
 assert.match(login,/Plan your next academic/);
 assert.match(login,/Sign in to continue/);
 assert.match(login,/data-action="toggle-password"/);
 assert.match(login,/Supervisor Match/);
 const reg=vm.runInContext("S.authMode='register'; accountPage()",c);
 assert.match(reg,/Full name/);assert.match(reg,/Create Account/);
 const profile=vm.runInContext("S.user={name:'Student',email:'a@x.com'};S.profile={name:'Student',field:'BSc in Computer Science & Engineering'};S.meta={universityCountries:{'Stanford University':'USA'}}; profile()",c);
 assert.match(profile,/Current degree \/ field of study/);
 assert.match(profile,/Machine Learning/);
 assert.doesNotMatch(profile,/Export my data/);
 assert.match(vm.runInContext('settings()',c),/Export my data/);
 const sample={id:'X',name:'Computer Science PhD',degree:'PhD',university:'Stanford University',sections:[{title:'Doctoral supervision',text:'Official supervision required.'}],sources:['https://stanford.edu/xyz']};
 c.fetch=async()=>({ok:true,json:async()=>({faculty:[{name:'Test Faculty',keywords:['machine learning'],appointments:['Professor of Computer Science'],profileUrl:'https://profiles.stanford.edu/example',relevance:1}],count:1})});
 vm.runInContext("api=async (url)=>String(url).startsWith('/api/faculty')?{faculty:[{name:'Test Faculty',university:'Stanford University',keywords:['machine learning'],appointments:['Professor of Computer Science'],profileUrl:'https://profiles.stanford.edu/example',matchedTopics:[{interest:'Machine learning',facultyKeyword:'machine learning'}],relatedProgrammes:[]}],count:1,coverage:{namedProfiles:76}}:{programmes:[]}",c);
 const sup=await vm.runInContext('supervisors()',c);
 assert.match(sup,/Find potential PhD research supervisors/);assert.match(sup,/Test Faculty/);assert.match(sup,/View official faculty profile/);
 const rules=require(path.join(ROOT,'match_rules.js'));
 const prof={field:'BSc in Computer Science & Engineering',degreeGoal:'PhD',preferredCountries:['USA'],interests:'Machine Learning'};
 assert.equal(rules.matches({name:'Biomedical Informatics PhD',degree:'PhD',country:'USA'},prof),false);
 assert.equal(rules.matches({name:'Computer Science PhD',degree:'PhD',country:'USA'},prof),true);
 assert.equal(rules.matches({name:'Biomedical Informatics PhD',degree:'PhD',country:'USA'},{...prof,interests:'Biomedical AI'}),true); // explicit interdisciplinary interest unlocks it
 console.log('PASS: sign-in UI, visibility control, profile interests, account settings, supervisor cards, strict subject matching');
})().catch(e=>{console.error(e);process.exitCode=1});
