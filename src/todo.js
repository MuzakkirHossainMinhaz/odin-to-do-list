import { format, isValid, parseISO } from 'date-fns';

export class Todo {
    constructor(title, description = '', dueDate = null, priority = 'medium', notes = '', projectId = 'default') {
        this.id = this.generateId();
        this.title = title;
        this.description = description;
        this.dueDate = dueDate;
        this.priority = priority; // 'low', 'medium', 'high'
        this.notes = notes;
        this.projectId = projectId;
        this.completed = false;
        this.checklist = [];
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }

    generateId() {
        return 'todo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Toggle completion status
    toggleComplete() {
        this.completed = !this.completed;
        this.updatedAt = new Date();
    }

    // Update todo properties
    update(updates) {
        const allowedUpdates = ['title', 'description', 'dueDate', 'priority', 'notes', 'projectId'];
        
        allowedUpdates.forEach(key => {
            if (updates.hasOwnProperty(key)) {
                this[key] = updates[key];
            }
        });
        
        this.updatedAt = new Date();
    }

    // Add item to checklist
    addChecklistItem(text) {
        const item = {
            id: 'checklist_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            text: text,
            completed: false
        };
        this.checklist.push(item);
        this.updatedAt = new Date();
        return item;
    }

    // Remove item from checklist
    removeChecklistItem(itemId) {
        this.checklist = this.checklist.filter(item => item.id !== itemId);
        this.updatedAt = new Date();
    }

    // Toggle checklist item completion
    toggleChecklistItem(itemId) {
        const item = this.checklist.find(item => item.id === itemId);
        if (item) {
            item.completed = !item.completed;
            this.updatedAt = new Date();
        }
    }

    // Get formatted due date
    getFormattedDueDate() {
        if (!this.dueDate) return null;
        
        try {
            const date = typeof this.dueDate === 'string' ? parseISO(this.dueDate) : this.dueDate;
            return isValid(date) ? format(date, 'MMM dd, yyyy') : null;
        } catch (error) {
            return null;
        }
    }

    // Check if todo is overdue
    isOverdue() {
        if (!this.dueDate || this.completed) return false;
        
        try {
            const date = typeof this.dueDate === 'string' ? parseISO(this.dueDate) : this.dueDate;
            return isValid(date) && date < new Date();
        } catch (error) {
            return false;
        }
    }

    // Get priority color class
    getPriorityClass() {
        return `priority-${this.priority}`;
    }

    // Convert to plain object for storage
    toJSON() {
        return {
            id: this.id,
            title: this.title,
            description: this.description,
            dueDate: this.dueDate,
            priority: this.priority,
            notes: this.notes,
            projectId: this.projectId,
            completed: this.completed,
            checklist: this.checklist,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }

    // Create Todo instance from plain object
    static fromJSON(data) {
        const todo = new Todo(data.title, data.description, data.dueDate, data.priority, data.notes, data.projectId);
        todo.id = data.id;
        todo.completed = data.completed || false;
        todo.checklist = data.checklist || [];
        todo.createdAt = data.createdAt ? new Date(data.createdAt) : new Date();
        todo.updatedAt = data.updatedAt ? new Date(data.updatedAt) : new Date();
        return todo;
    }
}