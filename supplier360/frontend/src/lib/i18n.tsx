import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export const LANGUAGES = { en: 'English', rw: 'Ikinyarwanda', fr: 'Français' } as const;
export type Language = keyof typeof LANGUAGES;

/** English is the source text. Missing entries fall back to English, so new languages can be added step by step. */
const TEXT: Record<string, { rw?: string; fr?: string }> = {
  Dashboard: { rw: 'Imbonerahamwe', fr: 'Tableau de bord' },
  Suppliers: { rw: 'Abatanga ibicuruzwa', fr: 'Fournisseurs' },
  Contracts: { rw: 'Amasezerano', fr: 'Contrats' },
  Evaluations: { rw: 'Isuzuma', fr: 'Évaluations' },
  Ranking: { rw: 'Urutonde', fr: 'Classement' },
  'Value for money': { rw: 'Agaciro k’amafaranga', fr: 'Optimisation des ressources' },
  Insights: { rw: 'Isesengura', fr: 'Analyses' },
  Reports: { rw: 'Raporo', fr: 'Rapports' },
  'Follow-up': { rw: 'Gukurikirana', fr: 'Suivi' },
  'Audit trail': { rw: 'Inyandiko z’igenzura', fr: 'Piste d’audit' },
  Users: { rw: 'Abakoresha', fr: 'Utilisateurs' },
  Settings: { rw: 'Igenamiterere', fr: 'Paramètres' },
  Notifications: { rw: 'Imenyesha', fr: 'Notifications' },
  'My performance': { rw: 'Imikorere yanjye', fr: 'Mes performances' },
  Overview: { rw: 'Incamake', fr: 'Vue d’ensemble' },
  Records: { rw: 'Inyandiko', fr: 'Dossiers' },
  Analysis: { rw: 'Isesengura', fr: 'Analyse' },
  Administration: { rw: 'Ubuyobozi', fr: 'Administration' },
  'Sign in': { rw: 'Injira', fr: 'Se connecter' },
  'Sign out': { rw: 'Sohoka', fr: 'Se déconnecter' },
  Email: { rw: 'Imeyili', fr: 'E-mail' },
  Password: { rw: 'Ijambobanga', fr: 'Mot de passe' },
  'Change password': { rw: 'Hindura ijambobanga', fr: 'Changer le mot de passe' },
  'Search suppliers and contracts': { rw: 'Shakisha abatanga ibicuruzwa n’amasezerano', fr: 'Rechercher fournisseurs et contrats' },
  'Supplier performance evaluation for public procurement': { rw: 'Isuzuma ry’imikorere y’abatanga ibicuruzwa mu masoko ya Leta', fr: 'Évaluation des fournisseurs dans les marchés publics' },
  Save: { rw: 'Bika', fr: 'Enregistrer' },
  Cancel: { rw: 'Hagarika', fr: 'Annuler' },
  Language: { rw: 'Ururimi', fr: 'Langue' },
};

const Context = createContext<{ language: Language; setLanguage: (l: Language) => void; t: (s: string) => string }>(null!);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return saved && saved in LANGUAGES ? (saved as Language) : 'en';
  });
  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.lang = language;
  }, [language]);
  const t = (s: string) => (language === 'en' ? s : (TEXT[s]?.[language] ?? s));
  return <Context.Provider value={{ language, setLanguage, t }}>{children}</Context.Provider>;
}
export const useText = () => useContext(Context);
