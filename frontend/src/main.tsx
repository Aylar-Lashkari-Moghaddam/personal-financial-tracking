import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { getStoredLanguage, I18nProvider } from './i18n/I18nContext';
import { messages } from './i18n/messages';
import './styles.css';

const initialLanguage = getStoredLanguage() ?? 'fa';
document.documentElement.lang = initialLanguage;
document.documentElement.dir = initialLanguage === 'fa' ? 'rtl' : 'ltr';
document.title = messages[initialLanguage].appTitle;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
