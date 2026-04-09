import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, Book, Sparkles, Copy, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface ScriptureAssistantProps {
  context?: string;
  onResponseGenerated?: (response: string) => void;
}

const ScriptureAssistant: React.FC<ScriptureAssistantProps> = ({ 
  context, 
  onResponseGenerated 
}) => {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-scripture-assistant', {
        body: { 
          query: query.trim(),
          context: context || 'General scripture guidance request'
        }
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      setResponse(data.response);
      onResponseGenerated?.(data.response);
      
      toast({
        title: "Scripture guidance received",
        description: "AI has provided relevant spiritual insights",
      });
    } catch (error) {
      console.error('Error getting scripture guidance:', error);
      toast({
        title: "Error",
        description: "Failed to get scripture guidance. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(response);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        description: "Response copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy response",
        variant: "destructive",
      });
    }
  };

  const clearAll = () => {
    setQuery('');
    setResponse('');
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Book className="h-5 w-5 text-primary" />
          AI Scripture Assistant
          <Badge variant="secondary" className="gap-1">
            <Sparkles className="h-3 w-3" />
            Powered by AI
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Query Input */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Ask for scripture guidance:</label>
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., 'What do the Vachanas say about overcoming anger?' or 'Find Bhagavad Gita verses about devotion'"
              className="min-h-[100px]"
              disabled={isLoading}
            />
          </div>
          
          <div className="flex gap-2">
            <Button 
              type="submit" 
              disabled={!query.trim() || isLoading}
              className="gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Getting Guidance...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Get Scripture Guidance
                </>
              )}
            </Button>
            
            {(query || response) && (
              <Button 
                type="button" 
                variant="outline" 
                onClick={clearAll}
                disabled={isLoading}
              >
                Clear All
              </Button>
            )}
          </div>
        </form>

        {/* AI Response */}
        {response && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">AI Scripture Guidance:</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="gap-2"
              >
                {copied ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy
                  </>
                )}
              </Button>
            </div>
            
            <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {response}
              </div>
            </div>
          </div>
        )}

        {/* Quick Suggestions */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Quick suggestions:</label>
          <div className="flex flex-wrap gap-2">
            {[
              "Vachanas about compassion",
              "Bhagavad Gita on duty",
              "Dealing with attachments",
              "Path to liberation",
              "Inner peace guidance"
            ].map((suggestion) => (
              <Button
                key={suggestion}
                variant="outline"
                size="sm"
                onClick={() => setQuery(suggestion)}
                disabled={isLoading}
                className="text-xs"
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ScriptureAssistant;