import { ReactNode, createContext, useCallback, useContext, useState } from 'react';

import { getSetting, setSetting } from '@/services/db';

export type Lang = 'en' | 'sq';

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    tab_home: 'Home',
    tab_files: 'Files',
    tab_tools: 'Tools',
    tab_settings: 'Settings',
    search_placeholder: 'Search inside every document',
    recents: 'Recents',
    results: 'Results',
    stats_line: '{pages} pages · {cm} cm of paper saved',
    nothing_scanned: 'Nothing scanned yet',
    empty_hint: 'Tap a tile above or the green button below.\nEverything stays on this phone.',
    no_matches: 'No matches for “{q}”',
    search_hint: 'Search covers titles and the full text of every page.',
    tool_document: 'Document',
    tool_id: 'ID card',
    tool_passport: 'Passport',
    tool_receipt: 'Receipt',
    tools_title: 'Tools',
    tools_subtitle: 'Everything free · everything on this phone',
    scan_document: 'Scan document',
    scan_id: 'Scan ID card',
    scan_passport: 'Scan passport',
    scan_receipt: 'Scan receipt',
    my_signature: 'My signature',
    ask_ai: 'Ask AI',
    tools_hint:
      'Translate, Extract text, Sign & send and ID-card PDF live inside every document — open one from Home or Files.',
    scan_mode: 'Scan mode',
    mode_id: 'ID card (front & back)',
    cancel: 'Cancel',
    files_title: 'Files',
    all: 'All',
    nothing_here: 'Nothing here yet — scan something first.',
    reading_page: 'Reading page {d} of {t}…',
    on_device_ocr: 'on-device OCR',
    translate: 'Translate',
    text: 'Text',
    share_pdf: 'Share PDF',
    sign_send: 'Sign & send',
    id_card_pdf: 'ID card PDF',
    delete: 'Delete',
    delete_q: 'Delete document?',
    delete_body: 'This removes the scan and its pages from your phone.',
    rename_hint: 'tap title to rename',
    scanned: 'scanned',
    page: 'page',
    pages: 'pages',
    ai_summary: 'AI SUMMARY',
    on_device: 'on-device',
    tap_copy: 'Tap a value to copy it',
    filter_hint: 'Filter applies to shared and backed-up PDFs',
    translate_to: 'Translate to',
    translate_body: 'The language pack downloads once, then works offline.',
    copy_all: 'Copy all',
    copied: '✓ Copied',
    share_text: 'Share text',
    no_text: 'No text was recognized on these pages.',
    locked_body: 'Your documents are locked.',
    unlock: 'Unlock with Face ID',
    language: 'Language',
    settings_security: 'SECURITY',
    settings_privacy: 'PRIVACY',
    settings_scanning: 'SCANNING',
    settings_general: 'GENERAL',
    lock_title: 'Lock app with Face ID',
    lock_sub: 'Require Face ID every time iSkano opens.',
    ask_placeholder: 'Ask about this document…',
    summarize: 'Summarize',
    to_word: 'To Word',
    scan_to_word: 'Scan to Word',
    extract_amounts: 'Extract all amounts',
  },
  sq: {
    tab_home: 'Kryefaqja',
    tab_files: 'Skedarët',
    tab_tools: 'Veglat',
    tab_settings: 'Cilësimet',
    search_placeholder: 'Kërko brenda çdo dokumenti',
    recents: 'Të fundit',
    results: 'Rezultatet',
    stats_line: '{pages} faqe · {cm} cm letër të kursyer',
    nothing_scanned: 'Ende asgjë e skanuar',
    empty_hint: 'Prek një kuti sipër ose butonin e gjelbër poshtë.\nGjithçka mbetet në këtë telefon.',
    no_matches: 'Asnjë rezultat për “{q}”',
    search_hint: 'Kërkimi mbulon titujt dhe tekstin e plotë të çdo faqeje.',
    tool_document: 'Dokument',
    tool_id: 'Letërnjoftim',
    tool_passport: 'Pasaportë',
    tool_receipt: 'Faturë',
    tools_title: 'Veglat',
    tools_subtitle: 'Gjithçka falas · gjithçka në këtë telefon',
    scan_document: 'Skano dokument',
    scan_id: 'Skano letërnjoftim',
    scan_passport: 'Skano pasaportë',
    scan_receipt: 'Skano faturë',
    my_signature: 'Nënshkrimi im',
    ask_ai: 'Pyet AI',
    tools_hint:
      'Përkthimi, Teksti, Nënshkrimi dhe PDF-ja e letërnjoftimit gjenden brenda çdo dokumenti — hape një nga Kryefaqja ose Skedarët.',
    scan_mode: 'Mënyra e skanimit',
    mode_id: 'Letërnjoftim (para & pas)',
    cancel: 'Anulo',
    files_title: 'Skedarët',
    all: 'Të gjitha',
    nothing_here: 'Ende asgjë këtu — skano diçka më parë.',
    reading_page: 'Duke lexuar faqen {d} nga {t}…',
    on_device_ocr: 'OCR në telefon',
    translate: 'Përkthe',
    text: 'Teksti',
    share_pdf: 'Ndaj PDF',
    sign_send: 'Nënshkruaj',
    id_card_pdf: 'PDF letërnjoftimi',
    delete: 'Fshi',
    delete_q: 'Të fshihet dokumenti?',
    delete_body: 'Kjo heq skanimin dhe faqet e tij nga telefoni.',
    rename_hint: 'prek titullin për ta riemërtuar',
    scanned: 'skanuar',
    page: 'faqe',
    pages: 'faqe',
    ai_summary: 'PËRMBLEDHJE AI',
    on_device: 'në telefon',
    tap_copy: 'Prek një vlerë për ta kopjuar',
    filter_hint: 'Filtri zbatohet te PDF-të e ndara dhe të ruajtura',
    translate_to: 'Përkthe në',
    translate_body: 'Paketa e gjuhës shkarkohet një herë, pastaj punon offline.',
    copy_all: 'Kopjo të gjitha',
    copied: '✓ U kopjua',
    share_text: 'Ndaj tekstin',
    no_text: 'Nuk u njoh tekst në këto faqe.',
    locked_body: 'Dokumentet e tua janë të kyçura.',
    unlock: 'Hap me Face ID',
    language: 'Gjuha',
    settings_security: 'SIGURIA',
    settings_privacy: 'PRIVATËSIA',
    settings_scanning: 'SKANIMI',
    settings_general: 'TË PËRGJITHSHME',
    lock_title: 'Kyç aplikacionin me Face ID',
    lock_sub: 'Kërko Face ID sa herë që hapet iSkano.',
    ask_placeholder: 'Pyet për këtë dokument…',
    summarize: 'Përmblidhe',
    to_word: 'Në Word',
    scan_to_word: 'Skano në Word',
    extract_amounts: 'Nxirr të gjitha shumat',
  },
};

interface LangApi {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LangContext = createContext<LangApi>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export const useT = () => useContext(LangContext);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(
    (getSetting('lang') as Lang) === 'sq' ? 'sq' : 'en'
  );

  const setLang = useCallback((l: Lang) => {
    setSetting('lang', l);
    setLangState(l);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) s = s.replace(`{${k}}`, String(v));
      }
      return s;
    },
    [lang]
  );

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}
