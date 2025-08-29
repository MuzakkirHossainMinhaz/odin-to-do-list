import { Todo } from './todo.js';
import { Project } from './project.js';
import apiService from './api.js';

export class TodoApp {
    constructor() {
        this.projects = new Map();
        this.currentProjectId = null;
        this.isOnline = true;
        this.storageKey = 'todoApp_data'; // Fallback for offline mode
        
        this.init();
    }

    async init() {
        try {
            // Check if server is available
            this.isOnline = await apiService.checkServerHealth();
            
            if (this.isOnline) {
                await this.loadFromAPI();
            } else {
                console.warn('Server unavailable, using localStorage fallback');
                this.loadFromStorage();
            }
            
            // Ensure at least one project exists
            if (this.projects.size === 0) {
                await this.createProject('Default Project');
            }
            
            // Set current project if not set
            if (!this.currentProjectId && this.projects.size > 0) {
                this.currentProjectId = this.projects.keys().next().value;
            }
        } catch (error) {
            console.error('Failed to initialize app:', error);
            this.loadFromStorage(); // Fallback to localStorage
        }
    }

    // Project Management
    async createProject(name, description = '') {
        try {
            if (this.isOnline) {
                const projectData = await apiService.createProject({ name, description });
                const project = this.createProjectFromAPI(projectData);
                this.projects.set(project.id, project);
                
                // Set as current project if it's the first one
                if (!this.currentProjectId) {
                    this.currentProjectId = project.id;
                }
                
                return project;
            } else {
                // Offline fallback
                const project = new Project(name);
                this.projects.set(project.id, project);
                this.saveToStorage();
                return project;
            }
        } catch (error) {
            console.error('Failed to create project:', error);
            throw new Error(apiService.handleError(error, 'creating project'));
        }
    }

    async deleteProject(projectId) {
        try {
            if (this.isOnline) {
                await apiService.deleteProject(projectId);
            }
            
            if (this.projects.has(projectId)) {
                this.projects.delete(projectId);
                
                // If we're deleting the current project, switch to another
                if (this.currentProjectId === projectId) {
                    const remainingProjects = Array.from(this.projects.keys());
                    this.currentProjectId = remainingProjects.length > 0 ? remainingProjects[0] : null;
                }
                
                if (!this.isOnline) {
                    this.saveToStorage();
                }
                
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to delete project:', error);
            throw new Error(apiService.handleError(error, 'deleting project'));
        }
    }

    getProject(projectId) {
        return this.projects.get(projectId);
    }

    getAllProjects() {
        return Array.from(this.projects.values());
    }

    getCurrentProject() {
        return this.projects.get(this.currentProjectId);
    }

    setCurrentProject(projectId) {
        if (this.projects.has(projectId)) {
            this.currentProjectId = projectId;
            return true;
        }
        return false;
    }

    async updateProject(projectId, updates) {
        try {
            if (this.isOnline) {
                const updatedProject = await apiService.updateProject(projectId, updates);
                const project = this.createProjectFromAPI(updatedProject);
                this.projects.set(project.id, project);
                return project;
            } else {
                // Offline fallback
                const project = this.projects.get(projectId);
                if (project) {
                    if (updates.name) project.updateName(updates.name);
                    this.saveToStorage();
                    return project;
                }
            }
            return null;
        } catch (error) {
            console.error('Failed to update project:', error);
            throw new Error(apiService.handleError(error, 'updating project'));
        }
    }

    // Todo Management
    async createTodo(title, description = '', dueDate = null, priority = 'medium', notes = '', checklist = [], projectId = null) {
        try {
            const targetProjectId = projectId || this.currentProjectId;
            
            if (!targetProjectId) {
                throw new Error('No project selected');
            }
            
            if (this.isOnline) {
                const todoData = {
                    title,
                    description,
                    dueDate,
                    priority,
                    notes,
                    checklist,
                    projectId: targetProjectId
                };
                
                const createdTodo = await apiService.createTodo(todoData);
                const todo = this.createTodoFromAPI(createdTodo);
                
                // Update local project
                const project = this.projects.get(targetProjectId);
                if (project) {
                    project.addTodo(todo);
                }
                
                return todo;
            } else {
                // Offline fallback
                const project = this.projects.get(targetProjectId);
                if (!project) {
                    throw new Error('Project not found');
                }
                
                const todo = new Todo(title, description, dueDate, priority, notes, targetProjectId);
                project.addTodo(todo);
                this.saveToStorage();
                return todo;
            }
        } catch (error) {
            console.error('Failed to create todo:', error);
            throw new Error(apiService.handleError(error, 'creating todo'));
        }
    }

    async updateTodo(todoId, updates) {
        try {
            if (this.isOnline) {
                const updatedTodo = await apiService.updateTodo(todoId, updates);
                const todo = this.createTodoFromAPI(updatedTodo);
                
                // Update local projects
                await this.refreshTodos();
                
                return todo;
            } else {
                // Offline fallback
                const { project, todo } = this.findTodoById(todoId);
                
                if (todo) {
                    if (updates.projectId && updates.projectId !== todo.projectId) {
                        const newProject = this.projects.get(updates.projectId);
                        if (newProject) {
                            project.removeTodo(todoId);
                            todo.update(updates);
                            newProject.addTodo(todo);
                        } else {
                            throw new Error('Target project not found');
                        }
                    } else {
                        todo.update(updates);
                    }
                    
                    this.saveToStorage();
                    return todo;
                }
            }
            return null;
        } catch (error) {
            console.error('Failed to update todo:', error);
            throw new Error(apiService.handleError(error, 'updating todo'));
        }
    }

    async deleteTodo(todoId) {
        try {
            if (this.isOnline) {
                await apiService.deleteTodo(todoId);
            }
            
            const { project, todo } = this.findTodoById(todoId);
            
            if (project && todo) {
                project.removeTodo(todoId);
                
                if (!this.isOnline) {
                    this.saveToStorage();
                }
                
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to delete todo:', error);
            throw new Error(apiService.handleError(error, 'deleting todo'));
        }
    }

    async toggleTodoComplete(todoId) {
        try {
            if (this.isOnline) {
                const updatedTodo = await apiService.toggleTodo(todoId);
                const todo = this.createTodoFromAPI(updatedTodo);
                
                // Update local project
                const { project } = this.findTodoById(todoId);
                if (project) {
                    project.removeTodo(todoId);
                    project.addTodo(todo);
                }
                
                return todo;
            } else {
                // Offline fallback
                const { todo } = this.findTodoById(todoId);
                
                if (todo) {
                    todo.toggleComplete();
                    this.saveToStorage();
                    return todo;
                }
            }
            return null;
        } catch (error) {
            console.error('Failed to toggle todo:', error);
            throw new Error(apiService.handleError(error, 'toggling todo'));
        }
    }

    getTodo(todoId) {
        const { todo } = this.findTodoById(todoId);
        return todo;
    }

    getCurrentProjectTodos() {
        const currentProject = this.getCurrentProject();
        return currentProject ? currentProject.getAllTodos() : [];
    }

    // Checklist Management
    async addChecklistItem(todoId, text) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            const item = todo.addChecklistItem(text);
            
            if (this.isOnline) {
                try {
                    await apiService.updateTodo(todoId, { checklist: todo.checklist });
                } catch (error) {
                    console.error('Failed to sync checklist item:', error);
                }
            } else {
                this.saveToStorage();
            }
            
            return item;
        }
        return null;
    }

    async removeChecklistItem(todoId, itemId) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            todo.removeChecklistItem(itemId);
            
            if (this.isOnline) {
                try {
                    await apiService.updateTodo(todoId, { checklist: todo.checklist });
                } catch (error) {
                    console.error('Failed to sync checklist removal:', error);
                }
            } else {
                this.saveToStorage();
            }
            
            return true;
        }
        return false;
    }

    async toggleChecklistItem(todoId, itemId) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            todo.toggleChecklistItem(itemId);
            
            if (this.isOnline) {
                try {
                    await apiService.updateTodo(todoId, { checklist: todo.checklist });
                } catch (error) {
                    console.error('Failed to sync checklist toggle:', error);
                }
            } else {
                this.saveToStorage();
            }
            
            return true;
        }
        return false;
    }

    // Helper Methods
    findTodoById(todoId) {
        for (const project of this.projects.values()) {
            const todo = project.getTodo(todoId);
            if (todo) {
                return { project, todo };
            }
        }
        return { project: null, todo: null };
    }

    // Search and Filter
    async searchTodos(query, projectId = null) {
        try {
            if (this.isOnline) {
                const filters = { search: query };
                if (projectId) filters.projectId = projectId;
                
                const todos = await apiService.getTodos(filters);
                return todos.map(todoData => ({
                    project: this.projects.get(todoData.projectId._id || todoData.projectId),
                    todo: this.createTodoFromAPI(todoData)
                }));
            } else {
                // Offline fallback
                const results = [];
                const searchTerm = query.toLowerCase();
                
                for (const project of this.projects.values()) {
                    if (projectId && project.id !== projectId) continue;
                    
                    const matchingTodos = project.getAllTodos().filter(todo => 
                        todo.title.toLowerCase().includes(searchTerm) ||
                        todo.description.toLowerCase().includes(searchTerm) ||
                        todo.notes.toLowerCase().includes(searchTerm)
                    );
                    
                    results.push(...matchingTodos.map(todo => ({ project, todo })));
                }
                
                return results;
            }
        } catch (error) {
            console.error('Failed to search todos:', error);
            return [];
        }
    }

    async getOverdueTodos() {
        try {
            if (this.isOnline) {
                const todos = await apiService.getTodos({ status: 'overdue' });
                return todos.map(todoData => ({
                    project: this.projects.get(todoData.projectId._id || todoData.projectId),
                    todo: this.createTodoFromAPI(todoData)
                }));
            } else {
                // Offline fallback
                const results = [];
                
                for (const project of this.projects.values()) {
                    const overdueTodos = project.getOverdueTodos();
                    results.push(...overdueTodos.map(todo => ({ project, todo })));
                }
                
                return results;
            }
        } catch (error) {
            console.error('Failed to get overdue todos:', error);
            return [];
        }
    }

    async getTodosByPriority(priority) {
        try {
            if (this.isOnline) {
                const todos = await apiService.getTodos({ priority });
                return todos.map(todoData => ({
                    project: this.projects.get(todoData.projectId._id || todoData.projectId),
                    todo: this.createTodoFromAPI(todoData)
                }));
            } else {
                // Offline fallback
                const results = [];
                
                for (const project of this.projects.values()) {
                    const priorityTodos = project.getTodosByPriority(priority);
                    results.push(...priorityTodos.map(todo => ({ project, todo })));
                }
                
                return results;
            }
        } catch (error) {
            console.error('Failed to get todos by priority:', error);
            return [];
        }
    }

    // Storage Management
    saveToStorage() {
        try {
            const data = {
                projects: Array.from(this.projects.entries()).map(([id, project]) => [id, project.toJSON()]),
                currentProjectId: this.currentProjectId,
                lastSaved: new Date().toISOString()
            };
            
            localStorage.setItem(this.storageKey, JSON.stringify(data));
        } catch (error) {
            console.error('Failed to save to localStorage:', error);
        }
    }

    loadFromStorage() {
        try {
            const data = localStorage.getItem(this.storageKey);
            
            if (data) {
                const parsed = JSON.parse(data);
                
                // Restore projects
                if (parsed.projects && Array.isArray(parsed.projects)) {
                    this.projects.clear();
                    
                    for (const [id, projectData] of parsed.projects) {
                        const project = new Project(projectData.name, projectData.id);
                        project.createdAt = new Date(projectData.createdAt);
                        project.updatedAt = new Date(projectData.updatedAt);
                        
                        // Restore todos
                        if (projectData.todos && Array.isArray(projectData.todos)) {
                            project.todos = projectData.todos.map(todoData => Todo.fromJSON(todoData));
                        }
                        
                        this.projects.set(id, project);
                    }
                }
                
                // Restore current project
                if (parsed.currentProjectId && this.projects.has(parsed.currentProjectId)) {
                    this.currentProjectId = parsed.currentProjectId;
                }
            }
        } catch (error) {
            console.error('Failed to load from localStorage:', error);
            // Continue with empty state if loading fails
        }
    }

    clearStorage() {
        try {
            localStorage.removeItem(this.storageKey);
            this.projects.clear();
            this.currentProjectId = 'default';
            this.init();
        } catch (error) {
            console.error('Failed to clear localStorage:', error);
        }
    }

    // Statistics
    async getAppStats() {
        try {
            if (this.isOnline) {
                const stats = await apiService.getTodoStats();
                return {
                    totalProjects: this.projects.size,
                    ...stats
                };
            } else {
                // Offline fallback
                let totalTodos = 0;
                let completedTodos = 0;
                let overdueTodos = 0;
                
                for (const project of this.projects.values()) {
                    const stats = project.getStats();
                    totalTodos += stats.total;
                    completedTodos += stats.completed;
                    overdueTodos += stats.overdue;
                }
                
                return {
                    totalProjects: this.projects.size,
                    total: totalTodos,
                    completed: completedTodos,
                    pending: totalTodos - completedTodos,
                    overdue: overdueTodos,
                    completionRate: totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0
                };
            }
        } catch (error) {
            console.error('Failed to get app stats:', error);
            return {
                totalProjects: 0,
                total: 0,
                completed: 0,
                pending: 0,
                overdue: 0,
                completionRate: 0
            };
        }
    }

    async clearCompleted(projectId = null) {
        try {
            const targetProjectId = projectId || this.currentProjectId;
            
            if (this.isOnline) {
                await apiService.deleteCompletedTodos(targetProjectId);
                await this.refreshTodos();
            } else {
                // Offline fallback
                const project = this.projects.get(targetProjectId);
                if (project) {
                    const completedTodos = project.getAllTodos().filter(todo => todo.completed);
                    completedTodos.forEach(todo => project.removeTodo(todo.id));
                    this.saveToStorage();
                }
            }
            
            return true;
        } catch (error) {
            console.error('Failed to clear completed todos:', error);
            throw new Error(apiService.handleError(error, 'clearing completed todos'));
        }
    }

    // API Helper Methods
    async loadFromAPI() {
        try {
            const projects = await apiService.getProjects();
            this.projects.clear();
            
            for (const projectData of projects) {
                const project = this.createProjectFromAPI(projectData);
                this.projects.set(project.id, project);
            }
            
            // Load todos for all projects
            await this.refreshTodos();
        } catch (error) {
            console.error('Failed to load from API:', error);
            throw error;
        }
    }

    async refreshTodos() {
        try {
            const todos = await apiService.getTodos();
            
            // Clear existing todos from all projects
            for (const project of this.projects.values()) {
                project.todos = [];
            }
            
            // Add todos to their respective projects
            for (const todoData of todos) {
                const projectId = todoData.projectId._id || todoData.projectId;
                const project = this.projects.get(projectId);
                
                if (project) {
                    const todo = this.createTodoFromAPI(todoData);
                    project.addTodo(todo);
                }
            }
        } catch (error) {
            console.error('Failed to refresh todos:', error);
        }
    }

    createProjectFromAPI(projectData) {
        const project = new Project(projectData.name, projectData._id);
        project.description = projectData.description || '';
        project.color = projectData.color || '#3b82f6';
        project.createdAt = new Date(projectData.createdAt);
        project.updatedAt = new Date(projectData.updatedAt);
        return project;
    }

    createTodoFromAPI(todoData) {
        const todo = new Todo(
            todoData.title,
            todoData.description || '',
            todoData.dueDate ? new Date(todoData.dueDate) : null,
            todoData.priority || 'medium',
            todoData.notes || '',
            todoData.projectId._id || todoData.projectId,
            todoData._id
        );
        
        todo.completed = todoData.completed || false;
        todo.checklist = todoData.checklist || [];
        todo.createdAt = new Date(todoData.createdAt);
        todo.updatedAt = new Date(todoData.updatedAt);
        
        if (todoData.completedAt) {
            todo.completedAt = new Date(todoData.completedAt);
        }
        
        return todo;
    }
}