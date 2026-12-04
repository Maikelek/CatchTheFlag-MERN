import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import sk from "./locales/sk.json";

export const LANGUAGES = [
  { code: "sk", label: "SK" },
  { code: "en", label: "EN" },
];

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { sk: { translation: sk }, en: { translation: en } },
    fallbackLng: "sk",
    supportedLngs: LANGUAGES.map((l) => l.code),
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: { order: ["localStorage", "navigator"], caches: ["localStorage"], lookupLocalStorage: "ctf.lang" },
  });

const syncHtmlLang = (lng) => {
  if (typeof document !== "undefined") document.documentElement.lang = (lng || "sk").slice(0, 2);
};
syncHtmlLang(i18n.resolvedLanguage);
i18n.on("languageChanged", syncHtmlLang);

export default i18n;
