export interface SanatanaVerse {
  source?: string;
  sanskrit_shloka?: string;
  english_translation?: string;
  explanation?: string;
}

export interface SanatanaWisdomResponse {
  answer?: string;
  verses_data?: SanatanaVerse[];
}

const SANATANA_WISDOM_URL =
  'https://wtqqstoxiwlpirusmtfv.supabase.co/functions/v1/generate-wisdom';

export const fetchSanatanaWisdom = async (
  question: string,
): Promise<SanatanaWisdomResponse> => {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new Error('Question is required');
  }

  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!anonKey) {
    throw new Error('Missing VITE_SUPABASE_ANON_KEY environment variable');
  }

  const res = await fetch(SANATANA_WISDOM_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      question: trimmedQuestion,
      userId: '385974cf-4c94-41ec-925f-dec5e58e98f7',
      userLanguage: 'en',
      tableName: 'bhagvad_gita',
      thread_id: crypto.randomUUID(),
      anon_visitor_id: '385974cf-4c94-41ec-925f-dec5e58e98f7',
    }),
  });

  if (!res.ok) {
    throw new Error(`API failed with status ${res.status}`);
  }

  return (await res.json()) as SanatanaWisdomResponse;
};
