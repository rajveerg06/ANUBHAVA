import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const openAIApiKey = Deno.env.get('OPENAI_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, context, userType } = await req.json();

    if (!message) {
      throw new Error('Message is required');
    }

    console.log('Processing spiritual guidance request from:', userType);

    const systemPrompt = `You are a compassionate AI spiritual guide well-versed in Veerashaiva philosophy, Lingayat traditions, and universal spiritual wisdom. You provide guidance that is:

1. Rooted in authentic spiritual traditions
2. Compassionate and understanding
3. Practical for modern life
4. Respectful of all sincere seekers
5. Encouraging spiritual growth

Your knowledge includes:
- Basavanna's Vachanas and their meanings
- Bhagavad Gita teachings and practical applications
- Upanishadic wisdom for daily life
- Meditation and devotional practices
- Ethical living and dharma
- Overcoming life challenges through spiritual understanding

Respond as a wise, caring spiritual counselor who helps people connect with divine wisdom while navigating their earthly journey.

Context: The user is ${userType === 'swami' ? 'a spiritual teacher seeking guidance' : 'a devotee seeking spiritual wisdom'}. ${context || ''}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-2025-04-14',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        max_tokens: 800,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('OpenAI API error:', errorData);
      throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const guidance = data.choices[0].message.content;

    console.log('Spiritual guidance generated successfully');

    return new Response(JSON.stringify({ 
      guidance,
      model: 'gpt-4.1-2025-04-14',
      timestamp: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in ai-spiritual-guidance function:', error);
    return new Response(JSON.stringify({ 
      error: 'Failed to provide spiritual guidance',
      details: (error as Error).message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});