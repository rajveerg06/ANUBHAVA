import React, { useEffect } from 'react';
import { LayoutContextProvider, RoomAudioRenderer, useParticipants } from '@livekit/components-react';
import { RaisedHandsIndicator } from './RaisedHandsIndicator';
import { CustomControlBar } from './CustomControlBar';
import { ParticipantsPanel } from './ParticipantsPanel';
import { ChatPanel } from './ChatPanel';
import { RoleBasedVideoLayout } from './RoleBasedVideoLayout';

interface FullscreenVideoLayoutProps {
  onDisconnect: () => void;
  sessionId: string;
  roomId?: string;
  participantsPanelOpen: boolean;
  onToggleParticipants: () => void;
  chatPanelOpen: boolean;
  onToggleChat: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;
  unreadMessageCount?: number;
  onUnreadCountChange?: (count: number) => void;
  userRole?: string; // Pass role to control bar
}

export function FullscreenVideoLayout({
  onDisconnect,
  sessionId,
  roomId,
  participantsPanelOpen,
  onToggleParticipants,
  chatPanelOpen,
  onToggleChat,
  onToggleFullscreen,
  isFullscreen = false,
  sidebarHidden = true,
  onToggleSidebar,
  unreadMessageCount = 0,
  onUnreadCountChange,
  userRole
}: FullscreenVideoLayoutProps) {
  const participants = useParticipants();
  const participantCount = Math.max(1, participants.length);

  return (
    <LayoutContextProvider>
      <div 
        className={`fullscreen-layout-container ${sidebarHidden ? 'sidebar-hidden' : ''}`} 
        data-participant-count={participantCount}
        data-fullscreen="true"
        data-sidebar-hidden={sidebarHidden}
      >
        {/* Main video area - full width on left, carousel on right */}
        <div className="fullscreen-video-main fullscreen-with-carousel">
          <RoleBasedVideoLayout swamijiOnly={sidebarHidden} />
          <RoomAudioRenderer />
          <RaisedHandsIndicator />
        </div>

        {/* Right sidebar carousel - always visible below control bar, integrates with video layout */}
        <div className={`fullscreen-sidebar-right ${sidebarHidden ? 'hidden' : ''}`}>
            {/* Header with toggle buttons */}
            <div className="fullscreen-sidebar-header">
              <button
                onClick={onToggleParticipants}
                className={`fullscreen-sidebar-btn ${participantsPanelOpen ? 'active' : ''}`}
              >
                Participants
              </button>
              <div className="relative">
                <button
                  onClick={onToggleChat}
                  className={`fullscreen-sidebar-btn ${chatPanelOpen ? 'active' : ''}`}
                >
                  Chat
                </button>
                {unreadMessageCount > 0 && (
                  <div className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-bold">
                    {unreadMessageCount > 9 ? '9+' : unreadMessageCount}
                  </div>
                )}
              </div>
            </div>

            {/* Participants Panel - Always in DOM but visibility toggles */}
            <div className={`fullscreen-panel ${participantsPanelOpen ? 'visible' : 'hidden'}`}>
              <ParticipantsPanel isOpen={participantsPanelOpen} sessionId={sessionId} onClose={onToggleParticipants} />
            </div>

            {/* Chat Panel - Always in DOM for message notifications but visibility toggles */}
            <div className={`fullscreen-panel ${chatPanelOpen ? 'visible' : 'hidden'}`}>
              <ChatPanel isOpen={chatPanelOpen} onToggleChat={onToggleChat} onClose={onToggleChat} sidebarHidden={sidebarHidden} onUnreadCountChange={onUnreadCountChange} sessionId={sessionId} />
            </div>
          </div>

        {/* Bottom control bar */}
        <div className="fullscreen-controls-bottom">
          <CustomControlBar
            onToggleParticipants={onToggleParticipants}
            participantsPanelOpen={participantsPanelOpen}
            onToggleFullscreen={onToggleFullscreen}
            isFullscreen={isFullscreen}
            sidebarHidden={sidebarHidden}
            onToggleSidebar={onToggleSidebar}
            roomId={roomId}
            userRole={userRole}
          />
        </div>
      </div>
    </LayoutContextProvider>
  );
}
