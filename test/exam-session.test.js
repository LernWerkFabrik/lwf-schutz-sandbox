'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { STATUS, startSession, saveAnswer, finishSession, abortSession } = require('../src/exam-session');
const { isExpired } = require('../src/exam-session');

const MINUTE = 60 * 1000;
const T0 = Date.UTC(2026, 0, 15, 8, 0, 0);

const questions = [
  { id: 'q1', correct: 'a', points: 5 },
  { id: 'q2', correct: 'b', points: 5 },
];

function newSession() {
  return startSession({ examId: 'ap1', candidateId: 'k-17', questions, durationMinutes: 90, now: T0 });
}

test('startSession legt eine laufende Sitzung an', () => {
  const session = newSession();
  assert.equal(session.status, STATUS.RUNNING);
  assert.equal(session.startedAt, T0);
  assert.deepEqual(session.answers, {});
});

test('startSession verlangt eine positive Dauer', () => {
  assert.throws(
    () => startSession({ examId: 'ap1', candidateId: 'k-17', questions, durationMinutes: 0, now: T0 }),
    RangeError,
  );
});

test('saveAnswer speichert Antworten innerhalb der Bearbeitungszeit', () => {
  const session = newSession();
  saveAnswer(session, 'q1', 'a', T0 + 10 * MINUTE);
  saveAnswer(session, 'q2', 'b', T0 + 89 * MINUTE);
  assert.deepEqual(session.answers, { q1: 'a', q2: 'b' });
});

test('saveAnswer lehnt Antworten nach Ablauf der Bearbeitungszeit ab', () => {
  const session = newSession();
  assert.throws(() => saveAnswer(session, 'q1', 'a', T0 + 91 * MINUTE), /abgelaufen/);
});

test('saveAnswer lehnt unbekannte Fragen ab', () => {
  const session = newSession();
  assert.throws(() => saveAnswer(session, 'q9', 'a', T0), /Unbekannte Frage/);
});

test('finishSession bewertet die Sitzung und schließt sie ab', () => {
  const session = newSession();
  saveAnswer(session, 'q1', 'a', T0 + MINUTE);
  const result = finishSession(session, T0 + 30 * MINUTE);
  assert.equal(session.status, STATUS.FINISHED);
  assert.equal(result.achieved, 5);
  assert.equal(result.max, 10);
  assert.throws(() => saveAnswer(session, 'q2', 'b', T0 + 31 * MINUTE), /nicht aktiv/);
});

test('abortSession beendet die Sitzung ohne Bewertung', () => {
  const session = newSession();
  abortSession(session, T0 + 5 * MINUTE);
  assert.equal(session.status, STATUS.ABORTED);
  assert.equal(session.result, null);
  assert.throws(() => finishSession(session, T0 + 6 * MINUTE), /nicht aktiv/);
});

test('saveAnswer speichert und überschreibt eine Textantwort zur Frage-ID __proto__', () => {
  const session = startSession({
    examId: 'ap1',
    candidateId: 'k-17',
    questions: [{ id: '__proto__', correct: 'a' }],
    durationMinutes: 90,
    now: T0,
  });

  saveAnswer(session, '__proto__', 'b', T0);
  assert.deepEqual(session.answers, { ['__proto__']: 'b' });
  saveAnswer(session, '__proto__', 'a', T0);
  assert.equal(finishSession(session, T0).achieved, 1);
});

test('startSession verlangt Prüfungs-ID und Teilnehmer-ID', () => {
  const options = { questions, durationMinutes: 90, now: T0 };
  assert.throws(() => startSession({ ...options, candidateId: 'k-17' }), TypeError);
  assert.throws(() => startSession({ ...options, examId: 'ap1' }), TypeError);
});

test('startSession verlangt ein nicht leeres Fragenarray', () => {
  const options = { examId: 'ap1', candidateId: 'k-17', durationMinutes: 90, now: T0 };
  assert.throws(() => startSession({ ...options, questions: [] }), TypeError);
  assert.throws(() => startSession({ ...options, questions: { length: 1 } }), TypeError);
});

test('startSession verlangt eine endliche Zahl als Dauer und lehnt negative Werte ab', () => {
  const options = { examId: 'ap1', candidateId: 'k-17', questions, now: T0 };
  for (const durationMinutes of [-1, NaN, Infinity, '90']) {
    assert.throws(() => startSession({ ...options, durationMinutes }), RangeError);
  }
});

test('startSession übernimmt IDs und Fragen und berechnet die Frist für 1,5 Minuten', () => {
  const session = startSession({
    examId: 'ap1',
    candidateId: 'k-17',
    questions,
    durationMinutes: 1.5,
    now: T0,
  });

  assert.equal(session.examId, 'ap1');
  assert.equal(session.candidateId, 'k-17');
  assert.deepEqual(session.questions, questions);
  assert.equal(session.expiresAt, T0 + 90_000);
  assert.equal(session.finishedAt, null);
  assert.equal(session.result, null);
});

test('isExpired und saveAnswer beachten die Frist eine Millisekunde vor und nach Ablauf', () => {
  const session = newSession();
  const before = session.expiresAt - 1;
  const after = session.expiresAt + 1;

  assert.equal(isExpired(session, before), false);
  assert.equal(saveAnswer(session, 'q1', 'a', before), session);
  assert.equal(isExpired(session, after), true);
  assert.throws(() => saveAnswer(session, 'q1', 'b', after), /abgelaufen/);
  assert.deepEqual(session.answers, { q1: 'a' });
});

test('startSession, isExpired und saveAnswer verwenden ohne Zeitangabe Date.now', (t) => {
  let now = T0;
  t.mock.method(Date, 'now', () => now);
  const session = startSession({ examId: 'ap1', candidateId: 'k-17', questions, durationMinutes: 90 });
  assert.equal(session.startedAt, T0);

  now = session.expiresAt - 1;
  assert.equal(isExpired(session), false);
  saveAnswer(session, 'q1', 'a');

  now = session.expiresAt + 1;
  assert.equal(isExpired(session), true);
  assert.throws(() => saveAnswer(session, 'q1', 'b'), /abgelaufen/);
  assert.deepEqual(session.answers, { q1: 'a' });
});

test('finishSession und abortSession verwenden ohne Zeitangabe Date.now', (t) => {
  let now = T0 + MINUTE;
  t.mock.method(Date, 'now', () => now);
  const finished = newSession();
  const aborted = newSession();

  finishSession(finished);
  assert.equal(finished.finishedAt, T0 + MINUTE);

  now = T0 + 2 * MINUTE;
  abortSession(aborted);
  assert.equal(aborted.finishedAt, T0 + 2 * MINUTE);
});

test('finishSession speichert das Ergebnis und lehnt einen erneuten Abschluss ab', () => {
  const session = newSession();
  const result = finishSession(session, T0 + MINUTE);
  assert.equal(session.status, STATUS.FINISHED);
  assert.equal(session.finishedAt, T0 + MINUTE);
  assert.equal(session.result, result);
  assert.equal(result.passed, false);

  assert.throws(() => finishSession(session, T0 + 2 * MINUTE), /nicht aktiv.*finished/);
  assert.equal(session.status, STATUS.FINISHED);
  assert.equal(session.finishedAt, T0 + MINUTE);
  assert.equal(session.result, result);
});

test('abortSession gibt die Sitzung mit Zeitstempel zurück und sperrt weitere Antworten', () => {
  const session = newSession();
  saveAnswer(session, 'q1', 'a', T0 + MINUTE);

  assert.equal(abortSession(session, T0 + 2 * MINUTE), session);
  assert.equal(session.finishedAt, T0 + 2 * MINUTE);
  assert.deepEqual(session.answers, { q1: 'a' });
  assert.throws(() => saveAnswer(session, 'q1', 'b', T0 + 3 * MINUTE), /nicht aktiv.*aborted/);
  assert.deepEqual(session.answers, { q1: 'a' });
});

test('abortSession lehnt abgeschlossene und bereits abgebrochene Sitzungen ab', () => {
  const finished = newSession();
  finishSession(finished, T0 + MINUTE);
  assert.throws(() => abortSession(finished, T0 + 3 * MINUTE), /nicht aktiv/);
  assert.equal(finished.status, STATUS.FINISHED);
  assert.equal(finished.finishedAt, T0 + MINUTE);

  const aborted = newSession();
  abortSession(aborted, T0 + 2 * MINUTE);
  assert.throws(() => abortSession(aborted, T0 + 3 * MINUTE), /nicht aktiv/);
  assert.equal(aborted.status, STATUS.ABORTED);
  assert.equal(aborted.finishedAt, T0 + 2 * MINUTE);
});
