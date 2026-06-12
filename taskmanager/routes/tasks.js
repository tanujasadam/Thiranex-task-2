const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// All task routes are protected
router.use(auth);

// ─── GET ALL TASKS ────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    let query = 'SELECT * FROM tasks WHERE user_id = ?';
    const params = [req.user.id];

    if (status && status !== 'all') { query += ' AND status = ?'; params.push(status); }
    if (priority && priority !== 'all') { query += ' AND priority = ?'; params.push(priority); }
    if (search) { query += ' AND (title LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    query += ' ORDER BY FIELD(priority,"high","medium","low"), created_at DESC';

    const [rows] = await db.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch tasks.' });
  }
});

// ─── GET TASK STATS ───────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        COUNT(*) as total,
        SUM(status='todo') as todo,
        SUM(status='inprogress') as inprogress,
        SUM(status='done') as done,
        SUM(priority='high') as high_priority,
        SUM(due_date < CURDATE() AND status != 'done') as overdue
       FROM tasks WHERE user_id = ?`,
      [req.user.id]
    );
    res.json({ success: true, data: rows[0] });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch stats.' });
  }
});

// ─── CREATE TASK ──────────────────────────────────
router.post('/', async (req, res) => {
  const { title, description, status, priority, due_date } = req.body;
  if (!title) return res.status(400).json({ success: false, error: 'Title is required.' });

  try {
    const [result] = await db.query(
      'INSERT INTO tasks (user_id, title, description, status, priority, due_date) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, title, description || null, status || 'todo', priority || 'medium', due_date || null]
    );
    const [rows] = await db.query('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create task.' });
  }
});

// ─── UPDATE TASK ──────────────────────────────────
router.put('/:id', async (req, res) => {
  const { title, description, status, priority, due_date } = req.body;
  try {
    const [existing] = await db.query('SELECT id FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!existing.length) return res.status(404).json({ success: false, error: 'Task not found.' });

    await db.query(
      'UPDATE tasks SET title=?, description=?, status=?, priority=?, due_date=? WHERE id=? AND user_id=?',
      [title, description || null, status, priority, due_date || null, req.params.id, req.user.id]
    );
    const [rows] = await db.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update task.' });
  }
});

// ─── UPDATE STATUS ONLY ───────────────────────────
router.patch('/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['todo', 'inprogress', 'done'].includes(status))
    return res.status(400).json({ success: false, error: 'Invalid status.' });
  try {
    await db.query('UPDATE tasks SET status=? WHERE id=? AND user_id=?', [status, req.params.id, req.user.id]);
    res.json({ success: true, message: 'Status updated.' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update status.' });
  }
});

// ─── DELETE TASK ──────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, error: 'Task not found.' });
    res.json({ success: true, message: 'Task deleted.' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to delete task.' });
  }
});

module.exports = router;
