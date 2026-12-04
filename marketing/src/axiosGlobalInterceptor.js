import axios from 'axios';

const LOCAL_URL = 'http://localhost:3000';
const LIVE_URL = 'https://adab-backend-admin-1705.onrender.com';

let adminLocalChecked = false;
let finalAdminBaseURL = LIVE_URL;

export const checkAdminBackend = async () => {
  if (adminLocalChecked) return;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600);
    // Ping check to see if local admin server is up
    await fetch(`${LOCAL_URL}/ready`, { signal: controller.signal }).catch(() => {});
    clearTimeout(timeoutId);
    finalAdminBaseURL = LOCAL_URL;
    console.log("Static Site Local backend detected! Using localhost:", finalAdminBaseURL);
  } catch (err) {
    finalAdminBaseURL = LIVE_URL;
    console.log("Static Site Local backend not running. Using live:", finalAdminBaseURL);
  }
  adminLocalChecked = true;
};

// Start checking in background immediately
checkAdminBackend();

// Global Axios Request Interceptor to capture any imports of axios and rewrite dynamically
axios.interceptors.request.use(async (config) => {
  if (!adminLocalChecked) {
    await checkAdminBackend();
  }
  
  if (config.url) {
    // Rewrite old host to chosen local or live host
    if (config.url.includes('https://adab-server-tp-1.onrender.com')) {
      config.url = config.url.replace('https://adab-server-tp-1.onrender.com', finalAdminBaseURL);
    }
  }
  
  return config;
});
