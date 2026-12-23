import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import Challenge from './Challenge';
import { loadExercisePage } from '../exercises';

jest.mock('../exercises', () => ({
  ...jest.requireActual('../exercises'),
  loadExercisePage: jest.fn(),
}));

const text = value => ({ plugin: 'text', state: [{ type: 'p', children: [{ text: value }] }] });
const question = (id, manual = false) => ({
  id, content: text(`Question ${id}`), solution: manual ? text('Manual model solution') : null,
  answerType: manual ? 'manual' : 'numeric', answers: manual ? [] : [7],
  source: 'https://de.serlo.org/1', title: 'Source',
});
const labels = {
  challenge: 'Challenge', option: 'Option', retry: 'Retry', attribution: 'Source',
  unanswered: 'Unanswered', correct: 'Correct', incorrect: 'Incorrect',
};
const empty = { pending: [], queue: [] };
let div;

beforeEach(() => {
  div = document.createElement('div');
  document.body.appendChild(div);
});

afterEach(() => {
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
  loadExercisePage.mockReset();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

function button(name) {
  return [...div.querySelectorAll('button')].find(item => item.textContent === name);
}

it('automatically submits at the deadline and waits for manual review', async () => {
  jest.useFakeTimers('modern');
  jest.setSystemTime(new Date('2025-01-01T00:00:00Z'));
  jest.spyOn(Math, 'random').mockReturnValue(0.99);
  const active = jest.fn();
  const exercises = Array.from({ length: 7 }, (_, index) => question(String(index)));
  exercises.push(question('manual', true));
  loadExercisePage.mockResolvedValue({ exercises, search: empty });
  act(() => { ReactDOM.render(<Challenge topic={1} language="en" t={labels} onActiveChange={active} />, div); });
  await act(async () => { button('Start challenge').click(); });
  expect(div.querySelectorAll('.exercises > li')).toHaveLength(8);
  expect(div.textContent).not.toContain('Manual model solution');
  expect(div.querySelector('[role="timer"]').textContent).toContain('40:00');
  act(() => Simulate.change(div.querySelector('input'), { target: { value: '7' } }));
  act(() => {
    jest.setSystemTime(new Date('2025-01-01T00:40:00Z'));
    jest.advanceTimersByTime(250);
  });
  expect(div.textContent).toContain('submitted automatically');
  expect(div.textContent).toContain('Result: 1 / 8 points');
  expect(div.textContent).toContain('1 awaiting manual review');
  expect(div.textContent).toContain('Manual model solution');
  expect(div.querySelector('input').disabled).toBe(true);
  act(() => Simulate.change(div.querySelector('input[name="review-manual"]')));
  expect(div.textContent).toContain('Final result: 2 / 8 points');
  expect(active).toHaveBeenLastCalledWith(false);
});

it('offers continuation when the search limit is reached before seven questions', async () => {
  const more = { pending: [], queue: [{ id: 2, after: null }] };
  loadExercisePage.mockResolvedValueOnce({ exercises: [question('one')], search: more })
    .mockResolvedValueOnce({ exercises: Array.from({ length: 6 }, (_, index) => question(`next-${index}`)), search: empty });
  act(() => { ReactDOM.render(<Challenge topic={1} language="en" t={labels} onActiveChange={() => {}} />, div); });
  await act(async () => { button('Start challenge').click(); });
  expect(div.textContent).toContain('At least 7 are required');
  expect(div.querySelector('[role="timer"]')).toBeNull();
  await act(async () => { button('Continue searching').click(); });
  expect(div.querySelectorAll('.exercises > li')).toHaveLength(7);
  expect(div.querySelector('[role="timer"]')).not.toBeNull();
});

it('discards a cancelled loading request', async () => {
  let finish;
  loadExercisePage.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  act(() => { ReactDOM.render(<Challenge topic={1} language="en" t={labels} onActiveChange={() => {}} />, div); });
  act(() => button('Start challenge').click());
  const signal = loadExercisePage.mock.calls[0][1];
  act(() => button('Cancel').click());
  expect(signal.aborted).toBe(true);
  await act(async () => finish({ exercises: Array.from({ length: 7 }, (_, index) => question(String(index))), search: empty }));
  expect(div.querySelector('[role="timer"]')).toBeNull();
});
