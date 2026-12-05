import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type AppLanguage = 'en' | 'ur';

interface TranslationDict {
  brandName: string;
  tagline: string;
  navHowItWorks: string;
  navCompatibility: string;
  navFindDonors: string;
  navKarachiMap: string;
  navHospitals: string;
  navForDonors: string;
  navSignIn: string;
  navSignUp: string;
  navSignOut: string;
  navRequestBlood: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  trustAllGroups: string;
  trustConsent: string;
  trustAvailability: string;
  matcherEyebrow: string;
  matcherQuestion: string;
  matcherCompatibleLabel: string;
  matcherDisclaimer: string;
  skipToContent: string;
}

const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  en: {
    brandName: 'ONE BAG OF BLOOD',
    tagline: 'Every Drop Counts. Every Second Matters.',
    navHowItWorks: 'How It Works',
    navCompatibility: 'Compatibility',
    navFindDonors: 'Find Donors',
    navKarachiMap: 'Karachi Map',
    navHospitals: 'Hospitals',
    navForDonors: 'For Donors',
    navSignIn: 'Sign In',
    navSignUp: 'Sign Up',
    navSignOut: 'Sign Out',
    navRequestBlood: 'Request Blood Now',
    heroBadge: 'Karachi Emergency Blood Network',
    heroTitle: 'One Donation. One Life. One Connection.',
    heroSubtitle:
      'Find compatible blood donors around you. Because every second matters.',
    heroPrimaryCta: 'Find Blood Donors',
    heroSecondaryCta: 'Become a Donor',
    trustAllGroups: 'All 8 RBC blood groups',
    trustConsent: 'Consent-based contact privacy',
    trustAvailability: 'Explicit donor availability',
    matcherEyebrow: 'Interactive Matcher Preview',
    matcherQuestion: 'Which Blood Group Is Needed?',
    matcherCompatibleLabel: 'Compatible Red-Cell Donor Groups',
    matcherDisclaimer:
      'Medical reminder: Final transfusion compatibility must always be verified by hospital cross-matching.',
    skipToContent: 'Skip to main content',
  },
  ur: {
    brandName: 'ون بیگ آف بلڈ',
    tagline: 'ہر قطرہ قیمتی ہے۔ ہر سیکنڈ اہم ہے۔',
    navHowItWorks: 'طریقہ کار',
    navCompatibility: 'بلڈ مطابقت',
    navFindDonors: 'ڈونر تلاش کریں',
    navKarachiMap: 'کراچی نقشہ',
    navHospitals: 'ہسپتال',
    navForDonors: 'ڈونرز کے لیے',
    navSignIn: 'سائن ان',
    navSignUp: 'اکاؤنٹ بنائیں',
    navSignOut: 'سائن آؤٹ',
    navRequestBlood: 'فوری خون کی درخواست',
    heroBadge: 'کراچی ایمرجنسی بلڈ ڈونر نیٹ ورک',
    heroTitle: 'ایک عطیہ۔ ایک زندگی۔ ایک رابطہ۔',
    heroSubtitle:
      'اپنے اردگرد ہم آہنگ بلڈ ڈونرز تلاش کریں۔ کیونکہ ہر سیکنڈ قیمتی ہے۔',
    heroPrimaryCta: 'بلڈ ڈونرز تلاش کریں',
    heroSecondaryCta: 'ڈونر بنیں',
    trustAllGroups: 'تمام 8 بلڈ گروپس',
    trustConsent: 'رضامندی پر مبنی رابطہ رازداری',
    trustAvailability: 'واضح ڈونر دستیابی',
    matcherEyebrow: 'فوری مطابقت پیش نظارہ',
    matcherQuestion: 'کون سا بلڈ گروپ درکار ہے؟',
    matcherCompatibleLabel: 'ہم آہنگ ڈونر بلڈ گروپس',
    matcherDisclaimer:
      'طبی یاددہانی: انتقالِ خون سے قبل حتمی مطابقت کی تصدیق ہسپتال کی لیبارٹری میں لازمی ہے۔',
    skipToContent: 'مرکزی مواد پر جائیں',
  },
};

interface LanguageContextValue {
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('obb_lang');
    return saved === 'ur' ? 'ur' : 'en';
  });

  const dir: 'ltr' | 'rtl' = lang === 'ur' ? 'rtl' : 'ltr';

  useEffect(() => {
    localStorage.setItem('obb_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const toggleLang = () => setLang((prev) => (prev === 'en' ? 'ur' : 'en'));

  return (
    <LanguageContext.Provider
      value={{ lang, dir, setLang, toggleLang, t: TRANSLATIONS[lang] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
