#!/usr/bin/env python3
"""Build exact-source GradMap BD website records from uploaded portable research archives.
Raw archives are NOT modified. This is a reproducible, intentionally conservative presentation projection.
"""
import json, zipfile, os, re, hashlib, collections, datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SRC=Path(os.environ.get('GRADMAP_ARCHIVES_DIR') or (ROOT/'research-archives' if (ROOT/'research-archives').is_dir() else '/mnt/data'))
SOURCES={
 'germany':('GradMap_BD_GERMANY_5_UNIVERSITIES_ALL_COLLECTED_DATA_FULL_HISTORY_2026-10-31.zip','01_LATEST_V8/GradMap_Germany_2026-10-31_v8_624_APPLICANT_REQUIREMENTS_WITH_OFFICIAL_GAP_PATCHES.json'),
 'columbia':('Columbia_Research(1).zip','MASTER_DATABASE_ALL_539_RECORDS.json'),
 'stanford':('GradMap_Stanford_ALL_RESEARCH_PORTABLE_2026-10-30.zip','01_CURRENT/GradMap_Stanford_2027_Working_v3.5_2026-10-30.json'),
 'harvard':('Harvard_GradMap_BD_ALL_Official_Requirements_Portable_2026-10-30.zip','Harvard_GradMap_BD_Portable_Requirements_2026-10-30/data/harvard_all_172_programme_requirements.json'),
 'uta':('GradMap_UT_Austin_ALL_Research_Portable_Through_Batch73_2026-10-30.zip','UT_AUSTIN_MASTER_DATABASE_LATEST_302.json'),
 'cornell':('Cornell_GradMap_COMPLETE_ALL_DATA_ALL_VERIFICATIONS_PORTABLE_2026-10-31.zip','01_OPEN_FIRST/ALL_214_COMPLETE_RECORDS_WITH_EARLIER_RESEARCH_AUDITS_AND_CORRECTIONS.json')
}

def load(key):
 f,p=SOURCES[key]
 with zipfile.ZipFile(SRC/f) as z: return json.loads(z.read(p))

def text(v,depth=0):
 if v is None or v is False:return ''
 if v is True:return 'Required'
 if isinstance(v,str):return v.strip()
 if isinstance(v,(int,float)):return str(v)
 if depth>6:return ''
 if isinstance(v,list):return '\n'.join(x for x in (text(a,depth+1) for a in v) if x)
 if isinstance(v,dict):
  # Keep details readable, never render internal verification metadata as student content.
  skip={'general_rule_ref','source','url','verified_date','reviewed_on','source_key','source_section','deadline_notification_ready','exact_2027_cycle_calendar_date','relative_to_export_date'}
  parts=[]
  for k,a in v.items():
   if k.startswith('_') or k in skip:continue
   av=text(a,depth+1)
   if not av:continue
   label=k.replace('_',' ').strip().capitalize()
   parts.append(f'{label}: {av}' if len(v)>1 else av)
  return '\n'.join(parts)
 return ''

def clean(s):
 s=text(s);s=re.sub(r'\s+\n','\n',s);s=re.sub(r'\n{3,}','\n\n',s);return s.strip()

def skip_section(value):
 s=clean(value).lower().strip(' .:')
 if not s or s in ['n/a','none','null','not applicable','not published','not specified','unknown','-','tbc','not verified','not yet verified','not required','not stated','no','no information available']:return True
 if re.match(r'^(not published|not stated|no (separate |specific |universal |additional )?(requirement|information|details?) (was|were|is|are)? ?(published|stated|disclosed)?|not available from|not verified against)',s):return True
 if 'not published in' in s and len(s)<155:return True
 return False

def normlinks(*groups):
 urls=[]
 def traverse(a):
  if isinstance(a,str):
   for url in re.findall(r'https?://[^\s<>";|]+',a):
    url=url.rstrip('.,)\\]')
    if len(url)<400 and url not in urls:urls.append(url)
  elif isinstance(a,(list,tuple)): 
   for v in a:traverse(v)
  elif isinstance(a,dict):
   for v in a.values():traverse(v)
 for g in groups:traverse(g)
 return urls[:75]

def datefrom(s):
 if not s:return None
 s=str(s)
 x=re.search(r'(?<!\d)(20(?:26|27|28|29|30))-([01]\d)-([0-3]\d)(?!\d)',s)
 if x:
  try:return datetime.date.fromisoformat(x.group(0)).isoformat()
  except:pass
 month='January February March April May June July August September October November December'.split();m='|'.join(month)+r'|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec'
 r=re.search(r'\b('+m+r')\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(20(?:26|27|28|29|30))\b',s,re.I)
 if r:
  try:
   mo=next(i+1 for i,n in enumerate(month) if n.lower().startswith(r.group(1).lower()[:3])); return datetime.date(int(r.group(3)),mo,int(r.group(2))).isoformat()
  except:pass
 return None

def level(d,n=''):
 s=(str(d)+' '+str(n)).lower()
 if any(a in s for a in ('phd','ph.d','doctor','doctoral','graduate school','research training group','promotion')):return 'PhD'
 return "Master's"

def new(pid,name,uni,degree,country='USA',school='',status='',reviewed=''):
 return dict(id=str(pid),name=clean(name),university=uni,country=country,degree=level(degree,name),degreeLabel=clean(degree),school=clean(school),sections=[],sources=[],deadlines=[],admissionNote=clean(status),reviewed=clean(reviewed),dataOrigin='',search='',researchFlag='')

def add(r,title,value):
 s=clean(value)
 if skip_section(s):return
 # remove standalone non-published filler in an otherwise useful group
 parts=[p.strip() for p in s.split('\n') if not skip_section(p.strip())]
 s='\n'.join(parts)
 if not s:return
 for a in r['sections']:
  if a['title'].casefold()==title.casefold():
   if s not in a['text']:a['text']+='\n'+s
   return
 r['sections'].append({'title':title,'text':s})

def adddeadline(r, value,label='Application deadline',confirmed=True):
 if not confirmed:return
 if isinstance(value,dict):
  if 'date' in value:value=value['date']
  elif 'exact_2027_cycle_calendar_date' in value:value=value['exact_2027_cycle_calendar_date']
 d=datefrom(value)
 if d and not any(x['date']==d and x['label']==label for x in r['deadlines']):r['deadlines'].append({'date':d,'label':label})

def compute_search(r):r['search']=' '.join([r['name'],r['school'],r['university'],r['degreeLabel']]).lower();return r

out=[]
# Germany: canonical applicant-facing routes (not raw 752 historical records)
o=load('germany');
for x in o['profiles']:
 r=new(x['id'],x['name'],x['university'],x.get('category') or x.get('degree'),'Germany',reviewed='2026-10-31')
 r['degreeLabel']=x.get('degree') or x.get('category')
 for s in x.get('requirements_sections',[]):add(r,s.get('name','Admissions'),s.get('text',''))
 r['sources']=normlinks(x.get('official_sources'))
 for s in x.get('requirements_sections',[]):
  if 'deadline' in s.get('name','').lower():adddeadline(r,s.get('text'))
 r['dataOrigin']='Germany v8 canonical applicant requirements';r['researchFlag']='Prior project certification; current full source recheck not established'
 out.append(compute_search(r))
# Columbia
o=load('columbia')
for x in o['records']:
 r=new(x['record_id'],x['programme'],x.get('university','Columbia University'),x.get('degree'),school=x.get('school'),reviewed=(x.get('research_metadata') or {}).get('verified_date',''))
 for a in x.get('requirements_sections',[]):
  title=a.get('heading') or a.get('name') or 'Admissions'
  vals=[]
  for v in a.get('items',[]):
   t=text(v.get('detail'))
   if skip_section(t):continue
   vals.append(v.get('label','')+': '+t if v.get('label') else t)
  if a.get('text'):vals.append(a['text'])
  add(r,title,'\n'.join(vals))
 r['sources']=normlinks(x.get('official_programme_url'),x.get('official_sources'))
 for d in x.get('published_deadline_milestones',x.get('published_application_deadlines',[])):
  kind=d.get('label') or d.get('type') or 'Application deadline'
  adddeadline(r,d.get('date'),kind)
 if x.get('student_visibility',{}).get('exclude_from_confirmed_open_list'):r['admissionNote']='Admissions availability must be checked on the official source.'
 r['dataOrigin']='Columbia saved 539-route database';r['researchFlag']='Exhaustive full requirements certification not established'
 out.append(compute_search(r))
# Stanford
o=load('stanford')
for x in o['programs']:
 r=new(x['gradmap_record_id'],x.get('program_name'),x.get('university','Stanford University'),x.get('degree_category'),school=x.get('school'),reviewed=x.get('verified_date'))
 fields=[('Academic eligibility', ['eligibility_program_specific','academic_eligibility','eligibility','degree_prerequisites']),('Application documents',['application_materials_program_specific','application_documents']),('English proficiency',['english_proficiency','english_language_requirement','english_language']),('Standardized tests',['gre_requirement','gre_gmat_requirement','standardized_tests']),('Funding & scholarships',['funding','financial_support','scholarships']),('Tuition & application costs',['tuition_2026_27','tuition_2026_27_usd','application_fee_current_usd']),('Supervisor & research fit',['research_supervisor_matching','pre_application_faculty_contact_guidance']),('Programme admissions',['additional_admissions_notes_2027','interview_requirement','application_process']),('Application schedule',['application_deadline','admit_term'])]
 for t,keys in fields:
  for k in keys:
   if k in x:add(r,t, x[k] if not isinstance(x[k],(int,float)) else f'{k.replace("_"," ")}: {x[k]}')
 r['sources']=normlinks(x.get('official_source_url'),x.get('source_evidence'),x.get('official_sources'))
 adddeadline(r,x.get('application_deadline'),confirmed=str(x.get('deadline_resolution','')).lower() not in ('unresolved','historical','unknown'))
 r['dataOrigin']='Stanford v3.5 2027 working archive';r['researchFlag']='University-wide complete degree census not established'
 out.append(compute_search(r))
# Harvard
o=load('harvard')
map_h={
 'application_cycle':'Intake & deadlines','application_deadline_local':'Intake & deadlines','application_deadline_timezone':'Intake & deadlines','application_rounds':'Intake & deadlines',
 'international_degree_eligibility':'Academic qualifications','academic_preparation':'Academic qualifications','transcripts':'Application documents','recommendations':'Application documents','statement_of_purpose':'Application documents','personal_statement':'Application documents','cv_resume':'Application documents','portfolio':'Application documents','writing_sample':'Application documents','research_proposal':'Application documents','work_experience':'Academic qualifications',
 'english_proficiency':'English proficiency','english_score_validity':'English proficiency','gre_general':'Standardized tests','gre_subject':'Standardized tests','interview':'Interviews & selection','faculty_contact':'Supervisor & research fit','scholarship_funding':'Funding & scholarships','separate_scholarship_deadline':'Funding & scholarships','tuition_2026_27_usd':'Tuition & fees','tuition_year':'Tuition & fees','currency':'Tuition & fees','application_fee_usd':'Tuition & fees','fee_waiver':'Tuition & fees','application_method':'Application process','study_mode':'Programme structure','programme_length':'Programme structure','programme_type':'Programme structure','notes':'Programme information'
}
for x in o['programmes']:
 r=new(x['id'],x['program'],x['university'],x.get('level') or x.get('degree'),school=x.get('school'),reviewed=x.get('reviewed_on'))
 for k,v in x.get('official_requirements',{}).items():
  if k in ('application_deadline_local','application_deadline_timezone','currency','tuition_year','notes','degree'):
   if k in ('application_deadline_timezone','tuition_year'): add(r,map_h.get(k,'Programme information'),f'{k.replace("_"," ")}: {text(v)}')
   continue
  if k=='application_fee_usd':v='$'+str(v)+' USD application fee'
  elif k=='tuition_2026_27_usd':v='2026–27 published tuition: '+text(v)
  else:v=k.replace('_',' ').capitalize()+': '+text(v)
  add(r,map_h.get(k,'Programme information'),v)
 r['sources']=normlinks(x.get('official_source_urls'))
 adddeadline(r,(x.get('official_requirements') or {}).get('application_deadline_local'))
 adddeadline(r,(x.get('official_requirements') or {}).get('separate_scholarship_deadline'),'Scholarship deadline')
 r['dataOrigin']='Harvard 172 dossier portable requirements';r['researchFlag']='Saved research; one source-policy dispute in archive'
 out.append(compute_search(r))
# UT Austin
o=load('uta')
uta_map={'academic_prerequisites':'Academic qualifications','english_and_university_admission_rules':'Academic & English requirements','standardized_tests':'Standardized tests','programme_application_documents':'Application documents','portfolio_or_studio_materials':'Portfolio & other materials','application_deadline':'Application schedule','programme_other_published_rules':'Programme-specific requirements','other_student_facing_notes':'Additional programme information'}
for x in o['certified_records']:
 r=new(x.get('existing_route_id'),x.get('programme_name') or x.get('current_official_name') or x.get('name') or x.get('programme') or x.get('prior_archive_name'), 'The University of Texas at Austin',x.get('level') or x.get('degree') or x.get('degree_level'),school=x.get('school'),reviewed=x.get('source_reviewed_on') or x.get('research_reviewed_on'))
 for k,t in uta_map.items():
  if k in x:
   value=x[k]
   if k=='application_deadline' and isinstance(value,dict):
    value='\n'.join([f'{a.replace("_"," ")}: {text(v)}' for a,v in value.items() if a in ('annual_month_day','published_time_local','application_cycle','published_deadline','exact_2027_cycle_calendar_date') and v])
   add(r,t,value)
 # Alternate research batches use different field names: do not drop their official facts.
 for k,title in {
  'degree_eligibility':'Academic qualifications','academic_preparation':'Academic qualifications',
  'minimum_gpa':'Academic qualifications','university_common_requirements':'Academic qualifications',
  'academic_eligibility':'Academic qualifications','eligibility':'Academic qualifications','english_language':'English proficiency',
  'english_eligibility':'English proficiency','english_programme_preferred_not_university_minimum':'English proficiency',
  'admission_deadlines':'Application schedule','application_deadlines':'Application schedule','deadlines':'Application schedule',
  'admissions_cycle':'Application schedule','programme_admissions_status':'Admissions availability',
  'admissions_status':'Admissions availability','admission_status':'Admissions availability',
  'application_documents':'Application documents','documents':'Application documents',
  'admissions_requirements':'Application documents','programme_published_requirements':'Programme-specific requirements',
  'university_published_rules':'University admissions rules','academic_and_admissions_rules':'Academic qualifications',
  'programme_specific_rules':'Programme-specific requirements','portfolio':'Portfolio',
  'standardized_test_waiver':'Standardized tests','examinations':'Standardized tests','GRE':'Standardized tests',
  'application_fee':'Application fee','application_fees_usd':'Application fee','application_fees':'Application fee',
  'application_process':'Application process','application_steps':'Application process','application_route':'Application process',
  'application_procedure_and_fees':'Application process & fees','tuition':'Tuition & costs','costs':'Tuition & costs',
  'cost_and_tuition':'Tuition & costs','costs_and_funding':'Tuition & funding','tuition_and_funding':'Tuition & funding',
  'funding':'Funding & scholarships','funding_programme_specific':'Funding & scholarships',
  'funding_and_scholarships':'Funding & scholarships','interview':'Interviews & selection',
  'research_and_supervision':'Supervisor & research fit','international_visas':'International applicants',
  'programme_format':'Programme structure','degree_requirements':'Programme structure',
  'other_published_terms':'Additional requirements','programme_admissions_restriction':'Admissions availability',
  'current_admissions_availability':'Admissions availability',
 }.items():
  if k in x and k not in uta_map:add(r,title,x[k])
 add(r,'Funding & tuition',x.get('funding_and_scholarships') or x.get('tuition_and_funding'))
 r['sources']=normlinks(x.get('official_programme_admissions_url'),x.get('official_source_urls'),x.get('sources'),x.get('official_source_links'),x.get('university_source_links'),x.get('official_programme_page'),x.get('official_application_page'),x.get('official_tuition_and_funding_page'),x.get('official_sources'))
 d=x.get('application_deadline',{})
 if isinstance(d,dict):adddeadline(r,d.get('exact_2027_cycle_calendar_date'),confirmed=d.get('deadline_notification_ready') is not False)
 elif d:adddeadline(r,d)
 r['dataOrigin']='UT Austin batch 73 latest 302 research routes';r['researchFlag']='202/208 previous provisional detail checkpoint; not all 302 routes fully certified'
 out.append(compute_search(r))
# Cornell multi-layer official evidence
co=load('cornell')
cornell_names={'academic_eligibility_and_prerequisites':'Academic qualifications','application_deadlines_and_intakes':'Intake & deadlines','required_documents':'Application documents','standardized_testing':'Standardized tests','english_language':'English proficiency','application_fee_and_portal':'Application fees & process','tuition_and_financial_support':'Tuition, funding & scholarships','interviews_supervision_application_process':'Selection & supervision'}
more_keys={'academic_eligibility_and_prerequisites':'Academic qualifications','required_application_materials':'Application documents','GRE_GMAT_or_other_test':'Standardized tests','english_proficiency':'English proficiency','research_supervisor_or_faculty_alignment':'Supervisor & research fit','application_fee_and_portal':'Application fees & process','academic_records':'Transcripts & academic records','tuition':'Tuition & fees','financial_support_and_scholarships':'Funding & scholarships','intake_deadline':'Intake & deadlines'}
for x in co['records']:
 r=new(x['record_id'],x['programme'], 'Cornell University',x.get('degree_as_saved'),reviewed='2026-10-31')
 latest=x.get('one_pass_reconciliation_and_latest_official_evidence_UNMODIFIED') or {}
 evidence=latest.get('field_evidence_saved_by_previous_audits') or {}
 for k,entries in evidence.items():
  if isinstance(entries,list):
   values=[e.get('saved_value','') if isinstance(e,dict) else e for e in entries]
   add(r,cornell_names.get(k,k.replace('_',' ').title()),'\n'.join(clean(a) for a in values if a))
  else:add(r,cornell_names.get(k,k.replace('_',' ').title()),entries)
 orig=x.get('original_earlier_saved_programme_research_record_UNMODIFIED') or {}
 for l in (orig.get('original_research_layers') or []):
  a=l.get('record') or {}
  for k,t in more_keys.items():
   if k in a and k not in ('tuition','application_fee_and_portal','academic_records'):
    val=a[k];val=val.get('label',text(val)) if k=='intake_deadline' and isinstance(val,dict) else val
    add(r,t,val)
  if a.get('school'):r['school']=r['school'] or text(a['school'])
  if a.get('intake_deadline'):
   v=a['intake_deadline'];adddeadline(r,v.get('label') if isinstance(v,dict) else v)
 audit=x.get('original_detailed_official_admissions_audit_UNMODIFIED') or {}
 aa=audit.get('audit') or {}
 if aa.get('admissions_requirements') and not r['sections']:
  for k,v in aa['admissions_requirements'].items():add(r,k.replace('_',' ').title(),v)
 if len(r['sections'])<3:
  for k,v in (latest.get('current_official_source_detail') or {}).items():add(r,k.replace('_',' ').title(),v)
 r['sources']=normlinks(x.get('saved_official_source_urls'),latest.get('official_source_urls'))
 for k in ['application_deadlines_and_intakes']:
  for e in evidence.get(k,[]):adddeadline(r,e.get('saved_value') if isinstance(e,dict) else e)
 r['dataOrigin']='Cornell 214 saved routes and reconciliation';r['researchFlag']='Exhaustive source-page certification not established'
 out.append(compute_search(r))
# Dedupe exact identifiers, without silently discarding records
ids=collections.Counter(r['id'] for r in out)
assert max(ids.values())==1,[(k,v) for k,v in ids.items() if v>1][:10]
assert len(out)==2007, len(out)
for r in out:
 r['sections']=[s for s in r['sections'] if s['text'].strip()]
 r['deadlines'].sort(key=lambda d:d['date'])
 r['sources']=list(dict.fromkeys(r['sources']))
 r.pop('search',None)
 assert r['name'] and r['university'],(r['id'],r['name'],r['university'])
meta={'snapshot':'2026-10-31','records':len(out),'universities':dict(collections.Counter(x['university'] for x in out)),'levels':dict(collections.Counter(x['degree'] for x in out)),'withRequirements':sum(bool(x['sections']) for x in out),'withOfficialLinks':sum(bool(x['sources']) for x in out),'withDatedMilestones':sum(bool(x['deadlines']) for x in out),'archiveInputs':{k:{'archive':f,'member':p,'sha256':hashlib.sha256((SRC/f).read_bytes()).hexdigest()} for k,(f,p) in SOURCES.items()},'researchLimit':'This archive is a projection of saved studies, not an independently exhaustive re-verification of all currently offered degrees or application cycles.'}
(ROOT/'data/programmes.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
(ROOT/'data/manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in meta.items() if k not in ['archiveInputs']},ensure_ascii=False,indent=2))
for univ in sorted(meta['universities']):
 arr=[r for r in out if r['university']==univ];print(univ,len(arr),'detail',sum(bool(r['sections']) for r in arr),'urls',sum(bool(r['sources']) for r in arr),'deadlines',sum(bool(r['deadlines']) for r in arr),'avgsections',round(sum(len(r['sections']) for r in arr)/len(arr),1))
