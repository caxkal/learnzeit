import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import App from './components/App';
import { loadExercisePage } from './exercises';

jest.mock('./exercises', () => ({
  ...jest.requireActual('./exercises'),
  loadExercisePage: jest.fn(),
}));

afterEach(() => {
  loadExercisePage.mockReset();
});

it('renders without crashing', () => {
  const div = document.createElement('div');
  ReactDOM.render(<App />, div);
  ReactDOM.unmountComponentAtNode(div);
});

it('loads unfiltered topics for a selected subject', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true, json: async () => ({
      totalCount: 1, nodes: [{ id: 42, __typename: 'TaxonomyTerm', trashed: false, title: 'Französisch üben' }],
      pageInfo: { hasNextPage: false, endCursor: null },
    }),
  });
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<App />, div); });
  await act(async () => {
    const subject = div.querySelectorAll('select')[1];
    subject.value = 'french';
    subject.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(global.fetch.mock.calls[0][0]).toBe('/api/topics/227992');
  expect(div.textContent).toContain('nicht nach Klassenstufen gefiltert');
  expect(div.querySelectorAll('select')[3].textContent).toContain('Französisch üben');
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
  delete global.fetch;
});

it('navigates between pages without losing answers or fetching them again', async () => {
  const emptySearch = { pending: [], queue: [] };
  const makeExercise = id => ({
    id, content: { plugin: 'text', state: [{ type: 'p', children: [{ text: `Exercise ${id}` }] }] },
    answers: [7], solution: null, source: 'https://de.serlo.org/1', title: 'Source',
  });
  loadExercisePage
    .mockResolvedValueOnce({ exercises: [makeExercise('first')], search: { ...emptySearch, pending: ['more'] } })
    .mockResolvedValueOnce({ exercises: [makeExercise('second')], search: emptySearch });
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<App />, div); });
  const topic = div.querySelectorAll('select')[3];
  act(() => {
    topic.value = '1292';
    topic.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const button = text => [...div.querySelectorAll('button')].find(item => item.textContent === text);
  await act(async () => { button('Übungsblatt erstellen').click(); });
  const input = div.querySelector('input');
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '7');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    button('Antworten prüfen').click();
  });
  expect(div.textContent).toContain('Richtig');
  await act(async () => { button('Weiter').click(); });
  expect(div.textContent).toContain('Exercise second');
  expect(button('Weiter').disabled).toBe(true);
  expect(div.textContent).toContain('Keine weiteren Aufgaben gefunden.');
  act(() => button('Zurück').click());
  expect(div.querySelector('input').value).toBe('7');
  expect(div.textContent).toContain('Richtig');
  act(() => button('Weiter').click());
  expect(loadExercisePage).toHaveBeenCalledTimes(2);
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
});

it('allows searching further when a batch contains no supported exercises', async () => {
  const more = { pending: [], queue: [{ id: 2, after: null }] };
  loadExercisePage
    .mockResolvedValueOnce({ exercises: [], search: more, searchLimitReached: true })
    .mockResolvedValueOnce({
      exercises: [{
        id: 'later', content: { plugin: 'text', state: [{ type: 'p', children: [{ text: 'Later exercise' }] }] },
        answers: [7], solution: null, source: 'https://de.serlo.org/1', title: 'Source',
      }],
      search: { pending: [], queue: [] },
    });
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<App />, div); });
  act(() => {
    const topic = div.querySelectorAll('select')[3];
    topic.value = '1292';
    topic.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const button = text => [...div.querySelectorAll('button')].find(item => item.textContent === text);
  await act(async () => { button('Übungsblatt erstellen').click(); });
  expect(div.textContent).toContain('Du kannst weitersuchen.');
  await act(async () => { button('Weiter suchen').click(); });
  expect(div.textContent).toContain('Later exercise');
  expect(button('Weiter').disabled).toBe(true);
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
});

it('discards an in-flight page when the grade changes', async () => {
  let finish;
  loadExercisePage.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<App />, div); });
  act(() => {
    const topic = div.querySelectorAll('select')[3];
    topic.value = '1292';
    topic.dispatchEvent(new Event('change', { bubbles: true }));
  });
  act(() => {
    [...div.querySelectorAll('button')].find(item => item.textContent === 'Übungsblatt erstellen').click();
  });
  const signal = loadExercisePage.mock.calls[0][1];
  act(() => {
    const grade = div.querySelectorAll('select')[2];
    grade.value = '2';
    grade.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(signal.aborted).toBe(true);
  await act(async () => {
    finish({ exercises: [{ id: 'stale' }], search: { pending: [], queue: [] } });
  });
  expect(div.querySelector('.exercises')).toBeNull();
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
});

it('keeps already loaded pages accessible after a later request fails', async () => {
  const search = { pending: ['more'], queue: [] };
  const item = id => ({
    id, content: { plugin: 'text', state: [{ type: 'p', children: [{ text: id }] }] },
    answers: [7], solution: null, source: 'https://de.serlo.org/1', title: 'Source',
  });
  loadExercisePage
    .mockResolvedValueOnce({ exercises: [item('first')], search })
    .mockResolvedValueOnce({ exercises: [item('second')], search })
    .mockRejectedValueOnce(new Error('Network failed'));
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<App />, div); });
  act(() => {
    const topic = div.querySelectorAll('select')[3];
    topic.value = '1292';
    topic.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const button = text => [...div.querySelectorAll('button')].find(item => item.textContent === text);
  await act(async () => { button('Übungsblatt erstellen').click(); });
  await act(async () => { button('Weiter').click(); });
  await act(async () => { button('Weiter').click(); });
  expect(div.querySelector('[role="alert"]')).not.toBeNull();
  act(() => button('Zurück').click());
  expect(div.textContent).toContain('first');
  expect(button('Weiter').disabled).toBe(false);
  act(() => button('Weiter').click());
  expect(div.textContent).toContain('second');
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
  consoleError.mockRestore();
});
