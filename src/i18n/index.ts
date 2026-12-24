import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/**
 * i18n scaffolding: the UI ships in English, French resources can be added
 * without touching components (`i18n.addResourceBundle('fr', 'translation', fr)`).
 */
export const en = {
  translation: {
    app: {
      name: 'ReceiptForge',
      tagline: 'Receipts for your own small business',
    },
    nav: {
      gallery: 'Templates',
      receipts: 'My receipts',
      templates: 'My templates',
      settings: 'Settings',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      duplicate: 'Duplicate',
      print: 'Print',
      close: 'Close',
      search: 'Search',
    },
    legal:
      "ReceiptForge is for documenting your own business's genuine transactions. Do not use it to imitate other businesses or to create false records.",
  },
};

export const fr = {
  translation: {
    app: { name: 'ReceiptForge', tagline: 'Reçus pour votre propre petite entreprise' },
    nav: { gallery: 'Modèles', receipts: 'Mes reçus', templates: 'Mes modèles', settings: 'Paramètres' },
    legal:
      "ReceiptForge sert à documenter les transactions réelles de votre propre entreprise. Ne l'utilisez pas pour imiter d'autres entreprises ni pour créer de faux documents.",
  },
};

void i18n.use(initReactI18next).init({
  resources: { en, fr },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
