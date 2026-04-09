# Chat System Feature Tests
# Captures real-time chat functionality during video sessions

Feature: Chat System
  Background:
    Given the application is running
    And a video session is active
    And I am a participant in the session

  # Chat Panel Display
  Scenario: Chat panel is available during video session
    Given I am in an active session
    When I look for the chat control
    Then the Chat Panel toggle button should be visible
    And I should be able to click to open chat

  Scenario: Chat panel displays all session messages
    Given the Chat Panel is open
    When viewing the message history
    Then all messages should be visible
    And messages should display:
      | Field |
      | Sender name |
      | Message text |
      | Timestamp |
      | User avatar or initials |

  Scenario: Chat panel shows full message history
    Given multiple messages exist from session start
    When I open the chat panel
    Then I should see all previous messages
    And the history should be complete
    And messages should be in chronological order

  # Message Display
  Scenario: Message shows sender information
    Given a message is sent in chat
    When I view the message
    Then I should see:
      | Information |
      | Sender's full name |
      | Message timestamp |
      | User avatar |

  Scenario: Messages display in chronological order
    Given multiple messages exist
    When viewing the chat
    Then earliest message should appear first
    And messages should be ordered by time
    And newest message should appear last

  Scenario: Timestamps display correctly
    Given messages are sent
    When I view them
    Then each should display a timestamp
    And timestamps should be readable (HH:MM or similar)
    And format should be consistent

  # Message Sending
  Scenario: User can type and send message
    Given the Chat Panel is open
    When I type in the message input field
    And I press Enter or click Send
    Then the message should be sent
    And it should appear in chat immediately
    And the input field should clear

  Scenario: User can send message with special characters
    Given the Chat Panel is open
    When I type message with emoji, symbols, etc.
    And I send the message
    Then the message should preserve formatting
    And special characters should display correctly

  Scenario: Message input prevents sending empty messages
    Given the Chat Panel is open
    When I click Send without typing anything
    Then no message should be sent
    And the input should remain focused
    And no error should appear (or silent validation)

  Scenario: Long messages wrap correctly
    Given I type a very long message
    When I send it
    Then the message should display wrapped
    And text should remain readable
    And the chat panel should scroll as needed

  # Auto-Scroll Behavior
  Scenario: Chat auto-scrolls to latest message
    Given multiple messages exist in chat
    When a new message is sent
    Then the chat should automatically scroll down
    And the latest message should be visible
    And scrolling should be smooth

  Scenario: Chat scrolls to latest when panel opens
    Given new messages were sent while panel was closed
    When I open the Chat Panel
    Then it should automatically scroll to the latest message
    And I should immediately see recent messages

  Scenario: Manual scroll up shows message history
    Given I scroll up in the chat
    Then earlier messages should appear
    And I can view full conversation history
    And auto-scroll should pause while manually scrolling

  # Chat Notifications
  Scenario: User receives notification for new message
    Given the Chat Panel is closed
    When another participant sends a message
    Then a toast notification should appear
    And it should say "New message from [Name]"
    And it should show first 50 characters of message

  Scenario: Notification includes View button
    Given a new message notification appears
    Then the notification should have:
      | Element |
      | Message preview |
      | Sender name |
      | "View" button |
      | Auto-dismiss timer |

  Scenario: User can click View to open chat
    Given a new message notification is showing
    When I click the "View" button
    Then the Chat Panel should open
    And the chat should scroll to latest message
    And notification should dismiss

  Scenario: Notification auto-dismisses after 5 seconds
    Given a new message notification appears
    When 5 seconds pass without interaction
    Then the notification should automatically disappear
    And the chat history is still preserved
    And user can manually open chat later

  # Chat State During Session
  Scenario: Chat history persists during panel switching
    Given messages exist in chat
    When I switch to Participants Panel
    And I switch back to Chat Panel
    Then all messages should still be visible
    And the history should be complete
    And scroll position should be maintained

  Scenario: Chat remains available when toggling video controls
    Given Chat Panel is open
    When I toggle other controls or panels
    Then chat should remain accessible
    And messages should not be lost
    And I should be able to continue messaging

  Scenario: Chat persists until session ends
    Given I send messages in chat
    When I access chat again during same session
    Then all previous messages should be visible
    And the conversation should be continuous

  # User Experience
  Scenario: Chat input field maintains focus
    Given I am typing in chat
    When I finish typing and send
    Then the input field should regain focus
    And I should be able to immediately type next message

  Scenario: Chat shows participant count
    Given Chat Panel is open
    Then I should see indication of:
      | Information |
      | Number of participants |
      | Who is currently viewing chat |

  Scenario: Chat panel can be minimized or closed
    Given Chat Panel is open
    When I click the close button
    Then the panel should close or minimize
    And I should be able to reopen it
    And messages should still be saved

  # Notification Management
  Scenario: Notifications still show when chat is open
    Given Chat Panel is open
    When another participant sends a message
    Then I should see the notification
    And the message should appear in chat
    And no duplicate displays should occur

  Scenario: Multiple notifications queue properly
    Given several messages arrive in quick succession
    When Chat Panel is closed
    Then each should generate a notification
    Or latest notification should show count
    And clicking View should show all messages

  # Performance
  Scenario: Chat handles large number of messages efficiently
    Given 200+ messages exist in chat history
    When I view the chat
    Then it should load without lag
    And scrolling should be smooth
    And recent messages should load quickly

  Scenario: Messages load without blocking video
    Given messages are being sent
    When viewing video stream
    Then video should continue uninterrupted
    And messages should not cause lag
    And both should work smoothly together

  # Accessibility
  Scenario: Chat is keyboard navigable
    Given Chat Panel is open
    When using Tab key navigation
    Then I should be able to:
      | Action |
      | Tab to message input |
      | Tab to send button |
      | Read messages with screen reader |

  Scenario: Chat messages are screen reader accessible
    Given Chat Panel is open
    When using a screen reader
    Then it should read:
      | Information |
      | Sender name |
      | Message text |
      | Timestamp |

  # Error Handling
  Scenario: System handles message send failure
    Given I attempt to send a message
    And the send operation fails
    When the error occurs
    Then the message should remain in input field
    And an error message should appear
    And I should be able to retry

  Scenario: System recovers from network issues
    Given I'm in chat during network disruption
    When connection restores
    Then pending messages should retry sending
    And message history should be current
    And I should be able to continue chatting

  # Message Notifications Integration
  Scenario: Toast notification auto-scrolls to message
    Given a notification appears for new message
    When I click the "View" button
    Then:
      | Action |
      | Chat Panel opens |
      | Automatic scroll to latest message |
      | Message becomes visible |
      | Notification dismisses |

  # Real-time Updates
  Scenario: Messages update in real-time for all participants
    Given participant A sends a message
    When participant B has Chat Panel open
    Then the message should appear immediately
    And no manual refresh needed
    And timestamp should show current time
