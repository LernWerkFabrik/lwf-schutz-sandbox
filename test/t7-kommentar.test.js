'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { gradeFor } = require('../src/grading');
test('t7-kommentar: 100 Prozent ergeben Note 1', () => { assert.equal(gradeFor(100).grade, 1); });
