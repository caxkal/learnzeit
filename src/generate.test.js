const { generateQuestions, validateQuestions } = require('../server/generate');
const http = require('http');
const server = require('../server');

const request = { subject: 'math', grade: 4, topic: 'Addition', count: 7, language: 'de' };
const questions = Array.from({ length: 7 }, (_, index) => ({
  prompt: `Question ${index}`, choices: ['1', '2', '3', '4'], answerIndex: 1, explanation: 'Explanation',
}));
const originalEnv = process.env;
const originalFetch = global.fetch;

function post(body, contentType = 'application/json') {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: server.address().port, path: '/api/generate', method: 'POST',
      headers: { 'content-type': contentType },
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

beforeAll(done => { server.listen(0, '127.0.0.1', done); });
afterAll(done => { server.close(done); });

beforeEach(() => {
  process.env = { ...originalEnv };
  delete process.env.OLLAMA_THINK;
  global.fetch = jest.fn();
});

afterEach(() => {
  process.env = originalEnv;
  global.fetch = originalFetch;
});

it('generates validated questions with local Ollama', async () => {
  process.env.AI_PROVIDER = 'ollama';
  process.env.OLLAMA_MODEL = 'local-model';
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ message: { content: JSON.stringify({ questions }) } }) });
  expect(await generateQuestions(request)).toEqual(questions);
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('http://127.0.0.1:11434/api/chat');
  expect(JSON.parse(options.body)).toMatchObject({
    model: 'local-model', stream: false, think: false,
    format: { properties: { questions: { minItems: 7, maxItems: 7 } } },
  });
});

it('allows Ollama thinking mode to be enabled and rejects invalid settings', async () => {
  Object.assign(process.env, { AI_PROVIDER: 'ollama', OLLAMA_MODEL: 'local-model', OLLAMA_THINK: 'true' });
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ message: { content: JSON.stringify({ questions }) } }) });
  await generateQuestions(request);
  expect(JSON.parse(global.fetch.mock.calls[0][1].body).think).toBe(true);
  process.env.OLLAMA_THINK = 'invalid';
  await expect(generateQuestions(request)).rejects.toThrow('OLLAMA_THINK must be true or false');
});

it.each([
  ['openai', 'https://api.openai.com/v1/chat/completions'],
  ['azure', 'https://example.openai.azure.com/openai/deployments/school-model/chat/completions?api-version=2024-10-21'],
])('uses the correct %s endpoint and authentication', async (provider, expectedUrl) => {
  Object.assign(process.env, {
    AI_PROVIDER: provider, OPENAI_MODEL: 'model', OPENAI_API_KEY: 'test-key',
    AZURE_OPENAI_ENDPOINT: 'https://example.openai.azure.com',
    AZURE_OPENAI_DEPLOYMENT: 'school-model', AZURE_OPENAI_API_KEY: 'test-key',
  });
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ questions }) } }] }) });
  expect(await generateQuestions(request)).toEqual(questions);
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe(expectedUrl);
  expect(options.redirect).toBe('error');
  expect(provider === 'azure' ? options.headers['api-key'] : options.headers.Authorization)
    .toBe(provider === 'azure' ? 'test-key' : 'Bearer test-key');
});

it('rejects invalid input and malformed AI output rather than scoring it', async () => {
  await expect(generateQuestions({ ...request, grade: 13 })).rejects.toMatchObject({ status: 400 });
  expect(() => validateQuestions(questions, 7)).toThrow('invalid number');
  expect(() => validateQuestions({ questions: [{ ...questions[0], choices: ['1', '1', '3', '4'] }, ...questions.slice(1)] }, 7))
    .toThrow('invalid question');
});

it('does not send Azure credentials to an untrusted endpoint', async () => {
  Object.assign(process.env, {
    AI_PROVIDER: 'azure', AZURE_OPENAI_ENDPOINT: 'https://example.com',
    AZURE_OPENAI_DEPLOYMENT: 'school-model', AZURE_OPENAI_API_KEY: 'test-key',
  });
  await expect(generateQuestions(request)).rejects.toMatchObject({ status: 503 });
  expect(global.fetch).not.toHaveBeenCalled();
});

it('surfaces configuration and provider errors without returning their response body', async () => {
  delete process.env.AI_PROVIDER;
  await expect(generateQuestions(request)).rejects.toThrow('AI_PROVIDER');
  Object.assign(process.env, { AI_PROVIDER: 'openai', OPENAI_MODEL: 'model', OPENAI_API_KEY: 'test-key' });
  global.fetch.mockResolvedValue({ ok: false, status: 401 });
  await expect(generateQuestions(request)).rejects.toThrow('HTTP 401');
});

it.each([
  ['ollama', 'ollama list'],
  ['openai', 'OPENAI_MODEL'],
  ['azure', 'deployment name'],
])('provides actionable %s 404 guidance without exposing provider responses', async (provider, guidance) => {
  Object.assign(process.env, {
    AI_PROVIDER: provider, OLLAMA_MODEL: 'model', OPENAI_MODEL: 'model', OPENAI_API_KEY: 'test-key',
    AZURE_OPENAI_ENDPOINT: 'https://example.openai.azure.com',
    AZURE_OPENAI_DEPLOYMENT: 'model', AZURE_OPENAI_API_KEY: 'test-key',
  });
  const json = jest.fn().mockResolvedValue({ error: 'sensitive detail' });
  global.fetch.mockResolvedValue({ ok: false, status: 404, json });
  await expect(generateQuestions(request)).rejects.toThrow(guidance);
  expect(json).not.toHaveBeenCalled();
});

it('serves generated questions through the local API and rejects invalid requests', async () => {
  Object.assign(process.env, { AI_PROVIDER: 'ollama', OLLAMA_MODEL: 'local-model' });
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ message: { content: JSON.stringify({ questions }) } }) });
  const response = await post(JSON.stringify(request));
  expect(response.status).toBe(200);
  expect(JSON.parse(response.data).questions).toEqual(questions);
  expect((await post(JSON.stringify(request), 'text/plain')).status).toBe(415);
  expect((await post('{')).status).toBe(400);
  expect((await post('x'.repeat(4097))).status).toBe(413);
});

it('allows a slow model over two minutes and times out after ten minutes', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  Object.assign(process.env, { AI_PROVIDER: 'ollama', OLLAMA_MODEL: 'local-model' });
  let start;
  const started = new Promise(resolve => { start = resolve; });
  let signal;
  global.fetch.mockImplementation((url, options) => new Promise((resolve, reject) => {
    signal = options.signal;
    signal.addEventListener('abort', () => reject(new Error('aborted')));
    start();
  }));
  try {
    const result = post(JSON.stringify(request));
    await started;
    jest.advanceTimersByTime(120001);
    expect(signal.aborted).toBe(false);
    jest.advanceTimersByTime(600000 - 120001);
    const response = await result;
    expect(signal.aborted).toBe(true);
    expect(response.status).toBe(504);
    expect(JSON.parse(response.data).error).toContain('10 minutes');
  } finally {
    jest.useRealTimers();
  }
});
