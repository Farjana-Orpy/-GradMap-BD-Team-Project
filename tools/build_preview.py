#!/usr/bin/env python3
"""Offline self-contained preview with same HTML/CSS/main app as hosted/local server.
Preview authentication is browser-local demonstration only, never real auth.
"""
from pathlib import Path
import gzip,base64,json
P=Path(__file__).resolve().parents[1]
pack=lambda path:base64.b64encode(gzip.compress(path.read_bytes(),compresslevel=8)).decode('ascii')
html=(P/'public/index.html').read_text()
css=(P/'public/styles.css').read_text()
js=(P/'public/app.js').read_text().replace('</script','<\\/script')
matcher=(P/'match_rules.js').read_text()
faculty_matcher=(P/'faculty_match_rules.js').read_text()
bridge=(P/'tools/preview_bridge.js').read_text()
html=html.replace('<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css?v=4.3.0">','<style>\n'+css+'\n</style>')
html=html.replace('<script src="/app.js?v=4.3.0" defer></script>',
 '''<script type="text/plain" id="packed-programmes">'''+pack(P/'data/programmes.json')+'''</script>
<script type="text/plain" id="packed-faculty">'''+pack(P/'data/faculty_profiles.json')+'''</script>
<script type="application/json" id="packed-manifest">'''+(P/'data/manifest.json').read_text().replace('</script','<\\/script')+'''</script>
<script type="text/plain" id="embedded-app">'''+js+'''</script>
<script>'''+matcher+'\n'+faculty_matcher+'\n'+bridge+'''</script>''')
html=html.replace('<title>GradMap BD | Graduate Study Mentor</title>','<title>GradMap BD V4.3 | Account Preview</title>')
(P.parent/'GradMap_BD_V4_3_Interactive_Preview.html').write_text(html)
(P/'OPEN_PREVIEW.html').write_text(html)
print('Created interactive self-contained preview:',round(len(html)/1024/1024,2),'MB')
