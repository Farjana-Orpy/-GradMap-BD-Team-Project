'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('profile Save Profile reads persisted reminder preference, not a checkbox removed from profile page', () => {
  const source = fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
  assert.match(source, /o\.deadlineAlerts\s*=\s*S\.profile\?\.deadlineAlerts\s*!==\s*false/);
  assert.doesNotMatch(source, /o\.deadlineAlerts\s*=\s*f\.querySelector\(['"]\[name=[^;]*deadlineAlerts[^;]*\.checked/);
});
