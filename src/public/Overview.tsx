import { ArrowRight, ChevronDown } from 'lucide-react'
import { CatalogThumbnail, TemplatePreview } from './catalog.tsx'
import {
  overviewCopy,
  publicLanguages,
  type PublicLanguage,
} from './content.ts'
import { galleryCopy, publicTemplateNumbers } from './template-content.ts'
import { builderPath, homepagePath, publicPagePath } from './paths.ts'
import { SocialMetadata } from './SocialMetadata.tsx'
import { PublicFooter } from './PublicFooter.tsx'
import { PublicHeader } from './PublicHeader.tsx'

const homepageCopy: Record<
  PublicLanguage,
  {
    heading: string
    builder?: string
    showcase: string
    all: string
    sample: string
    faqHeading: string
    faq: readonly { question: string; answer: string }[]
  }
> = {
  en: {
    heading: 'Free CV builder',
    showcase: 'Featured CV templates',
    all: 'View all templates',
    sample: 'Fictional CV sample',
    faqHeading: 'Frequently asked questions',
    faq: [
      {
        question: 'Is Siravuno free, and do I need an account?',
        answer:
          'Creating a CV, using the included templates, and downloading a PDF are currently free. No account is required.',
      },
      {
        question: 'Can I download my CV as a PDF?',
        answer:
          'Yes. Download a PDF to share your CV. To restore or move your draft, download a separate editable backup.',
      },
      {
        question: 'Will my CV be there when I come back?',
        answer:
          'Your draft is saved in the same browser and does not sync across devices. Clearing the site’s data can remove it.',
      },
      {
        question: 'Can I change templates without starting over?',
        answer: 'Yes. The layout changes, but what you wrote stays.',
      },
      {
        question: 'Which languages does Siravuno support?',
        answer:
          'English, French, and Arabic. Changing the document language updates the default labels without translating what you wrote.',
      },
    ],
  },
  fr: {
    heading: 'Créateur de CV gratuit',
    builder: 'Ouvrir l’éditeur de CV',
    showcase: 'Modèles de CV à la une',
    all: 'Voir tous les modèles',
    sample: 'Exemple de CV fictif',
    faqHeading: 'Questions fréquentes',
    faq: [
      {
        question: 'Siravuno est-il gratuit et faut-il créer un compte ?',
        answer:
          'La création d’un CV, l’utilisation des modèles proposés et le téléchargement en PDF sont actuellement gratuits. Aucun compte n’est nécessaire.',
      },
      {
        question: 'Puis-je télécharger mon CV en PDF ?',
        answer:
          'Oui. Téléchargez un PDF pour partager votre CV. Pour restaurer ou transférer votre brouillon, téléchargez une sauvegarde modifiable séparée.',
      },
      {
        question: 'Est-ce que je retrouverai mon CV en revenant ?',
        answer:
          'Votre brouillon est enregistré dans le même navigateur et n’est pas synchronisé entre vos appareils. Effacer les données du site peut le supprimer.',
      },
      {
        question: 'Puis-je changer de modèle sans recommencer ?',
        answer: 'Oui. La mise en page change, mais votre texte reste intact.',
      },
      {
        question: 'Quelles langues Siravuno prend-il en charge ?',
        answer:
          'Le français, l’anglais et l’arabe. Changer la langue du document met à jour les libellés par défaut sans traduire votre texte.',
      },
    ],
  },
  ar: {
    heading: 'منشئ سيرة ذاتية مجاني',
    showcase: 'قوالب سيرة ذاتية مختارة',
    all: 'عرض جميع القوالب',
    sample: 'نموذج سيرة ذاتية خيالي',
    faqHeading: 'الأسئلة الشائعة',
    faq: [
      {
        question: 'هل Siravuno مجاني؟ وهل أحتاج إلى حساب؟',
        answer:
          'إنشاء سيرة ذاتية واستخدام القوالب المتاحة وتنزيل ملف PDF كلها مجانية حاليًا. لا تحتاج إلى إنشاء حساب.',
      },
      {
        question: 'هل يمكنني تنزيل سيرتي الذاتية بصيغة PDF؟',
        answer:
          'نعم. نزّل سيرتك الذاتية بصيغة PDF لمشاركتها. ولاستعادة مسودتك أو نقلها، نزّل نسخة احتياطية منفصلة قابلة للتعديل.',
      },
      {
        question: 'هل سأجد سيرتي الذاتية عندما أعود؟',
        answer:
          'تُحفظ مسودتك في المتصفح نفسه ولا تتم مزامنتها بين الأجهزة. قد يؤدي مسح بيانات الموقع إلى حذفها.',
      },
      {
        question: 'هل يمكنني تغيير القالب دون البدء من جديد؟',
        answer: 'نعم. يتغير تنسيق السيرة الذاتية، لكن ما كتبته يبقى كما هو.',
      },
      {
        question: 'ما اللغات التي يدعمها Siravuno؟',
        answer:
          'العربية والإنجليزية والفرنسية. يؤدي تغيير لغة المستند إلى تحديث التسميات الافتراضية دون ترجمة ما كتبته.',
      },
    ],
  },
}

export function Overview({
  base,
  language,
  showcase,
  analyticsScript,
}: {
  base: string
  language: PublicLanguage
  showcase: readonly string[]
  analyticsScript?: string
}) {
  const copy = overviewCopy[language]
  const home = homepageCopy[language]
  const gallery = galleryCopy[language]
  const builder = builderPath(base)
  const templates = publicPagePath(base, language, 'templates/')
  const canonical = `https://siravuno.com${homepagePath(base, language)}`
  return (
    <html lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{copy.title}</title>
        <meta name="description" content={copy.description} />
        {analyticsScript && <script type="module" src={analyticsScript} />}
        <SocialMetadata
          base={base}
          language={language}
          title={copy.title}
          description={copy.description}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              '@id': `https://siravuno.com${base}#application`,
              name: 'Siravuno',
              description: copy.description,
              inLanguage: publicLanguages,
              url: `https://siravuno.com${builder}`,
            }).replace(/</g, '\\u003c'),
          }}
        />
        {base === '/' && language === 'en' && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'WebSite',
                name: 'Siravuno',
                url: canonical,
              }).replace(/</g, '\\u003c'),
            }}
          />
        )}
        <link rel="canonical" href={canonical} />
        {publicLanguages.map((alternative) => (
          <link
            key={alternative}
            rel="alternate"
            hrefLang={alternative}
            href={`https://siravuno.com${homepagePath(base, alternative)}`}
          />
        ))}
        <link rel="stylesheet" href={`${base}${language}/overview.css`} />
      </head>
      <body className="homepage">
        <a className="skip-link" href="#home-main">
          {copy.skip}
        </a>
        <PublicHeader
          base={base}
          language={language}
          pathForLanguage={(alternative) => homepagePath(base, alternative)}
        />
        <main id="home-main">
          <section className="home-hero" aria-labelledby="page-title">
            <div className="home-frame">
              <div className="home-hero-copy">
                <h1 id="page-title">{home.heading}</h1>
                <p className="home-lead">{copy.lead}</p>
                <div className="home-actions">
                  <a
                    className="button button-primary home-primary"
                    href={builder}
                  >
                    {home.builder ?? copy.builder}{' '}
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                </div>
              </div>
              <img
                className="home-hero-art"
                src={`${base}images/home-hero.webp`}
                width={864}
                height={1152}
                alt=""
                fetchPriority="high"
              />
            </div>
          </section>
          <section
            id="showcase"
            className="home-showcase home-frame"
            aria-labelledby="showcase-heading"
          >
            <h2 id="showcase-heading">{home.showcase}</h2>
            <ul className="showcase-grid">
              {showcase.map((number) => {
                const sample = publicTemplateNumbers.find(
                  (candidate) => candidate === number,
                )
                const label = sample
                  ? gallery.templates[sample].name
                  : `${gallery.templateLabel} ${number}`
                return (
                  <li key={number} data-template-number={number}>
                    <a
                      className="template-card"
                      href={builderPath(base, number)}
                      aria-label={`${gallery.useTemplate}: ${label}`}
                      data-template-preview
                      data-template-label={label}
                    >
                      <CatalogThumbnail
                        base={base}
                        language={language}
                        number={number}
                        sizes="(max-width: 640px) calc(50vw - 26px), (max-width: 880px) calc(50vw - 38px), (max-width: 1176px) calc(25vw - 28px), 266px"
                        alt={`${home.sample} · ${gallery.templateLabel} ${number}`}
                      />
                      <span>
                        {gallery.templateLabel} <bdi>{number}</bdi>
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
            <a className="button button-primary home-primary" href={templates}>
              {home.all} <ArrowRight size={17} aria-hidden="true" />
            </a>
          </section>
          <section
            className="home-faq home-frame"
            aria-labelledby="faq-heading"
          >
            <h2 id="faq-heading">{home.faqHeading}</h2>
            <div className="home-faq-items">
              {home.faq.map(({ question, answer }, index) => (
                <details key={question} name="home-faq" open={index === 0}>
                  <summary>
                    <span>{question}</span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
          <TemplatePreview base={base} language={language} />
        </main>
        <PublicFooter base={base} language={language} />
        <script src={`${base}template-preview.js`} defer />
      </body>
    </html>
  )
}
