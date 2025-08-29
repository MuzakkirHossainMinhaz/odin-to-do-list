const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const Todo = require('../models/Todo');

// GET /api/projects - Get all projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find().sort({ createdAt: -1 });
    res.json(projects);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/projects/:id - Get a specific project
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.json(project);
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// POST /api/projects - Create a new project
router.post('/', async (req, res) => {
  try {
    const { name, description, color } = req.body;
    
    if (!name || name.trim().length === 0) {
      return res.status(400).json({ error: 'Project name is required' });
    }
    
    const project = new Project({
      name: name.trim(),
      description: description ? description.trim() : '',
      color: color || '#3b82f6'
    });
    
    const savedProject = await project.save();
    res.status(201).json(savedProject);
  } catch (error) {
    console.error('Error creating project:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// PUT /api/projects/:id - Update a project
router.put('/:id', async (req, res) => {
  try {
    const { name, description, color } = req.body;
    
    if (!name || name.trim().length === 0) {
      return res.status(400).json({ error: 'Project name is required' });
    }
    
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      {
        name: name.trim(),
        description: description ? description.trim() : '',
        color: color || '#3b82f6',
        updatedAt: Date.now()
      },
      { new: true, runValidators: true }
    );
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json(project);
  } catch (error) {
    console.error('Error updating project:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// DELETE /api/projects/:id - Delete a project
router.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Check if project has todos
    const todoCount = await Todo.countDocuments({ projectId: req.params.id });
    if (todoCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete project with existing todos. Please delete all todos first.' 
      });
    }
    
    await Project.findByIdAndDelete(req.params.id);
    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// GET /api/projects/:id/stats - Get project statistics
router.get('/:id/stats', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    const totalTodos = await Todo.countDocuments({ projectId: req.params.id });
    const completedTodos = await Todo.countDocuments({ projectId: req.params.id, completed: true });
    const pendingTodos = totalTodos - completedTodos;
    const overdueTodos = await Todo.countDocuments({
      projectId: req.params.id,
      completed: false,
      dueDate: { $lt: new Date() }
    });
    
    const stats = {
      total: totalTodos,
      completed: completedTodos,
      pending: pendingTodos,
      overdue: overdueTodos,
      completionRate: totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching project stats:', error);
    res.status(500).json({ error: 'Failed to fetch project statistics' });
  }
});

module.exports = router;