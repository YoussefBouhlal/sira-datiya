import type { PublicLanguage } from './content.ts'

type HelpCopy = {
  heading: string
  description: string
  navigation: string
  contents: string
  answerLinks: { privacy: string; backup: string; restore: string; pdf: string }
  arabicSample: { alt: string; caption: string; link: string }
  sections: { id: string; heading: string; paragraphs: string[] }[]
}

export const helpCopy: Record<PublicLanguage, HelpCopy> = {
  en: {
    heading: 'Siravuno CV builder help',
    description:
      'Save your CV, download and restore a JSON backup, understand browser storage limits, and check your PDF before sharing it.',
    navigation: 'Help page language',
    contents: 'On this page',
    answerLinks: {
      privacy: 'Read the privacy and analytics disclosure',
      backup: 'Download an editable JSON backup',
      restore: 'Restore a Siravuno JSON backup',
      pdf: 'Review PDF output and limitations',
    },
    arabicSample: {
      alt: 'First page of a fictional Arabic CV using Siravuno template 001',
      caption: 'Fictional Arabic sample, first A4 page. Not your saved CV.',
      link: 'View Arabic template 001 and its limitations',
    },
    sections: [
      {
        id: 'saving',
        heading: 'Does Siravuno upload my CV?',
        paragraphs: [
          'No. Siravuno processes CV content and portraits on your device, including PDF generation and JSON backup restoration. There is no CV-upload backend or account-based cloud sync.',
          'This does not mean that nothing leaves your device. When configured in production, Google Analytics loads without an opt-in and can send usage information to Google. Siravuno’s analytics configuration excludes CV fields, query strings, and URL fragments; this is not a guarantee about everything third-party code can access. See the privacy page for the full disclosure.',
          'Siravuno keeps one current CV in this browser profile on this site. Edits save automatically after a short delay. There is no account recovery or cloud sync; another browser, device, or site address does not automatically have your draft. Multiple tabs can overwrite one another: the last successful save wins.',
          'Browser storage is not encrypted and is not a permanent backup. Clearing site data or ending a private-browsing session can remove your CV. Download a JSON backup regularly, especially before clearing browser data or moving to another device.',
        ],
      },
      {
        id: 'backup',
        heading: 'Keep an editable JSON backup',
        paragraphs: [
          'In the builder, open the document actions menu and choose Download backup. Keep the downloaded JSON file somewhere you control. It includes your CV content, portrait when present, document language, and appearance settings. Treat it as personal information and share it only intentionally.',
          'To move your CV, open Siravuno in the destination browser and restore that JSON file. A PDF is for sharing the finished CV; it cannot be restored as an editable Siravuno backup.',
        ],
      },
      {
        id: 'restore',
        heading: 'Restore without losing your current work',
        paragraphs: [
          'Download a backup of the current CV first. In the document actions menu, choose Restore backup and select a Siravuno JSON backup. A valid file opens a replacement confirmation. Confirm only when ready to replace the current CV; cancel to keep it unchanged. Restoring also restores the backup’s document language and appearance.',
          'Restore accepts Siravuno JSON backups up to 2 MB. Invalid or unsupported backup files are rejected without replacing the current draft. If saved browser data cannot be read, automatic saving is blocked to avoid overwriting it. Keep the original data or backup and follow the recovery warning; do not clear site data as a first troubleshooting step.',
        ],
      },
      {
        id: 'pdf',
        heading: 'Preview and download your PDF',
        paragraphs: [
          'Enter your name to enable PDF download. Choose a template and A4 or US Letter in the builder, review the generated preview, and download the PDF. Check every page for wrapping, page breaks, contact details, and mixed Arabic/Latin text before sending it.',
          'Your content and settings determine the number of pages. PDF text is selectable, but reading order can vary between readers and recruitment systems, especially with multiple columns. Universal ATS compatibility and tagged-PDF accessibility are not guaranteed.',
        ],
      },
      {
        id: 'language',
        heading: 'Can I create an Arabic CV?',
        paragraphs: [
          'Yes. Choose Arabic in the builder for Arabic default document labels and a right-to-left layout, then write your CV content in Arabic. The fictional sample below shows the first A4 page of template 001, not every page or every possible combination of content and settings.',
          'Reading a public page in English, French, or Arabic does not change your saved CV. Use the builder’s language selector to change default document labels and the interface. Your written content, custom section headings, and custom contact labels remain as written. There is one current draft, not a separate CV for each language.',
          'Automated tests cover Arabic and mixed Arabic/Latin PDF text extraction for fictional fixtures across templates 001–030. This does not guarantee every font combination, reading order, PDF reader, or recruitment system. Arabic text extraction may add spaces. Review every exported page; universal ATS compatibility and tagged-PDF accessibility are not guaranteed.',
        ],
      },
      {
        id: 'recovery',
        heading: 'What happens if I clear browser storage?',
        paragraphs: [
          'Download a Siravuno JSON backup before clearing this site’s browser data. Clearing that data can remove your current CV and language preference. There is no account or cloud copy to recover; to restore editable content afterward, you need a previously downloaded JSON backup. A PDF cannot restore it. Restore replaces the current CV, including its document language and appearance, after confirmation; it does not merge drafts.',
          'Clearing site data is different from Start over: Start over clears CV content and resets appearance after confirmation, but keeps the current language. Neither action deletes downloaded or shared JSON backups and PDFs, or analytics already received by Google. Manage those files and any shared copies separately.',
          'If saving fails, keep the builder open and download a JSON backup before reloading or closing it. The in-memory draft can still contain edits that were not saved. Check the warning and whether this browser permits site storage.',
        ],
      },
    ],
  },
  fr: {
    heading: 'Aide du créateur de CV Siravuno',
    description:
      'Enregistrez votre CV, téléchargez et restaurez une sauvegarde JSON, comprenez les limites du stockage du navigateur et vérifiez votre PDF.',
    navigation: 'Langue de la page d’aide',
    contents: 'Sur cette page',
    answerLinks: {
      privacy:
        'Lire les informations sur la confidentialité et les statistiques',
      backup: 'Télécharger une sauvegarde JSON modifiable',
      restore: 'Restaurer une sauvegarde JSON Siravuno',
      pdf: 'Vérifier le PDF et ses limites',
    },
    arabicSample: {
      alt: 'Première page d’un CV fictif en arabe avec le modèle 001 de Siravuno',
      caption:
        'Exemple fictif en arabe, première page A4. Ce n’est pas votre CV enregistré.',
      link: 'Voir le modèle 001 en arabe et ses limites',
    },
    sections: [
      {
        id: 'saving',
        heading: 'Siravuno envoie-t-il mon CV sur un serveur ?',
        paragraphs: [
          'Non. Siravuno traite le contenu du CV et les portraits sur votre appareil, y compris la génération du PDF et la restauration des sauvegardes JSON. Il n’existe ni serveur de téléversement des CV ni synchronisation dans le cloud liée à un compte.',
          'Cela ne signifie pas qu’aucune donnée ne quitte votre appareil. Lorsqu’il est configuré en production, Google Analytics se charge sans consentement préalable et peut envoyer des informations d’utilisation à Google. La configuration analytique de Siravuno exclut les champs du CV, les paramètres de requête et les fragments d’URL ; cela ne garantit pas tout ce à quoi un code tiers peut accéder. Consultez la page de confidentialité pour les détails.',
          'Siravuno conserve un seul CV courant dans ce profil de navigateur, sur ce site. Les modifications sont enregistrées automatiquement après un court délai. Il n’y a ni récupération par compte ni synchronisation dans le cloud. Un autre navigateur, appareil ou une autre adresse du site ne retrouve pas automatiquement votre brouillon. Plusieurs onglets peuvent s’écraser mutuellement : le dernier enregistrement réussi prévaut.',
          'Le stockage du navigateur n’est pas chiffré et ne constitue pas une sauvegarde permanente. Effacer les données du site ou terminer une session privée peut supprimer votre CV. Téléchargez régulièrement une sauvegarde JSON, notamment avant d’effacer ces données ou de changer d’appareil.',
        ],
      },
      {
        id: 'backup',
        heading: 'Conserver une sauvegarde JSON modifiable',
        paragraphs: [
          'Dans le créateur, ouvrez le menu des actions du document et choisissez Télécharger la sauvegarde. Conservez le fichier JSON dans un emplacement que vous contrôlez. Il contient le CV, le portrait éventuel, la langue du document et les réglages d’apparence. Traitez-le comme des données personnelles et ne le partagez que volontairement.',
          'Pour transférer votre CV, ouvrez Siravuno dans le navigateur de destination et restaurez ce fichier JSON. Le PDF sert à partager le CV terminé ; il ne peut pas être restauré comme sauvegarde modifiable dans Siravuno.',
        ],
      },
      {
        id: 'restore',
        heading: 'Restaurer sans perdre le travail actuel',
        paragraphs: [
          'Téléchargez d’abord une sauvegarde du CV actuel. Dans le menu des actions du document, choisissez Restaurer une sauvegarde et sélectionnez un fichier JSON Siravuno. Un fichier valide ouvre une demande de confirmation. Confirmez seulement pour remplacer le CV actuel ; annulez pour le conserver. La restauration rétablit aussi la langue et l’apparence de la sauvegarde.',
          'La restauration accepte les sauvegardes JSON Siravuno jusqu’à 2 Mo. Les fichiers invalides ou non pris en charge sont refusés sans remplacer le brouillon. Si les données du navigateur sont illisibles, l’enregistrement automatique est bloqué pour éviter de les écraser. Conservez les données d’origine ou la sauvegarde et suivez l’avertissement de récupération ; n’effacez pas les données du site comme première tentative de dépannage.',
        ],
      },
      {
        id: 'pdf',
        heading: 'Vérifier et télécharger le PDF',
        paragraphs: [
          'Saisissez votre nom pour activer le téléchargement du PDF. Choisissez un modèle et le format A4 ou US Letter dans le créateur, examinez l’aperçu généré puis téléchargez le PDF. Vérifiez chaque page : retours à la ligne, sauts de page, coordonnées et textes mêlant arabe et caractères latins.',
          'Le contenu et les réglages déterminent le nombre de pages. Le texte du PDF est sélectionnable, mais l’ordre de lecture peut varier selon les lecteurs et les systèmes de recrutement, notamment sur plusieurs colonnes. La compatibilité universelle avec les ATS et l’accessibilité d’un PDF balisé ne sont pas garanties.',
        ],
      },
      {
        id: 'language',
        heading: 'Puis-je créer un CV en arabe ?',
        paragraphs: [
          'Oui. Choisissez l’arabe dans le créateur pour obtenir les libellés par défaut en arabe et une mise en page de droite à gauche, puis rédigez votre CV en arabe. L’exemple fictif ci-dessous montre la première page A4 du modèle 001, pas toutes les pages ni toutes les combinaisons de contenu et de réglages.',
          'Lire une page publique en anglais, français ou arabe ne modifie pas le CV enregistré. Le sélecteur de langue du créateur change les libellés par défaut du document et l’interface. Vos textes, titres de section personnalisés et libellés de coordonnées personnalisés restent tels que vous les avez rédigés. Il existe un seul brouillon courant, pas un CV distinct par langue.',
          'Des tests automatisés couvrent l’extraction du texte PDF en arabe et mêlant arabe et caractères latins pour des exemples fictifs sur les modèles 001 à 030. Ils ne garantissent pas toutes les combinaisons de polices, tous les ordres de lecture, lecteurs PDF ou systèmes de recrutement. L’extraction du texte arabe peut ajouter des espaces. Vérifiez chaque page exportée ; la compatibilité universelle avec les ATS et l’accessibilité d’un PDF balisé ne sont pas garanties.',
        ],
      },
      {
        id: 'recovery',
        heading: 'Que se passe-t-il si j’efface le stockage du navigateur ?',
        paragraphs: [
          'Téléchargez une sauvegarde JSON Siravuno avant d’effacer les données de ce site. Leur suppression peut effacer le CV courant et la préférence de langue. Il n’existe ni compte ni copie dans le cloud pour les récupérer : une sauvegarde JSON téléchargée auparavant est nécessaire pour restaurer le contenu modifiable. Un PDF ne le permet pas. Après confirmation, la restauration remplace le CV courant, sa langue et son apparence ; elle ne fusionne pas les brouillons.',
          'Effacer les données du site diffère de Recommencer : cette action efface le contenu et réinitialise l’apparence après confirmation, mais conserve la langue courante. Aucune de ces actions ne supprime les sauvegardes JSON et PDF téléchargés ou partagés, ni les données analytiques déjà reçues par Google. Gérez ces fichiers et les copies partagées séparément.',
          'Si l’enregistrement échoue, gardez le créateur ouvert et téléchargez une sauvegarde JSON avant de recharger ou fermer la page. Le brouillon en mémoire peut contenir des modifications non enregistrées. Consultez l’avertissement et vérifiez que le navigateur autorise le stockage du site.',
        ],
      },
    ],
  },
  ar: {
    heading: 'مساعدة منشئ السيرة الذاتية Siravuno',
    description:
      'احفظ سيرتك الذاتية ونزّل نسخة JSON احتياطية واستعدها، وتعرّف على حدود تخزين المتصفح وكيفية مراجعة ملف PDF قبل مشاركته.',
    navigation: 'لغة صفحة المساعدة',
    contents: 'في هذه الصفحة',
    answerLinks: {
      privacy: 'اقرأ تفاصيل الخصوصية والتحليلات',
      backup: 'نزّل نسخة JSON احتياطية قابلة للتعديل',
      restore: 'استعد نسخة JSON احتياطية من Siravuno',
      pdf: 'راجع ملف PDF وحدوده',
    },
    arabicSample: {
      alt: 'الصفحة الأولى من سيرة ذاتية عربية خيالية باستخدام قالب Siravuno رقم 001',
      caption: 'مثال عربي خيالي، الصفحة الأولى بحجم A4. ليس سيرتك المحفوظة.',
      link: 'اعرض القالب 001 بالعربية وحدوده',
    },
    sections: [
      {
        id: 'saving',
        heading: 'هل يرفع Siravuno سيرتي الذاتية إلى خادم؟',
        paragraphs: [
          'لا. يعالج Siravuno محتوى السيرة والصور على جهازك، بما في ذلك إنشاء PDF واستعادة نسخ JSON الاحتياطية. لا توجد خدمة خلفية لرفع السير الذاتية أو مزامنة سحابية مرتبطة بحساب.',
          'هذا لا يعني أن جميع البيانات تبقى على جهازك. عند إعداد Google Analytics في بيئة الإنتاج، تُحمّل الخدمة دون موافقة مسبقة وقد ترسل معلومات الاستخدام إلى Google. تستبعد إعدادات التحليلات في Siravuno حقول السيرة ومعلمات الاستعلام وأجزاء الروابط؛ وهذا ليس ضمانًا لكل ما يمكن لشيفرة جهة خارجية الوصول إليه. راجع صفحة الخصوصية للتفاصيل الكاملة.',
          'يحتفظ Siravuno بسيرة ذاتية حالية واحدة في ملف هذا المتصفح على هذا الموقع. تُحفظ التعديلات تلقائيًا بعد مهلة قصيرة. لا توجد استعادة عبر حساب أو مزامنة سحابية؛ لن تظهر مسودتك تلقائيًا في متصفح أو جهاز آخر أو على عنوان مختلف للموقع. قد تستبدل علامات التبويب المتعددة تعديلات بعضها بعضًا؛ يُعتمد آخر حفظ ناجح.',
          'تخزين المتصفح غير مشفّر وليس نسخة احتياطية دائمة. قد يؤدي مسح بيانات الموقع أو إنهاء جلسة تصفح خاص إلى فقدان سيرتك الذاتية. نزّل نسخة JSON احتياطية بانتظام، خصوصًا قبل مسح البيانات أو الانتقال إلى جهاز آخر.',
        ],
      },
      {
        id: 'backup',
        heading: 'الاحتفاظ بنسخة JSON قابلة للتعديل',
        paragraphs: [
          'افتح قائمة إجراءات المستند في المنشئ واختر تنزيل نسخة احتياطية. احتفظ بملف JSON في مكان تتحكم فيه. يتضمن محتوى سيرتك وصورتك إن وُجدت ولغة المستند وإعدادات المظهر. عامله كمعلومات شخصية ولا تشاركه إلا عن قصد.',
          'لنقل سيرتك، افتح Siravuno في المتصفح الآخر واستعد ملف JSON. ملف PDF مخصص لمشاركة السيرة النهائية، ولا يمكن استعادته كنسخة قابلة للتعديل في Siravuno.',
        ],
      },
      {
        id: 'restore',
        heading: 'الاستعادة دون فقدان عملك الحالي',
        paragraphs: [
          'نزّل نسخة احتياطية من سيرتك الحالية أولًا. اختر استعادة نسخة احتياطية من قائمة إجراءات المستند وحدد ملف JSON من Siravuno. إذا كان الملف صالحًا، يظهر طلب تأكيد الاستبدال. أكّد فقط عندما تريد استبدال السيرة الحالية، أو ألغِ للحفاظ عليها. تستعيد العملية أيضًا لغة المستند ومظهره من النسخة الاحتياطية.',
          'تقبل الاستعادة نسخ JSON من Siravuno بحجم لا يتجاوز 2 ميغابايت. تُرفض الملفات غير الصالحة أو غير المدعومة دون استبدال المسودة. إذا تعذرت قراءة البيانات المحفوظة في المتصفح، يتوقف الحفظ التلقائي لتجنب الكتابة فوقها. احتفظ بالبيانات الأصلية أو النسخة الاحتياطية واتبع تنبيه الاستعادة؛ لا تبدأ باستكشاف المشكلة عبر مسح بيانات الموقع.',
        ],
      },
      {
        id: 'pdf',
        heading: 'معاينة ملف PDF وتنزيله',
        paragraphs: [
          'أدخل اسمك لتفعيل تنزيل PDF. اختر قالبًا وحجم A4 أو US Letter في المنشئ، ثم راجع المعاينة ونزّل الملف. تحقق من كل صفحة، بما فيها التفاف السطور وفواصل الصفحات وبيانات الاتصال والنصوص المختلطة بالعربية والحروف اللاتينية، قبل الإرسال.',
          'يحدد محتواك وإعداداتك عدد الصفحات. نص PDF قابل للتحديد، لكن ترتيب القراءة قد يختلف بين قارئات الملفات وأنظمة التوظيف، خصوصًا مع تعدد الأعمدة. لا نضمن توافقًا شاملًا مع أنظمة ATS أو إتاحة ملف PDF موسوم لذوي الإعاقة.',
        ],
      },
      {
        id: 'language',
        heading: 'هل يمكنني إنشاء سيرة ذاتية بالعربية؟',
        paragraphs: [
          'نعم. اختر العربية في المنشئ للحصول على تسميات المستند الافتراضية بالعربية وتخطيط من اليمين إلى اليسار، ثم اكتب محتوى سيرتك بالعربية. يعرض المثال الخيالي أدناه الصفحة الأولى بحجم A4 من القالب 001، وليس كل الصفحات أو جميع تركيبات المحتوى والإعدادات.',
          'لا تغيّر قراءة صفحة عامة بالإنجليزية أو الفرنسية أو العربية سيرتك المحفوظة. استخدم محدد اللغة في المنشئ لتغيير تسميات المستند الافتراضية والواجهة. يبقى محتواك وعناوين الأقسام المخصصة وتسميات بيانات الاتصال المخصصة كما كتبتها. هناك مسودة حالية واحدة وليست سيرة منفصلة لكل لغة.',
          'تغطي الاختبارات الآلية استخراج نصوص PDF العربية والمختلطة بالعربية والحروف اللاتينية لبيانات خيالية عبر القوالب من 001 إلى 030. لا يضمن ذلك كل تركيبات الخطوط أو ترتيب القراءة أو قارئات PDF أو أنظمة التوظيف. قد يضيف استخراج النص العربي مسافات. راجع كل صفحة مصدّرة؛ لا نضمن توافقًا شاملًا مع أنظمة ATS أو إتاحة ملف PDF موسوم لذوي الإعاقة.',
        ],
      },
      {
        id: 'recovery',
        heading: 'ماذا يحدث إذا مسحت تخزين المتصفح؟',
        paragraphs: [
          'نزّل نسخة JSON احتياطية من Siravuno قبل مسح بيانات هذا الموقع. قد يؤدي مسحها إلى حذف سيرتك الحالية وتفضيل اللغة. لا يوجد حساب أو نسخة سحابية لاستعادتها؛ تحتاج إلى نسخة JSON نُزّلت مسبقًا لاستعادة المحتوى القابل للتعديل. لا يمكن لملف PDF استعادته. تستبدل الاستعادة السيرة الحالية ولغتها ومظهرها بعد التأكيد، ولا تدمج المسودات.',
          'يختلف مسح بيانات الموقع عن البدء من جديد: فالبدء من جديد يمسح المحتوى ويعيد ضبط المظهر بعد التأكيد، لكنه يحتفظ باللغة الحالية. لا يحذف أي من الإجراءين نسخ JSON وملفات PDF التي نُزّلت أو شُوركت، أو بيانات التحليلات التي تلقتها Google بالفعل. أدر هذه الملفات والنسخ المشتركة بشكل منفصل.',
          'إذا فشل الحفظ، أبقِ المنشئ مفتوحًا ونزّل نسخة JSON احتياطية قبل إعادة تحميله أو إغلاقه. قد تتضمن المسودة في الذاكرة تعديلات لم تُحفظ. راجع التنبيه وتحقق من سماح المتصفح بتخزين بيانات الموقع.',
        ],
      },
    ],
  },
}
