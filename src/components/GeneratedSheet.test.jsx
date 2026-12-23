import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import GeneratedSheet from './GeneratedSheet';

const questions = Array.from({ length: 8 }, (_, index) => ({
  prompt: `Question ${index}`, choices: ['one', 'two', 'three', 'four'], answerIndex: 1, explanation: 'Explanation',
}));
const t = {
  generated: 'AI worksheet', answer: 'Your answer', correct: 'Correct', incorrect: 'Incorrect',
  unanswered: 'Unanswered', subject: 'Subject', grade: 'Grade', subjects: { math: 'Math' },
  challenge: 'Challenge', option: 'Option', retry: 'Try again', aiSource: 'AI-generated exercise',
};
let div;
let print;
const originalFetch = global.fetch;

beforeEach(() => {
  div = document.createElement('div');
  document.body.appendChild(div);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ questions }) });
  print = jest.fn();
  act(() => { ReactDOM.render(<GeneratedSheet subject="math" grade={4} topic="Addition" language="en"
    t={t} onActiveChange={() => {}} challengeActive={false} print={print} />, div); });
});

afterEach(() => {
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
  global.fetch = originalFetch;
});

function button(name) {
  return [...div.querySelectorAll('button')].find(item => item.textContent === name);
}

it('shows questions first and reveals results only for answered questions', async () => {
  await act(async () => { button('Generate questions').click(); });
  const practice = div.querySelector('.generated-ui');
  const items = practice.querySelectorAll('.exercises > li');
  expect(items).toHaveLength(8);
  expect(practice.textContent).not.toContain('Correct answer:');
  expect(practice.textContent).not.toContain('Explanation');
  expect(div.querySelector('.review-questions')).toBeNull();
  act(() => { Simulate.change(items[0].querySelectorAll('input')[1]); });
  act(() => { Simulate.change(items[1].querySelectorAll('input')[0]); });
  act(() => { button('Check answers').click(); });
  expect(items[0].textContent).toContain('Correct answer: two');
  expect(items[0].textContent).toContain('Explanation');
  expect(items[0].textContent).toContain('Correct');
  expect(items[1].textContent).toContain('Incorrect');
  expect(items[2].textContent).toContain('Unanswered');
  expect(items[2].textContent).not.toContain('Correct answer:');
  expect(items[2].textContent).not.toContain('Explanation');
  expect(practice.textContent).toContain('Result: 1 / 8 points');
});

it('allows optional review and uses corrected answers for scoring', async () => {
  await act(async () => { button('Generate questions').click(); });
  act(() => { button('Review and edit questions (adult)').click(); });
  expect(div.textContent).toContain('Review questions and answers');
  const radio = div.querySelector('input[name="correct-0"]');
  act(() => { Simulate.change(radio); });
  act(() => { button('Back to practice').click(); });
  act(() => { Simulate.change(div.querySelector('input[name="practice-0"]')); });
  act(() => { button('Check answers').click(); });
  expect(div.textContent).toContain('Result: 1 / 8 points');
});

it('prints either worksheet or answer key from practice', async () => {
  await act(async () => { button('Generate questions').click(); });
  act(() => { button('Print worksheet').click(); button('Print answer key').click(); });
  expect(print.mock.calls).toEqual([[false], [true]]);
});

it('can start a timed test without opening review', async () => {
  await act(async () => { button('Generate questions').click(); });
  act(() => { button('Start test').click(); });
  act(() => { button('Start challenge').click(); });
  expect(div.querySelector('[role="timer"]').textContent).toContain('40:00');
  expect(div.querySelectorAll('.challenge .exercises > li')).toHaveLength(8);
});

it('shows provider errors and does not present an empty sheet', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 503, json: async () => ({ error: 'Missing server configuration: AI_PROVIDER.' }) });
  await act(async () => { button('Generate questions').click(); });
  expect(div.querySelector('[role="alert"]').textContent).toContain('AI_PROVIDER');
  expect(div.querySelector('.review-questions')).toBeNull();
});
