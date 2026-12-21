import { ArrowRight } from 'lucide-react'
import {
  languageNames,
  overviewCopy,
  publicLanguages,
  type PublicLanguage,
} from './content.ts'
import { builderPath, homepagePath } from './paths.ts'
import { PublicHeader } from './PublicHeader.tsx'

const messages = {
  en: {
    heading: 'Page not found',
    description: 'This page may have moved, or the address may be incorrect.',
  },
  fr: {
    heading: 'Page introuvable',
    description:
      'Cette page a peut-être été déplacée, ou l’adresse est incorrecte.',
  },
  ar: {
    heading: 'الصفحة غير موجودة',
    description: 'ربما نُقلت هذه الصفحة، أو أن العنوان غير صحيح.',
  },
}

const selectLanguage = `
  const page = document.getElementById('not-found');
  const base = page.dataset.base;
  const path = window.location.pathname;
  const versions = Array.from(page.children);
  let currentHeader = document.querySelector('header.app-header');
  const englishHeader = currentHeader.cloneNode(true);

  function showLanguage(language, restoreFocus = false) {
    const version = versions.find((element) => element.lang === language);
    if (!version) return;
    document.documentElement.lang = version.lang;
    document.documentElement.dir = version.dir;
    document.title = version.dataset.title;
    document.querySelector('.skip-link').textContent = version.dataset.skip;
    const header = version.lang === 'en'
      ? englishHeader.cloneNode(true)
      : document.getElementById('not-found-header-' + version.lang).content.firstElementChild.cloneNode(true);
    header.querySelector('.language-control').hidden = false;
    currentHeader.replaceWith(header);
    currentHeader = header;
    versions.forEach((element) => { element.hidden = element !== version; });
    if (restoreFocus) header.querySelector('summary').focus();
  }

  const prefix = path.startsWith(base) ? path.slice(base.length).split('/')[0] : '';
  showLanguage(prefix === 'fr' || prefix === 'ar' ? prefix : 'en');
  document.addEventListener('click', (event) => {
    const button = event.target.closest('header.app-header .language-options button[lang]');
    if (button) showLanguage(button.lang, true);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const picker = event.target.closest('header.app-header .language-control[open]');
    if (!picker) return;
    event.preventDefault();
    picker.open = false;
    picker.querySelector('summary').focus();
  });
`

const title = (language: keyof typeof messages) =>
  `404 - ${messages[language].heading} | Siravuno`

export function NotFound({ base }: { base: string }) {
  const header = (language: PublicLanguage) => (
    <PublicHeader base={base} language={language} />
  )

  return (
    <html lang="en" dir="ltr">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <title>{title('en')}</title>
        <link rel="stylesheet" href={`${base}en/overview.css`} />
      </head>
      <body>
        <a className="skip-link" href="#not-found">
          {overviewCopy.en.skip}
        </a>
        {header('en')}
        <main id="not-found" className="not-found" data-base={base}>
          {publicLanguages.map((language) => (
            <div
              key={language}
              lang={language}
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              data-title={title(language)}
              data-skip={overviewCopy[language].skip}
              hidden={language !== 'en'}
            >
              <h1>
                404 <span>{messages[language].heading}</span>
              </h1>
              <p>{messages[language].description}</p>
              <a className="builder-link" href={builderPath(base)}>
                {overviewCopy[language].builder}
                <ArrowRight size={17} aria-hidden="true" />
              </a>
              <a
                className="not-found-overview"
                href={homepagePath(base, language)}
              >
                <span lang="en">Siravuno</span> · {languageNames[language]}
              </a>
            </div>
          ))}
        </main>
        {publicLanguages
          .filter((language) => language !== 'en')
          .map((language) => (
            <template key={language} id={`not-found-header-${language}`}>
              {header(language)}
            </template>
          ))}
        <script>{`{${selectLanguage}}`}</script>
      </body>
    </html>
  )
}
