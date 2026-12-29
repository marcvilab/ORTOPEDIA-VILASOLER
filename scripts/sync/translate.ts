import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  GlossaryFile,
  GlossaryFileSchema,
  Locale,
  TranslationMeta,
} from '../../src/lib/catalog/schema';
import { translateWithDeepL } from './providers/deepl';
import { translateWithLlm } from './providers/llm';

const PROMPT_VERSION = '1.0.0';

export interface TranslationCacheEntry {
  translatedText: string;
  provider: string;
  updatedAt: string;
}

export type TranslationCache = Record<string, TranslationCacheEntry>;

export function hashSourceText(text: string): string {
  return crypto.createHash('sha256').update(text.trim()).digest('hex');
}

export function buildCacheKey(
  sourceLocale: 'ca' | 'es',
  targetLocale: Locale,
  glossaryVersion: string,
  normalizedText: string
): string {
  return crypto
    .createHash('sha256')
    .update(
      `${sourceLocale}:${targetLocale}:${glossaryVersion}:${PROMPT_VERSION}:${normalizedText.trim()}`
    )
    .digest('hex');
}

export async function loadGlossary(): Promise<GlossaryFile> {
  const filePath = path.join(process.cwd(), 'data', 'i18n', 'glossary.json');
  const raw = await fs.readFile(filePath, 'utf8');
  return GlossaryFileSchema.parse(JSON.parse(raw));
}

export async function loadTranslationCache(): Promise<TranslationCache> {
  const filePath = path.join(process.cwd(), 'data', 'i18n', 'translation-cache.json');
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as TranslationCache;
  } catch {
    return {};
  }
}

export async function saveTranslationCache(cache: TranslationCache): Promise<void> {
  const filePath = path.join(process.cwd(), 'data', 'i18n', 'translation-cache.json');
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(cache, null, 2), 'utf8');
}

function applyGlossaryFallback(
  text: string,
  sourceLocale: 'ca' | 'es',
  targetLocale: 'ca' | 'es' | 'en' | 'fr',
  glossary: GlossaryFile
): string {
  if (!text.trim()) return '';
  let result = text;
  // Sort longest terms first to avoid partial replacements
  const sortedTerms = [...glossary.terms].sort(
    (a, b) => b[sourceLocale].length - a[sourceLocale].length
  );
  for (const term of sortedTerms) {
    const src = term[sourceLocale];
    const tgt = term[targetLocale];
    if (!src || !tgt) continue;
    const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    result = result.replace(regex, (matched) => {
      if (matched[0] && matched[0] === matched[0].toUpperCase()) {
        return tgt.charAt(0).toUpperCase() + tgt.slice(1);
      }
      return tgt;
    });
  }
  return result;
}

async function callExternalTranslator(
  text: string,
  sourceLocale: 'ca' | 'es',
  targetLocale: 'es' | 'en' | 'fr',
  glossary: GlossaryFile
): Promise<{ translatedText: string; provider: string }> {
  const provider = process.env.TRANSLATION_PROVIDER || 'mock';
  const apiKey = process.env.TRANSLATION_API_KEY;

  if (provider === 'deepl' && apiKey) {
    const out = await translateWithDeepL({ text, sourceLocale, targetLocale, apiKey });
    if (out) return { translatedText: out, provider: 'deepl' };
  }

  if (provider === 'llm' && apiKey) {
    const out = await translateWithLlm({ text, sourceLocale, targetLocale, glossary, apiKey });
    if (out) return { translatedText: out, provider: 'llm' };
  }

  // Fallback to deterministic glossary-based translation when no external key is set
  return {
    translatedText: applyGlossaryFallback(text, sourceLocale, targetLocale, glossary),
    provider: 'glossary-fallback',
  };
}

export class TranslationPipeline {
  public charsTranslatedThisRun = 0;
  public cacheHits = 0;
  public cacheMisses = 0;
  private maxChars = Number(process.env.TRANSLATION_MAX_CHARS_PER_RUN ?? 100000);
  private dryRun = process.env.TRANSLATION_DRY_RUN === 'true';

  constructor(
    private glossary: GlossaryFile,
    private cache: TranslationCache
  ) {}

  async translateText(params: {
    text: string;
    sourceLocale: 'ca' | 'es';
    targetLocale: 'es' | 'en' | 'fr';
    existingTranslation?: string;
    existingMeta?: TranslationMeta;
  }): Promise<{ text: string; meta: TranslationMeta }> {
    const { text, sourceLocale, targetLocale, existingTranslation, existingMeta } = params;
    const normalized = text.trim();
    const srcHash = hashSourceText(normalized);
    const now = new Date().toISOString();

    if (!normalized) {
      return {
        text: '',
        meta: {
          status: 'machine',
          sourceLocale,
          sourceHash: srcHash,
          glossaryVersion: this.glossary.version,
          provider: 'empty',
          updatedAt: now,
          reviewRequired: false,
        },
      };
    }

    // Protect locked/reviewed human translations
    if (
      existingMeta &&
      (existingMeta.status === 'locked' || existingMeta.status === 'reviewed') &&
      existingTranslation
    ) {
      const changed = existingMeta.sourceHash !== srcHash;
      return {
        text: existingTranslation,
        meta: {
          ...existingMeta,
          reviewRequired: changed ? true : existingMeta.reviewRequired,
        },
      };
    }

    const cacheKey = buildCacheKey(sourceLocale, targetLocale, this.glossary.version, normalized);
    const cached = this.cache[cacheKey];
    if (cached) {
      this.cacheHits++;
      return {
        text: cached.translatedText,
        meta: {
          status: 'machine',
          sourceLocale,
          sourceHash: srcHash,
          glossaryVersion: this.glossary.version,
          provider: cached.provider,
          updatedAt: cached.updatedAt,
          reviewRequired: false,
        },
      };
    }

    this.cacheMisses++;

    // Enforce budget cap only when calling a paid external translation provider
    const providerMode = process.env.TRANSLATION_PROVIDER || 'mock';
    const isPaidProvider = providerMode === 'deepl' && Boolean(process.env.TRANSLATION_API_KEY);
    if (isPaidProvider && this.charsTranslatedThisRun + normalized.length > this.maxChars) {
      return {
        text: existingTranslation || applyGlossaryFallback(normalized, sourceLocale, targetLocale, this.glossary),
        meta: {
          status: 'stale',
          sourceLocale,
          sourceHash: srcHash,
          glossaryVersion: this.glossary.version,
          provider: 'budget-capped',
          updatedAt: now,
          reviewRequired: true,
        },
      };
    }

    this.charsTranslatedThisRun += normalized.length;

    if (this.dryRun) {
      return {
        text: existingTranslation || normalized,
        meta: {
          status: 'machine',
          sourceLocale,
          sourceHash: srcHash,
          glossaryVersion: this.glossary.version,
          provider: 'dry-run',
          updatedAt: now,
          reviewRequired: false,
        },
      };
    }

    const { translatedText, provider } = await callExternalTranslator(
      normalized,
      sourceLocale,
      targetLocale,
      this.glossary
    );

    this.cache[cacheKey] = {
      translatedText,
      provider,
      updatedAt: now,
    };

    return {
      text: translatedText,
      meta: {
        status: 'machine',
        sourceLocale,
        sourceHash: srcHash,
        glossaryVersion: this.glossary.version,
        provider,
        updatedAt: now,
        reviewRequired: false,
      },
    };
  }
}
