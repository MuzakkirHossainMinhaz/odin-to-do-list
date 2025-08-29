import './styles.css';
import { TodoApp } from './app.js';
import { DOMController } from './dom.js';
import apiService from './api.js';

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Create the main app instance
        const app = new TodoApp();
        
        // Initialize the app (this will check for API connectivity and load data)
        await app.init();
        
        // Create the DOM controller
        const domController = new DOMController(app);
        
        // Make app and domController available globally for debugging
        window.todoApp = app;
        window.domController = domController;
        window.apiService = apiService;
        
        console.log('Todo List App initialized successfully!');
        console.log('Available commands:');
        console.log('- todoApp: Access the main application instance');
        console.log('- domController: Access the DOM controller');
        console.log('- domController.showStats(): Show application statistics');
        console.log('- apiService: Access the API service');
        
        // Show connection status
        if (app.isOnline) {
            domController.showNotification('Connected to server', 'success');
        } else {
            domController.showNotification('Working offline - data will sync when server is available', 'info');
        }
    } catch (error) {
        console.error('Failed to initialize app:', error);
        // Still create the app in offline mode
        const app = new TodoApp();
        const domController = new DOMController(app);
        
        window.todoApp = app;
        window.domController = domController;
        
        domController.showNotification('App started in offline mode', 'warning');
    }
});

// Handle page unload to ensure data is saved
window.addEventListener('beforeunload', () => {
    if (window.todoApp) {
        window.todoApp.saveToStorage();
    }
});

// Handle storage events (when localStorage is modified in another tab)
window.addEventListener('storage', (e) => {
    if (e.key === 'todoApp_data' && window.todoApp && window.domController) {
        // Reload data from storage and refresh UI
        window.todoApp.loadFromStorage();
        window.domController.refresh();
        console.log('Data synchronized from another tab');
    }
});