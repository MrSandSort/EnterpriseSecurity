import { createServer } from 'node:http';
import pg from 'pg';

const pool = new pg.Pool({ max: 8, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
const categories = ['Electrical', 'Plumbing', 'Heating & cooling', 'General'];
const priorities = ['Normal', 'High', 'Urgent'];
const statuses = ['Open', 'In progress', 'Resolved'];

pool.on('error', (error) => console.error('Idle database connection failed', error.message));

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const mediaType = request.headers['content-type']?.split(';', 1)[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    request.resume();
    throw new HttpError(415, 'Send the request as JSON.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) {
      request.resume();
      throw new HttpError(413, 'The request body is too large.');
    }
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request body must contain valid JSON.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'The request body must be a JSON object.');
  }
  return body;
}

function readText(body, field, maxLength) {
  const value = typeof body[field] === 'string' ? body[field].trim() : '';
  if (!value || value.length > maxLength || value.includes('\0')) {
    throw new HttpError(400, `${field[0].toUpperCase()}${field.slice(1)} must contain 1 to ${maxLength} characters.`);
  }
  return value;
}

const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (request.method === 'GET' && path === '/readyz') {
      await pool.query('SELECT 1 FROM requests LIMIT 1');
      return send(response, 200, { ready: true });
    }

    if (path === '/api/requests' && request.method === 'GET') {
      const { rows } = await pool.query('SELECT * FROM requests ORDER BY id DESC');
      return send(response, 200, rows);
    }

    if (path === '/api/requests' && request.method === 'POST') {
      const body = await readJson(request);
      if (!categories.includes(body.category) || !priorities.includes(body.priority)) {
        throw new HttpError(400, 'Choose a valid category and priority.');
      }
      const { rows: [created] } = await pool.query(
        'INSERT INTO requests (title, location, category, priority, description) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [readText(body, 'title', 100), readText(body, 'location', 80), body.category, body.priority, readText(body, 'description', 1000)],
      );
      return send(response, 201, created);
    }

    const match = /^\/api\/requests\/(\d+)$/.exec(path);
    if (match && request.method === 'PATCH') {
      const id = Number(match[1]);
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
        throw new HttpError(404, 'Request not found.');
      }
      const { status } = await readJson(request);
      if (!statuses.includes(status)) {
        throw new HttpError(400, 'Choose a valid status.');
      }
      const { rows: [updated] } = await pool.query(
        'UPDATE requests SET status = $1 WHERE id = $2 RETURNING *',
        [status, id],
      );
      if (!updated) throw new HttpError(404, 'Request not found.');
      return send(response, 200, updated);
    }

    request.resume();
    return send(response, 404, { error: 'Endpoint not found.' });
  } catch (error) {
    if (error instanceof HttpError) return send(response, error.status, { error: error.message });
    console.error('API request failed', error.message);
    return send(response, 503, { error: 'The service is temporarily unavailable.' });
  }
});

server.requestTimeout = 15000;
server.listen(3000, () => console.info('Facilities API listening on port 3000'));

process.on('SIGTERM', () => {
  server.close(async () => {
    await pool.end();
  });
});
