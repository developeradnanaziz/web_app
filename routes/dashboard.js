const express = require('express');
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard - Get dashboard data for current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get all projects user is a member of
    const projectIds = await pool.query(
      'SELECT project_id FROM project_members WHERE user_id = $1',
      [userId]
    );
    const pIds = projectIds.rows.map(r => r.project_id);

    if (pIds.length === 0) {
      return res.json({
        totalTasks: 0,
        todoCount: 0,
        inProgressCount: 0,
        doneCount: 0,
        overdueCount: 0,
        totalProjects: 0,
        tasksByPriority: { High: 0, Medium: 0, Low: 0 },
        tasksPerUser: [],
        recentTasks: [],
        upcomingTasks: []
      });
    }

    // Total tasks across user's projects
    const totalTasks = await pool.query(
      'SELECT COUNT(*) FROM tasks WHERE project_id = ANY($1)',
      [pIds]
    );

    // Tasks by status
    const tasksByStatus = await pool.query(
      `SELECT status, COUNT(*) as count FROM tasks 
       WHERE project_id = ANY($1)
       GROUP BY status`,
      [pIds]
    );

    const statusCounts = { 'To Do': 0, 'In Progress': 0, 'Done': 0 };
    tasksByStatus.rows.forEach(r => { statusCounts[r.status] = parseInt(r.count); });

    // Tasks by priority
    const tasksByPriority = await pool.query(
      `SELECT priority, COUNT(*) as count FROM tasks 
       WHERE project_id = ANY($1)
       GROUP BY priority`,
      [pIds]
    );

    const priorityCounts = { High: 0, Medium: 0, Low: 0 };
    tasksByPriority.rows.forEach(r => { priorityCounts[r.priority] = parseInt(r.count); });

    // Overdue tasks (past due date, not done)
    const overdueTasks = await pool.query(
      `SELECT COUNT(*) FROM tasks 
       WHERE project_id = ANY($1) 
       AND due_date < CURRENT_DATE 
       AND status != 'Done'`,
      [pIds]
    );

    // Tasks per user (across user's projects)
    const tasksPerUser = await pool.query(
      `SELECT u.id, u.name, u.avatar_color, COUNT(t.id) as task_count,
              COUNT(CASE WHEN t.status = 'Done' THEN 1 END) as done_count
       FROM users u
       JOIN project_members pm ON u.id = pm.user_id
       LEFT JOIN tasks t ON u.id = t.assigned_to AND t.project_id = pm.project_id
       WHERE pm.project_id = ANY($1)
       GROUP BY u.id, u.name, u.avatar_color
       ORDER BY task_count DESC
       LIMIT 10`,
      [pIds]
    );

    // Recent tasks
    const recentTasks = await pool.query(
      `SELECT t.*, p.name as project_name, p.color as project_color,
              u.name as assigned_to_name, u.avatar_color as assigned_to_color
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.project_id = ANY($1)
       ORDER BY t.created_at DESC
       LIMIT 5`,
      [pIds]
    );

    // Upcoming tasks (due in next 7 days)
    const upcomingTasks = await pool.query(
      `SELECT t.*, p.name as project_name, p.color as project_color,
              u.name as assigned_to_name, u.avatar_color as assigned_to_color
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.project_id = ANY($1) 
       AND t.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
       AND t.status != 'Done'
       ORDER BY t.due_date ASC
       LIMIT 5`,
      [pIds]
    );

    res.json({
      totalTasks: parseInt(totalTasks.rows[0].count),
      todoCount: statusCounts['To Do'],
      inProgressCount: statusCounts['In Progress'],
      doneCount: statusCounts['Done'],
      overdueCount: parseInt(overdueTasks.rows[0].count),
      totalProjects: pIds.length,
      tasksByPriority: priorityCounts,
      tasksPerUser: tasksPerUser.rows,
      recentTasks: recentTasks.rows,
      upcomingTasks: upcomingTasks.rows
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
