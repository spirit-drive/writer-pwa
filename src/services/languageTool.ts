// Интеграция с LanguageTool API. Поддерживает публичный api.languagetool.org
// и self-hosted endpoint, заданный в настройках.

export type LanguageToolMatch = {
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  replacements: { value: string }[];
  rule: { id: string; description: string; category?: { id: string; name: string } };
  context: { text: string; offset: number; length: number };
};

const PUBLIC_URL = 'https://api.languagetool.org/v2/check';

const buildEndpoint = (customUrl: string): string => {
  const trimmed = customUrl.trim();
  if (!trimmed) return PUBLIC_URL;
  // Если пользователь указал base без /v2/check — допишем
  if (trimmed.endsWith('/check')) return trimmed;
  if (trimmed.endsWith('/v2')) return `${trimmed}/check`;
  return `${trimmed.replace(/\/$/, '')}/v2/check`;
};

export const checkSpelling = async (
  text: string,
  language: string,
  customUrl: string,
): Promise<LanguageToolMatch[]> => {
  if (!text.trim()) return [];
  const params = new URLSearchParams();
  params.set('text', text);
  params.set('language', language);
  // мы хотим включать орфографические и грамматические правила
  params.set('enabledOnly', 'false');

  const res = await fetch(buildEndpoint(customUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  if (!res.ok) {
    throw new Error(`LanguageTool ${res.status}: ${res.statusText}`);
  }
  const data = (await res.json()) as { matches: LanguageToolMatch[] };
  return data.matches ?? [];
};
