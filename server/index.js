const http = require('http');
const { generateQuestions, GenerationError } = require('./generate');

const generationTimeoutMs = 10 * 60 * 1000;

const query = `
  query Children($id: Int!, $after: String) {
    uuid(id: $id) {
      __typename
      ... on TaxonomyTerm {
        children(first: 100, after: $after) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            __typename id title alias trashed
            ... on Exercise { licenseId currentRevision { content trashed } }
            ... on ExerciseGroup { licenseId currentRevision { content trashed } }
          }
        }
      }
    }
  }
`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/api/generate') {
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      res.writeHead(415).end();
      return;
    }
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) {
          if (!tooLarge) res.writeHead(413).end();
          tooLarge = true;
        } else {
          chunks.push(chunk);
        }
      }
    } catch (error) {
      if (!res.destroyed && !res.writableEnded) res.writeHead(400).end();
      return;
    }
    if (tooLarge) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), generationTimeoutMs);
    res.on('close', () => { if (!res.writableEnded) controller.abort(); });
    try {
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch (error) {
        throw new GenerationError('Invalid JSON request.', 400);
      }
      const questions = await generateQuestions(input, controller.signal);
      if (!res.destroyed) {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ questions }));
      }
    } catch (error) {
      if (!res.destroyed) {
        const status = error instanceof GenerationError ? error.status : controller.signal.aborted ? 504 : 500;
        const message = error instanceof GenerationError ? error.message
          : controller.signal.aborted ? 'AI generation timed out after 10 minutes. Try a faster model or fewer questions.' : 'AI generation failed.';
        if (status === 500) console.error('AI generation failed:', error);
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: message }));
      }
    } finally {
      clearTimeout(timer);
    }
    return;
  }
  if (req.method !== 'GET' || !/^\/api\/topics\/[1-9]\d{0,8}$/.test(url.pathname)) {
    res.writeHead(404).end();
    return;
  }
  const cursors = url.searchParams.getAll('after');
  if (cursors.length > 1 || (cursors.length && (!cursors[0] || cursors[0].length > 1024))) {
    res.writeHead(400).end();
    return;
  }

  try {
    const id = Number(url.pathname.split('/').pop());
    const response = await fetch('https://api.serlo.org/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables: { id, after: cursors[0] || null } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Serlo returned HTTP ${response.status}`);
    const result = await response.json();
    if (result.errors || !result.data?.uuid?.children) {
      throw new Error('Serlo returned an invalid topic');
    }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(result.data.uuid.children));
  } catch (error) {
    console.error('Serlo request failed:', error.message);
    res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Unable to retrieve exercises from Serlo.' }));
  }
});

if (require.main === module) {
  server.listen(3001, '127.0.0.1', () => {
    console.log('Exercise API listening at http://localhost:3001');
  });
}

module.exports = server;
