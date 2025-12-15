/**
 * Application Entry Point
 * 
 * Initializes the Vue application with Pinia state management
 * and mounts it to the DOM.
 */

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './assets/main.css'

// Create Vue application instance
const app = createApp(App)

// Initialize Pinia store
const pinia = createPinia()

// Register plugins
app.use(pinia)

// Mount to DOM
app.mount('#app')
