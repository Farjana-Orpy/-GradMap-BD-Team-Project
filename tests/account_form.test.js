'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
function harness(){
 const nodes={};
 function node(id){return nodes[id]||=( {id,innerHTML:'',textContent:'',hidden:false,isConnected:true,addEventListener(){},classList:{add(){},remove(){},toggle(){}},querySelector(){return {textContent:'',classList:{}}}})}
 const document={getElementById:node,addEventListener(){},querySelectorAll:()=>[],body:{classList:{toggle(){}}}};
 const meta={universityCountries:{'Stanford University':'USA'},universities:{'Stanford University':100},records:3064,withDatedMilestones:100,stages:[],defaultTasks:[]};
 const context=vm.createContext({document,window:{addEventListener(){},scrollTo(){}},location:{hash:'#account'},URL,URLSearchParams,console,setTimeout(){},clearTimeout(){},setInterval(){},fetch:async u=>({ok:true,json:async()=>u==='/api/meta'?meta:{user:null,profile:null}})});
 vm.runInContext(fs.readFileSync(path.join(ROOT,'public/app.js'),'utf8'),context);
 return {context,node};
}
function form({name='Test Student',email='a@example.com',password='strongPassword-2026'}={}){
 const vals={name:{value:name,focus(){}},email:{value:email,focus(){}},password:{value:password,focus(){}},submit:{textContent:'Create Account',disabled:false,isConnected:true}};
 return {querySelector(q){return ({'[name="name"]':vals.name,'[name="email"]':vals.email,'[name="password"]':vals.password,'button[type="submit"]':vals.submit})[q]},vals};
}
test('the account page displays validation feedback without clearing fields',async()=>{
 const {context,node}=harness();
 vm.runInContext("S.authMode='register';",context);
 let calls=0;
 context.__post=async()=>{calls++};
 vm.runInContext('post=__post',context);
 const f=form({name:'A',email:'invalid-address',password:'short'});context.__form=f;
 await vm.runInContext('submitAuthForm(__form)',context);
 assert.match(node('auth-error').textContent,/full name/i);
 assert.equal(calls,0);
 assert.equal(f.vals.name.value,'A','form inputs are unchanged');
 f.vals.name.value='Test Student';
 await vm.runInContext('submitAuthForm(__form)',context);
 assert.match(node('auth-error').textContent,/valid email/i);
 f.vals.email.value='a@example.com';
 await vm.runInContext('submitAuthForm(__form)',context);
 assert.match(node('auth-error').textContent,/at least 10/i);
 assert.equal(calls,0);
});
test('successful creation verifies user, moves to profile, and welcome says name',async()=>{
 const {context,node}=harness();
 context.__form=form();
 context.__post=async url=>{assert.equal(url,'/api/auth/register');return {user:{name:'Test Student'}}};
 context.__refresh=async()=>vm.runInContext("S.user={name:'Test Student'};S.profile={name:'Test Student'}",context);
 context.__render=async()=>{};
 context.__nav=page=>vm.runInContext('location.hash='+JSON.stringify('#'+page),context);
 context.__toast=msg=>{node('last-toast').textContent=msg};
 vm.runInContext("S.authMode='register';post=__post;refreshUser=__refresh;render=__render;nav=__nav;toast=__toast",context);
 await vm.runInContext('submitAuthForm(__form)',context);
 assert.equal(context.location.hash,'#profile');
 assert.match(node('last-toast').textContent,/Welcome, Test Student/);
 assert.equal(context.__form.vals.submit.disabled,false);
});
test('duplicate account error appears inline and retains typed email',async()=>{
 const {context,node}=harness();context.__form=form();
 context.__post=async()=>{throw new Error('An account already exists for that email')};
 vm.runInContext("S.authMode='register';post=__post",context);
 await vm.runInContext('submitAuthForm(__form)',context);
 assert.match(node('auth-error').textContent,/already has an account.*Sign In/i);
 assert.equal(context.__form.vals.email.value,'a@example.com');
 assert.equal(context.__form.vals.submit.disabled,false);
});
test('registration page shows full name, password visibility, and inline errors',()=>{
 const {context}=harness();
 const html=vm.runInContext("S.authMode='register'; accountPage()",context);
 assert.match(html,/Create Account/);
 assert.match(html,/data-action="toggle-password"/);
 assert.match(html,/id="auth-error"/);
 assert.match(html,/novalidate/);
});
test('clicking Create an Account switches the sign-in page into registration mode',async()=>{
 const {context}=harness();
 context.__render=async()=>{};
 vm.runInContext("S.authMode='login'; render=__render",context);
 const fake={dataset:{action:'auth-mode',mode:'register'}};context.__button=fake;
 await vm.runInContext('clickAction(__button,{target:__button})',context);
 const html=vm.runInContext('accountPage()',context);
 assert.match(html,/Create an account/);
 assert.match(html,/name="name"/);
 assert.match(html,/Create Account<\/button>/);
});
