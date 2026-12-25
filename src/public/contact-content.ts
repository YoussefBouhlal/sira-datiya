import { productContactCopy } from './content.ts'

export const contactCopy = {
  en: {
    heading: 'Contact Siravuno',
    description:
      'Get in touch about Siravuno: feedback, bug reports, and privacy questions.',
    sections: [
      {
        id: 'contact',
        heading: productContactCopy.en.heading,
        paragraphs: [
          productContactCopy.en.purpose,
          productContactCopy.en.warning,
          'No response time is promised.',
        ],
      },
    ],
  },
  fr: {
    heading: 'Contacter Siravuno',
    description:
      'Contactez Siravuno pour vos retours, signalements de bugs et questions de confidentialité.',
    sections: [
      {
        id: 'contact',
        heading: productContactCopy.fr.heading,
        paragraphs: [
          productContactCopy.fr.purpose,
          productContactCopy.fr.warning,
          'Aucun délai de réponse n’est garanti.',
        ],
      },
    ],
  },
  ar: {
    heading: 'تواصل مع Siravuno',
    description:
      'تواصل بشأن Siravuno للملاحظات أو الإبلاغ عن أخطاء أو أسئلة الخصوصية.',
    sections: [
      {
        id: 'contact',
        heading: productContactCopy.ar.heading,
        paragraphs: [
          productContactCopy.ar.purpose,
          productContactCopy.ar.warning,
          'لا نضمن مدة محددة للرد.',
        ],
      },
    ],
  },
}
