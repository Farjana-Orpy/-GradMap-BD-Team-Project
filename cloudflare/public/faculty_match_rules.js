'use strict';
/** Research-topic alignment only. Not admissions eligibility or supervisor availability. */
(function(root, factory){ const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.GradmapFacultyMatch=api; })(typeof globalThis!=='undefined'?globalThis:this,function(){
 const normal=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/&/g,' and ').replace(/[-_/]/g,' ').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
 const concepts={
  'Machine learning':['machine learning','ml','deep learning','neural networks','neural network','representation learning','unsupervised learning','transfer learning','reinforcement learning','learning theory'],
  'Artificial intelligence':['artificial intelligence','ai','intelligent agents','ai agents','responsible ai','trustworthy ai','ai safety','agentic ai'],
  'Natural language processing':['natural language processing','nlp','large language model','large language models','llm','llms','computational linguistics','language generation','language models','language modeling','language understanding','language grounding','text summarization','machine translation'],
  'Computer vision':['computer vision','image recognition','video understanding','visual recognition','visual perception','image processing','vision language','multimodal perception'],
  'Cybersecurity':['cybersecurity','cyber security','computer security','systems security','network security','web security','platform security','software security','ai agent security','security and privacy'],
  'Privacy':['privacy','differential privacy','data privacy','digital privacy','privacy preserving','private machine learning','privacy in machine learning'],
  'Cryptography':['cryptography','cryptographic','zero knowledge proofs','secure computation','secure multi party computation','homomorphic encryption'],
  'Human-computer interaction':['hci','human computer interaction','human centered ai','human computer','social computing','interaction design','user experience'],
  'Robotics':['robotics','robot learning','robotic','embodied ai','robot manipulation','autonomous vehicles'],
  'Data science':['data science','data mining','big data','statistics','statistical learning','data analytics'],
  'Software engineering':['software engineering','software development','software design','software testing','program analysis'],
  'Algorithms':['algorithms','algorithmic','optimization','computational complexity','graph theory','mathematical optimization'],
  'Climate AI':['climate change','climate informatics','climate change ai','climate modelling','climate modeling'],
  'Computational biology':['bioinformatics','computational biology','biomedical informatics','genomics','protein engineering','systems biology'],
  'Speech processing':['speech recognition','speech processing','speech understanding','automatic speech recognition','spoken language'],
  'Computer graphics':['computer graphics','3d geometry','3d vision','graphics and visualization','visualization'],
  'Quantum computing':['quantum computing','quantum information','quantum algorithms'],
 };
 const phrases=Object.fromEntries(Object.entries(concepts).map(([k,v])=>[k,[...new Set([k,...v].map(normal))]]));
 function hasPhrase(text,phrase){const t=` ${normal(text)} `,p=` ${normal(phrase)} `;return !!phrase&&t.includes(p)}
 function queryTopics(query){const parts=String(query||'').split(/[,;\n]+/).map(x=>normal(x)).filter(x=>x.length>1),tokens=[];
  for(const part of parts){let found=false;for(const [label,alts] of Object.entries(phrases))if(alts.some(a=>hasPhrase(part,a))){if(!tokens.some(x=>x.name===label))tokens.push({name:label,part,alts});found=true;}
   if(!found)tokens.push({name:part,part,alts:[part]});}
  return tokens.slice(0,12);
 }
 function rank(faculty,query,{country='',university='',programmeId='',limit=60,requireOverlap=false}={}){
  const terms=queryTopics(query), q=normal(query), scored=[];
  for(const f of faculty){if(country&&f.country!==country)continue;
   if(university&&f.university!==university)continue;
   if(programmeId&&!f.programmeIds?.includes(programmeId))continue;
   const kws=(f.keywords||[]).map(normal),matched=[];let score=0;
   for(const term of terms){const candidates=kws.filter(kw=>term.alts.some(a=>hasPhrase(kw,a)||(kw.split(' ').length>=2&&kw.length>=a.length*0.7&&hasPhrase(a,kw))));
    if(!candidates.length)continue;
    const exact=candidates.some(kw=>hasPhrase(kw,term.part)||hasPhrase(term.part,kw));
    score+=exact?5:3;matched.push({interest:term.name,facultyKeyword:(f.keywords||[])[kws.indexOf(candidates[0])],direct:exact});
   }
   const isName=q&&hasPhrase(f.name,q);
   if(score===0&&terms.length&&!isName)continue;
   if(requireOverlap&&terms.length&&!matched.length)continue;
   if(isName)score+=1;
   const fit=matched.length>=2?'Multiple research overlaps':matched.length?'Research interest overlap':isName?'Faculty name match':'Explore this researcher';
   scored.push({...f,score,matchedTopics:matched,fitLabel:fit});
  }
  scored.sort((a,b)=>b.score-a.score||b.matchedTopics.length-a.matchedTopics.length||a.name.localeCompare(b.name));
  return {matches:scored.slice(0,Math.max(1,Math.min(Number(limit)||60,100))),total:scored.length,queryTopics:terms.map(t=>t.name)};
 }
 return {rank,queryTopics,normal};
});
