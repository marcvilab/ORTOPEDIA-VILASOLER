export async function translateWithDeepL(params: {
  text: string;
  sourceLocale: 'ca' | 'es';
  targetLocale: 'es' | 'en' | 'fr';
  apiKey: string;
}): Promise<string | null> {
  const langMap: Record<string, string> = {
    ca: 'CA',
    es: 'ES',
    en: 'EN-GB',
    fr: 'FR',
  };
  const endpoint = params.apiKey.endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: [params.text],
      source_lang: langMap[params.sourceLocale],
      target_lang: langMap[params.targetLocale],
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { translations?: Array<{ text: string }> };
  return json.translations?.[0]?.text ?? null;
}
