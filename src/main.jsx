import { lsKey } from './brand';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import App from './App';
import './styles/global.css';

try { document.documentElement.dataset.theme = localStorage.getItem(lsKey('theme')) || 'light'; } catch {}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user" transition={{ ease: [0.2, 0.7, 0.2, 1] }}>
      <App />
    </MotionConfig>
  </React.StrictMode>,
);
