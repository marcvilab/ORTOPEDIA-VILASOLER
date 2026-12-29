import { GlossaryFile } from '../../../src/lib/catalog/schema';

export async function translateWithLlm(params: {
  text: string;
  sourceLocale: 'ca' | 'es';
  targetLocale: 'es' | 'en' | 'fr';
  glossary: GlossaryFile;
  apiKey: string;
}): Promise<string | null> {
  const targetName: Record<'es' | 'en' | 'fr', string> = {
    es: 'Spanish',
    en: 'English',
    fr: 'French',
  };
  const glossaryLines = params.glossary.terms
    .map((t) => `- "${t[params.sourceLocale]}" -> "${t[params.targetLocale]}"`)
    .join('\n');

  const endpoint =
    process.env.LLM_TRANSLATION_ENDPOINT || 'https://api.openai.com/v1/chat/completions';
  const model = process.env.LLM_TRANSLATION_MODEL || 'gpt-4o-mini';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: `You are an expert clinical orthopedic translator. Translate from ${params.sourceLocale.toUpperCase()} to ${targetName[params.targetLocale]}. Keep brands/terms untouched: ${params.glossary.doNotTranslate.join(', ')}. Follow this mandatory glossary:\n${glossaryLines}\nReturn ONLY the translated text without commentary.`,
        },
        {
          role: 'user',
          content: params.text,
        },
      ],
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content?.trim() ?? null;
}
