const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');
const { pool, init } = require('../src/db');

let server;
let baseUrl;

before(async () => {
    await init();
    await new Promise((resolve) => {
        server = app.listen(0, resolve);
    });
    baseUrl = `http://localhost:${server.address().port}`;
});

beforeEach(async () => {
    await pool.query('TRUNCATE notes RESTART IDENTITY');
});

after(async () => {
    server.close();
    await pool.end();
});

function postNote(payload) {
    return fetch(`${baseUrl}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
}

test('POST /notes creates a note', async () => {
    const res = await postNote({ title: 'hello', body: 'world' });
    assert.strictEqual(res.status, 201);
    const note = await res.json();
    assert.strictEqual(note.id, 1);
    assert.strictEqual(note.title, 'hello');
    assert.strictEqual(note.body, 'world');
});

test('POST /notes rejects a missing title', async () => {
    const res = await postNote({ body: 'no title' });
    assert.strictEqual(res.status, 400);
});

test('GET /notes lists notes in order', async () => {
    await postNote({ title: 'one' });
    await postNote({ title: 'two' });
    const res = await fetch(`${baseUrl}/notes`);
    const notes = await res.json();
    assert.deepStrictEqual(notes.map((n) => n.title), ['one', 'two']);
});

test('GET /notes/:id returns 404 for a missing note', async () => {
    const res = await fetch(`${baseUrl}/notes/999`);
    assert.strictEqual(res.status, 404);
});

test('GET /notes/:id returns 400 for a non-numeric id', async () => {
    const res = await fetch(`${baseUrl}/notes/abc`);
    assert.strictEqual(res.status, 400);
});

test('DELETE /notes/:id deletes, then 404s', async () => {
    await postNote({ title: 'temp' });
    const first = await fetch(`${baseUrl}/notes/1`, { method: 'DELETE' });
    assert.strictEqual(first.status, 204);
    const second = await fetch(`${baseUrl}/notes/1`, { method: 'DELETE' });
    assert.strictEqual(second.status, 404);
});

test('SQL injection payload is stored as plain text', async () => {
    const payload = "x'); DROP TABLE notes; --";
    const res = await postNote({ title: payload });
    assert.strictEqual(res.status, 201);
    const list = await (await fetch(`${baseUrl}/notes`)).json();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].title, payload);
});