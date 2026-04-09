import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Video, VideoOff, Mic, MicOff, Users, Clock, Monitor, Phone, MessageSquare, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import LiveQuestionDisplay from '@/components/live/LiveQuestionDisplay';
import { logConnectionIssue, logSessionError, logSessionInfo } from '@/lib/sessionLogger';

interface LiveVideoSessionProps {
  sessionId: string;
  userRole: 'swami' | 'devotee';
  onLeave: () => void;
  sessionTitle?: string;
  sessionDescription?: string;
}

interface SessionStats {
  duration: string;
  participantCount: number;
}

const LiveVideoSession: React.FC<LiveVideoSessionProps> = ({
  sessionId,
  userRole,
  onLeave,
  sessionTitle = "Live Spiritual Session",
  sessionDescription = "Join this sacred gathering for spiritual guidance"
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);
  const [connectionError, setConnectionError] = useState<string>('');
  const [token, setToken] = useState<string>('');
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isAudioOn, setIsAudioOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    duration: '00:00',
    participantCount: Math.floor(Math.random() * 50) + 10 // Simulated participant count
  });
  const [activeTab, setActiveTab] = useState('video');
  const { toast } = useToast();

  useEffect(() => {
    console.log('LiveVideoSession mounted with:', { sessionId, userRole });
    // Generate LiveKit token and connect
    generateToken();
  }, [sessionId, userRole]);

  const generateToken = async () => {
    setIsConnecting(true);
    setConnectionError('');
    
    try {
      console.log('generateToken called with:', { sessionId, userRole: userRole === 'swami' ? 'host' : 'participant' });
      
      // Fetch authenticated user to get their actual profile name
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError || !user) {
        throw new Error('User not authenticated');
      }

      // Get user profile for actual name (same pattern as Session.tsx)
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .single();

      const participantName = profile?.full_name || 'Guest';
      
      console.log('generateToken: fetched user profile', { userId: user.id, participantName });
      
      const { data, error } = await supabase.functions.invoke('livekit-token', {
        body: { 
          sessionId,
          userRole: userRole === 'swami' ? 'host' : 'participant',
          participantName,
          metadata: JSON.stringify({ 
            sessionTitle, 
            role: userRole === 'swami' ? 'swamiji' : 'seeker',
            displayRole: userRole === 'swami' ? 'host' : 'participant'
          })
        }
      });

      console.log('livekit-token response:', { data, error });

      if (error) {
        await logConnectionIssue(
          sessionId,
          `Failed to invoke livekit-token function: ${error.message}`,
          { error: error.message, userRole }
        );
        throw error;
      }

      if (data?.error) {
        await logConnectionIssue(
          sessionId,
          `LiveKit token generation failed: ${data.error}`,
          { error: data.error, userRole }
        );
        throw new Error(data.error);
      }

      setToken(data.token);
      
      // Log successful connection
      await logSessionInfo(
        sessionId,
        `User connected to session as ${userRole}`,
        { userRole, timestamp: new Date().toISOString() }
      );
      
      // Simulate connection (replace with actual LiveKit connection)
      setTimeout(() => {
        setIsConnected(true);
        setIsConnecting(false);
        toast({
          title: "Connected",
          description: "You have joined the spiritual session",
        });
      }, 2000);
      
    } catch (error) {
      console.error('Error generating LiveKit token:', error);
      const errorMessage = error.message || 'Failed to connect to session';
      setConnectionError(errorMessage);
      setIsConnecting(false);
      
      await logSessionError(
        sessionId,
        `Connection error: ${errorMessage}`,
        'critical',
        { 
          error: errorMessage,
          userRole,
          timestamp: new Date().toISOString()
        }
      );
      
      toast({
        title: "Connection Error",
        description: "Failed to join the session. Please try again.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    if (!isConnected) return;

    // Update session duration
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const minutes = Math.floor(elapsed / 60000);
      const seconds = Math.floor((elapsed % 60000) / 1000);
      const duration = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      
      setSessionStats(prev => ({
        ...prev,
        duration
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, [isConnected]);

  const handleDisconnect = async () => {
    // Log session end
    await logSessionInfo(
      sessionId,
      `User left session as ${userRole}`,
      { 
        userRole,
        sessionDuration: sessionStats.duration,
        timestamp: new Date().toISOString()
      }
    );
    
    toast({
      title: "Session Ended",
      description: "You have left the spiritual session.",
    });
    onLeave();
  };

  const toggleVideo = () => {
    setIsVideoOn(!isVideoOn);
    toast({
      description: `Video ${!isVideoOn ? 'enabled' : 'disabled'}`,
    });
  };

  const toggleAudio = () => {
    setIsAudioOn(!isAudioOn);
    toast({
      description: `Audio ${!isAudioOn ? 'enabled' : 'disabled'}`,
    });
  };

  const toggleScreenShare = () => {
    setIsScreenSharing(!isScreenSharing);
    toast({
      description: `Screen sharing ${!isScreenSharing ? 'started' : 'stopped'}`,
    });
  };

  if (isConnecting) {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardContent className="flex items-center justify-center p-8">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground">Connecting to spiritual session...</p>
            <p className="text-sm text-muted-foreground">Generating secure access token...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (connectionError || !token) {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardContent className="flex items-center justify-center p-8">
          <div className="text-center space-y-4">
            <p className="text-destructive">
              {connectionError || 'Unable to connect to the session'}
            </p>
            <Button onClick={generateToken}>Retry Connection</Button>
            <Button variant="outline" onClick={onLeave}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Session Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5 text-primary" />
                {sessionTitle}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{sessionDescription}</p>
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="secondary" className="flex items-center gap-1">
                <Users className="h-3 w-3" />
                {sessionStats.participantCount} participants
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {sessionStats.duration}
              </Badge>
              <Badge variant={userRole === 'swami' ? 'default' : 'secondary'}>
                {userRole === 'swami' ? 'Host' : 'Devotee'}
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Main Content with Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-auto gap-2 bg-transparent h-auto p-0">
          <TabsTrigger value="video" className="gap-2">
            <Video className="h-4 w-4" />
            Video Session
          </TabsTrigger>
          <TabsTrigger value="questions" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            Live Questions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="video" className="space-y-4">

      {/* Video Conference Area */}
      <Card>
        <CardContent className="p-0">
          <div className="relative bg-muted rounded-lg overflow-hidden" style={{ height: '70vh' }}>
            {/* Main Video Area */}
            <div className="h-full flex items-center justify-center">
              {isVideoOn ? (
                <div className="relative w-full h-full bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center">
                  <div className="text-center space-y-4">
                    <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
                      <span className="text-4xl">🕉️</span>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-semibold">
                        {userRole === 'swami' ? 'Swami' : 'Devotee'} View
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Video session is active • {sessionStats.participantCount} participants
                      </p>
                    </div>
                  </div>
                  
                  {/* Simulated participant thumbnails */}
                  <div className="absolute top-4 right-4 space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="w-24 h-16 rounded-lg bg-background/80 flex items-center justify-center">
                        <span className="text-xs">Participant {i}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <VideoOff className="h-16 w-16 text-muted-foreground mx-auto" />
                  <p className="text-muted-foreground">Video is disabled</p>
                </div>
              )}
            </div>

            {/* Control Bar */}
            <div className="absolute bottom-0 left-0 right-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-t">
              <div className="flex items-center justify-center gap-4 p-4">
                <Button
                  variant={isAudioOn ? "outline" : "destructive"}
                  size="sm"
                  onClick={toggleAudio}
                  className="gap-2"
                >
                  {isAudioOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  {isAudioOn ? 'Mute' : 'Unmute'}
                </Button>
                
                <Button
                  variant={isVideoOn ? "outline" : "destructive"}
                  size="sm"
                  onClick={toggleVideo}
                  className="gap-2"
                >
                  {isVideoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                  {isVideoOn ? 'Stop Video' : 'Start Video'}
                </Button>

                {userRole === 'swami' && (
                  <Button
                    variant={isScreenSharing ? "default" : "outline"}
                    size="sm"
                    onClick={toggleScreenShare}
                    className="gap-2"
                  >
                    <Monitor className="h-4 w-4" />
                    {isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
                  </Button>
                )}

                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDisconnect}
                  className="gap-2"
                >
                  <Phone className="h-4 w-4" />
                  Leave Session
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Session Info */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Live Session
              </span>
              <span>Session ID: {sessionId}</span>
            </div>
            <div className="flex items-center gap-4">
              <span>Audio: {isAudioOn ? 'On' : 'Off'}</span>
              <span>Video: {isVideoOn ? 'On' : 'Off'}</span>
              {userRole === 'swami' && isScreenSharing && (
                <span className="text-primary">Screen Sharing</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="questions">
          <LiveQuestionDisplay
            sessionId={sessionId}
            userRole={userRole}
            onQuestionAnswered={(questionId) => {
              toast({
                title: "Question Answered",
                description: "Successfully answered the devotee's question",
              });
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default LiveVideoSession;