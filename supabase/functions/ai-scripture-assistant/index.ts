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
    const { query, context } = await req.json();

    if (!query) {
      throw new Error('Query is required');
    }

    console.log('Processing scripture assistant query:', query);

    const systemPrompt = `You are an AI assistant specialized in Veerashaiva philosophy, Lingayat traditions, and Hindu scriptures. You have deep knowledge of:

1. Basavanna's Vachanas and teachings
2. Bhagavad Gita verses and interpretations
3. Upanishads and their philosophical insights
4. Veerashaiva concepts like Shatsthala, Panchachara, and Ashtavarana
5. Lingayat spiritual practices and rituals

Your role is to provide accurate, respectful, and spiritually enriching responses to questions about:
- Scripture interpretation and references
- Spiritual guidance based on ancient wisdom
- Philosophical concepts and their practical applications
- Devotional practices and their significance

Always:
- Cite specific verses, vachanas, or texts when relevant
- Provide practical spiritual guidance
- Maintain reverence for the sacred traditions
- Offer multiple perspectives when appropriate
- Connect ancient wisdom to modern life situations

Context: ${context || 'General spiritual guidance request'}`;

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
          { role: 'user', content: query }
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
    const aiResponse = data.choices[0].message.content;

    console.log('AI scripture response generated successfully');

    return new Response(JSON.stringify({ 
      response: aiResponse,
      model: 'gpt-4.1-2025-04-14',
      timestamp: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in ai-scripture-assistant function:', error);
    return new Response(JSON.stringify({ 
      error: 'Failed to process scripture assistant request',
      details: (error as Error).message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});