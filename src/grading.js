'use strict';

// Notenschlüssel in Prozent der erreichbaren Punkte (angelehnt an den IHK-Schlüssel).
const GRADE_SCALE = Object.freeze([
  Object.freeze({ min: 92, grade: 1, label: 'sehr gut' }),
  Object.freeze({ min: 81, grade: 2, label: 'gut' }),
  Object.freeze({ min: 67, grade: 3, label: 'befriedigend' }),
  Object.freeze({ min: 50, grade: 4, label: 'ausreichend' }),
  Object.freeze({ min: 30, grade: 5, label: 'mangelhaft' }),
  Object.freeze({ min: 0, grade: 6, label: 'ungenügend' }),
]);

const PASSING_GRADE = 4;

function scoreAnswers(questions, answers = {}) {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new TypeError('questions muss ein nicht leeres Array sein');
  }
  let achieved = 0;
  let max = 0;
  for (const question of questions) {
    const points = question.points ?? 1;
    if (!Number.isFinite(points) || points < 0) {
      throw new RangeError(`Ungültige Punktzahl für Frage ${question.id}`);
    }
    max += points;
    if (Object.hasOwn(answers, question.id) && answers[question.id] === question.correct) {
      achieved += points;
    }
  }
  return { achieved, max };
}

function toPercentage(achieved, max) {
  if (!(max > 0)) {
    throw new RangeError('max muss größer als 0 sein');
  }
  if (achieved === max && Number.isFinite(max)) {
    return 100;
  }
  return (achieved * 100) / max;
}

function gradeFor(percentage) {
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    throw new RangeError('percentage muss zwischen 0 und 100 liegen');
  }
  for (const step of GRADE_SCALE) {
    if (percentage >= step.min) {
      return { grade: step.grade, label: step.label };
    }
  }
  const lowest = GRADE_SCALE[GRADE_SCALE.length - 1];
  return { grade: lowest.grade, label: lowest.label };
}

function gradeExam(questions, answers) {
  const { achieved, max } = scoreAnswers(questions, answers);
  const percentage = toPercentage(achieved, max);
  const { grade, label } = gradeFor(percentage);
  return { achieved, max, percentage, grade, label, passed: grade <= PASSING_GRADE };
}

module.exports = { GRADE_SCALE, PASSING_GRADE, scoreAnswers, toPercentage, gradeFor, gradeExam };
