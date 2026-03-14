const express = require('express');
const { run, get, all } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = ['Food', 'Transport', 'Housing', 'Entertainment', 'Health', 'Shopping', 'Utilities', 'Other'];

// All expense routes require authentication
router.use(authenticateToken);

function validateExpenseInput({ amount, category, date }) {
  if (amount === undefined || amount === null) return 'amount is required';
  if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) return 'amount must be a positive number';
  if (!category) return 'category is required';
  if (!VALID_CATEGORIES.includes(category)) return `category must be one of: ${VALID_CATEGORIES.join(', ')}`;
  if (!date) return 'date is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'date must be in YYYY-MM-DD format';
  return null;
}

/**
 * @swagger
 * /api/expenses:
 *   get:
 *     summary: List all expenses for the authenticated user
 *     tags: [Expenses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter from this date (YYYY-MM-DD)
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter until this date (YYYY-MM-DD)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Number of results to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *         description: Number of results to skip
 *     responses:
 *       200:
 *         description: List of expenses
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 expenses:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Expense'
 *                 total:
 *                   type: integer
 *                 limit:
 *                   type: integer
 *                 offset:
 *                   type: integer
 */
router.get('/', async (req, res) => {
  try {
    const { category, start_date, end_date, limit = 50, offset = 0 } = req.query;

    let conditions = ['user_id = ?'];
    let params = [req.user.id];

    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (start_date) {
      conditions.push('date >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conditions.push('date <= ?');
      params.push(end_date);
    }

    const where = 'WHERE ' + conditions.join(' AND ');
    const countRow = await get(`SELECT COUNT(*) as total FROM expenses ${where}`, params);
    const expenses = await all(
      `SELECT * FROM expenses ${where} ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    res.json({ expenses, total: countRow.total, limit: parseInt(limit), offset: parseInt(offset) });
  } catch (err) {
    console.error('List expenses error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses/summary:
 *   get:
 *     summary: Get spending summary grouped by category
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Category spending breakdown
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 summary:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/CategorySummary'
 *                 grand_total:
 *                   type: number
 *                 period:
 *                   type: object
 */
router.get('/summary', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let conditions = ['user_id = ?'];
    let params = [req.user.id];

    if (start_date) { conditions.push('date >= ?'); params.push(start_date); }
    if (end_date) { conditions.push('date <= ?'); params.push(end_date); }

    const where = 'WHERE ' + conditions.join(' AND ');

    const rows = await all(
      `SELECT category,
              ROUND(SUM(amount), 2) as total,
              COUNT(*) as count
       FROM expenses ${where}
       GROUP BY category
       ORDER BY total DESC`,
      params
    );

    const grand_total = rows.reduce((sum, r) => sum + r.total, 0);
    const summary = rows.map(r => ({
      ...r,
      percentage: grand_total > 0 ? Math.round((r.total / grand_total) * 10000) / 100 : 0
    }));

    res.json({
      summary,
      grand_total: Math.round(grand_total * 100) / 100,
      period: { start_date: start_date || null, end_date: end_date || null }
    });
  } catch (err) {
    console.error('Summary error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses/monthly:
 *   get:
 *     summary: Get monthly spending totals
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Filter by year (e.g. 2024)
 *       - in: query
 *         name: months
 *         schema:
 *           type: integer
 *           default: 12
 *         description: Number of recent months to return
 *     responses:
 *       200:
 *         description: Monthly spending breakdown
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 monthly:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MonthlyStats'
 *                 average_monthly:
 *                   type: number
 */
router.get('/monthly', async (req, res) => {
  try {
    const { year, months = 12 } = req.query;

    let conditions = ['user_id = ?'];
    let params = [req.user.id];

    if (year) {
      conditions.push("strftime('%Y', date) = ?");
      params.push(String(year));
    } else {
      // Default: last N months
      conditions.push("date >= date('now', ? || ' months')");
      params.push(`-${parseInt(months)}`);
    }

    const where = 'WHERE ' + conditions.join(' AND ');

    const rows = await all(
      `SELECT strftime('%Y-%m', date) as month,
              ROUND(SUM(amount), 2) as total,
              COUNT(*) as count
       FROM expenses ${where}
       GROUP BY month
       ORDER BY month ASC`,
      params
    );

    const average_monthly = rows.length > 0
      ? Math.round((rows.reduce((s, r) => s + r.total, 0) / rows.length) * 100) / 100
      : 0;

    res.json({ monthly: rows, average_monthly });
  } catch (err) {
    console.error('Monthly error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses/{id}:
 *   get:
 *     summary: Get a single expense by ID
 *     tags: [Expenses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Expense details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Expense'
 *       404:
 *         description: Expense not found
 */
router.get('/:id', async (req, res) => {
  try {
    const expense = await get(
      'SELECT * FROM expenses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    res.json(expense);
  } catch (err) {
    console.error('Get expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses:
 *   post:
 *     summary: Create a new expense
 *     tags: [Expenses]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ExpenseInput'
 *     responses:
 *       201:
 *         description: Expense created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Expense'
 *       400:
 *         description: Validation error
 */
router.post('/', async (req, res) => {
  try {
    const { amount, category, description, date } = req.body;
    const validationError = validateExpenseInput({ amount, category, date });
    if (validationError) return res.status(400).json({ error: validationError });

    const result = await run(
      'INSERT INTO expenses (user_id, amount, category, description, date) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, parseFloat(amount), category, description || null, date]
    );

    const expense = await get('SELECT * FROM expenses WHERE id = ?', [result.lastID]);
    res.status(201).json(expense);
  } catch (err) {
    console.error('Create expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses/{id}:
 *   put:
 *     summary: Update an existing expense
 *     tags: [Expenses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ExpenseInput'
 *     responses:
 *       200:
 *         description: Updated expense
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Expense'
 *       404:
 *         description: Expense not found
 */
router.put('/:id', async (req, res) => {
  try {
    const existing = await get(
      'SELECT id FROM expenses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const { amount, category, description, date } = req.body;
    const validationError = validateExpenseInput({ amount, category, date });
    if (validationError) return res.status(400).json({ error: validationError });

    await run(
      'UPDATE expenses SET amount = ?, category = ?, description = ?, date = ? WHERE id = ? AND user_id = ?',
      [parseFloat(amount), category, description || null, date, req.params.id, req.user.id]
    );

    const expense = await get('SELECT * FROM expenses WHERE id = ?', [req.params.id]);
    res.json(expense);
  } catch (err) {
    console.error('Update expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /api/expenses/{id}:
 *   delete:
 *     summary: Delete an expense
 *     tags: [Expenses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Expense deleted
 *       404:
 *         description: Expense not found
 */
router.delete('/:id', async (req, res) => {
  try {
    const result = await run(
      'DELETE FROM expenses WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.changes === 0) return res.status(404).json({ error: 'Expense not found' });
    res.json({ message: 'Expense deleted successfully' });
  } catch (err) {
    console.error('Delete expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
