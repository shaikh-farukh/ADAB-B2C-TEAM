import './axiosGlobalInterceptor';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css'; // Keep this one

// Font Awesome CSS
import '@fortawesome/fontawesome-free/css/all.min.css';

// ADD THESE THREE LINES
import './assets/css/style.css';
import './assets/css/animations.css';
import './assets/css/cta-section-enhanced.css';
import './assets/css/premium-ui.css';


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);