'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const LitCal = require('../calendar.js');
const LiturgicalColors = require('../liturgical-colors.js');

const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const start = app.indexOf('  function status(r, rite)');
const end = app.indexOf('  function observanceColor', start);
assert.ok(start >= 0 && end > start);
const feastRankLine = app.match(/^  const FEASTRANK = .+;$/m)[0];
const status = vm.runInNewContext(feastRankLine + '\n' + app.slice(start, end) + '\nstatus;', {
  LiturgicalColors, S: {},
});
const roman = (date) => LitCal.day(date).roman;

test('Roman Advent weekdays show Advent, not Ordinary Day', () => {
  for (const date of ['2026-12-10', '2026-12-17']) {
    assert.equal(roman(date).rank, 'Weekday');
    assert.equal(status(roman(date), 'roman').badge, 'Advent weekday');
  }
});
test('Advent keeps higher-priority badges, and Ordinary Time is unchanged', () => {
  assert.equal(status(roman('2026-12-07'), 'roman').badge, 'Memorial');
  assert.equal(status(roman('2026-12-08'), 'roman').badge, 'Solemnity');
  assert.equal(status(roman('2026-12-13'), 'roman').badge, 'Gaudete');
  assert.equal(status(roman('2027-01-11'), 'roman').badge, 'Ordinary Day');
  assert.equal(status(roman('2026-12-10'), 'sarum').badge, 'Ordinary Day');
});
