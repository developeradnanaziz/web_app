const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const PROJECT_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6'];

// GET /api/projects - List user's projects
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, pm.role as user_role,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'Done') as done_count,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
        u.name as creator_name
       FROM projects p
       JOIN project_members pm ON p.id = pm.project_id AND pm.user_id = $1
       LEFT JOIN users u ON p.created_by = u.id
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ projects: result.rows });
  } catch (err) {
    console.error('Get projects error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// POST /api/projects - Create a project
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || name.trim().length < 1) {
      return res.status(400).json({ error: 'Project name is required.' });
    }

    const color = PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)];

    const result = await pool.query(
      'INSERT INTO projects (name, description, color, created_by) VALUES ($1, $2, $3, $4) RETURNING *',
      [name.trim(), description || '', color, req.user.id]
    );

    const project = result.rows[0];

    // Add creator as Admin member
    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)',
      [project.id, req.user.id, 'Admin']
    );

    res.status(201).json({ project, message: 'Project created successfully!' });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/projects/:id - Get project details
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Check membership
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this project.' });
    }

    const result = await pool.query(
      `SELECT p.*, u.name as creator_name FROM projects p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const project = result.rows[0];
    project.user_role = memberCheck.rows[0].role;

    res.json({ project });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// PUT /api/projects/:id - Update project (Admin only)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can update the project.' });
    }

    if (!name || name.trim().length < 1) {
      return res.status(400).json({ error: 'Project name is required.' });
    }

    const result = await pool.query(
      'UPDATE projects SET name = $1, description = $2 WHERE id = $3 RETURNING *',
      [name.trim(), description || '', id]
    );

    res.json({ project: result.rows[0], message: 'Project updated successfully!' });
  } catch (err) {
    console.error('Update project error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/projects/:id - Delete project (Admin only)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can delete the project.' });
    }

    await pool.query('DELETE FROM projects WHERE id = $1', [id]);

    res.json({ message: 'Project deleted successfully!' });
  } catch (err) {
    console.error('Delete project error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/projects/:id/members - Get project members
router.get('/:id/members', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Check membership
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this project.' });
    }

    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.avatar_color, pm.role, pm.joined_at
       FROM project_members pm
       JOIN users u ON pm.user_id = u.id
       WHERE pm.project_id = $1
       ORDER BY pm.role ASC, pm.joined_at ASC`,
      [id]
    );

    res.json({ members: result.rows });
  } catch (err) {
    console.error('Get members error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// POST /api/projects/:id/members - Add member (Admin only)
router.post('/:id/members', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'User email is required.' });
    }

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can add members.' });
    }

    // Find user by email
    const userResult = await pool.query('SELECT id, name, email FROM users WHERE email = $1', [email.toLowerCase()]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'No user found with that email.' });
    }

    const userId = userResult.rows[0].id;

    // Check if already a member
    const existingMember = await pool.query(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, userId]
    );
    if (existingMember.rows.length > 0) {
      return res.status(409).json({ error: 'User is already a member of this project.' });
    }

    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)',
      [id, userId, 'Member']
    );

    res.status(201).json({ 
      message: `${userResult.rows[0].name} added to the project!`,
      member: userResult.rows[0]
    });
  } catch (err) {
    console.error('Add member error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/projects/:id/members/:userId - Remove member (Admin only)
router.delete('/:id/members/:userId', authMiddleware, async (req, res) => {
  try {
    const { id, userId } = req.params;

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can remove members.' });
    }

    // Can't remove yourself if you're the only admin
    if (parseInt(userId) === req.user.id) {
      const adminCount = await pool.query(
        "SELECT COUNT(*) FROM project_members WHERE project_id = $1 AND role = 'Admin'",
        [id]
      );
      if (parseInt(adminCount.rows[0].count) <= 1) {
        return res.status(400).json({ error: 'Cannot remove the last admin from the project.' });
      }
    }

    // Unassign tasks from this user in this project
    await pool.query(
      'UPDATE tasks SET assigned_to = NULL WHERE project_id = $1 AND assigned_to = $2',
      [id, userId]
    );

    await pool.query(
      'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, userId]
    );

    res.json({ message: 'Member removed from the project.' });
  } catch (err) {
    console.error('Remove member error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
