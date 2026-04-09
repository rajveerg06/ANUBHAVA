# Hand Raise System Feature Tests
# Captures hand raise functionality for video sessions

Feature: Hand Raise System
  Background:
    Given the application is running
    And a video session is active
    And participants are connected

  # Raising Hand
  Scenario: Participant can raise their hand during session
    Given I am in an active video session
    When I click the "Raise Hand" button in control bar
    Then my hand should be marked as raised
    And I should see a hand icon or indicator
    And my position in the queue should display

  Scenario: Hand raise appears in real-time to all participants
    Given I raise my hand
    When other participants view the session
    Then they should immediately see my hand raise
    And the raised hands list should update
    And my position number should display

  Scenario: Participant receives queue position number
    Given 2 other participants have raised hands before me
    When I raise my hand
    Then I should see "#3" indicator
    And it should reflect my position in queue
    And all participants should see the same number

  Scenario: Raised hands appear in RaisedHandsIndicator component
    Given one or more participants have raised hands
    When I view the session controls
    Then the RaisedHandsIndicator should display
    And it should show all raised hands in order
    And each should have a position number

  # Lowering Hand
  Scenario: Participant can lower their own raised hand
    Given I have my hand raised
    When I click the "Raise Hand" button again
    Then my hand should be lowered
    And I should no longer see my hand indicator
    And my position should be removed from queue
    And other participants should see this update

  Scenario: Host can lower any participant's hand
    Given I am the host/facilitator
    And participants have raised hands
    When I click on a participant's hand in the raised hands list
    Then their hand should be lowered
    And they should no longer see their indicator
    And the queue should update for all

  # Hand Raise Queue Management
  Scenario: Queue renumbers after someone lowers hand
    Given participant #1, #2, #3 have raised hands
    When participant #2 lowers their hand
    Then participant #3 should renumber to #2
    And all participants should see updated numbers

  Scenario: New participant gets next available number
    Given participants #1 and #2 have raised hands
    When participant #3 raises their hand
    Then they should get position #3
    And the numbering should be sequential

  Scenario: Queue handles many participants
    Given 20 participants raise their hands
    When viewing the raised hands list
    Then all should be visible (scrollable if needed)
    And all numbers should be displayed correctly
    And ordering should be maintained

  # Toast Notifications
  Scenario: Host receives notification when participant raises hand
    Given I am the host
    And I am in an active session
    When a participant raises their hand
    Then I should receive a toast notification
    And the message should say "[Name] raised their hand (#X)"
    And the notification should auto-dismiss

  Scenario: Participants receive confirmation when they raise hand
    Given I raise my hand
    Then I should see a toast notification
    And the message should say "Your hand has been raised"
    Or it should show my queue position

  Scenario: Host receives notification when participant lowers hand
    Given I am the host
    And a participant has raised their hand
    When they lower their hand
    Then I should receive a notification
    And the message should say "[Name] lowered their hand"

  # Hand Raise Context State
  Scenario: Hand raise state is managed in HandRaiseContext
    Given HandRaiseContext is used for state management
    When participants interact with hand raise
    Then the context should maintain:
      | State |
      | Raised hands list |
      | Current user hand status |
      | Queue positions |

  Scenario: Hand raise state persists when switching panels
    Given I have my hand raised
    When I switch from video to chat panel
    Then my hand status should remain raised
    And my position in queue should stay same
    And switching back should show consistent state

  Scenario: Hand raise state clears when leaving session
    Given I have my hand raised
    When I leave the session
    Then my hand should be removed from queue
    And other participants should see it removed
    And the state should reset

  # Accessibility Features
  Scenario: Hand raise button is keyboard accessible
    Given the hand raise button exists
    When I use keyboard navigation
    Then I should be able to reach the button
    And I should be able to activate it with Enter/Space
    And it should indicate focus state visually

  Scenario: Hand raise indicators are screen reader friendly
    Given the raised hands list displays
    Then screen readers should announce:
      | Information |
      | Participant name |
      | Hand position |
      | Total participants with raised hands |

  # Integration with Participants Panel
  Scenario: Raised hand status visible in Participants Panel
    Given the Participants Panel is open
    When viewing participant list
    Then I should see indicator for raised hands
    And it should show position number
    And I should be able to lower hand from panel (if host)

  Scenario: ParticipantsPanel lists raised hands prominently
    Given I have the Participants Panel open
    When some participants have raised hands
    Then raised hand participants should display first or highlighted
    And their position should be clearly visible

  # Hand Raise Button Styling
  Scenario: Raise Hand button changes appearance when raised
    Given I raise my hand
    Then the button should change color/style
    And it should indicate "hand is raised" state
    And the icon should change or highlight

  Scenario: Raised hand has visual feedback
    Given I raise my hand
    Then I should see:
      | Visual Feedback |
      | Button color change (e.g., red/highlighted) |
      | Icon change to "hand lowering" |
      | Position number display |
      | Toast notification |

  # Real-time Updates
  Scenario: Hand raise updates propagate in real-time
    Given LiveKit subscriptions are active
    When a participant raises their hand
    Then within 1 second, all participants should see the update
    And the queue should reflect the change
    And no manual refresh needed

  Scenario: System handles simultaneous hand raises
    Given multiple participants raise hands simultaneously
    When the system processes the raises
    Then all should get queue positions
    And order should be based on timestamp
    And no duplicates should occur

  # Error Handling
  Scenario: System handles hand raise errors gracefully
    Given a hand raise operation fails
    When the error occurs
    Then the UI should reflect current state
    And user should see error message
    And they should be able to retry

  Scenario: System recovers from network disruption
    Given I have my hand raised
    And network connection is lost briefly
    When connection restores
    Then my hand raise status should persist
    And queue should be consistent

  # Host Controls
  Scenario: Host can see all raised hands
    Given I am the host
    And multiple participants have raised hands
    When I view the control area
    Then I should see complete list of all raised hands
    And I should see each position number
    And I should be able to manage each

  Scenario: Host can prioritize or reorder queue
    Given I am the host
    And I can manage the queue
    When I interact with raised hands
    Then I should be able to acknowledge or lower hands
    And I should be able to speak with specific person
    And the experience should be smooth

  # Non-Host Participants
  Scenario: Regular participant cannot lower others' hands
    Given I am a participant (not host)
    When I view the raised hands list
    Then I should not have option to lower other hands
    And I can only lower my own hand
    And no "remove" buttons should appear for others

  Scenario: Regular participant sees read-only queue
    Given I am a participant
    When I view the raised hands indicator
    Then it should display read-only information
    And I should see my position
    And I should see count of raised hands
