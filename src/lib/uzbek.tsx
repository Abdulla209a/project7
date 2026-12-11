import React, { createContext, useContext, useEffect, useState } from 'react';

export type UzbekScript = 'latin' | 'cyrillic';

const STORAGE_KEY = 'clearcert_uz_script';

const PROTECTED_TOKEN_REGEX =
  /(https?:\/\/[^\s]+|\/submit\/[a-f0-9]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|\b(?:ClearCert|ACORD\s*25|ACORD|CG\s*20\s*10|CG\s*20\s*37|CG\s*20\s*01|CG\s*24\s*04|COI|PDF|PNG|JPG|JPEG|WEBP|CSV|Google|Stripe|Gemini|USD|MRR|ROI|SQL|SaaS|B2B|NAIC)\b)/g;

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'A', 'E', 'I', 'O', 'U']);

function isUpper(ch: string): boolean {
  return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
}

function matchCase(source: string, cyr: string): string {
  if (!source) return cyr;
  const firstUpper = isUpper(source[0]);
  const allUpper =
    source.length > 1 &&
    source.split('').every((c) => !/[a-zA-Z]/.test(c) || isUpper(c));
  if (allUpper) return cyr.toUpperCase();
  if (firstUpper) return cyr[0].toUpperCase() + cyr.slice(1);
  return cyr;
}

function convertWordSegmentToCyrillic(input: string): string {
  // Normalize various apostrophe glyphs to ASCII straight apostrophe for matching
  const s = input.replace(/[‘’`ʻʼ]/g, "'");
  let out = '';
  let i = 0;

  while (i < s.length) {
    const rest = s.slice(i);
    const lowerRest = rest.toLowerCase();
    const prev = i > 0 ? s[i - 1] : '';
    const prevIsLetter = /[a-zA-Z']/.test(prev);

    // 3-char sequences: yo', o'g' handled naturally
    if (lowerRest.startsWith("yo'")) {
      out += matchCase(rest.slice(0, 2), 'йў');
      i += 3;
      continue;
    }

    // 2-char sequences with apostrophe: o', g'
    if (lowerRest.startsWith("o'")) {
      out += matchCase(rest[0], 'ў');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith("g'")) {
      out += matchCase(rest[0], 'ғ');
      i += 2;
      continue;
    }

    // Digraphs: sh, ch, yo, yu, ya, ye, ts
    if (lowerRest.startsWith('sh')) {
      out += matchCase(rest.slice(0, 2), 'ш');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith('ch')) {
      out += matchCase(rest.slice(0, 2), 'ч');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith('yo')) {
      out += matchCase(rest.slice(0, 2), 'ё');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith('yu')) {
      out += matchCase(rest.slice(0, 2), 'ю');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith('ya')) {
      out += matchCase(rest.slice(0, 2), 'я');
      i += 2;
      continue;
    }
    if (lowerRest.startsWith('ye')) {
      out += matchCase(rest.slice(0, 2), 'е');
      i += 2;
      continue;
    }

    const ch = s[i];
    const lower = ch.toLowerCase();

    // Tutuq belgisi (hard sign) between letters
    if (ch === "'") {
      const next = i + 1 < s.length ? s[i + 1] : '';
      if (prevIsLetter && /[a-zA-Z]/.test(next)) {
        out += 'ъ';
      }
      i += 1;
      continue;
    }

    // Context-sensitive 'e' -> 'э' at word start or after vowel/apostrophe, else 'е'
    if (lower === 'e') {
      const useЭ = !prevIsLetter || VOWELS.has(prev) || prev === "'";
      out += isUpper(ch) ? (useЭ ? 'Э' : 'Е') : useЭ ? 'э' : 'е';
      i += 1;
      continue;
    }

    const singleMap: Record<string, string> = {
      a: 'а',
      b: 'б',
      d: 'д',
      f: 'ф',
      g: 'г',
      h: 'ҳ',
      i: 'и',
      j: 'ж',
      k: 'к',
      l: 'л',
      m: 'м',
      n: 'н',
      o: 'о',
      p: 'п',
      q: 'қ',
      r: 'р',
      s: 'с',
      t: 'т',
      u: 'у',
      v: 'в',
      x: 'х',
      y: 'й',
      z: 'з',
      c: 'к',
      w: 'в',
    };

    if (lower in singleMap) {
      const mapped = singleMap[lower];
      out += isUpper(ch) ? mapped.toUpperCase() : mapped;
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

export function latinToCyrillic(text: string): string {
  if (!text) return text;
  const parts = text.split(PROTECTED_TOKEN_REGEX);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? part : convertWordSegmentToCyrillic(part)))
    .join('');
}

interface UzbekScriptContextValue {
  script: UzbekScript;
  setScript: (s: UzbekScript) => void;
  t: (latinText: string) => string;
}

const UzbekScriptContext = createContext<UzbekScriptContextValue>({
  script: 'latin',
  setScript: () => {},
  t: (text) => text,
});

export const UzbekScriptProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [script, setScriptState] = useState<UzbekScript>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'cyrillic' ? 'cyrillic' : 'latin';
    } catch {
      return 'latin';
    }
  });

  const setScript = (next: UzbekScript) => {
    setScriptState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  useEffect(() => {
    document.documentElement.lang = script === 'cyrillic' ? 'uz-Cyrl' : 'uz-Latn';
    document.title =
      script === 'cyrillic'
        ? "ClearCert — Субпудратчилар COI ва суғурта шартлари аудити"
        : "ClearCert — Subpudratchilar COI va sug'urta shartlari auditi";
  }, [script]);

  const t = (latinText: string) =>
    script === 'cyrillic' ? latinToCyrillic(latinText) : latinText;

  return (
    <UzbekScriptContext.Provider value={{ script, setScript, t }}>
      {children}
    </UzbekScriptContext.Provider>
  );
};

export function useUzbekScript() {
  return useContext(UzbekScriptContext);
}

export const ScriptSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { script, setScript } = useUzbekScript();

  return (
    <div
      role="group"
      aria-label="Alifbo tanlash"
      className="inline-flex items-center gap-0.5 rounded-md border border-[#DDD7CA] bg-[#EDE9DF] p-0.5"
    >
      <button
        type="button"
        onClick={() => setScript('latin')}
        className={`rounded px-2.5 ${compact ? 'py-1 text-[11px]' : 'py-1 text-xs'} font-medium transition-colors whitespace-nowrap cursor-pointer ${
          script === 'latin'
            ? 'bg-white text-[#1C1B18] shadow-xs'
            : 'text-[#5C5850] hover:text-[#1C1B18]'
        }`}
      >
        Lotin
      </button>
      <button
        type="button"
        onClick={() => setScript('cyrillic')}
        className={`rounded px-2.5 ${compact ? 'py-1 text-[11px]' : 'py-1 text-xs'} font-medium transition-colors whitespace-nowrap cursor-pointer ${
          script === 'cyrillic'
            ? 'bg-white text-[#1C1B18] shadow-xs'
            : 'text-[#5C5850] hover:text-[#1C1B18]'
        }`}
      >
        Кирилл
      </button>
    </div>
  );
};
