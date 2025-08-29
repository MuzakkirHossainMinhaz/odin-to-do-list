// API service for communicating with the backend
class ApiService {
    constructor() {
        this.baseURL = 'http://localhost:3001/api';
    }

    // Helper method for making HTTP requests
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: 'Network error' }));
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            // Handle empty responses
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            return null;
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    // Project API methods
    async getProjects() {
        return this.request('/projects');
    }

    async getProject(id) {
        return this.request(`/projects/${id}`);
    }

    async createProject(projectData) {
        return this.request('/projects', {
            method: 'POST',
            body: projectData
        });
    }

    async updateProject(id, projectData) {
        return this.request(`/projects/${id}`, {
            method: 'PUT',
            body: projectData
        });
    }

    async deleteProject(id) {
        return this.request(`/projects/${id}`, {
            method: 'DELETE'
        });
    }

    async getProjectStats(id) {
        return this.request(`/projects/${id}/stats`);
    }

    // Todo API methods
    async getTodos(filters = {}) {
        const queryParams = new URLSearchParams();
        Object.keys(filters).forEach(key => {
            if (filters[key] !== undefined && filters[key] !== null && filters[key] !== '') {
                queryParams.append(key, filters[key]);
            }
        });
        
        const queryString = queryParams.toString();
        const endpoint = queryString ? `/todos?${queryString}` : '/todos';
        return this.request(endpoint);
    }

    async getTodo(id) {
        return this.request(`/todos/${id}`);
    }

    async createTodo(todoData) {
        return this.request('/todos', {
            method: 'POST',
            body: todoData
        });
    }

    async updateTodo(id, todoData) {
        return this.request(`/todos/${id}`, {
            method: 'PUT',
            body: todoData
        });
    }

    async toggleTodo(id) {
        return this.request(`/todos/${id}/toggle`, {
            method: 'PATCH'
        });
    }

    async deleteTodo(id) {
        return this.request(`/todos/${id}`, {
            method: 'DELETE'
        });
    }

    async deleteCompletedTodos(projectId) {
        return this.request(`/todos/project/${projectId}/completed`, {
            method: 'DELETE'
        });
    }

    async getTodoStats() {
        return this.request('/todos/stats/overview');
    }

    // Utility methods for error handling
    handleError(error, context = '') {
        console.error(`API Error ${context}:`, error);
        
        // Show user-friendly error messages
        if (error.message.includes('Failed to fetch')) {
            return 'Unable to connect to server. Please check your connection.';
        }
        
        if (error.message.includes('Network error')) {
            return 'Network error. Please try again.';
        }
        
        return error.message || 'An unexpected error occurred.';
    }

    // Check if server is available
    async checkServerHealth() {
        try {
            await this.request('/projects');
            return true;
        } catch (error) {
            return false;
        }
    }
}

// Create and export a singleton instance
const apiService = new ApiService();
export default apiService;