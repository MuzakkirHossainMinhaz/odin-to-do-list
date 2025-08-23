export class Project {
    constructor(name, id = null) {
        this.id = id || this.generateId();
        this.name = name;
        this.todos = [];
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }

    generateId() {
        return 'project_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Add todo to project
    addTodo(todo) {
        todo.projectId = this.id;
        this.todos.push(todo);
        this.updatedAt = new Date();
    }

    // Remove todo from project
    removeTodo(todoId) {
        this.todos = this.todos.filter(todo => todo.id !== todoId);
        this.updatedAt = new Date();
    }

    // Get todo by id
    getTodo(todoId) {
        return this.todos.find(todo => todo.id === todoId);
    }

    // Get all todos
    getAllTodos() {
        return [...this.todos];
    }

    // Get completed todos
    getCompletedTodos() {
        return this.todos.filter(todo => todo.completed);
    }

    // Get pending todos
    getPendingTodos() {
        return this.todos.filter(todo => !todo.completed);
    }

    // Get todos by priority
    getTodosByPriority(priority) {
        return this.todos.filter(todo => todo.priority === priority);
    }

    // Get overdue todos
    getOverdueTodos() {
        return this.todos.filter(todo => todo.isOverdue());
    }

    // Sort todos by due date
    getTodosSortedByDueDate() {
        return [...this.todos].sort((a, b) => {
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            
            const dateA = typeof a.dueDate === 'string' ? new Date(a.dueDate) : a.dueDate;
            const dateB = typeof b.dueDate === 'string' ? new Date(b.dueDate) : b.dueDate;
            
            return dateA - dateB;
        });
    }

    // Sort todos by priority (high -> medium -> low)
    getTodosSortedByPriority() {
        const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
        return [...this.todos].sort((a, b) => {
            return priorityOrder[b.priority] - priorityOrder[a.priority];
        });
    }

    // Get project statistics
    getStats() {
        const total = this.todos.length;
        const completed = this.getCompletedTodos().length;
        const pending = this.getPendingTodos().length;
        const overdue = this.getOverdueTodos().length;
        
        return {
            total,
            completed,
            pending,
            overdue,
            completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
        };
    }

    // Update project name
    updateName(newName) {
        this.name = newName;
        this.updatedAt = new Date();
    }

    // Convert to plain object for storage
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            todos: this.todos.map(todo => todo.toJSON()),
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }

    // Create Project instance from plain object
    static fromJSON(data) {
        const project = new Project(data.name, data.id);
        project.createdAt = data.createdAt ? new Date(data.createdAt) : new Date();
        project.updatedAt = data.updatedAt ? new Date(data.updatedAt) : new Date();
        
        // Import todos if they exist
        if (data.todos && Array.isArray(data.todos)) {
            // Import Todo class to recreate todo instances
            import('./todo.js').then(({ Todo }) => {
                project.todos = data.todos.map(todoData => Todo.fromJSON(todoData));
            });
        }
        
        return project;
    }
}