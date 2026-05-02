const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/projects/:projectId/tasks - Get tasks for a project
router.get('/project/:projectId', authMiddleware, async (req, res) => {
  try {
    const { projectId } = req.params;

    // Check membership
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, req.user.id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this project.' });
    }

    const userRole = memberCheck.rows[0].role;

    let result;
    if (userRole === 'Admin') {
      // Admins see all tasks
      result = await pool.query(
        `SELECT t.*, u.name as assigned_to_name, u.avatar_color as assigned_to_color,
                c.name as creator_name
         FROM tasks t
         LEFT JOIN users u ON t.assigned_to = u.id
         LEFT JOIN users c ON t.created_by = c.id
         WHERE t.project_id = $1
         ORDER BY 
           CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 WHEN 'Low' THEN 3 END,
           t.created_at DESC`,
        [projectId]
      );
    } else {
      // Members see only their assigned tasks
      result = await pool.query(
        `SELECT t.*, u.name as assigned_to_name, u.avatar_color as assigned_to_color,
                c.name as creator_name
         FROM tasks t
         LEFT JOIN users u ON t.assigned_to = u.id
         LEFT JOIN users c ON t.created_by = c.id
         WHERE t.project_id = $1 AND t.assigned_to = $2
         ORDER BY 
           CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 WHEN 'Low' THEN 3 END,
           t.created_at DESC`,
        [projectId, req.user.id]
      );
    }

    res.json({ tasks: result.rows, userRole });
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// POST /api/tasks - Create a task (Admin only)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, description, due_date, priority, project_id, assigned_to } = req.body;

    if (!title || title.trim().length < 1) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    if (!project_id) {
      return res.status(400).json({ error: 'Project ID is required.' });
    }

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [project_id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can create tasks.' });
    }

    // If assigning, verify assignee is a member
    if (assigned_to) {
      const assigneeCheck = await pool.query(
        'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
        [project_id, assigned_to]
      );
      if (assigneeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Assignee must be a project member.' });
      }
    }

    const result = await pool.query(
      `INSERT INTO tasks (title, description, due_date, priority, project_id, assigned_to, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        title.trim(),
        description || '',
        due_date || null,
        priority || 'Medium',
        project_id,
        assigned_to || null,
        req.user.id
      ]
    );

    // Fetch with joined data
    const task = await pool.query(
      `SELECT t.*, u.name as assigned_to_name, u.avatar_color as assigned_to_color,
              c.name as creator_name
       FROM tasks t
       LEFT JOIN users u ON t.assigned_to = u.id
       LEFT JOIN users c ON t.created_by = c.id
       WHERE t.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json({ task: task.rows[0], message: 'Task created successfully!' });
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// PUT /api/tasks/:id - Update a task
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, due_date, priority, status, assigned_to } = req.body;

    // Get task and check project membership
    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const task = taskResult.rows[0];

    // Check membership & role
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this project.' });
    }

    const userRole = memberCheck.rows[0].role;

    // Members can only update status of their assigned tasks
    if (userRole === 'Member') {
      if (task.assigned_to !== req.user.id) {
        return res.status(403).json({ error: 'You can only update tasks assigned to you.' });
      }
      // Members can only update status
      if (status) {
        const result = await pool.query(
          'UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
          [status, id]
        );
        const updated = await pool.query(
          `SELECT t.*, u.name as assigned_to_name, u.avatar_color as assigned_to_color,
                  c.name as creator_name
           FROM tasks t
           LEFT JOIN users u ON t.assigned_to = u.id
           LEFT JOIN users c ON t.created_by = c.id
           WHERE t.id = $1`,
          [id]
        );
        return res.json({ task: updated.rows[0], message: 'Task status updated!' });
      }
      return res.status(403).json({ error: 'Members can only update task status.' });
    }

    // Admin can update everything
    if (title && title.trim().length < 1) {
      return res.status(400).json({ error: 'Task title cannot be empty.' });
    }

    // If assigning, verify assignee is a member
    if (assigned_to) {
      const assigneeCheck = await pool.query(
        'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
        [task.project_id, assigned_to]
      );
      if (assigneeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Assignee must be a project member.' });
      }
    }

    const result = await pool.query(
      `UPDATE tasks SET 
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        due_date = $3,
        priority = COALESCE($4, priority),
        status = COALESCE($5, status),
        assigned_to = $6,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 RETURNING *`,
      [
        title ? title.trim() : null,
        description !== undefined ? description : null,
        due_date !== undefined ? (due_date || null) : task.due_date,
        priority || null,
        status || null,
        assigned_to !== undefined ? (assigned_to || null) : task.assigned_to,
        id
      ]
    );

    const updated = await pool.query(
      `SELECT t.*, u.name as assigned_to_name, u.avatar_color as assigned_to_color,
              c.name as creator_name
       FROM tasks t
       LEFT JOIN users u ON t.assigned_to = u.id
       LEFT JOIN users c ON t.created_by = c.id
       WHERE t.id = $1`,
      [id]
    );

    res.json({ task: updated.rows[0], message: 'Task updated successfully!' });
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/tasks/:id - Delete a task (Admin only)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const task = taskResult.rows[0];

    // Check admin
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Admin') {
      return res.status(403).json({ error: 'Only admins can delete tasks.' });
    }

    await pool.query('DELETE FROM tasks WHERE id = $1', [id]);

    res.json({ message: 'Task deleted successfully!' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
