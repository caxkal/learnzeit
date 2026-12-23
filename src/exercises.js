// Serlo's Berlin curriculum is incomplete. Grades 5–12 use its Bavarian
// Gymnasium taxonomy; primary grades use broad arithmetic categories.
export const gradeTopics = {
  1: [{ id: 1292, title: 'Addition' }, { id: 1293, title: 'Subtraktion' }],
  2: [{ id: 1292, title: 'Addition' }, { id: 1293, title: 'Subtraktion' }, { id: 1294, title: 'Multiplikation' }, { id: 1295, title: 'Division' }],
  3: [{ id: 1292, title: 'Addition' }, { id: 1293, title: 'Subtraktion' }, { id: 1294, title: 'Multiplikation' }, { id: 1295, title: 'Division' }],
  4: [{ id: 1292, title: 'Addition' }, { id: 1293, title: 'Subtraktion' }, { id: 1294, title: 'Multiplikation' }, { id: 1295, title: 'Division' }],
};

export const gradeRoots = {
  5: 16043, 6: 16067, 7: 16080, 8: 16081,
  9: 16102, 10: 16107, 11: 16109, 12: 16111,
};

export const subjectRoots = {
  german: 210462,
  english: 25979,
  biology: 23362,
  physics: 41107,
  chemistry: 18230,
  french: 227992,
};

export async function fetchTopic(id, signal, after = null) {
  const query = after === null ? '' : `?after=${encodeURIComponent(after)}`;
  const response = await fetch(`/api/topics/${id}${query}`, { signal });
  if (!response.ok) throw new Error(`Exercise service returned HTTP ${response.status}`);
  const result = await response.json();
  if (!result || !Array.isArray(result.nodes) || !Number.isInteger(result.totalCount)
      || typeof result.pageInfo?.hasNextPage !== 'boolean'
      || (result.pageInfo.hasNextPage && (typeof result.pageInfo.endCursor !== 'string' || !result.pageInfo.endCursor))) {
    throw new Error('Exercise service returned invalid data');
  }
  return result;
}

function isTextNode(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'math') return typeof node.src === 'string';
  if (typeof node.text === 'string') return true;
  return (['p', 'h', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote'].includes(node.type)
      || (node.type === 'a' && resolveLink(node.href)))
    && Array.isArray(node.children) && node.children.every(isTextNode);
}

export function resolveLink(href) {
  if (typeof href !== 'string') return null;
  try {
    const url = new URL(href, 'https://de.serlo.org/');
    return url.protocol === 'https:' ? url.href : null;
  } catch (error) {
    return null;
  }
}

export function isRenderable(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.plugin === 'rows') return Array.isArray(node.state) && node.state.every(isRenderable);
  if (node.plugin === 'text') return Array.isArray(node.state) && node.state.every(isTextNode);
  return false;
}

function hasContent(node) {
  if (!node || typeof node !== 'object') return false;
  if (typeof node.text === 'string') return Boolean(node.text.trim());
  if (node.type === 'math') return Boolean(node.src?.trim());
  if (Array.isArray(node.children)) return node.children.some(hasContent);
  if (Array.isArray(node.state)) return node.state.some(hasContent);
  return false;
}

function numericAnswers(interactive) {
  if (interactive?.plugin !== 'inputExercise'
      || interactive.state?.type !== 'input-number-exact-match-challenge'
      || interactive.state.unit) return [];
  const answers = interactive.state.answers;
  if (!Array.isArray(answers)) return [];
  return answers.filter(answer => answer.isCorrect && /^-?\d+(?:[.,]\d+)?$/.test(String(answer.value).trim()))
    .map(answer => Number(String(answer.value).replace(',', '.')));
}

function getInteraction(interactive) {
  const numeric = numericAnswers(interactive);
  if (numeric.length) return { answerType: 'numeric', answers: numeric };
  if (interactive?.plugin === 'inputExercise'
      && interactive.state?.type === 'input-string-normalized-match-challenge'
      && !interactive.state.unit && Array.isArray(interactive.state.answers)) {
    const answers = interactive.state.answers
      .filter(answer => answer.isCorrect && typeof answer.value === 'string' && answer.value.trim())
      .map(answer => answer.value);
    if (answers.length) return { answerType: 'text', answers };
  }
  if (interactive?.plugin === 'scMcExercise' && interactive.state?.isSingleChoice === true
      && Array.isArray(interactive.state.answers) && interactive.state.answers.length >= 2
      && interactive.state.answers.every(answer => typeof answer.isCorrect === 'boolean'
        && isRenderable(answer.content) && hasContent(answer.content))) {
    const answers = interactive.state.answers
      .map((answer, index) => answer.isCorrect ? String(index) : null).filter(answer => answer !== null);
    if (answers.length === 1) {
      return { answerType: 'choice', answers, choices: interactive.state.answers.map(answer => answer.content) };
    }
  }
  return null;
}

function getExercise(node, group, source, index) {
  if (node?.plugin !== 'exercise' || !isRenderable(node.state?.content)) return null;
  if (group && !isRenderable(group)) return null;
  const interaction = getInteraction(node.state.interactive);
  if (node.state.interactive && !interaction) return null;
  const steps = node.state.solution?.state?.steps;
  const solution = isRenderable(steps) && hasContent(steps) ? steps : null;
  if (!interaction && !solution) return null;
  return {
    id: `${source.id}-${index}`,
    group,
    content: node.state.content,
    solution,
    ...(interaction || { answerType: 'manual', answers: [] }),
    source: `https://de.serlo.org${source.alias}`,
    title: source.title,
  };
}

export function extractExercises(source) {
  if (!['Exercise', 'ExerciseGroup'].includes(source.__typename)
      || source.trashed !== false || source.currentRevision?.trashed !== false
      || source.licenseId !== 1 || !source.currentRevision?.content
      || !/^\/(?![\\/])/.test(source.alias || '')) return [];
  let document;
  try {
    document = JSON.parse(source.currentRevision.content).document;
  } catch (error) {
    console.warn(`Invalid Serlo exercise ${source.id}:`, error);
    return [];
  }
  if (document?.plugin === 'exercise') {
    const exercise = getExercise(document, null, source, 0);
    return exercise ? [exercise] : [];
  }
  if (document?.plugin !== 'exerciseGroup' || !Array.isArray(document.state?.exercises)) return [];
  return document.state.exercises
    .map((exercise, index) => getExercise(exercise, document.state.content, source, index))
    .filter(Boolean);
}

export function matchesAnswer(value, answers) {
  const normalized = value.trim().replace(',', '.');
  return /^-?\d+(?:\.\d+)?$/.test(normalized) && answers.includes(Number(normalized));
}

export function matchesExerciseAnswer(exercise, value) {
  if (exercise.answerType === 'choice') return exercise.answers.includes(value);
  if (exercise.answerType === 'text') {
    const normalize = text => text.replace(/[\s\u00a0]+/g, ' ').trim().toUpperCase();
    return Boolean(normalize(value)) && exercise.answers.some(answer => normalize(answer) === normalize(value));
  }
  return matchesAnswer(value, exercise.answers);
}

export function createExerciseSearch(topicId) {
  return {
    queue: [{ id: topicId, after: null }],
    visited: new Set([topicId]),
    cursors: new Set(),
    seenExercises: new Set(),
    pending: [],
  };
}

export function hasMoreExercises(search) {
  return search && (search.pending.length > 0 || search.queue.length > 0);
}

export async function loadExercisePage(search, signal) {
  const next = {
    queue: [...search.queue],
    visited: new Set(search.visited),
    cursors: new Set(search.cursors),
    seenExercises: new Set(search.seenExercises),
    pending: [...search.pending],
  };
  let requests = 0;
  while (next.queue.length && next.pending.length < 10 && requests < 20) {
    const { id, after } = next.queue.shift();
    const result = await fetchTopic(id, signal, after);
    requests++;
    if (result.pageInfo.hasNextPage) {
      const cursor = result.pageInfo.endCursor;
      const cursorKey = `${id}:${cursor}`;
      if (next.cursors.has(cursorKey)) throw new Error('Exercise service repeated a pagination cursor');
      next.cursors.add(cursorKey);
      next.queue.unshift({ id, after: cursor });
    }
    for (const node of result.nodes) {
      if (node.__typename === 'TaxonomyTerm' && node.trashed === false) {
        if (!next.visited.has(node.id)) {
          next.visited.add(node.id);
          next.queue.push({ id: node.id, after: null });
        }
      }
      else {
        for (const exercise of extractExercises(node)) {
          if (!next.seenExercises.has(exercise.id)) {
            next.seenExercises.add(exercise.id);
            next.pending.push(exercise);
          }
        }
      }
    }
  }
  for (let i = next.pending.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next.pending[i], next.pending[j]] = [next.pending[j], next.pending[i]];
  }
  const exercises = next.pending.splice(0, 10);
  return { exercises, search: next, searchLimitReached: requests === 20 && next.queue.length > 0 };
}
