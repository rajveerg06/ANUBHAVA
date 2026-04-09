import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, MessageCircle, MessageSquare } from "lucide-react";
import CommunityForum from "./CommunityForum";
import { QuestionsList } from "@/components/questions/QuestionsList";
import { AskQuestionForm } from "@/components/questions/AskQuestionForm";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface CommunityHubProps {
  onBack: () => void;
  userRole?: 'seeker' | 'swamiji' | 'organization_admin';
}

export const CommunityHub = ({ onBack, userRole = 'seeker' }: CommunityHubProps) => {
  const [showAskQuestion, setShowAskQuestion] = useState(false);
  const [activeTab, setActiveTab] = useState("questions");

  // Determine labels based on user role
  const getQuestionsTabLabel = () => {
    switch (userRole) {
      case 'swamiji':
        return 'Questions to Review';
      case 'organization_admin':
        return 'Organization Questions';
      default:
        return 'My Questions';
    }
  };

  const getDescription = () => {
    switch (userRole) {
      case 'swamiji':
        return 'Guide seekers and review questions from the community';
      case 'organization_admin':
        return 'Manage your organization\'s community and questions';
      default:
        return 'Connect with seekers and swamijis around the world';
    }
  };

  return (
    <div className="space-y-4 w-full max-w-6xl mx-auto">
      {/* Header with Buttons */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold bg-gradient-sunrise bg-clip-text text-transparent">
            Community Hub
          </h2>
          <p className="text-muted-foreground mt-1">
            {getDescription()}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {userRole === 'seeker' && (
            <Dialog open={showAskQuestion} onOpenChange={setShowAskQuestion}>
              <DialogTrigger asChild>
                <Button variant="sacred" size="sm">
                  <MessageCircle className="h-4 w-4 mr-2" />
                  Ask a Question
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
                <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
                  <DialogTitle className="text-white">Ask a Question</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 px-6 py-4">
                  <AskQuestionForm onSuccess={() => setShowAskQuestion(false)} isModal={true} />
                </div>
              </DialogContent>
            </Dialog>
          )}
          <Button onClick={onBack} variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>

      {/* Tabs for Questions and Discussions */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 w-auto gap-2 bg-transparent h-auto p-0">
          <TabsTrigger value="questions" className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4" />
            {getQuestionsTabLabel()}
          </TabsTrigger>
          <TabsTrigger value="discussions" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Community Discussions
          </TabsTrigger>
        </TabsList>

        {/* Questions Tab */}
        <TabsContent value="questions" className="space-y-4 mt-4">
          <QuestionsList userRole={userRole} />
        </TabsContent>

        {/* Community Discussions Tab */}
        <TabsContent value="discussions" className="space-y-4 mt-4">
          <CommunityForum isEmbedded={true} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
