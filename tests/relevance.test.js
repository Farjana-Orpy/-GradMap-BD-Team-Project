'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {matches}=require('../match_rules');
const data=require('../data/programmes.json');
const profile={field:'BSc in Computer Science & Engineering',degreeGoal:'Both',preferredCountries:['Germany','USA','Canada'],interests:'Machine Learning'};
test('CSE programme matching excludes biomedicine, agriculture and law by default',()=>{
 const selected=data.filter(p=>matches(p,profile));
 assert.ok(selected.length>50,'Computing matches remain available');
 assert.ok(selected.some(x=>/computer science|software/i.test(x.name)));
 assert.ok(!selected.some(x=>/biomedical informatics|agriculture|information technology law/i.test(x.name)));
 assert.equal(matches({name:'Biomedical Informatics PhD',country:'USA',degree:'PhD'},profile),false);
 assert.equal(matches({name:'Biomedical Informatics PhD',country:'USA',degree:'PhD'},{...profile,interests:'Biomedical AI'}),true);
 assert.equal(matches({name:'Computer Science PhD',country:'USA',degree:'PhD'},profile),true);
});
