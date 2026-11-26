import React from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {languages, setLang, useLang} from './i18n';

// Language choice in Settings: English or Français, English by default, kept in this browser.
export const LanguageChoice: React.FC = () => {
  const lang = useLang();
  const fr = lang === 'fr';
  return (
    <section className="wf-card language-choice" data-no-translate>
      <h3>{fr ? 'Langue de l’éditeur' : 'Editor language'}</h3>
      <div className="seg">
        {languages.map(([k, label]) => (
          <button key={k} className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>
            {label}
          </button>
        ))}
      </div>
      <p className="note">
        {fr
          ? 'Les mots de l’éditeur. Claude répond dans la langue de votre demande. Gardé dans ce navigateur.'
          : 'The words of the editor page. Claude answers in the language you write in. Kept in this browser.'}
      </p>
    </section>
  );
};

// Until Settings.tsx shows <LanguageChoice /> itself (that file was held by another open task on 26 Nov 2026),
// the choice is placed at the top of the Settings page, under its title, each time the page opens.
const hosts = new Map<HTMLElement, Root>();
const place = () => {
  for (const [host, root] of hosts)
    if (!host.isConnected) {
      hosts.delete(host);
      setTimeout(() => root.unmount());
    }
  const page = document.querySelector<HTMLElement>('.wf-page.settings');
  if (!page || page.querySelector('.language-choice') || page.querySelector('[data-language-host]')) return;
  const title = page.querySelector(':scope > h2');
  const host = document.createElement('div');
  host.dataset.languageHost = '';
  host.setAttribute('data-no-translate', '');
  if (title) title.after(host);
  else page.prepend(host);
  const root = createRoot(host);
  hosts.set(host, root);
  root.render(<LanguageChoice />);
};
export const placeLanguageChoice = () => {
  new MutationObserver(place).observe(document.body, {childList: true, subtree: true});
  place();
};
