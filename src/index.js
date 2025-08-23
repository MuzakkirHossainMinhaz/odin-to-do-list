import './styles.css';
import { TodoApp } from './app.js';
import { DOMController } from './dom.js';

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Create the main app instance
    const app = new TodoApp();
    
    // Create the DOM controller
    const domController = new DOMController(app);
    
    // Make app and domController available globally for debugging
    window.todoApp = app;
    window.domController = domController;
    
    console.log('Todo List App initialized successfully!');
    console.log('Available commands:');
    console.log('- todoApp: Access the main application instance');
    console.log('- domController: Access the DOM controller');
    console.log('- domController.showStats(): Show application statistics');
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