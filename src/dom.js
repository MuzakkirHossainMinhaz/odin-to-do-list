export class DOMController {
    constructor(app) {
        this.app = app;
        this.currentEditingTodo = null;
        this.currentFilter = 'all';
        this.searchQuery = '';
        this.init();
    }

    init() {
        this.bindEvents();
        this.render();
        this.handleResize(); // Initialize responsive behavior
    }

    bindEvents() {
        // Helper function to safely add event listeners
        const safeAddEventListener = (id, event, handler) => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener(event, handler);
            } else {
                console.warn(`Element with id '${id}' not found`);
            }
        };

        // Project events
        safeAddEventListener('new-project-btn', 'click', () => {
            this.showProjectModal();
        });
        safeAddEventListener('project-form', 'submit', (e) => this.handleProjectSubmit(e));
        safeAddEventListener('cancel-project', 'click', () => this.hideProjectModal());
        safeAddEventListener('close-project-modal', 'click', () => this.hideProjectModal());

        // Todo events
        safeAddEventListener('new-todo-btn', 'click', () => {
            this.showTodoModal();
        });
        safeAddEventListener('todo-form', 'submit', (e) => this.handleTodoSubmit(e));
        safeAddEventListener('cancel-todo', 'click', () => this.hideTodoModal());
        safeAddEventListener('close-todo-modal', 'click', () => this.hideTodoModal());

        // Search events
        safeAddEventListener('search-btn', 'click', () => {
            this.toggleSearch();
        });
        safeAddEventListener('close-search', 'click', () => this.hideSearch());
        safeAddEventListener('search-input', 'input', (e) => this.handleSearch(e.target.value));

        // Filter events
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.handleFilter(e.target.dataset.filter);
            });
        });

        // Statistics events
        safeAddEventListener('stats-btn', 'click', () => {
            this.showStatsModal();
        });
        safeAddEventListener('close-stats-modal', 'click', () => this.hideStatsModal());

        // Clear completed events
        safeAddEventListener('clear-completed-btn', 'click', () => this.clearCompleted());

        // Mobile menu events
        safeAddEventListener('mobile-menu-btn', 'click', () => this.toggleMobileMenu());
        safeAddEventListener('sidebar-overlay', 'click', () => this.closeMobileMenu());

        // Window resize events
        window.addEventListener('resize', () => this.handleResize());

        // Modal backdrop clicks
        const todoModal = document.getElementById('todo-modal');
        if (todoModal) {
            todoModal.addEventListener('click', (e) => {
                if (e.target.id === 'todo-modal') this.hideTodoModal();
            });
        }
        const projectModal = document.getElementById('project-modal');
        if (projectModal) {
            projectModal.addEventListener('click', (e) => {
                if (e.target.id === 'project-modal') this.hideProjectModal();
            });
        }
        const statsModal = document.getElementById('stats-modal');
        if (statsModal) {
            statsModal.addEventListener('click', (e) => {
                if (e.target.id === 'stats-modal') this.hideStatsModal();
            });
        }

        // Keyboard events
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideTodoModal();
                this.hideProjectModal();
                this.hideStatsModal();
                this.hideSearch();
            }
        });
    }

    render() {
        this.renderProjects();
        this.renderCurrentProject();
        this.updateProjectStats();
    }

    renderProjects() {
        const projectsList = document.getElementById('projects-list');
        projectsList.innerHTML = '';

        const projects = this.app.getAllProjects();
        const currentProjectId = this.app.currentProjectId;

        projects.forEach(project => {
            const li = document.createElement('li');
            li.className = `project-item ${project.id === currentProjectId ? 'active' : ''}`;
            li.dataset.projectId = project.id;

            const stats = project.getStats();
            
            li.innerHTML = `
                <div class="project-info" data-project-id="${project.id}">
                    <span class="project-name">${this.escapeHtml(project.name)}</span>
                    <span class="project-stats">${stats.pending}/${stats.total}</span>
                </div>
                ${project.id !== 'default' ? `<button class="delete-project-btn" data-project-id="${project.id}">&times;</button>` : ''}
            `;

            // Add click event for project selection
            li.querySelector('.project-info').addEventListener('click', () => {
                this.app.setCurrentProject(project.id);
                this.render();
            });

            // Add delete event for non-default projects
            const deleteBtn = li.querySelector('.delete-project-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteProject(project.id);
                });
            }

            projectsList.appendChild(li);
        });
    }

    renderCurrentProject() {
        const currentProject = this.app.getCurrentProject();
        if (!currentProject) return;

        // Update project title
        document.getElementById('current-project-title').textContent = currentProject.name;

        // Render todos
        this.renderTodos(currentProject.getAllTodos());
    }

    renderTodos(todos) {
        const container = document.getElementById('todos-container');
        container.innerHTML = '';

        // Filter todos based on current filter and search
        let filteredTodos = this.filterTodos(todos);
        
        if (filteredTodos.length === 0) {
            const message = this.searchQuery ? 'No todos match your search.' : 
                           this.currentFilter === 'all' ? 'No todos yet. Create your first todo!' :
                           `No ${this.currentFilter} todos.`;
            container.innerHTML = `<div class="empty-state">${message}</div>`;
            return;
        }

        // Sort todos: incomplete first, then by priority, then by due date
        const sortedTodos = [...filteredTodos].sort((a, b) => {
            // Completed todos go to bottom
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            
            // Sort by priority
            const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
            const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
            if (priorityDiff !== 0) return priorityDiff;
            
            // Sort by due date
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            
            return new Date(a.dueDate) - new Date(b.dueDate);
        });

        sortedTodos.forEach(todo => {
            const todoElement = this.createTodoElement(todo);
            container.appendChild(todoElement);
        });
        
        // Update filter tab active state
        this.updateFilterTabs();
    }

    createTodoElement(todo) {
        const div = document.createElement('div');
        div.className = `todo-item ${todo.completed ? 'completed' : ''} ${todo.getPriorityClass()} ${todo.isOverdue() ? 'overdue' : ''}`;
        div.dataset.todoId = todo.id;

        const formattedDate = todo.getFormattedDueDate();
        const checklistProgress = todo.checklist.length > 0 ? 
            `${todo.checklist.filter(item => item.completed).length}/${todo.checklist.length}` : '';

        div.innerHTML = `
            <div class="todo-header">
                <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} data-todo-id="${todo.id}">
                <div class="todo-main">
                    <h3 class="todo-title">${this.escapeHtml(todo.title)}</h3>
                    <div class="todo-meta">
                        ${formattedDate ? `<span class="todo-due-date">${formattedDate}</span>` : ''}
                        <span class="todo-priority priority-${todo.priority}">${todo.priority}</span>
                        ${checklistProgress ? `<span class="checklist-progress">${checklistProgress}</span>` : ''}
                    </div>
                </div>
                <div class="todo-actions">
                    <button class="edit-todo-btn" data-todo-id="${todo.id}">Edit</button>
                    <button class="delete-todo-btn" data-todo-id="${todo.id}">&times;</button>
                </div>
            </div>
            ${todo.description ? `<div class="todo-description">${this.escapeHtml(todo.description)}</div>` : ''}
            ${todo.checklist.length > 0 ? this.renderChecklist(todo.checklist) : ''}
            ${todo.notes ? `<div class="todo-notes"><strong>Notes:</strong> ${this.escapeHtml(todo.notes)}</div>` : ''}
        `;

        // Bind events
        div.querySelector('.todo-checkbox').addEventListener('change', async (e) => {
            try {
                await this.app.toggleTodoComplete(todo.id);
                this.render();
            } catch (error) {
                console.error('Error toggling todo:', error);
                this.showNotification('Error updating todo: ' + error.message, 'error');
                // Revert checkbox state
                e.target.checked = !e.target.checked;
            }
        });

        div.querySelector('.edit-todo-btn').addEventListener('click', () => {
            this.editTodo(todo.id);
        });

        div.querySelector('.delete-todo-btn').addEventListener('click', () => {
            this.deleteTodo(todo.id);
        });

        // Bind checklist events
        const checklistItems = div.querySelectorAll('.checklist-item input[type="checkbox"]');
        checklistItems.forEach(checkbox => {
            checkbox.addEventListener('change', async (e) => {
                try {
                    const itemId = e.target.dataset.itemId;
                    await this.app.toggleChecklistItem(todo.id, itemId);
                    this.render();
                } catch (error) {
                    console.error('Error toggling checklist item:', error);
                    this.showNotification('Error updating checklist: ' + error.message, 'error');
                    // Revert checkbox state
                    e.target.checked = !e.target.checked;
                }
            });
        });

        return div;
    }

    renderChecklist(checklist) {
        if (checklist.length === 0) return '';

        const items = checklist.map(item => `
            <div class="checklist-item ${item.completed ? 'completed' : ''}">
                <input type="checkbox" ${item.completed ? 'checked' : ''} data-item-id="${item.id}">
                <span>${this.escapeHtml(item.text)}</span>
            </div>
        `).join('');

        return `<div class="todo-checklist">${items}</div>`;
    }

    // Modal Management
    showTodoModal(todoId = null) {
        const modal = document.getElementById('todo-modal');
        const form = document.getElementById('todo-form');
        const title = document.getElementById('todo-modal-title');
        
        this.currentEditingTodo = todoId;
        
        // Populate project dropdown
        this.populateProjectDropdown();
        
        if (todoId) {
            // Edit mode
            const todo = this.app.getTodo(todoId);
            if (todo) {
                title.textContent = 'Edit Todo';
                document.getElementById('todo-title').value = todo.title;
                document.getElementById('todo-description').value = todo.description;
                document.getElementById('todo-due-date').value = todo.dueDate || '';
                document.getElementById('todo-priority').value = todo.priority;
                document.getElementById('todo-notes').value = todo.notes;
                document.getElementById('todo-project').value = todo.projectId || '';
            }
        } else {
            // Create mode
            title.textContent = 'Add New Todo';
            form.reset();
            document.getElementById('todo-priority').value = 'medium';
            document.getElementById('todo-project').value = this.app.getCurrentProject()?.id || '';
        }
        
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
        document.getElementById('todo-title').focus();
    }

    hideTodoModal() {
        const modal = document.getElementById('todo-modal');
        modal.style.display = 'none';
        modal.classList.add('hidden');
        document.getElementById('todo-form').reset();
        this.currentEditingTodo = null;
    }

    showProjectModal() {
        const modal = document.getElementById('project-modal');
        document.getElementById('project-form').reset();
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
        document.getElementById('project-name').focus();
    }

    hideProjectModal() {
        const modal = document.getElementById('project-modal');
        modal.style.display = 'none';
        modal.classList.add('hidden');
        document.getElementById('project-form').reset();
    }

    populateProjectDropdown() {
        const projectSelect = document.getElementById('todo-project');
        const projects = this.app.getAllProjects();
        
        projectSelect.innerHTML = '<option value="">Select Project</option>';
        
        projects.forEach(project => {
            const option = document.createElement('option');
            option.value = project.id;
            option.textContent = project.name;
            projectSelect.appendChild(option);
        });
    }

    // Event Handlers
    async handleTodoSubmit(e) {
        e.preventDefault();
        
        const todoData = {
            title: document.getElementById('todo-title').value.trim(),
            description: document.getElementById('todo-description').value.trim(),
            dueDate: document.getElementById('todo-due-date').value || null,
            priority: document.getElementById('todo-priority').value,
            notes: document.getElementById('todo-notes').value.trim(),
            projectId: document.getElementById('todo-project').value || null
        };

        if (!todoData.title) {
            this.showNotification('Please enter a title for the todo.', 'error');
            return;
        }

        // If no project is selected, use current project
        if (!todoData.projectId) {
            const currentProject = this.app.getCurrentProject();
            if (currentProject) {
                todoData.projectId = currentProject.id;
            } else {
                this.showNotification('Please select a project or create one first.', 'error');
                return;
            }
        }

        try {
            this.showNotification('Saving todo...', 'info');
            
            if (this.currentEditingTodo) {
                // Update existing todo
                await this.app.updateTodo(this.currentEditingTodo, todoData);
                this.showNotification('Todo updated successfully!', 'success');
            } else {
                // Create new todo
                await this.app.createTodo(
                    todoData.title,
                    todoData.description,
                    todoData.dueDate,
                    todoData.priority,
                    todoData.notes
                );
                this.showNotification('Todo created successfully!', 'success');
            }
            
            this.hideTodoModal();
            this.render();
        } catch (error) {
            console.error('Error saving todo:', error);
            this.showNotification('Error saving todo: ' + error.message, 'error');
        }
    }

    async handleProjectSubmit(e) {
        e.preventDefault();
        
        const projectName = document.getElementById('project-name').value.trim();
        const projectDescription = document.getElementById('project-description')?.value.trim() || '';
        const projectColor = document.getElementById('project-color')?.value || '#3b82f6';
        
        if (!projectName) {
            this.showNotification('Please enter a project name.', 'error');
            return;
        }

        try {
            this.showNotification('Creating project...', 'info');
            await this.app.createProject(projectName, projectDescription, projectColor);
            this.showNotification('Project created successfully!', 'success');
            this.hideProjectModal();
            this.render();
        } catch (error) {
            console.error('Error creating project:', error);
            this.showNotification('Error creating project: ' + error.message, 'error');
        }
    }

    editTodo(todoId) {
        this.showTodoModal(todoId);
    }

    async deleteTodo(todoId) {
        if (confirm('Are you sure you want to delete this todo?')) {
            try {
                this.showNotification('Deleting todo...', 'info');
                await this.app.deleteTodo(todoId);
                this.showNotification('Todo deleted successfully!', 'success');
                this.render();
            } catch (error) {
                console.error('Error deleting todo:', error);
                this.showNotification('Error deleting todo: ' + error.message, 'error');
            }
        }
    }

    async deleteProject(projectId) {
        const project = this.app.getProject(projectId);
        const todoCount = project ? project.getAllTodos().length : 0;
        
        const message = todoCount > 0 
            ? `Are you sure you want to delete "${project.name}"? This will also delete ${todoCount} todo(s).`
            : `Are you sure you want to delete "${project.name}"?`;
            
        if (confirm(message)) {
            try {
                this.showNotification('Deleting project...', 'info');
                await this.app.deleteProject(projectId);
                this.showNotification('Project deleted successfully!', 'success');
                this.render();
            } catch (error) {
                console.error('Error deleting project:', error);
                this.showNotification('Error deleting project: ' + error.message, 'error');
            }
        }
    }

    // Utility Methods
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Notification System
    showNotification(message, type = 'info') {
        // Create notification container if it doesn't exist
        let container = document.getElementById('notification-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notification-container';
            container.className = 'notification-container';
            document.body.appendChild(container);
        }

        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span class="notification-message">${this.escapeHtml(message)}</span>
            <button class="notification-close">&times;</button>
        `;

        // Add to container
        container.appendChild(notification);

        // Auto remove after 5 seconds
        const autoRemove = setTimeout(() => {
            this.removeNotification(notification);
        }, 5000);

        // Manual close button
        notification.querySelector('.notification-close').addEventListener('click', () => {
            clearTimeout(autoRemove);
            this.removeNotification(notification);
        });

        // Animate in
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
    }

    removeNotification(notification) {
        notification.classList.add('hide');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }

    // Public methods for external use
    refresh() {
        this.render();
    }

    async showStats() {
        try {
            const stats = await this.app.getAppStats();
            const message = `
                Total Projects: ${stats.totalProjects || 0}
                Total Todos: ${stats.total || 0}
                Completed: ${stats.completed || 0}
                Pending: ${stats.pending || 0}
                Overdue: ${stats.overdue || 0}
                Completion Rate: ${stats.completionRate || 0}%
            `;
            alert(message);
        } catch (error) {
            console.error('Error getting stats:', error);
            this.showNotification('Error loading statistics', 'error');
        }
    }

    // New methods for enhanced UI
    filterTodos(todos) {
        let filtered = todos;
        
        // Apply search filter
        if (this.searchQuery) {
            filtered = filtered.filter(todo => 
                todo.title.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                todo.description.toLowerCase().includes(this.searchQuery.toLowerCase())
            );
        }
        
        // Apply status filter
        switch (this.currentFilter) {
            case 'pending':
                filtered = filtered.filter(todo => !todo.completed);
                break;
            case 'completed':
                filtered = filtered.filter(todo => todo.completed);
                break;
            case 'overdue':
                filtered = filtered.filter(todo => !todo.completed && todo.isOverdue());
                break;
            default: // 'all'
                break;
        }
        
        return filtered;
    }

    updateFilterTabs() {
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.filter === this.currentFilter);
        });
    }

    handleFilter(filter) {
        this.currentFilter = filter;
        this.renderCurrentProject();
    }

    toggleSearch() {
        const searchContainer = document.getElementById('search-container');
        const searchInput = document.getElementById('search-input');
        
        if (searchContainer.style.display === 'none' || !searchContainer.style.display) {
            searchContainer.style.display = 'flex';
            searchInput.focus();
        } else {
            this.hideSearch();
        }
    }

    hideSearch() {
        const searchContainer = document.getElementById('search-container');
        const searchInput = document.getElementById('search-input');
        
        searchContainer.style.display = 'none';
        searchInput.value = '';
        this.searchQuery = '';
        this.renderCurrentProject();
    }

    handleSearch(query) {
        this.searchQuery = query;
        this.renderCurrentProject();
    }

    showStatsModal() {
        this.updateStatsModal();
        const modal = document.getElementById('stats-modal');
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    }

    hideStatsModal() {
        const modal = document.getElementById('stats-modal');
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }

    async updateStatsModal() {
        try {
            const stats = await this.app.getAppStats();
            
            document.getElementById('stats-total').textContent = stats.total || 0;
            document.getElementById('stats-completed').textContent = stats.completed || 0;
            document.getElementById('stats-pending').textContent = stats.pending || 0;
            document.getElementById('stats-overdue').textContent = stats.overdue || 0;
            document.getElementById('completion-percentage').textContent = `${stats.completionRate || 0}%`;
            
            const progressBar = document.getElementById('completion-rate');
            if (progressBar) {
                progressBar.style.width = `${stats.completionRate || 0}%`;
            }
        } catch (error) {
            console.error('Error updating stats:', error);
            this.showNotification('Error loading statistics', 'error');
        }
    }

    updateProjectStats() {
        const currentProject = this.app.getCurrentProject();
        if (!currentProject) return;
        
        const totalTodos = currentProject.todos.length;
        const completedTodos = currentProject.todos.filter(todo => todo.completed).length;
        const progress = totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0;
        
        const projectTitle = document.getElementById('project-title');
        const projectProgress = document.getElementById('project-progress');
        const progressBar = document.querySelector('.project-progress .progress');
        
        if (projectTitle) projectTitle.textContent = currentProject.name;
        if (projectProgress) projectProgress.textContent = `${completedTodos}/${totalTodos} tasks completed`;
        if (progressBar) progressBar.style.width = `${progress}%`;
    }

    async clearCompleted() {
        const currentProject = this.app.getCurrentProject();
        if (!currentProject) return;
        
        const completedTodos = currentProject.todos.filter(todo => todo.completed);
        if (completedTodos.length === 0) {
            this.showNotification('No completed todos to clear.', 'info');
            return;
        }
        
        if (confirm(`Are you sure you want to delete ${completedTodos.length} completed todo(s)?`)) {
            try {
                this.showNotification('Clearing completed todos...', 'info');
                await this.app.clearCompleted();
                this.showNotification('Completed todos cleared successfully!', 'success');
                this.render();
            } catch (error) {
                console.error('Error clearing completed todos:', error);
                this.showNotification('Error clearing completed todos: ' + error.message, 'error');
            }
        }
    }

    // Mobile menu methods
    toggleMobileMenu() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        
        sidebar.classList.toggle('open');
        overlay.classList.toggle('active');
        
        // Prevent body scroll when menu is open
        if (sidebar.classList.contains('open')) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
    }

    closeMobileMenu() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    handleResize() {
        const mobileMenuBtn = document.getElementById('mobile-menu-btn');
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        
        if (window.innerWidth > 768) {
            // Desktop view
            mobileMenuBtn.style.display = 'none';
            sidebar.classList.remove('open');
            overlay.classList.remove('active');
            document.body.style.overflow = '';
        } else {
            // Mobile view
            mobileMenuBtn.style.display = 'flex';
        }
    }
}