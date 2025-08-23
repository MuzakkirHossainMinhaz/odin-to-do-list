import { Todo } from './todo.js';
import { Project } from './project.js';

export class TodoApp {
    constructor() {
        this.projects = new Map();
        this.currentProjectId = 'default';
        this.storageKey = 'todoApp_data';
        
        this.init();
    }

    init() {
        // Load data from localStorage or create default project
        this.loadFromStorage();
        
        // Ensure default project exists
        if (!this.projects.has('default')) {
            this.createProject('Default Project', 'default');
        }
    }

    // Project Management
    createProject(name, id = null) {
        const project = new Project(name, id);
        this.projects.set(project.id, project);
        this.saveToStorage();
        return project;
    }

    deleteProject(projectId) {
        if (projectId === 'default') {
            throw new Error('Cannot delete the default project');
        }
        
        if (this.projects.has(projectId)) {
            this.projects.delete(projectId);
            
            // If we're deleting the current project, switch to default
            if (this.currentProjectId === projectId) {
                this.currentProjectId = 'default';
            }
            
            this.saveToStorage();
            return true;
        }
        return false;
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

    updateProjectName(projectId, newName) {
        const project = this.projects.get(projectId);
        if (project) {
            project.updateName(newName);
            this.saveToStorage();
            return true;
        }
        return false;
    }

    // Todo Management
    createTodo(title, description = '', dueDate = null, priority = 'medium', notes = '', projectId = null) {
        const targetProjectId = projectId || this.currentProjectId;
        const project = this.projects.get(targetProjectId);
        
        if (!project) {
            throw new Error('Project not found');
        }

        const todo = new Todo(title, description, dueDate, priority, notes, targetProjectId);
        project.addTodo(todo);
        this.saveToStorage();
        return todo;
    }

    updateTodo(todoId, updates) {
        const { project, todo } = this.findTodoById(todoId);
        
        if (todo) {
            // If project is being changed, move the todo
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
        return null;
    }

    deleteTodo(todoId) {
        const { project, todo } = this.findTodoById(todoId);
        
        if (project && todo) {
            project.removeTodo(todoId);
            this.saveToStorage();
            return true;
        }
        return false;
    }

    toggleTodoComplete(todoId) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            todo.toggleComplete();
            this.saveToStorage();
            return todo;
        }
        return null;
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
    addChecklistItem(todoId, text) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            const item = todo.addChecklistItem(text);
            this.saveToStorage();
            return item;
        }
        return null;
    }

    removeChecklistItem(todoId, itemId) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            todo.removeChecklistItem(itemId);
            this.saveToStorage();
            return true;
        }
        return false;
    }

    toggleChecklistItem(todoId, itemId) {
        const { todo } = this.findTodoById(todoId);
        
        if (todo) {
            todo.toggleChecklistItem(itemId);
            this.saveToStorage();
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
    searchTodos(query) {
        const results = [];
        const searchTerm = query.toLowerCase();
        
        for (const project of this.projects.values()) {
            const matchingTodos = project.getAllTodos().filter(todo => 
                todo.title.toLowerCase().includes(searchTerm) ||
                todo.description.toLowerCase().includes(searchTerm) ||
                todo.notes.toLowerCase().includes(searchTerm)
            );
            
            results.push(...matchingTodos.map(todo => ({ project, todo })));
        }
        
        return results;
    }

    getOverdueTodos() {
        const results = [];
        
        for (const project of this.projects.values()) {
            const overdueTodos = project.getOverdueTodos();
            results.push(...overdueTodos.map(todo => ({ project, todo })));
        }
        
        return results;
    }

    getTodosByPriority(priority) {
        const results = [];
        
        for (const project of this.projects.values()) {
            const priorityTodos = project.getTodosByPriority(priority);
            results.push(...priorityTodos.map(todo => ({ project, todo })));
        }
        
        return results;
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
    getAppStats() {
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
            totalTodos,
            completedTodos,
            pendingTodos: totalTodos - completedTodos,
            overdueTodos,
            completionRate: totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0
        };
    }
}