/**
 * Vachanas Search Utilities - Vector Search Only
 * 
 * Implements vector/semantic search from the vachanas project:
 * - Language detection
 * - Translation to English
 * - Vector search via edge function
 * - Simple caching
 */

import { supabase } from '@/integrations/supabase/client';

export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'te' | 'ta' | 'mr';

export interface Vachana {
  id: string;
  text: string;
  author?: string;
  meaning?: string;
  category?: string;
  original_text?: string;
  relevance?: string;
  explanation?: string;
}

export interface SearchOptions {
  language?: SupportedLanguage;
}

// Hardcoded user preferences for vector search
const DEFAULT_USER_PREFERENCES = {
  spirituality: 'somewhat-spiritual',
  beliefSystems: ['hinduism'],
  preferredLanguage: 'moderate'
};

/**
 * Detect language from input text using Unicode ranges and patterns
 * Supports: Kannada, Hindi, Telugu, Tamil, Marathi, English
 */
export function detectLanguageFromText(text: string): SupportedLanguage {
  if (!text) return 'en';

  // Kannada Unicode ranges: 0x0C80 - 0x0CFF
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';

  // Hindi/Devanagari Unicode ranges: 0x0900 - 0x097F
  if (/[\u0900-\u097F]/.test(text)) return 'hi';

  // Telugu Unicode ranges: 0x0C60 - 0x0C7F
  if (/[\u0C60-\u0C7F]/.test(text)) return 'te';

  // Tamil Unicode ranges: 0x0B80 - 0x0BFF
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';

  // Marathi (Devanagari) - same as Hindi
  if (/[\u0900-\u097F]/.test(text) && /[मह]/.test(text)) return 'mr';

  // Transliteration patterns for Kannada
  const kannadaTransliteration = /\b(hege|yaake|beku|yav|sarv|ond|rand|mu|namo|shakti|bhakti)\b/i;
  if (kannadaTransliteration.test(text)) return 'kn';

  return 'en';
}

/**
 * Translate text from one language to another using Supabase Edge Function
 */
export async function translateText(
  text: string,
  sourceLanguage: SupportedLanguage,
  targetLanguage: SupportedLanguage = 'en'
): Promise<string> {
  if (sourceLanguage === targetLanguage) return text;

  try {
    const { data, error } = await supabase.functions.invoke('translate-text', {
      body: {
        text,
        targetLanguage,
        sourceLanguage,
      },
    });

    if (error) {
      console.error('[VachanasSearch] Translation error:', error);
      return text; // Fallback to original
    }

    return data?.translatedText || text;
  } catch (error) {
    console.error('[VachanasSearch] Translation failed:', error);
    return text; // Fallback to original
  }
}

/**
 * Get cached vachanas from localStorage
 */
export function getCachedResults(cacheKey: string): Vachana[] | null {
  try {
    const cached = localStorage.getItem(`vachanas-cache-${cacheKey}`);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      // Cache expires after 5 minutes
      if (Date.now() - timestamp < 5 * 60 * 1000) {
        console.log('[VachanasSearch] Using cached results for:', cacheKey);
        return data;
      }
    }
  } catch (error) {
    console.error('[VachanasSearch] Cache read error:', error);
  }
  return null;
}

/**
 * Cache vachana search results in localStorage
 */
export function cacheResults(cacheKey: string, results: Vachana[]): void {
  try {
    localStorage.setItem(
      `vachanas-cache-${cacheKey}`,
      JSON.stringify({
        data: results,
        timestamp: Date.now(),
      })
    );
  } catch (error) {
    console.error('[VachanasSearch] Cache write error:', error);
  }
}

/**
 * Simple text search removed - vector search only
 */

/**
 * Semantic/Vector search using OpenAI embeddings
 * 
 * Flow:
 * 1. Detect input language
 * 2. Translate to English if needed
 * 3. Call vector-search edge function
 * 4. Return results with summaries
 */
export async function vectorSearch(
  query: string,
  options: SearchOptions = {}
): Promise<{ vachanas: Vachana[]; summary?: string }> {
  try {
    const language = options.language || detectLanguageFromText(query);
    console.log('[VachanasSearch] Detected language:', language);

    // Check cache first
    const cacheKey = `vector-${query}-${language}`;
    const cached = getCachedResults(cacheKey);
    if (cached) {
      console.log('[VachanasSearch] Using cached vector search results');
      return { vachanas: cached };
    }

    // Translate to English if needed
    let englishQuery = query;
    if (language !== 'en') {
      englishQuery = await translateText(query, language, 'en');
      console.log('[VachanasSearch] Translated to English:', englishQuery);
    }

    // Call vector-search edge function via direct API
    console.log('[VachanasSearch] Performing vector search...');
    
    const vectorSearchUrl = 'https://iyuzyvtxvzbmcbaulmyb.supabase.co/functions/v1/vector-search';
    const response = await fetch(vectorSearchUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: englishQuery,
        original_language: language,
        original_question: query,
        userPreferences: DEFAULT_USER_PREFERENCES,
      }),
    });

    if (!response.ok) {
      throw new Error(`Vector search failed: ${response.status}`);
    }

    const responseData = await response.json();

    // Transform results
    const vachanas: Vachana[] = (responseData.vachanas || []).map((item: unknown) => {
      const it = item as Record<string, unknown>;
      return {
        id: String(it.id ?? ''),
        text: String(it.text ?? ''),
        author: typeof it.author === 'string' ? it.author : undefined,
        meaning: typeof it.explanation === 'string' ? it.explanation : undefined,
        category: typeof it.relevance === 'string' ? it.relevance : undefined,
        original_text: typeof it.original_text === 'string' ? it.original_text : undefined,
        explanation: typeof it.explanation === 'string' ? it.explanation : undefined,
      } as Vachana;
    });

    console.log(`[VachanasSearch] Found ${vachanas.length} results`);

    // Cache results
    cacheResults(cacheKey, vachanas);

    const summary = typeof responseData.summary === 'string' ? responseData.summary : undefined;

    return {
      vachanas,
      summary,
    };
  } catch (error) {
    console.error('[VachanasSearch] Search failed:', error);
    throw error;
  }
}

/**
 * Get all unique authors for filtering (removed - not needed for vector search)
 */

/**
 * Fuzzy match filter for local filtering (removed - not needed for vector search)
 */

/**
 * Filter vachanas locally using fuzzy matching (removed - not needed for vector search)
 */
