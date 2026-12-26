import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App } from './App';
import './index.css';

if (Capacitor.isNativePlatform()) {
  // Configure native status bar to match initial theme
  const theme = document.documentElement.getAttribute('data-theme');
  void StatusBar.setStyle({ style: theme === 'light' ? Style.Light : Style.Dark }).catch(() => {});
  void StatusBar.setBackgroundColor({
    color: theme === 'light' ? '#F4F8FD' : '#0E1318',
  }).catch(() => {});

  // Handle Android hardware back button
  void CapApp.addListener('backButton', ({ canGoBack }) => {
    const isRoot = window.location.pathname === '/' || window.location.pathname === '';
    if (canGoBack && !isRoot) {
      window.history.back();
    } else if (!isRoot) {
      window.location.assign('/');
    } else {
      void CapApp.exitApp();
    }
  });

  // Hide splash screen after first frame
  requestAnimationFrame(() => {
    void SplashScreen.hide().catch(() => {});
  });
} else if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
