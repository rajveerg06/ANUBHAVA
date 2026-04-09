import React, { useEffect, useState } from 'react';
import { Chat, useLocalParticipant, useParticipants } from '@livekit/components-react';
import { registerGlobalEvent, unregisterGlobalEvent } from '@/lib/globalEventRegistry';
import { useToast } from '@/hooks/use-toast';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { getSavedMessages, saveSessionMessages } from '@/hooks/useSessionStateRestoration';

interface ChatPanelProps {
  isOpen: boolean;
  onToggleChat?: () => void;
  onClose?: () => void;
  sidebarHidden?: boolean;
  onUnreadCountChange?: (count: number) => void;
  sessionId?: string;
}

export const ChatPanel = React.memo<ChatPanelProps>(({ isOpen, onToggleChat, onClose, sidebarHidden = false, onUnreadCountChange, sessionId }) => {
  const { toast } = useToast();
  const { localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const [messageCount, setMessageCount] = useState(0);
  const [participantRoles, setParticipantRoles] = useState<Map<string, string>>(new Map());
  const [unreadMessages, setUnreadMessages] = useState<Array<{sender: string, message: string, timestamp: number}>>([]);
  const [chatMessages, setChatMessages] = useState<Array<{sender: string, text: string, timestamp: number, isSelf: boolean}>>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Restore messages on component mount if available
  useEffect(() => {
    if (sessionId && isInitialLoad) {
      const savedMessages = getSavedMessages(sessionId);
      if (savedMessages.length > 0) {
        setChatMessages(savedMessages);
        
        // Wait 3 seconds for chat UI to fully render, then inject restored messages
        const injectionTimer = setTimeout(() => {
          injectRestoredMessages(savedMessages);
        }, 3000);
        
        return () => clearTimeout(injectionTimer);
      }
      setIsInitialLoad(false);
    }
  }, [sessionId, isInitialLoad]);

  // Save messages periodically while chat is open
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    
    // Message extraction now happens via the MutationObserver in the timestamp effect
    // whenever new messages (.lk-chat-entry elements) are added to the DOM
  }, [isOpen]);

  // Cache participant roles - memoize participants to prevent unnecessary re-runs
  const participantsKey = React.useMemo(() => 
    participants.map(p => `${p.identity}:${p.name}`).sort().join('|'), 
    [participants]
  );

  useEffect(() => {
    const loadParticipantRoles = async () => {
      const rolesMap = new Map<string, string>();
      
      for (const participant of participants) {
        // Check if we've already processed this participant
        if (participantRoles.has(participant.identity)) {
          continue; // Skip already processed participants
        }
        
        // Determine role based on identity prefix
        let role: string = 'seeker'; // default role
        if (participant.identity.startsWith('host_')) {
          role = 'host'; // Changed from 'swamiji' to 'host'
        } else if (participant.identity.startsWith('cohost_')) {
          role = 'cohost';
        } else if (participant.identity.startsWith('facilitator_')) {
          role = 'facilitator';
        } else if (participant.identity.startsWith('organization_admin_')) {
          role = 'organization_admin';
        }
        
        rolesMap.set(participant.identity, role);
      }
      
      if (rolesMap.size > 0) {
        setParticipantRoles(prev => new Map([...prev, ...rolesMap]));
      }
    };

    if (participants.length > 0) {
      loadParticipantRoles();
    }
  }, [participantsKey]); // Use stable key instead of participants array

  // Function to add role label to chat messages (simplified - no role labels)
  const addRoleLabelToMessage = (element: Element, participantName: string, isLocal: boolean = false) => {
    // Skip adding role labels entirely - just keep the participant name clean
    return;
  };

  // Function to add timestamp to chat messages
  const addTimestampToMessage = (element: Element) => {
    // Only add timestamp if this entry has a .lk-message-body (user message)
    const messageBody = element.querySelector('.lk-message-body');
    if (!messageBody) return;
    // Check for existing timestamps more specifically - look for both old and new classes
    if (messageBody.querySelector('.message-timestamp') || messageBody.querySelector('.lk-timestamp')) {
      // Timestamp already exists inside the bubble
      return;
    }
    const timestamp = document.createElement('span');
    timestamp.className = 'message-timestamp';
    timestamp.textContent = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    timestamp.style.fontSize = '0.7rem';
    timestamp.style.color = 'hsl(var(--muted-foreground))';
    timestamp.style.opacity = '0.6';
    timestamp.style.fontStyle = 'italic';
    timestamp.style.display = 'block';
    timestamp.style.marginTop = '0.25rem';
    messageBody.appendChild(timestamp);
  };

  // Helper function to inject restored messages into the chat DOM
  const injectRestoredMessages = (messages: Array<{sender: string, text: string, timestamp: number, isSelf: boolean}>) => {
    // Try multiple selectors
    let chatMessagesContainer = document.querySelector('.lk-chat-messages');
    if (!chatMessagesContainer) {
      chatMessagesContainer = document.querySelector('.lk-chat-panel');
    }
    if (!chatMessagesContainer) {
      chatMessagesContainer = document.querySelector('[class*="chat-messages"]');
    }
    if (!chatMessagesContainer) {
      chatMessagesContainer = document.querySelector('[class*="messages"]');
    }
    
    if (!chatMessagesContainer) {
      console.error('[ChatPanel] Could not find chat container with any selector');
      return;
    }
    
    // Clear any existing injected messages to avoid duplicates
    const existingInjected = chatMessagesContainer.querySelectorAll('[data-restored="true"]');
    existingInjected.forEach(el => el.remove());

    // Inject each restored message
    let injectedCount = 0;
    messages.forEach((msg, idx) => {
      try {
        // Create message structure similar to LiveKit's format
        const messageEntry = document.createElement('div');
        messageEntry.className = 'lk-chat-entry';
        messageEntry.setAttribute('data-restored', 'true');

        // Create participant info
        const participantInfo = document.createElement('div');
        participantInfo.className = 'lk-participant-metadata';

        const participantName = document.createElement('span');
        participantName.className = 'lk-participant-name';
        participantName.textContent = msg.sender;

        participantInfo.appendChild(participantName);

        // Create message body
        const messageBody = document.createElement('div');
        messageBody.className = 'lk-message-body';
        messageBody.textContent = msg.text;

        // Add timestamp
        const timestamp = document.createElement('span');
        timestamp.className = 'message-timestamp';
        timestamp.textContent = new Date(msg.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        });
        timestamp.style.fontSize = '0.7rem';
        timestamp.style.color = 'hsl(var(--muted-foreground))';
        timestamp.style.opacity = '0.6';
        timestamp.style.fontStyle = 'italic';
        timestamp.style.display = 'block';
        timestamp.style.marginTop = '0.25rem';
        messageBody.appendChild(timestamp);

        // If it's a local message, mark it
        if (msg.isSelf) {
          messageEntry.classList.add('lk-local-participant');
          // Style for local messages
          messageBody.style.setProperty('background', 'hsl(var(--muted))', 'important');
          messageBody.style.setProperty('color', 'hsl(var(--foreground))', 'important');
          messageBody.style.setProperty('border', '2px solid hsl(var(--accent))', 'important');
          messageBody.style.setProperty('border-radius', '0.75rem 0.75rem 0.25rem 0.75rem', 'important');
          messageBody.style.setProperty('margin-left', 'auto', 'important');
          messageBody.style.setProperty('margin-right', '0', 'important');
          timestamp.style.textAlign = 'right';
        }

        messageEntry.appendChild(participantInfo);
        messageEntry.appendChild(messageBody);

        // Insert at the end of chat messages
        chatMessagesContainer.appendChild(messageEntry);
        injectedCount++;
      } catch (error) {
        console.error('[ChatPanel] Error injecting message', idx, ':', error);
      }
    });

    // Scroll to bottom
    if (chatMessagesContainer.scrollHeight) {
      chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
    }
  };

  const handleViewMessages = () => {
    // Open chat panel
    onToggleChat?.();

    // Autoscroll to latest message after opening
    setTimeout(() => {
      const chatMessages = document.querySelector('.lk-chat-messages');
      if (chatMessages) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }
    }, 100);
  };

  // Listen for new messages via DOM mutation observer
  useEffect(() => {
    // Helper to ensure all messages have a timestamp (including the first message)
    const ensureAllTimestamps = () => {
      const allEntries = document.querySelectorAll('.lk-chat-entry');
      allEntries.forEach((entry) => {
        // Remove any timestamp that is not inside a .lk-message-body
        entry.querySelectorAll('.message-timestamp, .lk-timestamp').forEach(ts => {
          if (!ts.closest('.lk-message-body')) {
            ts.remove();
          }
        });
        addTimestampToMessage(entry);
      });
    };

    // Run after every render
    setTimeout(ensureAllTimestamps, 100);

    // Also run after every mutation
    const observer = new MutationObserver((mutations) => {
    ensureAllTimestamps();
    let newMessages = 0;
    const swamijiMessages: Array<{sender: string; message: string}> = [];
      
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (
            node.nodeType === 1 && // Element node
            (node as Element).classList?.contains('lk-chat-entry')
          ) {
            // Check if this message has already been processed using localStorage
            const messageElement = node as Element;
            const participantNameEl = messageElement.querySelector('.lk-participant-name');
            const messageBodyEl = messageElement.querySelector('.lk-message-body');
            
            const participantName = participantNameEl?.textContent || '';
            const messageText = messageBodyEl?.textContent || '';
            
            // Create a more unique key that includes sender and timestamp
            const timestamp = Date.now();
            const messageKey = `${participantName}_${messageText.substring(0, 50)}_${timestamp}`;
            const processedKey = `chat_processed_${btoa(messageKey).replace(/[^a-zA-Z0-9]/g, '')}`;
            
            if (localStorage.getItem(processedKey)) {
              return;
            }

            newMessages++;
            
            // Mark this message as processed
            localStorage.setItem(processedKey, 'true');
            
            // Add to unread messages if chat is closed
            if (!isOpen) {
              setUnreadMessages(prev => [...prev, {
                sender: participantName,
                message: messageText,
                timestamp: Date.now()
              }]);
            }
            
            // Check if this is a Host/Swamiji message (now using 'host' role)
            const role = participantRoles.get(participantName) || 'seeker';
            if (role === 'host' ||
                participantName.toLowerCase().includes('swamiji') || 
                participantName.toLowerCase().includes('swami') ||
                participantName.toLowerCase().includes('guru')) {
              swamijiMessages.push({
                sender: participantName,
                message: messageText
              });
            }
            
            // Role labels removed - keeping participant names clean
          }
        });
      });

      if (newMessages > 0) {
        setMessageCount(prev => prev + newMessages);
        
        // Save messages to localStorage whenever new messages are detected
        if (sessionId) {
          const allEntries = document.querySelectorAll('.lk-chat-entry');
          const messages: Array<{sender: string, text: string, timestamp: number, isSelf: boolean}> = [];
          
          allEntries.forEach((entry) => {
            const participantNameEl = entry.querySelector('.lk-participant-name');
            const messageBodyEl = entry.querySelector('.lk-message-body');
            const sender = participantNameEl?.textContent?.trim() || 'Unknown';
            const text = messageBodyEl?.textContent?.trim() || '';
            
            if (text) {
              const isSelf = entry.classList.contains('lk-local-participant') || sender === localParticipant?.name;
              messages.push({
                sender,
                text,
                timestamp: Date.now(),
                isSelf
              });
            }
          });
          
          if (messages.length > 0) {
            saveSessionMessages(sessionId, messages);
            setChatMessages(messages);
          }
        }

        // Show detailed notifications when sidebar is hidden (both chat and participants closed)
        if (sidebarHidden && !isInitialLoad) {
          // Get the latest unread messages (last few messages)
          setUnreadMessages(prev => {
            const latestMessages = prev.slice(-3); // Show last 3 messages
            latestMessages.forEach(({ sender, message }) => {
              const lastToastTime = localStorage.getItem('chat_message_toast_time');
              const now = Date.now();
              const timeSinceLastToast = lastToastTime ? now - parseInt(lastToastTime) : Infinity;
              
              if (timeSinceLastToast > 3000) { // 3 second cooldown for individual messages
                toast({
                  title: `💬 ${sender}`,
                  description: message.length > 100 ? `${message.substring(0, 100)}...` : message,
                  action: (
                    <button
                      onClick={handleViewMessages}
                      className="text-xs font-medium px-2 py-1 hover:opacity-80"
                    >
                      View Chat
                    </button>
                  ),
                });
                localStorage.setItem('chat_message_toast_time', now.toString());
              }
            });
            return prev;
          });
        }
        // Fallback to simple notification if sidebar is visible but chat is closed
        else if (!isOpen && !isInitialLoad) {
          const lastToastTime = localStorage.getItem('chat_message_toast_time');
          const now = Date.now();
          const timeSinceLastToast = lastToastTime ? now - parseInt(lastToastTime) : Infinity;
          
          if (timeSinceLastToast > 5000) { // 5 second cooldown
            toast({
              description: `💬 ${newMessages} new message${newMessages > 1 ? 's' : ''} in chat`,
              action: (
                <button
                  onClick={handleViewMessages}
                  className="text-xs font-medium px-2 py-1 hover:opacity-80"
                >
                  View
                </button>
              ),
            });
            localStorage.setItem('chat_message_toast_time', now.toString());
          }
        }
      }
      
      // Send additional notifications for Swamiji messages (only after initial load)
      if (!isInitialLoad) {
        const lastSwamijiToastTime = localStorage.getItem('swamiji_message_toast_time');
        const now = Date.now();
        const timeSinceLastSwamijiToast = lastSwamijiToastTime ? now - parseInt(lastSwamijiToastTime) : Infinity;
        
        if (timeSinceLastSwamijiToast > 5000) { // 5 second cooldown
          swamijiMessages.forEach(({ sender, message }) => {
            // Send notification regardless of chat open/closed state
            toast({
              title: "Message from Host",
              description: `${sender}: ${message.substring(0, 100)}${message.length > 100 ? '...' : ''}`,
              action: (
                <button
                  onClick={handleViewMessages}
                  className="text-xs font-medium px-2 py-1 hover:opacity-80"
                >
                  View Chat
                </button>
              ),
            });
          });
          localStorage.setItem('swamiji_message_toast_time', now.toString());
        }
      }
    });

    const chatContainer = document.querySelector('.lk-chat-messages');
    if (chatContainer) {
      observer.observe(chatContainer, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true
      });

      return () => {
        observer.disconnect();
      };
    }
  }, [isOpen, participantRoles, sidebarHidden]); // Removed toast from dependencies

  // Clear unread messages when chat panel opens
  useEffect(() => {
    if (isOpen) {
      setUnreadMessages([]);
    }
  }, [isOpen]);

  // Notify parent about unread count changes
  useEffect(() => {
    onUnreadCountChange?.(unreadMessages.length);
  }, [unreadMessages.length, onUnreadCountChange]);

  // Clean up old localStorage keys periodically
  useEffect(() => {
    const cleanupLocalStorage = () => {
      const keys = Object.keys(localStorage);
      const chatKeys = keys.filter(key => key.startsWith('chat_processed_'));
      
      // Keep only the last 50 processed message keys
      if (chatKeys.length > 50) {
        const keysToRemove = chatKeys.slice(0, chatKeys.length - 50);
        keysToRemove.forEach(key => localStorage.removeItem(key));
      }
    };
    
    // Clean up every 5 minutes
    const cleanupInterval = setInterval(cleanupLocalStorage, 5 * 60 * 1000);
    return () => clearInterval(cleanupInterval);
  }, []);

  // Watch for style changes and re-apply local styling if needed
  useEffect(() => {
    const styleObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
          const element = mutation.target as Element;
          if (element.classList.contains('lk-chat-entry')) {
            const participantNameEl = element.querySelector('.lk-participant-name');
            const participantName = participantNameEl?.textContent?.trim();
            
            if (participantName === localParticipant?.name?.trim()) {
              // Re-apply local styling if it was changed
              element.classList.add('lk-local-participant');
              element.setAttribute('data-local', 'true');
              
              const messageBody = element.querySelector('.lk-message-body') as HTMLElement;
              if (messageBody) {
                messageBody.style.background = 'hsl(var(--muted))';
                messageBody.style.color = 'hsl(var(--foreground))';
                messageBody.style.border = '2px solid hsl(var(--accent))';
                messageBody.style.borderRadius = '0.75rem 0.75rem 0.25rem 0.75rem';
                messageBody.style.marginLeft = 'auto';
                messageBody.style.marginRight = '0';
              }
            }
          }
        }
      });
    });
    
    const chatContainer = document.querySelector('.lk-chat-messages');
    if (chatContainer) {
      styleObserver.observe(chatContainer, {
        attributes: true,
        subtree: true,
        attributeFilter: ['style', 'class']
      });
    }
    
    return () => styleObserver.disconnect();
  }, [localParticipant?.name]);

  useEffect(() => {
    if (participantRoles.size === 0) return;

    const checkAndAddLabels = () => {
      const chatEntries = document.querySelectorAll('.lk-chat-entry');
      chatEntries.forEach((entry) => {
        const participantNameEl = entry.querySelector('.lk-participant-name');
        const participantName = participantNameEl?.textContent || '';

        if (participantName && !entry.querySelector('.role-label') && !entry.querySelector('.you-prefix')) {
          const isLocal = entry.classList.contains('lk-local-participant');
          addRoleLabelToMessage(entry as Element, participantName, isLocal);
        }
      });
    };

    // Check immediately and then every 2 seconds
    checkAndAddLabels();
    const intervalId = setInterval(checkAndAddLabels, 2000);

    return () => clearInterval(intervalId);
  }, [participantRoles]);

  // Check local participant
  useEffect(() => {
    // Add a mutation observer to fix chat entries
    const debugObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && (node as Element).classList?.contains('lk-chat-entry')) {
            const element = node as Element;
            
            const participantNameEl = element.querySelector('.lk-participant-name');
            const messageBodyEl = element.querySelector('.lk-message-body');
            
            const participantName = participantNameEl?.textContent?.trim();
            const messageText = messageBodyEl?.textContent?.trim();
            
            // For consecutive messages from the same user, LiveKit might not include participant name
            // Check if this is a consecutive message by looking at previous messages
            let actualParticipantName = participantName;
            if (!participantName) {
              // Look for the most recent message with a participant name
              const allEntries = Array.from(document.querySelectorAll('.lk-chat-entry'));
              const currentIndex = allEntries.indexOf(element);
              for (let i = currentIndex - 1; i >= 0; i--) {
                const prevEntry = allEntries[i];
                const prevNameEl = prevEntry.querySelector('.lk-participant-name');
                const prevName = prevNameEl?.textContent?.trim();
                if (prevName) {
                  actualParticipantName = prevName;
                  break;
                }
              }
            }
            
            // More reliable local message detection with timing consideration
            const checkIsLocalMessage = () => {
              // First check if LiveKit already marked it as local
              if (element.classList.contains('lk-local-participant')) {
                return true;
              }
              
              // Check for "You" text (LiveKit's way of indicating local messages)
              if (element.textContent?.includes('You')) {
                return true;
              }
              
              // Check participant name match using actual participant name (handles consecutive messages)
              if (actualParticipantName && localParticipant?.name && 
                  actualParticipantName.trim() === localParticipant.name.trim()) {
                return true;
              }
              
              // Check if this is the most recent message and we're the sender
              // This helps with timing issues where the class hasn't been added yet
              const allMessages = Array.from(document.querySelectorAll('.lk-chat-entry'));
              const isLastMessage = allMessages[allMessages.length - 1] === element;
              const isSecondToLast = allMessages.length >= 2 && allMessages[allMessages.length - 2] === element;
              
              if ((isLastMessage || isSecondToLast) && localParticipant?.name) {
                // For very recent messages, if the name matches, assume it's local
                return actualParticipantName?.trim() === localParticipant.name.trim();
              }
              
              return false;
            };
            
            const isLocalMessage = checkIsLocalMessage();
            
            // Apply styling with a small delay to ensure LiveKit has finished processing
            const applyStyling = () => {
              // Re-check local status at styling time with improved logic
              const currentIsLocal = element.classList.contains('lk-local-participant') || 
                                    element.textContent?.includes('You') ||
                                    (actualParticipantName && localParticipant?.name && 
                                     actualParticipantName.trim() === localParticipant.name.trim()) ||
                                    (() => {
                                      // Additional check for recent messages
                                      const allMessages = Array.from(document.querySelectorAll('.lk-chat-entry'));
                                      const messageIndex = allMessages.indexOf(element);
                                      const isRecent = messageIndex >= allMessages.length - 3; // Last 3 messages
                                      return isRecent && actualParticipantName?.trim() === localParticipant?.name?.trim();
                                    })();
              
              if (currentIsLocal) {
                element.classList.add('lk-local-participant');
                element.setAttribute('data-local', 'true');

                // Apply local message styles with high priority
                const messageBody = element.querySelector('.lk-message-body') as HTMLElement;
                if (messageBody) {
                  messageBody.style.setProperty('background', 'hsl(var(--muted))', 'important');
                  messageBody.style.setProperty('color', 'hsl(var(--foreground))', 'important');
                  messageBody.style.setProperty('border', '2px solid hsl(var(--accent))', 'important');
                  messageBody.style.setProperty('border-radius', '0.75rem 0.75rem 0.25rem 0.75rem', 'important');
                  messageBody.style.setProperty('margin-left', 'auto', 'important');
                  messageBody.style.setProperty('margin-right', '0', 'important');
                }
              } else {
                element.classList.remove('lk-local-participant');
                element.removeAttribute('data-local');

                // Apply remote message styles
                const messageBody = element.querySelector('.lk-message-body') as HTMLElement;
                if (messageBody) {
                  messageBody.style.setProperty('background', 'hsl(var(--primary))', 'important');
                  messageBody.style.setProperty('color', 'hsl(var(--primary-foreground))', 'important');
                  messageBody.style.setProperty('border', '2px solid hsl(var(--primary))', 'important');
                  messageBody.style.setProperty('border-radius', '0.75rem', 'important');
                  messageBody.style.setProperty('margin-left', '', 'important');
                  messageBody.style.setProperty('margin-right', '', 'important');
                }
              }

              // Add timestamp to all messages
              addTimestampToMessage(element);
            };
            
            // Apply styling immediately and again after a short delay
            applyStyling();
            setTimeout(applyStyling, 100);
          }
        });
      });
    });

    const chatContainer = document.querySelector('.lk-chat-messages');
    if (chatContainer) {
      debugObserver.observe(chatContainer, {
        childList: true,
        subtree: true,
      });

      return () => debugObserver.disconnect();
    }
  }, []); // Remove dependencies to make observer more stable

  // Periodic check to ensure local messages are properly styled
  useEffect(() => {
    const ensureLocalStyling = () => {
      if (!localParticipant?.name) return;
      
      const allMessages = document.querySelectorAll('.lk-chat-entry');
      
      allMessages.forEach((entry, index) => {
        const element = entry as Element;
        const participantNameEl = element.querySelector('.lk-participant-name');
        const participantName = participantNameEl?.textContent?.trim();
        
        // For consecutive messages, get the actual participant name
        let actualParticipantName = participantName;
        if (!participantName) {
          const allEntries = Array.from(document.querySelectorAll('.lk-chat-entry'));
          const currentIndex = allEntries.indexOf(element);
          for (let i = currentIndex - 1; i >= 0; i--) {
            const prevEntry = allEntries[i];
            const prevNameEl = prevEntry.querySelector('.lk-participant-name');
            const prevName = prevNameEl?.textContent?.trim();
            if (prevName) {
              actualParticipantName = prevName;
              break;
            }
          }
        }
        
        // If this message matches our name, ensure it's styled as local
        if (actualParticipantName === localParticipant.name.trim()) {
          // Force local styling regardless of LiveKit's class
          element.classList.add('lk-local-participant');
          element.setAttribute('data-local', 'true');
          if (element instanceof HTMLElement) {
            element.style.justifyContent = 'flex-end';
            element.style.alignItems = 'flex-end';
          }
          
          const messageBody = element.querySelector('.lk-message-body') as HTMLElement;
          if (messageBody) {
            messageBody.style.setProperty('background', 'hsl(var(--muted))', 'important');
            messageBody.style.setProperty('color', 'hsl(var(--foreground))', 'important');
            messageBody.style.setProperty('border', '2px solid hsl(var(--accent))', 'important');
            messageBody.style.setProperty('border-radius', '0.75rem 0.75rem 0.25rem 0.75rem', 'important');
            messageBody.style.setProperty('margin-left', 'auto', 'important');
            messageBody.style.setProperty('margin-right', '0', 'important');
          }
          
          // Ensure timestamp exists and is styled for local messages
          if (!element.querySelector('.message-timestamp')) {
            addTimestampToMessage(element);
          }
          
          // Style timestamp for local messages
          const timestamp = element.querySelector('.message-timestamp') as HTMLElement;
          if (timestamp) {
            timestamp.style.textAlign = 'right';
          }
        }
      });
    };
    
    // Run immediately and then every 1 second (reduced frequency)
    ensureLocalStyling();
    const intervalId = setInterval(ensureLocalStyling, 1000);
    
    return () => clearInterval(intervalId);
  }, [localParticipant?.name]);

  return (
    <div className="lk-chat-panel-wrapper">
      <div className="lk-chat-panel-header">
        <h3 className="text-sm font-semibold">
          Messages {messageCount > 0 && !isOpen && `(${messageCount})`}
        </h3>
        {onClose && (
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="h-8 w-8 p-0 ml-auto"
            title="Close chat panel"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="lk-chat-panel-content">
        <Chat />
      </div>
    </div>
  );
});

ChatPanel.displayName = 'ChatPanel';
