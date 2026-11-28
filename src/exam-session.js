'use strict';

const { gradeExam } = require('./grading');

const STATUS = Object.freeze({
  RUNNING: 'running',
  FINISHED: 'finished',
  ABORTED: 'aborted',
});

function startSession({ examId, candidateId, questions, durationMinutes, now = Date.now() }) {
  if (!examId || !candidateId) {
    throw new TypeError('examId und candidateId sind erforderlich');
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new TypeError('questions muss ein nicht leeres Array sein');
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError('durationMinutes muss eine positive Zahl sein');
  }
  return {
    examId,
    candidateId,
    questions,
    status: STATUS.RUNNING,
    startedAt: now,
    expiresAt: now + durationMinutes * 60_000,
    finishedAt: null,
    answers: {},
    result: null,
  };
}

function isExpired(session, now = Date.now()) {
  return now > session.expiresAt;
}

function saveAnswer(session, questionId, answer, now = Date.now()) {
  if (session.status !== STATUS.RUNNING) {
    throw new Error(`Sitzung ist nicht aktiv (Status: ${session.status})`);
  }
  if (isExpired(session, now)) {
    throw new Error('Bearbeitungszeit ist abgelaufen');
  }
  if (!session.questions.some((question) => question.id === questionId)) {
    throw new Error(`Unbekannte Frage: ${questionId}`);
  }
  Object.defineProperty(session.answers, questionId, {
    value: answer,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  return session;
}

function finishSession(session, now = Date.now()) {
  if (session.status !== STATUS.RUNNING) {
    throw new Error(`Sitzung ist nicht aktiv (Status: ${session.status})`);
  }
  const result = gradeExam(session.questions, session.answers);
  session.status = STATUS.FINISHED;
  session.finishedAt = now;
  session.result = result;
  return result;
}

function abortSession(session, now = Date.now()) {
  if (session.status !== STATUS.RUNNING) {
    throw new Error(`Sitzung ist nicht aktiv (Status: ${session.status})`);
  }
  session.status = STATUS.ABORTED;
  session.finishedAt = now;
  return session;
}

module.exports = { STATUS, startSession, isExpired, saveAnswer, finishSession, abortSession };
