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

function readId(value, label, optional = false) {
  if (optional && (value === null || value === undefined || value === '')) return null;
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(400, label + ' must be a valid ID.');
  }
  return id;
}

function readCode(body, field, limit) {
  const code = readText(body, field, limit).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]+$/.test(code) || code.length > limit) {
    throw new HttpError(400, 'Use letters, numbers, and hyphens for the code or tag.');
  }
  return code;
}

function readCategory(category) {
  if (!categories.includes(category)) throw new HttpError(400, 'Choose a valid category.');
  return category;
}

function sendRecords(response, rows, id) {
  if (id === null) return send(response, 200, rows);
  if (!rows.length) throw new HttpError(404, 'Record not found.');
  return send(response, 200, rows[0]);
}

async function handleBuildings(request, response, id) {
  if (request.method === 'GET') {
    const { rows } = await pool.query(
      'SELECT * FROM buildings WHERE ($1::int IS NULL OR id = $1) ORDER BY name, code',
      [id],
    );
    return sendRecords(response, rows, id);
  }

  if (request.method === 'POST' && id === null) {
    const body = await readJson(request);
    const { rows: [created] } = await pool.query(
      'INSERT INTO buildings (code, name, area) VALUES ($1, $2, $3) RETURNING *',
      [readCode(body, 'code', 12), readText(body, 'name', 80), readText(body, 'area', 80)],
    );
    return send(response, 201, created);
  }

  if (request.method === 'PATCH' && id !== null) {
    const body = await readJson(request);
    const { rows } = await pool.query(
      'UPDATE buildings SET name = $1, area = $2 WHERE id = $3 RETURNING *',
      [readText(body, 'name', 80), readText(body, 'area', 80), id],
    );
    return sendRecords(response, rows, id);
  }
  throw new HttpError(404, 'Endpoint not found.');
}

async function handleEquipment(request, response, id, query) {
  if (request.method === 'GET') {
    const buildingId = readId(query.get('buildingId'), 'Building', true);
    const { rows } = await pool.query(
      `SELECT equipment.*, buildings.name AS building_name
       FROM equipment JOIN buildings ON buildings.id = equipment.building_id
       WHERE ($1::int IS NULL OR equipment.id = $1)
         AND ($2::int IS NULL OR equipment.building_id = $2)
       ORDER BY equipment.name, equipment.tag`,
      [id, buildingId],
    );
    return sendRecords(response, rows, id);
  }

  if (request.method === 'POST' && id === null) {
    const body = await readJson(request);
    const { rows: [created] } = await pool.query(
      'INSERT INTO equipment (building_id, tag, name, room, category) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [readId(body.buildingId, 'Building'), readCode(body, 'tag', 18), readText(body, 'name', 80),
        readText(body, 'room', 80), readCategory(body.category)],
    );
    return send(response, 201, created);
  }

  if (request.method === 'PATCH' && id !== null) {
    const body = await readJson(request);
    const { rows } = await pool.query(
      'UPDATE equipment SET name = $1, room = $2, category = $3 WHERE id = $4 RETURNING *',
      [readText(body, 'name', 80), readText(body, 'room', 80), readCategory(body.category), id],
    );
    return sendRecords(response, rows, id);
  }
  throw new HttpError(404, 'Endpoint not found.');
}

async function handleRequests(request, response, id, query) {
  if (request.method === 'GET' && id === null) {
    const buildingId = readId(query.get('buildingId'), 'Building', true);
    const equipmentId = readId(query.get('equipmentId'), 'Equipment', true);
    const { rows } = await pool.query(
      `SELECT * FROM requests
       WHERE ($1::int IS NULL OR building_id = $1) AND ($2::int IS NULL OR equipment_id = $2)
       ORDER BY id DESC`,
      [buildingId, equipmentId],
    );
    return send(response, 200, rows);
  }

  if (request.method === 'POST' && id === null) {
    const body = await readJson(request);
    const buildingId = readId(body.buildingId, 'Building', true);
    const equipmentId = readId(body.equipmentId, 'Equipment', true);
    if (!priorities.includes(body.priority)) throw new HttpError(400, 'Choose a valid priority.');
    if (equipmentId !== null && buildingId === null) {
      throw new HttpError(400, 'Choose a building for the selected equipment.');
    }
    const { rows: [created] } = await pool.query(
      `INSERT INTO requests (title, location, category, priority, description, building_id, equipment_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [readText(body, 'title', 100), readText(body, 'location', 80), readCategory(body.category),
        body.priority, readText(body, 'description', 1000), buildingId, equipmentId],
    );
    return send(response, 201, created);
  }

  if (request.method === 'PATCH' && id !== null) {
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
  throw new HttpError(404, 'Endpoint not found.');
}

const routes = {
  buildings: handleBuildings,
  equipment: handleEquipment,
  requests: handleRequests,
};

const server = createServer(async (request, response) => {
  try {
    const { pathname, searchParams } = new URL(request.url, 'http://localhost');
    if (request.method === 'GET' && pathname === '/readyz') {
      await pool.query('SELECT 1 FROM buildings LIMIT 1');
      return send(response, 200, { ready: true });
    }

    const match = /^\/api\/(buildings|equipment|requests)(?:\/(\d+))?$/.exec(pathname);
    if (!match) throw new HttpError(404, 'Endpoint not found.');
    const id = readId(match[2], 'Record', true);
    return await routes[match[1]](request, response, id, searchParams);
  } catch (error) {
    request.resume();
    if (error instanceof HttpError) return send(response, error.status, { error: error.message });
    if (error.code === '23505') return send(response, 409, { error: 'That building code or equipment tag is already in use.' });
    if (error.code === '23503') return send(response, 400, { error: 'Choose an existing building and equipment that belongs to it.' });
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
