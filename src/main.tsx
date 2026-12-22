/// <reference types="vite/client" />
import './accountVault';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './workspace.css';

// Never mount stateful tools until the authenticated storage scope is known.
// The administrator has its own independent session and no visitor vault access.
function renderApp(){
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
}
if(/^\/yusuf\/?$/.test(location.pathname)){
  renderApp();
}else{
  const root=document.getElementById('root')!;
  root.textContent='ھېساباتنىڭ ساقلاش بوشلۇقى تەكشۈرۈلۈۋاتىدۇ…';
  const accountVault=window.IntilAccountVault;
  if(!accountVault){
    root.textContent='ساقلاش بوشلۇقىنى ئاچقىلى بولمىدى. بەتنى قايتا يۈكلەڭ.';
  }else{
    void accountVault.ready.then(mode=>{
      if(mode!=='locked'){root.textContent='';renderApp()}
    });
  }
}
// Register Service Worker for PWA (Progressive Web App) mobile installation
if (import.meta.env.PROD && 'serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((err) => {
      console.warn('PWA Service Worker registration failed:', err);
    });
  });
}
