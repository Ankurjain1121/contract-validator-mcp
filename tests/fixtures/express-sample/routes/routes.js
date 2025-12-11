/**
 * @file routes.js
 * @description Sample Express routes file for testing the ExpressParser
 */

const express = require('express');
const router = express.Router();

// Simple GET route
router.get('/users', (req, res) => {
  const { page, limit } = req.query;
  res.json({ users: [], page, limit });
});

// GET with path parameter
router.get('/users/:id', (req, res) => {
  const { id } = req.params;
  res.json({ user: { id } });
});

// POST with request body
router.post('/users', (req, res) => {
  const { name, email, password } = req.body;
  res.status(201).json({
    message: 'User created',
    user: { name, email }
  });
});

// PUT with path param and body
router.put('/users/:id', (req, res) => {
  const { id } = req.params;
  const { name, email } = req.body;
  res.json({ user: { id, name, email } });
});

// DELETE with path parameter
router.delete('/users/:id', (req, res) => {
  const { id } = req.params;
  res.json({ message: 'User deleted', id });
});

// PATCH with nested path
router.patch('/users/:userId/settings', (req, res) => {
  const { userId } = req.params;
  const { theme, notifications } = req.body;
  res.json({ userId, settings: { theme, notifications } });
});

// GET with multiple query params
router.get('/search', (req, res) => {
  const { q, category, sort, order } = req.query;
  res.json({ results: [], query: q, category, sort, order });
});

// Complex route with middleware
router.post('/auth/login',
  validateInput,
  (req, res) => {
    const { username, password } = req.body;
    res.json({ token: 'jwt-token' });
  }
);

// Route with multiple path params
router.get('/organizations/:orgId/projects/:projectId', (req, res) => {
  const { orgId, projectId } = req.params;
  const { include } = req.query;
  res.json({ organization: orgId, project: projectId, include });
});

function validateInput(req, res, next) {
  next();
}

module.exports = router;
