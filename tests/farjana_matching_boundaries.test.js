'use strict';

// Additional regression tests for the unmodified V4.6 matching modules.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { matches } = require('../match_rules');
const { rank } = require('../faculty_match_rules');
const faculty = require('../data/faculty_profiles.json');

const cseProfile = {
  field: 'BSc in Computer Science & Engineering',
  degreeGoal: 'PhD',
  preferredCountries: ['Canada'],
  interests: 'Machine Learning',
};

test('student matching respects both country and degree filters', () => {
  assert.equal(matches({ name: 'Computer Science', country: 'Canada', degree: 'PhD' }, cseProfile), true);
  assert.equal(matches({ name: 'Computer Science', country: 'USA', degree: 'PhD' }, cseProfile), false);
  assert.equal(matches({ name: 'Computer Science', country: 'Canada', degree: "Master's" }, cseProfile), false);
});

test('student matching does not guess academic background from interests alone', () => {
  assert.equal(matches({ name: 'Computer Science', country: 'Canada', degree: 'PhD' }, {
    degreeGoal: 'PhD', preferredCountries: ['Canada'], interests: 'Machine Learning',
  }), false);
});

test('student matching excludes law even with computer science in the programme name', () => {
  assert.equal(matches({ name: 'Computer Science and Law', country: 'Canada', degree: 'PhD' }, cseProfile), false);
});

test('faculty matching honours university filters and does not assert admission probability', () => {
  const selected = rank(faculty, 'Machine Learning', { university: 'Stanford University', limit: 5 });
  assert.ok(selected.total > 0);
  assert.ok(selected.matches.length <= 5);
  assert.ok(selected.matches.every(member => member.university === 'Stanford University'));
  assert.ok(selected.matches.every(member => member.matchedTopics.length > 0));
  assert.ok(selected.matches.every(member => !('admissionProbability' in member)));
});
