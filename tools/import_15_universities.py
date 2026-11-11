#!/usr/bin/env python3
"""Rebuild GradMap BD's 15-university initial public projection from the original ZIP sources.
Inputs are not mutated. A normalized import file can later be extended through /api/admin/import.
This is an archival projection, NOT a fresh independent university-page certification.
"""
import json,re,zipfile,hashlib,datetime,collections,os
from pathlib import Path
BASE=Path(__file__).resolve().parents[1]
UPLOAD=Path(os.environ.get('GRADMAP_ARCHIVE_DIR','/mnt/data'))
OUT=BASE/'data'
SOURCES={
 'McMaster University':('McMaster_All_Research_Batch156.zip','BATCH156_WEBSITE_PROGRAMMES_141.json'),
 'McGill University':('McGill_353_ALL_Collected_Research_Verification_and_Website_Data_2026-11-07.zip','STUDENT_WEBSITE/McGill_353_Student_Facing_Programmes.json'),
 'Simon Fraser University':('SFU_126_MENG_OFFICIAL_REQUIREMENTS_CORRECTED_2026-11-06.zip','WEBSITE/all_programmes_126_corrected.json'),
 'University of Toronto':('GradMap_BD_University_of_Toronto_COMPLETE_RESEARCH_ALL_VERIFICATION_THROUGH_v44_2026-11-06.zip','CURRENT_DATA/WEBSITE_PROFILES_213_LATEST.json'),
 'University of Waterloo':('Waterloo_GradMap_BD_COMPLETE_PORTABLE_COMPACT_2026-11-04.zip','DATA/ALL_224_ROUTES_PORTABLE.json'),
}
SECTION_ORDER=['Academic qualifications','Academic background and prerequisites','English language requirements','Required application documents','GRE / GMAT / additional tests','Application process and deadlines','Tuition and fees','Scholarships and funding','Research supervision','Interviews and selection','Programme structure','Other published admission conditions']
TITLES={
 'academic':'Academic qualifications','academic_eligibility':'Academic qualifications','academic_admission':'Academic qualifications','academic_requirements':'Academic qualifications','admission_requirements':'Academic qualifications','eligibility':'Academic qualifications',
 'background_and_selectivity':'Academic background and prerequisites','background':'Academic background and prerequisites','entry_requirements':'Academic qualifications',
 'english':'English language requirements','english_language':'English language requirements','english_requirements':'English language requirements','english_proficiency':'English language requirements','university_wide_english_test_minima':'English language requirements','university_wide_english_test_submission_and_validity':'English language requirements',
 'application_documents':'Required application documents','required_application_materials':'Required application documents','application_materials':'Required application documents','supporting_documents':'Required application documents','documents':'Required application documents','references':'Required application documents',
 'gre':'GRE / GMAT / additional tests','gre_policy':'GRE / GMAT / additional tests','gre_gmat':'GRE / GMAT / additional tests','selection':'Interviews and selection','interview':'Interviews and selection','selection_or_interview':'Interviews and selection',
 'application_and_deadlines':'Application process and deadlines','application_deadlines':'Application process and deadlines','deadlines':'Application process and deadlines','application_process':'Application process and deadlines','university_wide_application_process':'Application process and deadlines',
 'tuition_fees':'Tuition and fees','tuition_and_fees':'Tuition and fees','tuition':'Tuition and fees','fees':'Tuition and fees','application_fee':'Tuition and fees',
 'funding':'Scholarships and funding','published_funding':'Scholarships and funding','scholarships':'Scholarships and funding','financial_aid':'Scholarships and funding',
 'supervisor':'Research supervision','supervisor_policy':'Research supervision','supervisor_guidance':'Research supervision','university_confirmed_preapplication_supervisor_rule':'Research supervision',
 'programme_structure':'Programme structure','degree_structure':'Programme structure','program_structure':'Programme structure',
 'bangladesh_university_admission_guidance':'Academic qualifications','bangladesh_credential_minimum':'Academic qualifications',
 'university_wide_transcript_guidance':'Required application documents','additional_published_application_requirements':'Required application documents',
 'special_application_conditions':'Other published admission conditions','additional_program_specific_items':'Other published admission conditions','official_page_details':'Other published admission conditions'
}
SKIP_KEYS={'source','sources','source_url','source_urls','official_source','official_sources','official_program_url','department_source_urls','tuition_schedule_url','checked_on','source_checked_on','source_record','reconciliation_notes','verification','verification_status','certification_status','scope_of_certification','admissions_profile_status','completed_on','last_verified','research_flag','classification','internal_notes','internal_reconciliation','audit','evidence','source_record','published_requirements','sections'}
UNPUBLISHED_RE=re.compile(r'(?i)(not\s+(?:published|verified|stated|established|known|available)|unverified|uncertified|not\s+reported|pending\s+verification|cannot\s+verify|no\s+published\s+evidence)')

def pretty(s):
 return re.sub(r'\s+',' ',str(s).replace('_',' ').replace('  ',' ')).strip().replace(' ielts ',' IELTS ')

def informative(x):
 s=str(x).strip()
 if not s or s.lower() in {'none','null','n/a','nan','unknown','not published','not stated','not verified','not available','not required','not established','-'}:return False
 return True

def lines(x,prefix='',depth=0):
 if depth>9:return []
 if x is None or x is False or x=='' or x==[]:return []
 if isinstance(x,(str,int,float,bool)):
  if not informative(x):return []
  s=str(x).strip()
  if UNPUBLISHED_RE.search(s) and len(s)<155: return []
  return [(pretty(prefix)+': ' if prefix else '') + s]
 if isinstance(x,list):
  out=[]
  for i in x:
   if isinstance(i,dict) and 'field' in i and 'value' in i:
    out+=lines(i['value'],str(i['field']),depth+1)
   else:out+=lines(i,prefix,depth+1)
  return out
 if isinstance(x,dict):
  out=[]
  for k,v in x.items():
   if k.lower() in SKIP_KEYS or k.lower().endswith('_source') or k.lower().endswith('_url'):continue
   if isinstance(v,bool) and not v:continue
   key=pretty(k)
   if key.lower() in {'required','published','verified'}:continue
   newprefix=(prefix+' · '+key).strip(' ·') if prefix else key
   if isinstance(v,(str,int,float,bool)):
    out+=lines(v,newprefix,depth+1)
   else:out+=lines(v,newprefix,depth+1)
  return out
 return []

def normalize_secs(m):
 buckets=collections.defaultdict(list)
 for k,v in m.items():
  title=TITLES.get(k.lower(),'Other published admission conditions')
  # For categories with individual official statements, exclude empty and audit-only values but preserve admissions restrictions.
  bucket=lines(v)
  for line in bucket:
   if len(line)>15000:line=line[:15000]+'…'
   if line not in buckets[title] and not (UNPUBLISHED_RE.search(line) and len(line)<190):buckets[title].append(line)
 result=[]
 for title in SECTION_ORDER:
  if buckets[title]: result.append({'title':title,'text':'\n'.join('• '+line for line in buckets[title])})
 return result

def sources_of(record,*extras):
 out=[]
 def add(s):
  if isinstance(s,str) and re.match(r'^https?://',s) and s not in out:out.append(s)
 for x in extras:
  if isinstance(x,list):
   for s in x:add(s)
  else:add(x)
 # recursively walk for cited program/department URLs, skip textual URLs embedded in requirement paragraphs
 def visit(o,level=0):
  if level>5:return
  if isinstance(o,dict):
   for k,v in o.items():
    if ('source' in k.lower() or k.lower().endswith('_url')) and isinstance(v,str): add(v)
    elif ('source' in k.lower() or k.lower().endswith('_urls')) and isinstance(v,list):
     for s in v:add(s)
    elif isinstance(v,dict):visit(v,level+1)
  elif isinstance(o,list):
   for v in o[:25]:
    if isinstance(v,dict):visit(v,level+1)
 visit(record)
 return out[:90]

def dates(x):
 found=[]
 def extract(s,label):
  s=str(s);vals=[]
  vals+=re.findall(r'\b(?:20\d{2})-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])\b',s)
  for m in re.finditer(r'\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(20\d{2})\b',s,re.I):
   try: vals.append(datetime.datetime.strptime(m.group(),'%B %d, %Y').date().isoformat())
   except ValueError:pass
  return [(d,label) for d in vals]
 def walk(o,key='',level=0):
  if level>6:return
  if isinstance(o,dict):
   for k,v in o.items():
    lk=k.lower();pat=('close','closes','deadline','cutoff','due','applications_close','application_window','submission_deadline')
    if any(t in lk for t in pat):
     if isinstance(v,(str,int,float)): found.extend(extract(v,pretty(k)))
     else:walk(v,k,level+1)
    elif isinstance(v,(list,dict)) and lk in {'cycles','fall','spring','summer','winter','application_and_deadlines','application_deadlines','deadlines','application_process'}:walk(v,k,level+1)
  elif isinstance(o,list):
   for z in o:walk(z,key,level+1)
 walk(x)
 out=[];seen=set()
 for d,label in found:
  if (d,label) not in seen:
   out.append({'date':d,'label':label.title() if label else 'Application deadline'});seen.add((d,label))
 return sorted(out,key=lambda v:v['date'])

def degree(x):
 s=str(x).lower()
 return 'PhD' if any(z in s for z in ['phd','ph.d','doctoral','doctor of']) else "Master's"

def profile_of(org,r):
 if org=='McMaster University':
  keys={'id':r['id'],'name':r['name'],'school':r.get('field',''),'degree':r.get('degree',''), 'fields':r['published_requirements'],'sources':sources_of(r,r.get('official_sources',[]))}
 if org=='McGill University':
  keys={'id':r['id'],'name':r['program'],'school':r.get('academic_unit',''),'degree':r.get('degree_level',''), 'fields':r['published_requirements'],'sources':sources_of(r,r.get('official_sources',[]),r.get('official_program_url',''))}
 if org=='Simon Fraser University':
  field_keys=['academic_admission','background_and_selectivity','required_application_materials','english_requirements','gre_policy','supervisor_policy','application_fee','tuition','published_funding','application_deadlines','bangladesh_university_admission_guidance','university_wide_application_process','university_wide_english_test_minima','bangladesh_credential_minimum','university_wide_transcript_guidance','university_confirmed_preapplication_supervisor_rule','additional_published_application_requirements','university_wide_english_test_submission_and_validity','interview','selection_or_interview','programme_structure']
  keys={'id':r['id'],'name':r['programme']+' — '+r.get('degree',''),'school':r.get('department',''),'degree':r.get('degree',''), 'fields':{k:r[k] for k in field_keys if k in r},'sources':sources_of(r,r.get('official_sources',[]))}
 if org=='University of Toronto':
  keys={'id':r['id'],'name':r['programme']+' — '+r.get('degree',''),'school':r.get('department',''), 'degree':r.get('degree',''),'fields':r['sections'],'sources':sources_of(r,r.get('official_sources',[]))}
 if org=='University of Waterloo':
  s=r['source_record']
  field_keys=['academic_requirements','english_proficiency','application_materials','references','application_deadlines','admit_terms','supervisor_guidance','selection_or_interview','special_application_conditions','programme_structure','tuition','funding','gre_policy','application_process']
  fields={k:s[k] for k in field_keys if k in s}
  # Include official detailed programme-specific admissions entries without repeating admin research notes
  od=s.get('official_page_details',{})
  if isinstance(od,dict):
   for k in ['academic_requirements','required_documents','application_documents','english_language_requirements','funding','tuition','supervisor_requirements','admission_requirements','application_deadlines','interview','research_proposal','portfolio','writing_sample']:
    if k in od and k not in fields:fields[k]=od[k]
  keys={'id':r.get('gradmap_id') or s['id'],'name':r['name'],'school':s.get('home_unit') or s.get('faculty') or '','degree':s.get('level',''),'fields':fields,'sources':sources_of(s,r.get('official_source_urls',[]),s.get('official_program_url',''))}
 f=keys['fields'];s=keys['sources'];secs=normalize_secs(f)
 if not secs and org=='University of Waterloo':
  secs=[{'title':'Other published admission conditions','text':'Programme restrictions and eligibility details are provided by the linked university sources.'}]
 return {'id':keys['id'],'name':keys['name'],'university':org,'country':'Canada','degree':degree(keys['degree']),'degreeLabel':str(keys['degree']),'school':str(keys['school'] or ''),'sections':secs,'sources':s,'deadlines':dates(f),'reviewed':'2026-11-07' if org in ('McGill University','McMaster University') else '2026-11-06','dataOrigin':org+' preserved research archive', 'admissionNote':''}

def main():
 existing=OUT/'programmes.json'
 rows=json.loads(existing.read_text())
 rows=[r for r in rows if r.get('country')!='Canada']
 report={}
 for org,(zipname,member) in SOURCES.items():
  z=zipfile.ZipFile(UPLOAD/zipname)
  raw=z.read(member)
  records=json.loads(raw)
  if isinstance(records,dict):records=records['profiles']
  new=[profile_of(org,r) for r in records]
  rows.extend(new)
  report[org]={'archive':zipname,'member':member,'count':len(new),'input_sha256':hashlib.sha256(raw).hexdigest(),'withRequirements':sum(bool(x['sections']) for x in new),'withOfficialLinks':sum(bool(x['sources']) for x in new),'withDatedMilestones':sum(bool(x['deadlines']) for x in new)}
 # original existing records may have research-only fields; remove metadata that is not student relevant
 for r in rows:
  for k in ['researchFlag','researchFlagLabel','auditNotes','dataCompleteness','internalVerification','researchHistory']:
   r.pop(k,None)
  # each displayed section must be substantive; never promote empty research flags to public UI
  r['sections']=[s for s in r.get('sections',[]) if s.get('text','').strip()]
  r['sources']=[u for u in r.get('sources',[]) if isinstance(u,str) and u.startswith('http')]
  r['deadlines']=[d for d in r.get('deadlines',[]) if re.match(r'^20\d{2}-\d\d-\d\d$',d.get('date',''))]
 ids=[r['id'] for r in rows]
 assert len(ids)==len(set(ids)),[x for x,v in collections.Counter(ids).items() if v>1][:10]
 counts=dict(collections.Counter(r['university'] for r in rows))
 assert len(counts)==15,len(counts)
 assert len(rows)==3064,len(rows)
 for n in counts:print(n,counts[n])
 report.update({'totals':{'records':len(rows),'universities':len(counts),'withRequirements':sum(bool(x['sections']) for x in rows),'withOfficialLinks':sum(bool(x['sources']) for x in rows),'withDatedMilestones':sum(bool(x['deadlines']) for x in rows)},'countries':dict(collections.Counter(r['country'] for r in rows))})
 existing.write_text(json.dumps(rows,ensure_ascii=False,indent=1))
 (OUT/'import_report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 (OUT/'manifest.json').write_text(json.dumps({'snapshot':'2026-11-07','records':len(rows),'universities':counts,'levels':dict(collections.Counter(r['degree'] for r in rows)),'withRequirements':sum(bool(x['sections']) for x in rows),'withOfficialLinks':sum(bool(x['sources']) for x in rows),'withDatedMilestones':sum(bool(x['deadlines']) for x in rows),'archiveInputs':report,'researchLimit':'This site reproduces the supplied saved official-source research. Source content can change and some conflicts remain; original archives preserve supporting evidence.'},ensure_ascii=False,indent=2))
 print('TOTAL',len(rows),'deadlines',sum(bool(r['deadlines']) for r in rows),'with sections',sum(bool(r['sections']) for r in rows),'with sources',sum(bool(r['sources']) for r in rows))

if __name__=='__main__':main()
