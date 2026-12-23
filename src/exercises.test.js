import { createExerciseSearch, extractExercises, hasMoreExercises, loadExercisePage, matchesAnswer, matchesExerciseAnswer } from './exercises';

const text = value => ({ plugin: 'text', state: [{ type: 'p', children: [{ text: value }] }] });
const rows = value => ({ plugin: 'rows', state: [text(value)] });
const exercise = {
  plugin: 'exercise',
  state: {
    content: rows('2 + 5 = ?'),
    interactive: {
      plugin: 'inputExercise',
      state: {
        type: 'input-number-exact-match-challenge',
        unit: '',
        answers: [{ value: '7', isCorrect: true }, { value: '8', isCorrect: false }],
      },
    },
  },
};
const source = {
  __typename: 'ExerciseGroup', id: 1, title: 'Addition', alias: '/mathe/1', trashed: false,
  licenseId: 1,
  currentRevision: { trashed: false, content: JSON.stringify({ document: {
    plugin: 'exerciseGroup', state: { content: rows('Calculate'), exercises: [exercise] },
  } }) },
};

afterEach(() => {
  delete global.fetch;
});

it('extracts attributed, supported numeric exercises and checks answers', () => {
  const [item] = extractExercises(source);
  expect(item.source).toBe('https://de.serlo.org/mathe/1');
  expect(item.answers).toEqual([7]);
  expect(matchesAnswer('7,0', item.answers)).toBe(true);
  expect(matchesAnswer('8', item.answers)).toBe(false);
  expect(matchesAnswer('', item.answers)).toBe(false);
  expect(matchesAnswer('7abc', item.answers)).toBe(false);
});

it('excludes other licenses and exercises whose interactive format cannot be rendered', () => {
  expect(extractExercises({ ...source, licenseId: 2 })).toEqual([]);
  expect(extractExercises({ ...source, trashed: true })).toEqual([]);
  expect(extractExercises({ ...source, currentRevision: { ...source.currentRevision, trashed: true } })).toEqual([]);
  expect(extractExercises({ ...source, alias: '/\\example.com' })).toEqual([]);
  const unsupported = {
    ...source,
    currentRevision: { trashed: false, content: JSON.stringify({ document: {
      plugin: 'exercise',
      state: { ...exercise.state, interactive: { plugin: 'choiceExercise', state: {} }, solution: { state: { steps: rows('7') } } },
    } }) },
  };
  expect(extractExercises(unsupported)).toEqual([]);
});

it('includes a manual exercise only when its prompt and solution are renderable', () => {
  const manual = { ...source, __typename: 'Exercise', currentRevision: { trashed: false, content: JSON.stringify({
    document: { plugin: 'exercise', state: { content: rows('Explain'), solution: { state: { steps: rows('Solution') } } } },
  }) } };
  expect(extractExercises(manual)).toHaveLength(1);
  const unsupported = { ...manual, currentRevision: { trashed: false, content: JSON.stringify({
    document: { plugin: 'exercise', state: { content: { plugin: 'image', state: {} }, solution: { state: { steps: rows('Solution') } } } },
  }) } };
  expect(extractExercises(unsupported)).toEqual([]);
  const withLink = { ...manual, currentRevision: { trashed: false, content: JSON.stringify({
    document: { plugin: 'exercise', state: { content: rows('Explain'), solution: { state: { steps: {
      plugin: 'text', state: [{ type: 'p', children: [{ type: 'a', href: '/1595', children: [{ text: 'Integral' }] }] }],
    } } } } },
  }) } };
  expect(extractExercises(withLink)).toHaveLength(1);
  const unsafe = JSON.parse(withLink.currentRevision.content);
  unsafe.document.state.solution.state.steps.state[0].children[0].href = 'javascript:alert(1)';
  expect(extractExercises({ ...withLink, currentRevision: { trashed: false, content: JSON.stringify(unsafe) } })).toEqual([]);
  const empty = { ...manual, currentRevision: { trashed: false, content: JSON.stringify({
    document: { plugin: 'exercise', state: { content: rows('Explain'), solution: { state: { steps: rows('') } } } },
  }) } };
  expect(extractExercises(empty)).toEqual([]);
});

it('checks supported single-choice and normalized text answers', () => {
  const itemWith = interactive => extractExercises({ ...source, __typename: 'Exercise', currentRevision: {
    trashed: false, content: JSON.stringify({ document: { plugin: 'exercise', state: { content: rows('Question'), interactive } } }),
  } });
  const [choice] = itemWith({ plugin: 'scMcExercise', state: { isSingleChoice: true, answers: [
    { content: text('wrong'), isCorrect: false }, { content: text('right'), isCorrect: true },
  ] } });
  expect(matchesExerciseAnswer(choice, '1')).toBe(true);
  expect(matchesExerciseAnswer(choice, '0')).toBe(false);
  expect(itemWith({ plugin: 'scMcExercise', state: { isSingleChoice: false, answers: [] } })).toEqual([]);
  const [string] = itemWith({ plugin: 'inputExercise', state: {
    type: 'input-string-normalized-match-challenge', unit: '', answers: [{ value: 'J’ai parlé', isCorrect: true }],
  } });
  expect(matchesExerciseAnswer(string, '  j’ai   PARLÉ  ')).toBe(true);
  expect(matchesExerciseAnswer(string, "j'ai parlé")).toBe(false);
});

const response = (nodes, endCursor = null) => ({
  ok: true,
  json: async () => ({ totalCount: nodes.length, nodes, pageInfo: { hasNextPage: endCursor !== null, endCursor } }),
});

it('pages through buffered and remote exercises without duplicates', async () => {
  const group = (id, count) => ({
    ...source, id,
    currentRevision: { trashed: false, content: JSON.stringify({ document: {
      plugin: 'exerciseGroup', state: { content: rows('Calculate'), exercises: Array(count).fill(exercise) },
    } }) },
  });
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response([group(1, 12)], 'a+/='))
    .mockResolvedValueOnce(response([group(1, 12), group(2, 10)]));
  const first = await loadExercisePage(createExerciseSearch(1));
  const second = await loadExercisePage(first.search);
  const third = await loadExercisePage(second.search);
  const ids = [...first.exercises, ...second.exercises, ...third.exercises].map(item => item.id);
  expect([first.exercises.length, second.exercises.length, third.exercises.length]).toEqual([10, 10, 2]);
  expect(new Set(ids).size).toBe(22);
  expect(hasMoreExercises(third.search)).toBe(false);
  expect(global.fetch.mock.calls[1][0]).toBe('/api/topics/1?after=a%2B%2F%3D');
});

it('continues searching after the per-request limit without losing its place', async () => {
  global.fetch = jest.fn().mockImplementation(url => {
    const id = Number(url.split('/').pop());
    return Promise.resolve(response(id < 21 ? [{ __typename: 'TaxonomyTerm', id: id + 1, trashed: false }] : [source]));
  });
  const first = await loadExercisePage(createExerciseSearch(1));
  expect(first.exercises).toHaveLength(0);
  expect(first.searchLimitReached).toBe(true);
  expect(hasMoreExercises(first.search)).toBe(true);
  const second = await loadExercisePage(first.search);
  expect(second.exercises).toHaveLength(1);
  expect(hasMoreExercises(second.search)).toBe(false);
});

it('reports service failures without advancing the search', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 502 });
  const search = createExerciseSearch(1);
  await expect(loadExercisePage(search)).rejects.toThrow('HTTP 502');
  expect(search.queue).toEqual([{ id: 1, after: null }]);
});

it('rejects repeated source pagination cursors', async () => {
  global.fetch = jest.fn().mockResolvedValue(response([], 'same'));
  await expect(loadExercisePage(createExerciseSearch(1))).rejects.toThrow('repeated a pagination cursor');
});
