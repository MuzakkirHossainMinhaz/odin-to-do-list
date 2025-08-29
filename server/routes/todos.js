const express = require('express');
const router = express.Router();
const Todo = require('../models/Todo');
const Project = require('../models/Project');

// GET /api/todos - Get all todos with optional filtering
router.get('/', async (req, res) => {
  try {
    const { projectId, status, priority, search, sortBy, sortOrder } = req.query;
    
    // Build filter object
    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (status === 'completed') filter.completed = true;
    if (status === 'pending') filter.completed = false;
    if (status === 'overdue') {
      filter.completed = false;
      filter.dueDate = { $lt: new Date() };
    }
    if (priority) filter.priority = priority;
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Build sort object
    const sort = {};
    if (sortBy) {
      sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    } else {
      // Default sort: incomplete first, then by priority, then by due date
      sort.completed = 1;
      sort.priority = 1;
      sort.dueDate = 1;
    }
    
    const todos = await Todo.find(filter)
      .populate('projectId', 'name color')
      .sort(sort);
    
    res.json(todos);
  } catch (error) {
    console.error('Error fetching todos:', error);
    res.status(500).json({ error: 'Failed to fetch todos' });
  }
});

// GET /api/todos/:id - Get a specific todo
router.get('/:id', async (req, res) => {
  try {
    const todo = await Todo.findById(req.params.id).populate('projectId', 'name color');
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }
    res.json(todo);
  } catch (error) {
    console.error('Error fetching todo:', error);
    res.status(500).json({ error: 'Failed to fetch todo' });
  }
});

// POST /api/todos - Create a new todo
router.post('/', async (req, res) => {
  try {
    const { title, description, dueDate, priority, notes, checklist, projectId } = req.body;
    
    if (!title || title.trim().length === 0) {
      return res.status(400).json({ error: 'Todo title is required' });
    }
    
    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }
    
    // Verify project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(400).json({ error: 'Invalid project ID' });
    }
    
    const todo = new Todo({
      title: title.trim(),
      description: description ? description.trim() : '',
      dueDate: dueDate ? new Date(dueDate) : null,
      priority: priority || 'medium',
      notes: notes ? notes.trim() : '',
      checklist: checklist || [],
      projectId
    });
    
    const savedTodo = await todo.save();
    const populatedTodo = await Todo.findById(savedTodo._id).populate('projectId', 'name color');
    
    res.status(201).json(populatedTodo);
  } catch (error) {
    console.error('Error creating todo:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to create todo' });
  }
});

// PUT /api/todos/:id - Update a todo
router.put('/:id', async (req, res) => {
  try {
    const { title, description, dueDate, priority, notes, checklist, completed } = req.body;
    
    if (title !== undefined && (!title || title.trim().length === 0)) {
      return res.status(400).json({ error: 'Todo title is required' });
    }
    
    const updateData = {
      updatedAt: Date.now()
    };
    
    if (title !== undefined) updateData.title = title.trim();
    if (description !== undefined) updateData.description = description ? description.trim() : '';
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (priority !== undefined) updateData.priority = priority;
    if (notes !== undefined) updateData.notes = notes ? notes.trim() : '';
    if (checklist !== undefined) updateData.checklist = checklist;
    if (completed !== undefined) {
      updateData.completed = completed;
      updateData.completedAt = completed ? Date.now() : null;
    }
    
    const todo = await Todo.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('projectId', 'name color');
    
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }
    
    res.json(todo);
  } catch (error) {
    console.error('Error updating todo:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to update todo' });
  }
});

// PATCH /api/todos/:id/toggle - Toggle todo completion status
router.patch('/:id/toggle', async (req, res) => {
  try {
    const todo = await Todo.findById(req.params.id);
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }
    
    todo.completed = !todo.completed;
    todo.completedAt = todo.completed ? Date.now() : null;
    todo.updatedAt = Date.now();
    
    await todo.save();
    
    const populatedTodo = await Todo.findById(todo._id).populate('projectId', 'name color');
    res.json(populatedTodo);
  } catch (error) {
    console.error('Error toggling todo:', error);
    res.status(500).json({ error: 'Failed to toggle todo' });
  }
});

// DELETE /api/todos/:id - Delete a todo
router.delete('/:id', async (req, res) => {
  try {
    const todo = await Todo.findByIdAndDelete(req.params.id);
    if (!todo) {
      return res.status(404).json({ error: 'Todo not found' });
    }
    
    res.json({ message: 'Todo deleted successfully' });
  } catch (error) {
    console.error('Error deleting todo:', error);
    res.status(500).json({ error: 'Failed to delete todo' });
  }
});

// DELETE /api/todos/project/:projectId/completed - Delete all completed todos in a project
router.delete('/project/:projectId/completed', async (req, res) => {
  try {
    const result = await Todo.deleteMany({
      projectId: req.params.projectId,
      completed: true
    });
    
    res.json({ 
      message: `${result.deletedCount} completed todos deleted successfully`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Error deleting completed todos:', error);
    res.status(500).json({ error: 'Failed to delete completed todos' });
  }
});

// GET /api/todos/stats - Get overall todo statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const totalTodos = await Todo.countDocuments();
    const completedTodos = await Todo.countDocuments({ completed: true });
    const pendingTodos = totalTodos - completedTodos;
    const overdueTodos = await Todo.countDocuments({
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
    console.error('Error fetching todo stats:', error);
    res.status(500).json({ error: 'Failed to fetch todo statistics' });
  }
});

module.exports = router;