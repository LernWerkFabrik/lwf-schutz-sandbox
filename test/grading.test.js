'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreAnswers, toPercentage, gradeFor, gradeExam } = require('../src/grading');

const questions = [
  { id: 'q1', correct: 'a', points: 2 },
  { id: 'q2', correct: 'b', points: 3 },
  { id: 'q3', correct: 'c' },
];

test('scoreAnswers zählt gewichtete Punkte nur für richtige Antworten', () => {
  assert.deepEqual(scoreAnswers(questions, { q1: 'a', q2: 'x', q3: 'c' }), { achieved: 3, max: 6 });
});

test('scoreAnswers lehnt leere Fragenlisten ab', () => {
  assert.throws(() => scoreAnswers([], {}), TypeError);
});

test('toPercentage rechnet Punkte in Prozent um', () => {
  assert.equal(toPercentage(46, 50), 92);
  assert.throws(() => toPercentage(1, 0), RangeError);
});

test('gradeFor ordnet Werte innerhalb der Notenbereiche zu', () => {
  assert.equal(gradeFor(100).grade, 1);
  assert.equal(gradeFor(85).grade, 2);
  assert.equal(gradeFor(70).grade, 3);
  assert.equal(gradeFor(60).grade, 4);
  assert.equal(gradeFor(40).grade, 5);
  assert.equal(gradeFor(10).grade, 6);
  assert.equal(gradeFor(0).grade, 6);
});

test('gradeFor wertet die Untergrenzen der Notenbereiche korrekt', () => {
  assert.equal(gradeFor(92).grade, 1);
  assert.equal(gradeFor(81).grade, 2);
  assert.equal(gradeFor(67).grade, 3);
  assert.equal(gradeFor(50).grade, 4);
  assert.equal(gradeFor(30).grade, 5);
});

test('gradeFor lehnt Werte außerhalb von 0 bis 100 ab', () => {
  assert.throws(() => gradeFor(-1), RangeError);
  assert.throws(() => gradeFor(101), RangeError);
});

test('gradeExam: genau 50 Prozent gelten als bestanden', () => {
  const exam = [
    { id: 'q1', correct: 'a' },
    { id: 'q2', correct: 'b' },
  ];
  const result = gradeExam(exam, { q1: 'a', q2: 'x' });
  assert.equal(result.percentage, 50);
  assert.equal(result.grade, 4);
  assert.equal(result.passed, true);
});

test('gradeExam: volle Punktzahl mit Dezimalgewicht ergibt genau 100 Prozent', () => {
  const result = gradeExam([{ id: 'q1', correct: 'a', points: 0.69 }], { q1: 'a' });
  assert.equal(result.percentage, 100);
  assert.equal(result.grade, 1);
});

test('toPercentage liefert exakte Prozentwerte für 7 von 25 und 11 von 20 Punkten', () => {
  assert.equal(toPercentage(7, 25), 28);
  assert.equal(toPercentage(11, 20), 55);
});

test('scoreAnswers verlangt ein Array mit Fragen', () => {
  assert.throws(() => scoreAnswers({ length: 1 }, {}), TypeError);
});

test('scoreAnswers zählt ohne Antworten keine erreichten Punkte', () => {
  const exam = [{ id: 'q1', correct: 'a', points: 2 }];
  assert.deepEqual(scoreAnswers(exam), { achieved: 0, max: 2 });
});

test('scoreAnswers berücksichtigt ein Punktgewicht von 0', () => {
  const exam = [
    { id: 'q1', correct: 'a', points: 0 },
    { id: 'q2', correct: 'b', points: 2 },
  ];
  assert.deepEqual(scoreAnswers(exam, { q1: 'a', q2: 'b' }), { achieved: 2, max: 2 });
});

test('scoreAnswers nennt bei ungültigem Punktgewicht die Frage-ID', () => {
  for (const points of [-1, NaN, Infinity, '2']) {
    const exam = [{ id: 'q1', correct: 'a', points }];
    assert.throws(() => scoreAnswers(exam, {}), { name: 'RangeError', message: /Frage q1$/ });
  }
});

test('scoreAnswers ignoriert geerbte Antworten', () => {
  const exam = [{ id: 'q1', correct: 'a' }];
  const answers = Object.create({ q1: 'a' });
  assert.deepEqual(scoreAnswers(exam, answers), { achieved: 0, max: 1 });
});

test('scoreAnswers vergleicht Antworten ohne Typumwandlung', () => {
  const exam = [{ id: 'q1', correct: 1 }];
  assert.deepEqual(scoreAnswers(exam, { q1: '1' }), { achieved: 0, max: 1 });
});

test('toPercentage lehnt negative Höchstpunktzahlen und NaN ab', () => {
  assert.throws(() => toPercentage(1, -1), RangeError);
  assert.throws(() => toPercentage(1, NaN), RangeError);
});

test('toPercentage liefert für null erreichte Punkte genau 0 Prozent', () => {
  assert.equal(toPercentage(0, 5), 0);
});

test('gradeFor verlangt einen endlichen Zahlenwert', () => {
  for (const percentage of [NaN, Infinity, '50']) {
    assert.throws(() => gradeFor(percentage), RangeError);
  }
});

test('gradeFor liefert Noten und Bezeichnungen knapp unter den Grenzen sowie bei 100 Prozent', () => {
  assert.deepEqual(gradeFor(91.99), { grade: 2, label: 'gut' });
  assert.deepEqual(gradeFor(80.99), { grade: 3, label: 'befriedigend' });
  assert.deepEqual(gradeFor(66.99), { grade: 4, label: 'ausreichend' });
  assert.deepEqual(gradeFor(49.99), { grade: 5, label: 'mangelhaft' });
  assert.deepEqual(gradeFor(29.99), { grade: 6, label: 'ungenügend' });
  assert.deepEqual(gradeFor(100), { grade: 1, label: 'sehr gut' });
});

test('gradeExam wertet 49,99 Prozent als nicht bestanden', () => {
  const exam = [
    { id: 'q1', correct: 'a', points: 4999 },
    { id: 'q2', correct: 'b', points: 5001 },
  ];
  const result = gradeExam(exam, { q1: 'a' });
  assert.equal(result.percentage, 49.99);
  assert.equal(result.grade, 5);
  assert.equal(result.passed, false);
});

test('gradeExam lehnt Prüfungen ohne erreichbare Punkte ab', () => {
  const exam = [{ id: 'q1', correct: 'a', points: 0 }];
  assert.throws(() => gradeExam(exam, { q1: 'a' }), RangeError);
});
