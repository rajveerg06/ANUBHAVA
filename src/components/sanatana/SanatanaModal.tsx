import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, BookOpen, AlertCircle, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { fetchSanatanaWisdom, type SanatanaVerse } from '@/utils/sanatanaApi';

interface SanatanaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SanatanaModal({ open, onOpenChange }: SanatanaModalProps) {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('');
  const [verses, setVerses] = useState<SanatanaVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      toast({
        title: 'Enter a question',
        description: 'Please ask your spiritual question to continue.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    setHasSearched(true);

    try {
      const data = await fetchSanatanaWisdom(trimmed);
      setAnswer(data.answer || '');
      setVerses(Array.isArray(data.verses_data) ? data.verses_data : []);

      toast({
        title: 'Wisdom received',
        description: 'Sanatana response is ready.',
      });
    } catch (error) {
      console.error('[Sanatana] fetch error:', error);
      setAnswer('');
      setVerses([]);
      toast({
        title: 'Unable to fetch wisdom',
        description: 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const clearAll = () => {
    setQuery('');
    setAnswer('');
    setVerses([]);
    setHasSearched(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-4xl sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-600" />
            Sanatana Wisdom
          </DialogTitle>
          <DialogDescription>
            Ask a spiritual question and receive guidance with supporting verses.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col space-y-4 overflow-hidden">
          <div className="space-y-2 border-b pb-4">
            <div className="flex gap-2">
              <Input
                placeholder="Ask your spiritual question..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="flex-1"
              />
              <Button onClick={handleSearch} disabled={loading || !query.trim()} className="gap-2 px-4">
                <Sparkles className="h-4 w-4" />
                Search
              </Button>
            </div>

            {loading && (
              <div className="flex items-center justify-center py-4 text-amber-700">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="ml-2 text-sm">Seeking wisdom...</span>
              </div>
            )}
          </div>

          {!loading && answer && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
              <h3 className="mb-2 text-sm font-semibold text-amber-900 dark:text-amber-100">Answer</h3>
              <p className="text-sm leading-relaxed whitespace-pre-line text-amber-950 dark:text-amber-50">{answer}</p>
            </div>
          )}

          {!loading && verses.length > 0 && (
            <div className="flex-1 min-h-0 space-y-2">
              <h3 className="text-sm font-semibold">Supporting Verses</h3>
              <ScrollArea className="h-[280px] rounded-md border p-3">
                <div className="space-y-3">
                  {verses.map((verse, index) => (
                    <div key={`${verse.source || 'verse'}-${index}`} className="rounded-md border bg-background p-3">
                      <p className="text-sm font-semibold">{verse.source || 'Bhagavad Gita'}</p>
                      {verse.sanskrit_shloka && (
                        <p className="mt-2 text-sm italic text-blue-900 dark:text-blue-200">{verse.sanskrit_shloka}</p>
                      )}
                      {verse.english_translation && (
                        <p className="mt-2 text-sm text-foreground">{verse.english_translation}</p>
                      )}
                      {verse.explanation && (
                        <p className="mt-2 text-xs text-muted-foreground">{verse.explanation}</p>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          {!loading && hasSearched && !answer && verses.length === 0 && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-2 text-muted-foreground">
                <AlertCircle className="h-10 w-10 mx-auto text-amber-500" />
                <p className="font-medium">No wisdom found for this question yet</p>
                <p className="text-sm">Try rephrasing your question and search again.</p>
              </div>
            </div>
          )}

          <div className="pt-1">
            <Button variant="outline" onClick={clearAll} disabled={loading}>
              Clear
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
