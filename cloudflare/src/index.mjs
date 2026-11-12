const DEFAULT_TASKS = [
  ['research','Identify target universities and graduate programmes'],
  ['eligibility','Review degree equivalency and academic prerequisites'],
  ['english','Plan English proficiency tests if applicable'],
  ['transcripts','Prepare transcripts, certificates and translations'],
  ['sop','Draft a programme-specific statement of purpose'],
  ['referees','Contact academic/professional referees'],
  ['researchfit','For PhD: identify official faculty research areas and supervisor rules'],
  ['funding','Review tuition, scholarships and funding conditions'],
  ['deadlines','Confirm admission deadlines and individual time zones'],
  ['application','Submit through the official university application portal']
];
const DEGREE_TYPES = ["Master's", 'PhD'];
const COUNTRIES = ['USA', 'Germany', 'Canada', 'UK', 'Australia'];
const STAGES = ['Researching','Shortlisted','Preparing documents','Ready to apply','Submitted','Interview','Decision received','Accepted','Declined'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PBKDF2_ITERATIONS = 100000;
const encoder = new TextEncoder();
const indexCache = new Map();
let lookupCache;
let manifestCache;

function json(data, status = 200, headers = {}) {
  const h = new Headers(headers);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', 'no-store');
  h.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(data), { status, headers: h });
}
function error(message, status = 400) { return json({ error: message }, status); }
function cookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  const m = raw.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : '';
}
function randomHex(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map(x => x.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function toHex(bytes) { return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function sha256Hex(value) { return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(value))); }
async function hmacHex(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}
function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function passwordHash(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, key, 256);
  return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${saltHex}$${toHex(bits)}`;
}
async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(parts[2]), iterations, hash: 'SHA-256' }, key, 256);
  return constantTimeEqual(toHex(bits), parts[3]);
}
function norm(value) { return String(value || '').normalize('NFKD').toLowerCase(); }
function slugify(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function validTimezone(value) {
  try { Intl.DateTimeFormat('en-US', { timeZone: value }); return true; } catch { return false; }
}
function safeProfile(value = {}) {
  const fields = ['name','currentDegree','field','graduationYear','interests','cgpa','cgpaScale','englishTest','englishScore','preferredCountries','degreeGoal','targetIntake','nationality','budget','researchInterests','timezone','deadlineAlerts','emailAlerts'];
  const p = {};
  for (const key of fields) if (Object.prototype.hasOwnProperty.call(value, key)) p[key] = typeof value[key] === 'string' ? value[key].slice(0, 300) : value[key];
  if (!['Master\'s','PhD','Both'].includes(p.degreeGoal)) p.degreeGoal = 'Both';
  if (!Array.isArray(p.preferredCountries)) p.preferredCountries = ['USA','Germany','Canada'];
  p.preferredCountries = p.preferredCountries.filter(x => COUNTRIES.includes(x));
  if (typeof p.deadlineAlerts !== 'boolean') p.deadlineAlerts = true;
  p.timezone = validTimezone(p.timezone) ? p.timezone : 'Asia/Dhaka';
  return p;
}
function today(timezone = 'Asia/Dhaka') {
  const parts = Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = t => parts.find(v => v.type === t)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function deltaDays(date, now) { return Math.round((Date.parse(date + 'T12:00:00Z') - Date.parse(now + 'T12:00:00Z')) / 86400000); }
function summary(programme) {
  const deadlines = programme.deadlines || [];
  const deadline = deadlines.filter(x => x.date >= today()).sort((a,b) => a.date.localeCompare(b.date))[0] || null;
  const hasRequirements = programme.hasRequirements ?? (!!programme.sections?.length || !!programme.sectionTitles?.length);
  let hasFunding = programme.hasFunding;
  if (hasFunding === undefined) hasFunding = !!programme.sections?.find(s => /funding|scholarship/i.test(s.title) && !/^no /i.test(s.text));
  return { id: programme.id, name: programme.name, university: programme.university, country: programme.country, degree: programme.degree, degreeLabel: programme.degreeLabel, school: programme.school, hasRequirements, hasFunding: !!hasFunding, deadline, source: programme.source ?? programme.sources?.[0] ?? null };
}
function checkSameOrigin(request) {
  if (!['POST','PATCH','DELETE','PUT'].includes(request.method)) return true;
  const origin = request.headers.get('Origin');
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (!origin) return !fetchSite || fetchSite === 'same-origin' || fetchSite === 'none';
  if (origin === 'null') return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
async function readJson(request, maxBytes = 1024 * 1024) {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > maxBytes) throw Object.assign(new Error('Request too large'), { status: 413 });
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw Object.assign(new Error('Request too large'), { status: 413 });
  try { return JSON.parse(text || '{}'); } catch { throw new Error('Invalid JSON'); }
}
const stmt = (env, sql, ...params) => env.DB.prepare(sql).bind(...params);
async function first(env, sql, ...params) { return stmt(env, sql, ...params).first(); }
async function all(env, sql, ...params) { const r = await stmt(env, sql, ...params).all(); return r.results || []; }
async function run(env, sql, ...params) { return stmt(env, sql, ...params).run(); }
async function loadAssetJson(env, request, path) {
  const response = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  if (!response.ok) throw new Error(`Static data asset not found: ${path}`);
  return response.json();
}
async function loadIndex(env, request, university) {
  const slug = slugify(university);
  if (!slug) return [];
  if (!indexCache.has(slug)) indexCache.set(slug, loadAssetJson(env, request, `/data/index/${slug}.json`).catch(e => { indexCache.delete(slug); throw e; }));
  return indexCache.get(slug);
}
async function loadLookup(env, request) {
  if (!lookupCache) lookupCache = loadAssetJson(env, request, '/data/id_lookup.json').catch(e => { lookupCache = null; throw e; });
  return lookupCache;
}
async function loadManifest(env, request) {
  if (!manifestCache) manifestCache = loadAssetJson(env, request, '/data/manifest.json').catch(e => { manifestCache = null; throw e; });
  return manifestCache;
}
async function getProgrammeMeta(env, request, id, university = '') {
  const added = await first(env, 'SELECT payload FROM added_programmes WHERE id=?', id);
  if (added) return JSON.parse(added.payload);
  if (!university) {
    const lookup = await loadLookup(env, request);
    university = lookup[id]?.university || '';
  }
  if (!university) return null;
  const rows = await loadIndex(env, request, university);
  return rows.find(p => p.id === id) || null;
}
async function getProgrammeFull(env, request, id) {
  const added = await first(env, 'SELECT payload FROM added_programmes WHERE id=?', id);
  if (added) return JSON.parse(added.payload);
  const lookup = await loadLookup(env, request), entry = lookup[id];
  if (!entry) return null;
  const rows = await loadAssetJson(env, request, `/data/universities/${entry.slug}.json`);
  return rows.find(p => p.id === id) || null;
}
async function getProfile(env, userId) {
  const row = await first(env, 'SELECT data FROM profiles WHERE user_id=?', userId);
  return safeProfile(row ? JSON.parse(row.data) : {});
}
async function readUser(request, env) {
  const token = cookie(request, 'gmbd_session');
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  return await first(env, `SELECT users.id,users.email,users.name,users.role FROM sessions JOIN users ON sessions.user_id=users.id WHERE sessions.tokenhash=? AND sessions.expires>?`, tokenHash, Date.now());
}
async function auth(request, env) {
  const user = await readUser(request, env);
  return user || null;
}
function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `gmbd_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
}
async function createSession(env, request, user) {
  const token = randomHex(32), tokenHash = await sha256Hex(token);
  await run(env, 'INSERT INTO sessions(tokenhash,user_id,expires) VALUES(?,?,?)', tokenHash, user.id, Date.now() + 30 * 86400 * 1000);
  return sessionCookie(token, request);
}
async function createUser(env, request, name, email, password) {
  const salt = randomHex(16), stored = await passwordHash(password, salt);
  const role = env.ADMIN_EMAIL && norm(env.ADMIN_EMAIL) === email ? 'admin' : 'student';
  const result = await run(env, 'INSERT INTO users(email,name,hash,salt,role) VALUES(?,?,?,?,?)', email, name, stored, salt, role);
  const id = Number(result.meta?.last_row_id);
  await run(env, 'INSERT INTO profiles(user_id,data) VALUES(?,?)', id, JSON.stringify(safeProfile({ name, degreeGoal: 'Both', deadlineAlerts: true })));
  const user = { id, email, name, role };
  return { user, profile: await getProfile(env, id), cookie: await createSession(env, request, user) };
}
async function verifyUser(env, request, email, password) {
  const row = await first(env, 'SELECT * FROM users WHERE email=?', email);
  if (!row || !(await verifyPassword(password, row.hash))) return null;
  const user = { id: row.id, email: row.email, name: row.name, role: row.role };
  return { user, profile: await getProfile(env, row.id), cookie: await createSession(env, request, user) };
}
async function createNotifications(env, request, userId) {
  const profile = await getProfile(env, userId);
  if (profile.deadlineAlerts === false) return;
  const todayHere = today(profile.timezone);
  const saved = await all(env, 'SELECT program_id,university FROM saved WHERE user_id=?', userId);
  for (const row of saved) {
    const programme = await getProgrammeMeta(env, request, row.program_id, row.university);
    if (!programme) continue;
    for (const deadline of programme.deadlines || []) {
      const days = deltaDays(deadline.date, todayHere);
      if ([30,7,0].includes(days)) {
        const title = `${deadline.label || 'Deadline'}: ${programme.name} · ${deadline.date}`;
        await run(env, 'INSERT OR IGNORE INTO notifications(user_id,program_id,date,offset_days,title) VALUES(?,?,?,?,?)', userId, programme.id, deadline.date, days, title);
      }
    }
  }
}
function cookieClear(request, name) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
function htmlEscape(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function accountDocument(mode = 'register', message = '', details = {}, csrfToken = '') {
  const register = mode === 'register', title = register ? 'Create Account' : 'Sign In', name = htmlEscape(details.name || ''), email = htmlEscape(details.email || '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · GradMap BD</title><style>
  :root{font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#302e3a;background:#faf9fc}*{box-sizing:border-box}body{margin:0}.shell{display:grid;grid-template-columns:1fr 1fr;min-height:100vh}.hero{background:#30254b;color:#fff;padding:clamp(34px,6vw,90px);display:flex;flex-direction:column;justify-content:center}.brand{font-weight:800;font-size:18px;color:#ded4f6;margin-bottom:54px}.hero h1{font-size:clamp(32px,4vw,49px);line-height:1.15;margin:0 0 19px}.hero p{max-width:480px;line-height:1.75;color:#d6cee8}.hero ul{display:flex;flex-wrap:wrap;gap:9px;list-style:none;padding:0;margin-top:28px}.hero li{border:1px solid #635477;padding:10px;border-radius:6px;font-size:12px}.panel{display:flex;align-items:center;justify-content:center;padding:34px}.content{width:100%;max-width:410px}.eyebrow{color:#6f5599;text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:800}.content h2{font-size:29px;margin:13px 0}.sub{color:#797683;font-size:13px;margin:0 0 31px}.field{margin:0 0 18px}label{display:block;font-size:13px;font-weight:650;margin-bottom:9px}input{display:block;width:100%;padding:13px 14px;border:1px solid #d9d6df;border-radius:7px;font:inherit;font-size:14px;background:white}.password-input-wrap{position:relative}.password-input-wrap input{padding-right:88px}.password-input-wrap button{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:transparent;border:0;padding:8px 10px;color:#554474;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.primary{width:100%;padding:14px;background:#59487c;color:#fff;border:0;border-radius:7px;font:inherit;font-weight:700;cursor:pointer}.help{font-size:12px;color:#797683;margin:-4px 0 24px}.alert{color:#8b2340;background:#fdf0f2;border:1px solid #f3c7d0;padding:14px;border-radius:7px;margin-bottom:19px;font-size:13px}.links{display:flex;justify-content:space-between;gap:12px;font-size:13px;margin-top:24px;flex-wrap:wrap}a{color:#604b86;font-weight:650;text-decoration:none}.back{display:block;margin-top:36px;color:#81798c;font-size:12px}@media(max-width:700px){.shell{display:block}.hero{padding:24px 26px}.brand{margin-bottom:15px}.hero h1{font-size:25px}.hero p{font-size:12px}.hero ul{display:none}.panel{padding:36px 22px}}
  </style><script src="/account-helper.js" defer></script></head><body><div class="shell"><section class="hero"><div class="brand">GRADMAP BD</div><div class="eyebrow" style="color:#c9bee6">GRADUATE STUDY MENTOR</div><h1>Plan your next academic step with more clarity.</h1><p>Discover graduate programmes, match your research interests with faculty, and organise your applications.</p><ul><li>Programme matching</li><li>Supervisor matching</li><li>Application roadmap</li></ul></section><main class="panel"><div class="content"><div class="eyebrow">YOUR GRADUATE WORKSPACE</div><h2>${title}</h2><p class="sub">${register ? 'Set up your profile and save programmes.' : 'Welcome back. Continue your graduate study plan.'}</p>${message ? `<div class="alert" role="alert">${htmlEscape(message)}</div>` : ''}<form method="POST" action="/account/${register ? 'register' : 'login'}" autocomplete="on"><input type="hidden" name="csrf" value="${csrfToken}">${register ? `<div class="field"><label for="name">Full name</label><input id="name" name="name" value="${name}" autocomplete="name" required minlength="2"></div>` : ''}<div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" value="${email}" autocomplete="email" required></div><div class="field"><label for="password">Password</label><div class="password-input-wrap"><input id="password" name="password" type="password" required minlength="${register ? 10 : 1}" autocomplete="${register ? 'new-password' : 'current-password'}"><button type="button" id="toggle-password">Show</button></div></div><div class="help">${register ? 'Use at least 10 characters.' : 'Enter your account password.'}</div><button class="primary" type="submit">${title}</button></form><div class="links">${register ? '<span>Already registered? <a href="/account/login">Sign In</a></span>' : '<span>New here? <a href="/account/register">Create Account</a></span>'}<a href="/#dashboard">Explore website</a></div><a class="back" href="/#dashboard">← Return to GradMap BD</a></div></main></div></body></html>`;
}
async function sendAccount(env, request, mode, message = '', details = {}, status = 200) {
  if (!env.SESSION_SECRET || String(env.SESSION_SECRET).length < 32) return new Response('Account security is not configured. Add the SESSION_SECRET Cloudflare Worker secret.', { status: 500 });
  const nonce = randomHex(24), token = await hmacHex(env.SESSION_SECRET, nonce);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': `gradmap_form_csrf=${nonce}; Path=/account; HttpOnly; SameSite=Strict; Max-Age=1800${secure}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" });
  return new Response(accountDocument(mode, message, details, token), { status, headers });
}
async function accountRequest(request, env, mode) {
  if (request.method === 'GET') return sendAccount(env, request, mode);
  if (request.method !== 'POST') return sendAccount(env, request, mode, 'Please use the account form.', {}, 405);
  let form;
  try { const fd = await request.formData(); form = Object.fromEntries(fd.entries()); } catch { return sendAccount(env, request, mode, 'Unable to read your form. Please try again.', {}, 400); }
  const nonce = cookie(request, 'gradmap_form_csrf'), provided = String(form.csrf || '');
  if (!/^[a-f0-9]{48}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(provided) || !env.SESSION_SECRET || !constantTimeEqual(await hmacHex(env.SESSION_SECRET, nonce), provided)) return sendAccount(env, request, mode, 'Your form expired. Please enter your details again.', {}, 403);
  const name = String(form.name || '').trim().slice(0, 100), email = norm(form.email).trim(), password = String(form.password || '');
  if (!EMAIL_RE.test(email) || email.length > 200) return sendAccount(env, request, mode, 'Enter a valid email address.', { name, email }, 400);
  let result;
  if (mode === 'register') {
    if (name.length < 2) return sendAccount(env, request, mode, 'Enter your full name.', { name, email }, 400);
    if (password.length < 10 || password.length > 128) return sendAccount(env, request, mode, 'Use a password between 10 and 128 characters.', { name, email }, 400);
    if (await first(env, 'SELECT id FROM users WHERE email=?', email)) return sendAccount(env, request, mode, 'This email already has an account. Please sign in.', { name, email }, 409);
    try { result = await createUser(env, request, name, email, password); } catch (e) { if (/UNIQUE|unique/i.test(e.message)) return sendAccount(env, request, mode, 'This email already has an account. Please sign in.', { name, email }, 409); throw e; }
  } else {
    if (password.length > 128) return sendAccount(env, request, mode, 'Enter a valid password.', { email }, 400);
    result = await verifyUser(env, request, email, password);
    if (!result) return sendAccount(env, request, mode, 'Incorrect email or password.', { email }, 401);
  }
  const headers = new Headers({ 'Location': mode === 'register' ? '/#profile' : '/#dashboard', 'Cache-Control': 'no-store', 'Set-Cookie': result.cookie });
  headers.append('Set-Cookie', cookieClear(request, 'gradmap_form_csrf'));
  return new Response(null, { status: 303, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    try {
      if (path === '/account/register' || path === '/account/login') return accountRequest(request, env, path.endsWith('register') ? 'register' : 'login');
      if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
      if (!checkSameOrigin(request)) return error('Cross-origin action blocked', 403);

      if (path === '/api/health') {
        const manifest = await loadManifest(env, request);
        return json({ ok: true, programmes: manifest.records, universities: Object.keys(manifest.universities || {}).length });
      }
      if (path === '/api/meta' && request.method === 'GET') {
        const manifest = await loadManifest(env, request), additions = await all(env, 'SELECT payload FROM added_programmes');
        const universities = { ...(manifest.universities || {}) }, universityCountries = { ...(manifest.universityCountries || {}) };
        for (const row of additions) { const p = JSON.parse(row.payload); universities[p.university] = (universities[p.university] || 0) + 1; universityCountries[p.university] = p.country; }
        return json({ snapshot: manifest.snapshot, records: manifest.records + additions.length, universities, universityCountries, levels: manifest.levels, withRequirements: manifest.withRequirements, withOfficialLinks: manifest.withOfficialLinks, withDatedMilestones: manifest.withDatedMilestones, stages: STAGES, defaultTasks: DEFAULT_TASKS });
      }
      if (path === '/api/catalog/additions' && request.method === 'GET') {
        const rows = await all(env, 'SELECT payload FROM added_programmes ORDER BY added');
        return json({ programmes: rows.map(x => JSON.parse(x.payload)) });
      }
      if (path === '/api/programmes' && request.method === 'GET') return error('The programme catalogue is delivered as static, browser-filtered research data.', 404);
      if (path === '/api/faculty' && request.method === 'GET') return error('Faculty matching is delivered from the static research index.', 404);
      if (path.startsWith('/api/programmes/') && request.method === 'GET') {
        const id = decodeURIComponent(path.slice('/api/programmes/'.length));
        const programme = await getProgrammeFull(env, request, id);
        return programme ? json(programme) : error('Programme not found', 404);
      }
      if (path.startsWith('/api/requirements/progress/') && ['GET','PUT'].includes(request.method)) {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const id = decodeURIComponent(path.slice('/api/requirements/progress/'.length));
        const x = request.method === 'PUT' ? await readJson(request) : {};
        const programme = await getProgrammeMeta(env, request, id, x.university || url.searchParams.get('university') || '');
        if (!programme) return error('Programme not found', 404);
        if (request.method === 'GET') return json({ programmeId: id, sections: await all(env, 'SELECT section_title,state FROM requirement_progress WHERE user_id=? AND program_id=?', user.id, id) });
        const title = String(x.title || '').trim(), state = String(x.state || ''), titles = programme.sectionTitles || (programme.sections || []).map(s => s.title);
        if (!titles.includes(title) || !['To do','In progress','Done'].includes(state)) return error('Choose a valid published requirement section and progress status');
        await run(env, `INSERT INTO requirement_progress(user_id,program_id,section_title,state) VALUES(?,?,?,?) ON CONFLICT(user_id,program_id,section_title) DO UPDATE SET state=excluded.state,updated=CURRENT_TIMESTAMP`, user.id, id, title, state);
        return json({ ok: true, programmeId: id, title, state });
      }
      if (path === '/api/auth/register' && request.method === 'POST') {
        const x = await readJson(request), email = norm(x.email).trim(), password = String(x.password || ''), name = String(x.name || '').trim().slice(0, 100);
        if (!EMAIL_RE.test(email) || email.length > 200 || password.length < 10 || password.length > 128) return error('Enter a valid email and a password with at least 10 characters');
        if (await first(env, 'SELECT id FROM users WHERE email=?', email)) return error('An account already exists for that email', 409);
        try { const result = await createUser(env, request, name, email, password); return json({ user: result.user, profile: result.profile }, 201, { 'Set-Cookie': result.cookie }); }
        catch (e) { if (/UNIQUE|unique/i.test(e.message)) return error('An account already exists for that email', 409); throw e; }
      }
      if (path === '/api/auth/login' && request.method === 'POST') {
        const x = await readJson(request), email = norm(x.email).trim(), password = String(x.password || '');
        const result = await verifyUser(env, request, email, password);
        if (!result) return error('Incorrect email or password', 401);
        return json({ user: result.user, profile: result.profile }, 200, { 'Set-Cookie': result.cookie });
      }
      if (path === '/api/auth/logout' && request.method === 'POST') {
        const token = cookie(request, 'gmbd_session');
        if (token) await run(env, 'DELETE FROM sessions WHERE tokenhash=?', await sha256Hex(token));
        return json({ ok: true }, 200, { 'Set-Cookie': cookieClear(request, 'gmbd_session') });
      }
      if (path === '/api/me' && request.method === 'GET') {
        const user = await readUser(request, env);
        if (!user) return json({ user: null, profile: null });
        await createNotifications(env, request, user.id);
        return json({ user, profile: await getProfile(env, user.id) });
      }
      if (path === '/api/profile' && request.method === 'PUT') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const x = await readJson(request), old = await getProfile(env, user.id), next = safeProfile({ ...old, ...x });
        await run(env, 'INSERT INTO profiles(user_id,data) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data', user.id, JSON.stringify(next));
        return json({ profile: next });
      }
      if (path === '/api/saved' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const rows = await all(env, 'SELECT program_id,university FROM saved WHERE user_id=? ORDER BY created DESC', user.id), programmes = [];
        for (const row of rows) { const p = await getProgrammeMeta(env, request, row.program_id, row.university); if (p) programmes.push(summary(p)); }
        return json({ programmes });
      }
      if (path === '/api/saved' && request.method === 'POST') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const x = await readJson(request), id = String(x.programId || ''), university = String(x.university || '');
        const p = await getProgrammeMeta(env, request, id, university);
        if (!p || (university && p.university !== university)) return error('Programme not found', 404);
        await run(env, 'INSERT OR IGNORE INTO saved(user_id,program_id,university) VALUES(?,?,?)', user.id, id, p.university);
        await createNotifications(env, request, user.id);
        return json({ ok: true });
      }
      if (path.startsWith('/api/saved/') && request.method === 'DELETE') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const id = decodeURIComponent(path.split('/').slice(3).join('/'));
        await run(env, 'DELETE FROM saved WHERE user_id=? AND program_id=?', user.id, id);
        return json({ ok: true });
      }
      if (path === '/api/applications' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const rows = await all(env, 'SELECT * FROM applications WHERE user_id=? ORDER BY updated DESC', user.id), applications = [];
        for (const a of rows) { const p = await getProgrammeMeta(env, request, a.program_id, a.university); applications.push({ ...a, program: p ? summary(p) : null }); }
        return json({ applications });
      }
      if (path === '/api/applications' && request.method === 'PUT') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const x = await readJson(request), id = String(x.programId || ''), p = await getProgrammeMeta(env, request, id, String(x.university || ''));
        if (!p) return error('Programme not found', 404);
        if (!STAGES.includes(x.stage)) return error('Invalid application stage');
        const notes = String(x.notes || '').slice(0, 4000);
        await run(env, `INSERT INTO applications(user_id,program_id,university,stage,notes) VALUES(?,?,?,?,?) ON CONFLICT(user_id,program_id) DO UPDATE SET university=excluded.university,stage=excluded.stage,notes=excluded.notes,updated=CURRENT_TIMESTAMP`, user.id, id, p.university, x.stage, notes);
        return json({ ok: true });
      }
      if (path === '/api/tasks' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const saved = await all(env, 'SELECT task_id,label,done FROM tasks WHERE user_id=?', user.id), byTask = new Map(saved.map(r => [r.task_id, r]));
        return json({ tasks: [...DEFAULT_TASKS.map(([id,label]) => byTask.get(id) || { task_id: id, label, done: 0 }), ...saved.filter(t => !DEFAULT_TASKS.some(d => d[0] === t.task_id))] });
      }
      if (path === '/api/tasks' && request.method === 'PUT') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const x = await readJson(request), id = String(x.taskId || '').slice(0, 100), label = String(x.label || '').trim().slice(0, 250);
        if (!id || !label) return error('Invalid checklist item');
        await run(env, 'INSERT INTO tasks(user_id,task_id,label,done) VALUES(?,?,?,?) ON CONFLICT(user_id,task_id) DO UPDATE SET label=excluded.label,done=excluded.done,updated=CURRENT_TIMESTAMP', user.id, id, label, x.done ? 1 : 0);
        return json({ ok: true });
      }
      if (path === '/api/deadlines' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const profile = await getProfile(env, user.id), todayHere = today(profile.timezone), rows = await all(env, 'SELECT program_id,university FROM saved WHERE user_id=?', user.id), deadlines = [];
        for (const row of rows) {
          const p = await getProgrammeMeta(env, request, row.program_id, row.university); if (!p) continue;
          for (const d of p.deadlines || []) deadlines.push({ ...d, program: summary(p), days: deltaDays(d.date, todayHere) });
        }
        deadlines.sort((a,b) => a.date.localeCompare(b.date));
        return json({ deadlines, upcoming: deadlines.filter(d => d.days >= 0) });
      }
      if (path === '/api/notifications' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        await createNotifications(env, request, user.id);
        return json({ notifications: await all(env, 'SELECT * FROM notifications WHERE user_id=? ORDER BY created DESC,id DESC LIMIT 100', user.id) });
      }
      if (path === '/api/notifications/read' && request.method === 'POST') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        const x = await readJson(request);
        if (x.id) await run(env, 'UPDATE notifications SET read=1 WHERE id=? AND user_id=?', x.id, user.id);
        else await run(env, 'UPDATE notifications SET read=1 WHERE user_id=?', user.id);
        return json({ ok: true });
      }
      if (path === '/api/account/export' && request.method === 'GET') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        return json({ user, profile: await getProfile(env, user.id), saved: await all(env, 'SELECT * FROM saved WHERE user_id=?', user.id), applications: await all(env, 'SELECT * FROM applications WHERE user_id=?', user.id), tasks: await all(env, 'SELECT * FROM tasks WHERE user_id=?', user.id), notifications: await all(env, 'SELECT * FROM notifications WHERE user_id=?', user.id), requirementProgress: await all(env, 'SELECT program_id,section_title,state FROM requirement_progress WHERE user_id=?', user.id) });
      }
      if (path === '/api/admin/import' && request.method === 'POST') {
        const user = await auth(request, env); if (!user) return error('Sign in to continue', 401);
        if (user.role !== 'admin') return error('Admin access required', 403);
        const x = await readJson(request, 12 * 1024 * 1024);
        if (!Array.isArray(x.programmes) || x.programmes.length > 500) return error('Supply an array of up to 500 normalized programmes');
        const valid = x.programmes.every(r => r && typeof r.id === 'string' && typeof r.name === 'string' && typeof r.university === 'string' && COUNTRIES.includes(r.country) && DEGREE_TYPES.includes(r.degree) && Array.isArray(r.sections) && Array.isArray(r.sources) && r.sources.length && r.sources.every(s => typeof s === 'string' && /^https:\/\//.test(s)) && r.sections.every(s => typeof s.title === 'string' && typeof s.text === 'string'));
        if (!valid) return error('Import needs valid programme records and official HTTPS sources');
        let imported = 0;
        for (const r of x.programmes) {
          const cleaned = { id: r.id.slice(0,150), name: r.name.slice(0,250), university: r.university.slice(0,150), country: r.country, degree: r.degree, degreeLabel: String(r.degreeLabel || r.degree).slice(0,150), school: String(r.school || '').slice(0,200), sections: r.sections.slice(0,30).map(v => ({ title: v.title.slice(0,150), text: v.text.slice(0,15000) })), sources: r.sources.slice(0,60), deadlines: (r.deadlines || []).filter(d => /^20\d\d-\d\d-\d\d$/.test(d.date)).map(d => ({ date: d.date, label: String(d.label || 'Application deadline').slice(0,100) })), reviewed: String(r.reviewed || '').slice(0,100), dataOrigin: 'Admin official-source import' };
          await run(env, 'INSERT INTO added_programmes(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', cleaned.id, JSON.stringify(cleaned)); imported++;
        }
        return json({ ok: true, imported });
      }
      return error('API endpoint not found', 404);
    } catch (e) {
      console.error('GradMap Worker request error', path, e);
      return error(e.message || 'Unexpected server error', e.status || 500);
    }
  }
};
