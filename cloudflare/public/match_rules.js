'use strict';
/* Conservative academic-subject fit. Research interest cannot by itself override degree background. */
(function(root, factory){
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.GradmapMatch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const norm=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[-–]/g,' ');
 const families={
  computing:/\b(?:cse|computer science|computer engineering|software engineering|information technology|computing|computer systems|data science|cybersecurity|cyber security|artificial intelligence|machine learning|human computer interaction)\b/,
  electrical:/\b(?:electrical|electronics|telecommunications?|embedded systems)\b/,
  biology:/\b(?:biology|biomedical|biochemistry|biotechnology|life sciences|genetics|bioinformatics)\b/,
  business:/\b(?:business|management|mba|finance|marketing|accounting|entrepreneurship)\b/,
  mathematics:/\b(?:mathematics|statistics|applied math|mathematical)\b/,
  physics:/\b(?:physics|astronomy|astrophysics)\b/,
  mechanical:/\b(?:mechanical|mechatronics|automotive)\b/,
  economics:/\b(?:economics|econometrics|economic policy)\b/,
  law:/\b(?:law|jurisprudence|legal studies)\b/,
  civil:/\b(?:civil engineering|construction engineering|structural engineering)\b/,
  chemistry:/\b(?:chemistry|chemical engineering|chemical sciences)\b/,
  english:/\b(?:english|linguistics|creative writing|literature)\b/,
  social:/\b(?:sociology|social work|social policy|social sciences)\b/,
 };
 const computing=/\b(?:computer science|computer engineering|software(?: engineering)?|computing|computational science|data science|data analytics|artificial intelligence|machine learning|cyber ?security|information systems|information technology|human[ -]computer interaction|computer vision|robotics|digital technologies|computer graphics|information science|computer systems|intelligent systems|information security|digital media|interaction design|computer networks)\b/i;
 const nonComputing=/\b(?:law|legal studies|intellectual property law|legal practice|jurisprudence|architecture history)\b/i;
 const clinical=/\b(?:biomedical|bioinformatics|biological|medical|medicine|clinical|health|nursing|pharmac|agricultur|plant science|genom|neuroscien|biochemistry|immunolog|epidemiolog|toxicolog|veterinar|anatomy|dentistry|life sciences)\b/i;
 const healthInterested=/\b(?:biomedical|bioinformatics|health|medical|medicine|clinical|genomics|computational biology|neuroscience|healthcare)\b/i;
 function family(field){const f=norm(field);if(!f)return '';if(/\b(?:b\.?sc|bachelor|bachelor's|bs|msc|ms|phd)\b/.test(f)&&!/[a-z]{3,}/.test(f.replace(/\b(?:b\.?sc|bachelor|bachelor's|bs|msc|ms|phd)\b/g,'')))return '';
 for(const [k,re] of Object.entries(families))if(re.test(f))return k;return '';
 }
 function matches(p,profile={}){
  const degree=profile.degreeGoal||'Both';if(degree!=='Both'&&degree!==p.degree)return false;
  if(profile.preferredCountries?.length&&!profile.preferredCountries.includes(p.country))return false;
  const f=family(profile.field||profile.currentDegree),n=norm(p.name),interest=norm(profile.interests||profile.researchInterests);
  if(!f)return false;
  if(f==='computing'){if(nonComputing.test(n))return false;if(clinical.test(n))return healthInterested.test(interest)&&/\b(?:informatics|bioinformatics|computational|machine learning|data science|artificial intelligence)\b/.test(n);return computing.test(n);}
  if(f==='electrical')return /\b(?:electrical|electronics|telecommunicat|embedded|semiconductor|signal processing|power engineering|computer engineering)\b/.test(n);
  if(f==='biology')return /\b(?:biology|bioinformatics|biomedical|biochem|genetic|life science|molecular|biotech|genomic|computational biology)\b/.test(n);
  if(f==='business')return /\b(?:business|mba|management|finance|marketing|accounting|entrepreneurship|commerce)\b/.test(n);
  if(f==='mathematics')return /\b(?:mathematics|statistics|statistical|applied math|computational math|data science)\b/.test(n);
  if(f==='physics')return /\b(?:physics|astronomy|astrophysics|quantum|physical science)\b/.test(n);
  if(f==='mechanical')return /\b(?:mechanical|mechatronics|robotic|thermodynamics|automotive|manufacturing)\b/.test(n);
  if(f==='economics')return /\b(?:economics|econometric|economic policy|development economics)\b/.test(n);
  if(f==='law')return /\b(?:law|legal|jurisprudence|llm)\b/.test(n);
  if(f==='civil')return /\b(?:civil engineering|structural|construction|transportation engineering)\b/.test(n);
  if(f==='chemistry')return /\b(?:chemistry|chemical|material science)\b/.test(n);
  if(f==='english')return /\b(?:english|linguistic|literature|creative writing)\b/.test(n);
  if(f==='social')return /\b(?:social work|sociology|social policy|social sciences)\b/.test(n);
  return false;
 }
 return {matches,family,norm};
});
