const express = require('express');
const { pool } = require('./db');
const rateLimit = require('express-rate-limit');

const app = express();
app.disable('x-powered-by');
app.use(express.json());

function parseId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

app.get('/', (req, res) => {
    res.json({ message: 'Hello from docker-cicd-demo' });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

const notesLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
});

app.use(notesLimiter);

app.get('/notes', async (req, res) => {
    const result = await pool.query(
        'SELECT id, title, body, created_at FROM notes ORDER BY id'
    );
    res.json(result.rows);
});

app.get('/notes/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: 'id must be a positive integer' });
    }
    const result = await pool.query(
        'SELECT id, title, body, created_at FROM notes WHERE id = $1',
        [id]
    );
    if (result.rows.length === 0) {
        return res.status(404).json({ error: 'note not found' });
    }
    res.json(result.rows[0]);
});

app.post('/notes', async (req, res) => {
    const { title, body = '' } = req.body ?? {};
    if (typeof title !== 'string' || title.trim() === '' || typeof body !== 'string') {
        return res.status(400).json({ error: 'title (non-empty string) is required; body must be a string' });
    }
    const result = await pool.query(
        'INSERT INTO notes (title, body) VALUES ($1, $2) RETURNING id, title, body, created_at',
        [title.trim(), body]
    );
    res.status(201).json(result.rows[0]);
});

app.delete('/notes/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
        return res.status(400).json({ error: 'id must be a positive integer' });
    }
    const result = await pool.query('DELETE FROM notes WHERE id = $1', [id]);
    if (result.rowCount === 0) {
        return res.status(404).json({ error: 'note not found' });
    }
    res.status(204).end();
});

app.use((err, req, res, next) => {
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ error: 'bad request' });
    }
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
});

module.exports = app;