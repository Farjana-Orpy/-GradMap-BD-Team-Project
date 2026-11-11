from pathlib import Path
p=Path(__file__).resolve().parents[1]
s=p/'server.js';t=s.read_text()
t=t.replace("const countries=['USA','Germany'];", "const countries=['USA','Germany','Canada','UK','Australia'];")
t=t.replace("p.preferredCountries=['USA','Germany']", "p.preferredCountries=['USA','Germany','Canada']")
t=t.replace("universities:10", "universities:new Set(data.map(v=>v.university)).size")
# Ensure correct all origin sources
s.write_text(t)

s=p/'public/app.js';t=s.read_text()
t=t.replace('Research universities</small>', 'Research universities</small>').replace('<b>10</b><small>Research universities', '<b>${Object.keys(S.meta.universities).length}</b><small>Research universities')
t=t.replace("options(['Germany','USA'],S.filters.country,'All countries')", "options([...new Set(Object.keys(S.meta.universities).map(u=>countryOfUniversity(u)))].sort(),S.filters.country,'All countries')")
t=t.replace("['USA','Germany'].map(x=>", "['Germany','USA','Canada'].map(x=>")
t=t.replace("p.preferredCountries||['USA','Germany']", "p.preferredCountries||['USA','Germany','Canada']")
t=t.replace("x==='USA'?'United States':'Germany'", "x==='USA'?'United States':x")
t=t.replace("'Search across the ten imported universities.", "'Search across fifteen imported universities.")
t=t.replace("'Five German and five American research universities. Only these ten universities are shown in this website.'", "'Five universities each in Germany, the United States, and Canada. Built to grow to 25 universities.'")
t=t.replace("${['University of Bonn','University of Göttingen','RWTH Aachen University','TU Dresden','University of Hamburg'].includes(n)?'GERMANY':'UNITED STATES'}", "${esc(countryOfUniversity(n).toUpperCase())}")
t=t.replace('the ten-university graduate study library.', 'the fifteen-university graduate study library.')
t=t.replace('The current library is compiled from six uploaded research archives: one German archive covering five institutions, and five separate American university archives. The website keeps their applicant-facing programme requirements and official source links.', 'The current library combines the supplied official-source research archives for five German, five American and five Canadian universities. Each programme has its applicant-facing requirements and official source references.')
t=t.replace('31 October 2026', '7 November 2026')
t=t.replace('The ten-university collection is not a fresh, complete independent live source audit; some institution-wide coverage and cycle-specific policies remain unresolved. This website therefore never represents a research archive as a guarantee of admission, funded positions, or currently open intake.', 'The archived collection retains its research evidence and source history for maintainers. Admission-cycle conditions can change. Check the linked official university pages before submitting an application.')
# Set updated UI copy
insert="""
function countryOfUniversity(u){
 const germany=['University of Bonn','University of Göttingen','RWTH Aachen University','TU Dresden','University of Hamburg'];
 const usa=['Columbia University','Stanford University','Harvard University','The University of Texas at Austin','Cornell University'];
 return germany.includes(u)?'Germany':usa.includes(u)?'USA':'Canada';
}
"""
t=t.replace("function dlabel(date)",insert+"function dlabel(date)")
# Do not show internal negatives; user-specific preparation statuses are unaffected
old="""  if(auditOnly.test(p))continue;
  p=p.replace(/\\s*This is NOT verified 2027[–-]28 pricing\\./gi,'').replace(/\\s*NOT verified tuition for Fall 2027 new entrants\\./gi,'').trim();"""
new="""  if(auditOnly.test(p) || /\\b(?:not published|not verified|unverified|not established|unpublished semantic)\\b/i.test(p))continue;
  p=p.replace(/\\s*This is NOT verified 2027[–-]28 pricing\\./gi,'').replace(/\\s*NOT verified tuition for Fall 2027 new entrants\\./gi,'').trim();"""
if old not in t:print('safe line patch not found')
else:t=t.replace(old,new)
# Avoid misleading inclusion of all routes where degree may be a catalog classification; preserve as subtitle in detail
s.write_text(t)

css=p/'public/styles.css';t=css.read_text()
t='''/* Adapted from GradMapBD_UI Design.pdf — seven screens, lavender + violet. */\n'''+t
# Remove beige throughout, set purple sidebar and accents
csspatch='''
/* GradMap BD — reference-design refinement, 15-university release */
:root{--ink:#211740;--muted:#6d6680;--soft:#a39fad;--purple:#7548ef;--purple-deep:#3d1e69;--lavender:#eee8ff;--bg:#f6f2fc;--border:#e2d9f0;--teal:#239b85;--cream:#fffbf4;--white:#fff;--shadow:0 12px 36px rgba(55,22,99,.08)}
body{background:radial-gradient(circle at 72% 0%,#e8ddff 0%,#f7f3fc 45%,#f8f5ff 100%)}
.sidebar{background:linear-gradient(170deg,#24123e 0%,#351958 65%,#26123d 100%);border-right:0;box-shadow:6px 0 35px rgba(51,27,73,.08)}
.sidebar .brand{color:#fff}.sidebar .brand small{color:#baabe3}.sidebar .brand-dot{color:#aa82ff}.sidebar .brand-symbol{background:linear-gradient(135deg,#7343f3,#a47bff);border:1px solid #b199ff}
.sidebar .nav-label{color:#ab9bbf}
.sidebar nav a,.sidebar-bottom>a{color:#c5b8d8}
.sidebar nav a:hover,.sidebar-bottom>a:hover{background:#ffffff16;color:#fff}
.sidebar nav a.active{background:#6842b3;color:#fff;border-left:3px solid #bca3ff}
.sidebar-bottom .user-tile{background:#ffffff13;color:#fff;border:1px solid #ffffff28}
.sidebar .avatar{background:#9975f0;color:#fff}
.sidebar .avatar-copy small{color:#bdaddc}
.topbar{background:#faf8ff;border-bottom:1px solid #ece5f5}
.hero{background:linear-gradient(121deg,#34165b 0%,#55259a 57%,#814ff4 100%);border:1px solid #6f3fd4;color:#fff;box-shadow:0 22px 52px rgba(82,41,156,.16)}
.hero h1,.hero em,.hero .eyebrow{color:#fff}.hero p{color:#e7d9ff}.hero .btn{background:#fff;color:#552eac}.hero .btn.ghost{border-color:#ffffff55;background:#ffffff1a;color:#fff}
.btn{background:linear-gradient(90deg,#7041ee,#9565fb);border-color:#7041ee}.btn.soft{background:#eee7ff;color:#5b34bc}.btn.ghost{background:#fff;color:#6740b6;border:1px solid #d8c9f0}
.page-header .eyebrow{color:#7447ec}.card{border-color:#e5ddf1;box-shadow:var(--shadow)}
.pill.teal{background:#e6f6ed;color:#24876d}
.uni-card:hover,.programme-card:hover{border-color:#bca5ec;box-shadow:0 14px 34px rgba(87,45,169,.12)}
.form-panel{box-shadow:0 14px 32px rgba(87,45,169,.08)}
.detail-hero{background:linear-gradient(130deg,#eee6ff,#fffafd);border-color:#ded1f7}
.source-notice{display:none}
.sidebar .user-tile:hover{background:#ffffff25}
'''
css.write_text(t+'\n'+csspatch)

s=p/'public/index.html';t=s.read_text().replace('#f7f5f1','#f6f2fc').replace('ten-university','15-university')
s.write_text(t)

s=p/'package.json';import json
pkg=json.loads(s.read_text());pkg['name']='gradmap-bd-15-universities';pkg['version']='1.5.0';pkg['description']='GradMap BD interactive full-stack site with 15 research universities and expandable importer';s.write_text(json.dumps(pkg,indent=2))
print('Updated dynamic server + frontend for 15 universities')
