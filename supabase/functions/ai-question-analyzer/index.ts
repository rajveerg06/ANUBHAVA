import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
    const { questionId, questionText, category } = await req.json();

    if (!questionText) {
      throw new Error('Question text is required');
    }

    console.log('Analyzing question:', questionId, category);

    const systemPrompt = `You are an AI assistant helping Swamis analyze spiritual questions from devotees. Your role is to:

1. Analyze the spiritual and emotional context of the question
2. Suggest relevant scripture references (Vachanas, Bhagavad Gita, Upanishads)
3. Identify key themes and spiritual issues
4. Provide guidance suggestions for the Swami's response
5. Assess the urgency and complexity of the question

For each question, provide:
- Key themes identified
- Suggested scripture references with specific verses/vachanas
- Recommended approach for the response
- Any psychological or emotional considerations
- Priority level (low, medium, high, urgent)

Category: ${category || 'General'}`;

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
          { role: 'user', content: `Please analyze this devotee's question: "${questionText}"` }
        ],
        max_tokens: 600,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('OpenAI API error:', errorData);
      throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const analysis = data.choices[0].message.content;

    // Store the AI analysis if questionId is provided
    if (questionId) {
      const { error: updateError } = await supabase
        .from('questions')
        .update({ 
          ai_analysis: analysis,
          ai_analyzed_at: new Date().toISOString()
        })
        .eq('id', questionId);

      if (updateError) {
        console.error('Error updating question with AI analysis:', updateError);
      } else {
        console.log('Question updated with AI analysis:', questionId);
      }
    }

    return new Response(JSON.stringify({ 
      analysis,
      questionId,
      model: 'gpt-4.1-2025-04-14',
      timestamp: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in ai-question-analyzer function:', error);
    return new Response(JSON.stringify({ 
      error: 'Failed to analyze question',
      details: (error as Error).message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});