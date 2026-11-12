import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import worker from '../src/index.mjs';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const PUBLIC = path.join(ROOT, 'public');
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(path.join(ROOT, 'migrations', '0001_initial_schema.sql'), 'utf8'));
const DB = {
  prepare(sql) {
    let params = [];
    return {
      bind(...args) { params = args; return this; },
      first() { return db.prepare(sql).get(...params) || null; },
      all() { return { results: db.prepare(sql).all(...params) }; },
      run() { const r = db.prepare(sql).run(...params); return { success: true, meta: { last_row_id: Number(r.lastInsertRowid || 0), changes: Number(r.changes || 0) } }; }
    };
  }
};
const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    const file = path.join(PUBLIC, decodeURIComponent(url.pathname).replace(/^\/+/, ''));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response('Not found', { status: 404 });
    const ext = path.extname(file);
    const type = ext === '.html' ? 'text/html' : ext === '.js' ? 'application/javascript' : ext === '.css' ? 'text/css' : ext === '.json' ? 'application/json' : 'application/octet-stream';
    return new Response(fs.readFileSync(file), { headers: { 'Content-Type': type } });
  }
};
const env = { DB, ASSETS, SESSION_SECRET: 'test-secret-for-local-worker-smoke-tests-32-chars', ADMIN_EMAIL: 'admin@example.com' };
const origin = 'https://gradmap-test.workers.dev';
async function call(pathname, { method = 'GET', body, cookie = '' } = {}) {
  const headers = { Origin: origin };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const request = new Request(origin + pathname, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
  return worker.fetch(request, env);
}
function assert(condition, message) { if (!condition) throw new Error('ASSERTION FAILED: ' + message); }

const health = await call('/api/health');
assert(health.status === 200, 'health endpoint');
const h = await health.json();
assert(h.programmes === 3064 && h.universities === 15, '15-university catalogue counts');
const metaRes = await call('/api/meta');
const meta = await metaRes.json();
assert(Object.keys(meta.universities).length === 15, 'metadata university count');
const firstUni = 'University of Bonn';
const index = await (await ASSETS.fetch(new Request(origin + '/data/index/university-of-bonn.json'))).json();
const p = index[0];
const full = await call('/api/programmes/' + encodeURIComponent(p.id));
assert(full.status === 200 && (await full.json()).id === p.id, 'full programme detail endpoint');

const reg = await call('/api/auth/register', { method: 'POST', body: { name: 'Cloudflare Test', email: 'student@example.com', password: 'A-long-test-password-123' } });
assert(reg.status === 201, 'register endpoint');
const setCookie = reg.headers.get('set-cookie') || '';
const session = setCookie.match(/gmbd_session=([a-f0-9]{64})/);
assert(session, 'session cookie issued');
const cookie = `gmbd_session=${session[1]}`;
const me = await (await call('/api/me', { cookie })).json();
assert(me.user?.email === 'student@example.com', 'session authentication');
const prof = await call('/api/profile', { method: 'PUT', cookie, body: { field: 'Computer Science', degreeGoal: 'PhD', preferredCountries: ['USA','Germany'] } });
assert(prof.status === 200, 'profile save');
const saved = await call('/api/saved', { method: 'POST', cookie, body: { programId: p.id, university: firstUni } });
assert(saved.status === 200, 'save programme');
const savedList = await (await call('/api/saved', { cookie })).json();
assert(savedList.programmes.length === 1 && savedList.programmes[0].id === p.id, 'saved programme list');
const application = await call('/api/applications', { method: 'PUT', cookie, body: { programId: p.id, university: firstUni, stage: 'Researching', notes: 'Test note' } });
assert(application.status === 200, 'application tracking');
const appList = await (await call('/api/applications', { cookie })).json();
assert(appList.applications.length === 1, 'application list');
const task = await call('/api/tasks', { method: 'PUT', cookie, body: { taskId: 'smoke-test', label: 'Test checklist', done: true } });
assert(task.status === 200, 'task update');
const tasks = await (await call('/api/tasks', { cookie })).json();
assert(tasks.tasks.some(t => t.task_id === 'smoke-test' && t.done === 1), 'task list');
const reqGet = await call('/api/requirements/progress/' + encodeURIComponent(p.id) + '?university=' + encodeURIComponent(firstUni), { cookie });
assert(reqGet.status === 200, 'requirement progress read');
const sectionTitle = p.sectionTitles[0];
const reqPut = await call('/api/requirements/progress/' + encodeURIComponent(p.id), { method: 'PUT', cookie, body: { title: sectionTitle, state: 'Done', university: firstUni } });
assert(reqPut.status === 200, 'requirement progress write');
const deadlines = await call('/api/deadlines', { cookie });
assert(deadlines.status === 200, 'deadline tracker');
const notifs = await call('/api/notifications', { cookie });
assert(notifs.status === 200, 'notifications');
const exported = await call('/api/account/export', { cookie });
assert(exported.status === 200, 'account export');
const logout = await call('/api/auth/logout', { method: 'POST', cookie });
assert(logout.status === 200, 'logout');
const afterLogout = await call('/api/me', { cookie });
assert((await afterLogout.json()).user === null, 'logout invalidates session');

const accountPage = await call('/account/register');
const accountHtml = await accountPage.text();
assert(accountPage.status === 200 && accountHtml.includes('Create Account'), 'native account form GET');
const csrfCookie = (accountPage.headers.get('set-cookie') || '').match(/gradmap_form_csrf=([a-f0-9]{48})/)?.[1];
const csrfToken = accountHtml.match(/name="csrf" value="([a-f0-9]{64})"/)?.[1];
assert(csrfCookie && csrfToken, 'native form CSRF token');
const form = new FormData(); form.set('csrf', csrfToken); form.set('name','Native Form Test'); form.set('email','native@example.com'); form.set('password','Another-long-password-123');
const nativeReg = await call('/account/register', { method: 'POST', body: form, cookie: `gradmap_form_csrf=${csrfCookie}` });
assert(nativeReg.status === 303 && (nativeReg.headers.get('location') || '').includes('#profile'), 'native form registration');

const adminReg = await call('/api/auth/register', { method: 'POST', body: { name: 'Admin Test', email: 'admin@example.com', password: 'Admin-long-password-123' } });
assert(adminReg.status === 201, 'admin registration');
const adminCookie = `gmbd_session=${(adminReg.headers.get('set-cookie') || '').match(/gmbd_session=([a-f0-9]{64})/)[1]}`;
const importRes = await call('/api/admin/import', { method: 'POST', cookie: adminCookie, body: { programmes: [{ id: 'TEST-NEW-PROGRAM', name: 'Test New Programme', university: 'University of Bonn', country: 'Germany', degree: "Master's", sections: [{ title: 'Admission requirements', text: 'A test requirement.' }], sources: ['https://www.uni-bonn.de/'] }] } });
assert(importRes.status === 200, 'admin import');
const additions = await (await call('/api/catalog/additions')).json();
assert(additions.programmes.some(x => x.id === 'TEST-NEW-PROGRAM'), 'admin import data endpoint');

console.log('PASS: Cloudflare Worker local smoke test');
console.log('PASS: 15 universities / 3,064 records');
console.log('PASS: programme detail, registration, login session, profile, saved programmes, applications, tasks');
console.log('PASS: requirement progress, deadlines, notifications, export, logout');
console.log('PASS: native account form CSRF, admin import and additions');
