import React from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './App';
import './styles.css';
import './theme.css';
import {startLanguage} from './i18n';
import {placeLanguageChoice} from './LanguageChoice';

// Light or dark look, as chosen last time (dark by default).
try {
  document.documentElement.dataset.theme = localStorage.getItem('dudu-theme') === 'light' ? 'light' : 'dark';
} catch {
  document.documentElement.dataset.theme = 'dark';
}

createRoot(document.getElementById('root')!).render(<App />);

// English or French page words, chosen in Settings.
startLanguage();
placeLanguageChoice();
