/* ============================================================
   Step 5 of the brief: after deploying the backend on Render,
   change PRODUCTION_API below to your Render URL and redeploy
   the frontend. Nothing else needs touching.
   ============================================================ */

const PRODUCTION_API = 'https://taskflow-api.onrender.com/api';
const LOCAL_API = 'http://localhost:5000/api';

const IS_LOCAL = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);

window.APP_CONFIG = {
  API_URL: IS_LOCAL ? LOCAL_API : PRODUCTION_API,
  TOKEN_KEY: 'taskflow_token',
  USER_KEY: 'taskflow_user',
  CATEGORIES: ['Work', 'Personal', 'Study', 'Shopping', 'Health', 'Other'],
  PRIORITIES: ['high', 'medium', 'low'],
};
