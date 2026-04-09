import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BookOpen, Search, Loader, AlertCircle, BookMarked } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { vectorSearch, type Vachana } from '@/utils/vachanasSearchUtils';

// Scrollbar styles
const scrollbarStyles = `
  .scrollbar-thin::-webkit-scrollbar {
    width: 8px;
  }
  .scrollbar-thin::-webkit-scrollbar-track {
    background: #f1f5f9;
  }
  .scrollbar-thin::-webkit-scrollbar-thumb {
    background: #3b82f6;
    border-radius: 4px;
  }
  .scrollbar-thin::-webkit-scrollbar-thumb:hover {
    background: #2563eb;
  }
  .dark .scrollbar-thin::-webkit-scrollbar-track {
    background: #1e293b;
  }
  .dark .scrollbar-thin::-webkit-scrollbar-thumb {
    background: #0ea5e9;
  }
  .dark .scrollbar-thin::-webkit-scrollbar-thumb:hover {
    background: #06b6d4;
  }
`;

interface VachanasModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Sample Vachanas data
const SAMPLE_VACHANAS: Vachana[] = [
  {
    id: '1',
    text: 'ಆನಂದದ ಸಾಗರದಲ್ಲಿ ಮುಳುಗಿ ಬಂದ',
    author: 'Basaveshwara',
    meaning: 'Dived into the ocean of bliss',
    category: 'Devotion'
  },
  {
    id: '2',
    text: 'ಬಸವಯ್ಯ ಹೀ ಯಾವ ದೇವನೇ',
    author: 'Akka Mahadevi',
    meaning: 'Basava alone is my God',
    category: 'Love'
  },
];

export function VachanasModal({ open, onOpenChange }: VachanasModalProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [vachanas, setVachanas] = useState<Vachana[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedVachana, setSelectedVachana] = useState<Vachana | null>(null);
  const [summary, setSummary] = useState<string>('');
  const [hasSearched, setHasSearched] = useState(false);

  // Simple vector search
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Enter Search Term",
        description: "Please enter a keyword or question",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const result = await vectorSearch(searchQuery);
      setVachanas(result.vachanas);
      setSummary(result.summary || '');
      
      if (result.vachanas.length === 0) {
        toast({
          title: "No Results",
          description: "Try a different search query",
        });
      } else {
        toast({
          title: "✨ Results Found",
          description: `Found ${result.vachanas.length} vachana${result.vachanas.length !== 1 ? 's' : ''}`,
        });
      }
    } catch (error) {
      console.error('[Vachanas] Search error:', error);
      toast({
        title: "⚠️ Search Error",
        description: "Could not search vachanas. Please try again.",
        variant: "destructive"
      });
      setVachanas([]);
    } finally {
      setLoading(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <style>{scrollbarStyles}</style>
      <DialogContent className="w-full max-w-4xl sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-blue-600" />
            Vachanas
          </DialogTitle>
          <DialogDescription>
            Ask questions or search for spiritual wisdom from our collection of Vachanas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col space-y-4 overflow-hidden">
          {/* Search Section */}
          <div className="space-y-2 border-b pb-4">
            <div className="flex gap-2">
              <Input
                placeholder="Ask a question or search for wisdom..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="flex-1"
              />
              <Button
                onClick={handleSearch}
                disabled={loading || !searchQuery.trim()}
                className="gap-2 px-4"
              >
                <Search className="h-4 w-4" />
                Search
              </Button>
            </div>

            {/* Loading Indicator - Below Search Box */}
            {loading && (
              <div className="flex items-center justify-center py-4">
                <Loader className="h-6 w-6 animate-spin text-blue-600" />
                <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">Searching...</span>
              </div>
            )}

            {/* Summary Section */}
            {summary && !loading && (
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-100 dark:border-blue-800 max-h-28 overflow-y-auto">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <span className="font-semibold">Summary:</span> {summary}
                </p>
              </div>
            )}
          </div>

          {/* Results Section */}
          {!loading && vachanas.length > 0 ? (
            <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-blue-500 scrollbar-track-gray-200 dark:scrollbar-track-slate-800">
              <div className="flex flex-col gap-3 p-2 pb-8">
                {vachanas.map((vachana) => (
                  <div
                    key={vachana.id}
                    className="w-full p-4 border rounded-md bg-white dark:bg-slate-900 border-gray-100 dark:border-slate-800 cursor-pointer transition-shadow duration-150 hover:shadow"
                    onClick={() => setSelectedVachana(vachana)}
                  >
                    <div className="flex items-start gap-3 mb-2">
                      <BookMarked className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-semibold text-sm text-gray-800 dark:text-gray-100">
                          {vachana.author || 'Unknown'}
                        </p>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed my-2">
                          "{vachana.text}"
                        </p>
                        {vachana.meaning && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 mb-1 italic">
                            {vachana.meaning}
                          </p>
                        )}
                        {vachana.category && (
                          <span className="inline-block mt-1 px-2 py-0.5 bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-gray-100 rounded text-xs">
                            {vachana.category}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : !loading && hasSearched && vachanas.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-3">
                <AlertCircle className="h-12 w-12 text-amber-400 mx-auto" />
                <p className="text-gray-700 dark:text-gray-300 font-semibold">
                  This wisdom is not yet in our collection
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 max-w-xs">
                  The spiritual insight you seek may require deeper contemplation or a different perspective
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  Try rephrasing your question or explore other spiritual teachings
                </p>
              </div>
            </div>
          ) : !loading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-3">
                <BookOpen className="h-12 w-12 text-blue-600/30 mx-auto" />
                <p className="text-gray-600 dark:text-gray-400 font-medium">
                  Search Vachanas
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-500 max-w-xs">
                  Ask a question or search for spiritual wisdom from our collection
                </p>
              </div>
            </div>
          ) : null}

          {/* Selected Vachana Detail */}
          {selectedVachana && (
            <div className="mt-2 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800 max-h-[200px] overflow-y-auto">
              <div className="flex justify-between items-start gap-2 mb-2">
                <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                  {selectedVachana.author || 'Sacred Teaching'}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedVachana(null)}
                  className="text-xs h-6 w-6"
                >
                  ✕
                </Button>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300 mb-2 italic">
                "{selectedVachana.text}"
              </p>
              {selectedVachana.meaning && (
                <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                  <span className="font-semibold">Meaning:</span> {selectedVachana.meaning}
                </p>
              )}
              {selectedVachana.explanation && (
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  <span className="font-semibold">Explanation:</span> {selectedVachana.explanation}
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
