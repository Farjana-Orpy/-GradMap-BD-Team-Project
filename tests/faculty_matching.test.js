'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {rank}=require('../faculty_match_rules'),faculty=require('../data/faculty_profiles.json'),programmes=require('../data/programmes.json');
const byId=new Map(programmes.map(p=>[p.id,p]));
test('76 source-backed faculty profiles have usable university links and mapped doctoral programmes',()=>{
 assert.equal(faculty.length,76);
 assert.ok(new Set(faculty.map(x=>x.university)).size>=15);
 for(const p of faculty){assert.ok(p.profileUrl.startsWith('https://'),'official HTTPS faculty source');assert.ok(p.keywords.length>=2,'research terms');assert.ok(p.programmeIds?.length,'mapped programme');for(const id of p.programmeIds){const pr=byId.get(id);assert.ok(pr,'existing programme');assert.equal(pr.degree,'PhD');assert.equal(pr.university,p.university);}}
});
test('research interests rank only relevant faculty and show the matching topic',()=>{
 const ml=rank(faculty,'Machine Learning');assert.ok(ml.total>=10);
 assert.ok(ml.matches.some(p=>p.name==='Kilian Weinberger'));
 assert.ok(ml.matches.every(p=>p.matchedTopics.length>0));
 const nlp=rank(faculty,'Natural Language Processing');assert.ok(nlp.matches.some(p=>p.name==='Siva Reddy'));
 assert.ok(!nlp.matches.some(p=>p.name==='Dan Boneh'));
 const security=rank(faculty,'Cybersecurity');assert.ok(security.matches.some(p=>p.name==='N. Asokan'));
 assert.ok(!security.matches.some(p=>p.name==='Sanja Fidler'));
 assert.equal(rank(faculty,'Quantum Computing').total,0,'do not match on the generic word algorithms');
});
test('a PhD programme filter never returns unrelated-university faculty',()=>{
 const r=rank(faculty,'Natural Language Processing',{programmeId:'UTA-B40-CS-PHD'});
 assert.ok(r.matches.length>0);
 assert.ok(r.matches.every(x=>x.university==='The University of Texas at Austin'));
 assert.ok(r.matches.every(x=>x.programmeIds.includes('UTA-B40-CS-PHD')));
 const s=rank(faculty,'Cybersecurity',{programmeId:'WAT-006'});
 assert.ok(s.matches.some(x=>x.name==='N. Asokan'));
 assert.ok(!s.matches.some(x=>x.university==='Stanford University'));
});
test('two interests are explainable, not interpreted as admission likelihood',()=>{
 const r=rank(faculty,'Machine Learning, Natural Language Processing');
 assert.ok(r.total>=6);
 const elias=r.matches.find(x=>x.name==='Elias Stengel-Eskin');assert.ok(elias);
 assert.ok(elias.matchedTopics.length>=2);
 assert.ok(!('admissionProbability' in elias));
});
