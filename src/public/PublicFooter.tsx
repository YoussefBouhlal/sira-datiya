import { productContactEmail, type PublicLanguage } from './content.ts'
import { builderPath, publicPagePath } from './paths.ts'

const copyrightYear = new Date().getUTCFullYear()

const footerCopy = {
  en: {
    intro: 'Create a CV, choose a template, and download your CV as a PDF.',
    product: 'Product',
    support: 'Support',
    builder: 'CV builder',
    templates: 'Templates',
    help: 'Help',
    contact: 'Contact',
    privacy: 'Privacy',
    terms: 'Terms of Service',
    navigation: 'Footer navigation',
    rights: 'All rights reserved.',
  },
  fr: {
    intro:
      'Créez votre CV, choisissez un modèle et téléchargez votre CV en PDF.',
    product: 'Produit',
    support: 'Assistance',
    builder: 'Créateur de CV',
    templates: 'Modèles',
    help: 'Aide',
    contact: 'Contact',
    privacy: 'Confidentialité',
    terms: 'Conditions d’utilisation',
    navigation: 'Navigation de pied de page',
    rights: 'Tous droits réservés.',
  },
  ar: {
    intro: 'أنشئ سيرتك الذاتية، واختر قالبًا، ونزّلها بصيغة PDF.',
    product: 'المنتج',
    support: 'الدعم',
    builder: 'منشئ السيرة الذاتية',
    templates: 'القوالب',
    help: 'المساعدة',
    contact: 'التواصل',
    privacy: 'الخصوصية',
    terms: 'شروط الخدمة',
    navigation: 'التنقل في تذييل الصفحة',
    rights: 'جميع الحقوق محفوظة.',
  },
} satisfies Record<PublicLanguage, Record<string, string>>

export function PublicFooter({
  base,
  language,
}: {
  base: string
  language: PublicLanguage
}) {
  const copy = footerCopy[language]
  const localizedBase = publicPagePath(base, language)

  return (
    <footer className="public-footer">
      <div className="public-footer-frame">
        <div className="public-footer-main">
          <div className="public-footer-brand">
            <a className="public-footer-wordmark" href={localizedBase}>
              <img
                src={`${base}images/siravuno-icon-white.webp`}
                width={32}
                height={32}
                alt=""
                loading="lazy"
              />
              <bdi>Siravuno</bdi>
            </a>
            <p>{copy.intro}</p>
          </div>
          <nav className="public-footer-nav" aria-label={copy.navigation}>
            <div>
              <h2>{copy.product}</h2>
              <ul>
                <li>
                  <a href={builderPath(base)}>{copy.builder}</a>
                </li>
                <li>
                  <a href={`${localizedBase}templates/`}>{copy.templates}</a>
                </li>
              </ul>
            </div>
            <div>
              <h2>{copy.support}</h2>
              <ul>
                <li>
                  <a href={`${localizedBase}help/`}>{copy.help}</a>
                </li>
                <li>
                  <a href={`${localizedBase}privacy/`}>{copy.privacy}</a>
                </li>
                <li>
                  <a href={`${localizedBase}terms/`}>{copy.terms}</a>
                </li>
                <li>
                  <a href={`mailto:${productContactEmail}`}>{copy.contact}</a>
                </li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="public-footer-bottom">
          <p>
            <bdi>© {copyrightYear} Siravuno.</bdi> {copy.rights}
          </p>
        </div>
      </div>
    </footer>
  )
}
