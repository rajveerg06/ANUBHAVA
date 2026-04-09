# Video Session Feature Tests
# Captures LiveKit video conferencing functionality

Feature: Video Sessions
  Background:
    Given the application is running
    And LiveKit server is available
    And I am authenticated

  # Session Entry
  Scenario: User can join a session via room ID
    Given a session exists with room ID "room-123"
    And I have permission to join the session
    When I navigate to the session with room ID "room-123"
    Then I should be routed to the Session page
    And my session initialization should begin

  Scenario: User receives error when joining non-existent session
    Given I attempt to join a session with invalid room ID
    When I navigate to the session
    Then I should see an error message
    And the message should say "Invalid Session"
    And I should be redirected to the home page

  Scenario: Unauthenticated user cannot join a session
    Given I am not authenticated
    When I attempt to join a session
    Then I should be redirected to the authentication page
    And the session should not load

  # Session Initialization
  Scenario: Session fetches room data from LiveKit
    Given I'm joining a valid session
    When the session initializes
    Then the system should request a LiveKit token
    And the LiveKit room connection should be established
    And the video should start loading

  Scenario: Session loads private session details
    Given the room ID corresponds to a private session
    When the session initializes
    Then the system should query the private_sessions table
    And session details should be retrieved
    And the session should display with "session_type: private"

  Scenario: Session loads event details for group sessions
    Given the room ID corresponds to a group event
    When the session initializes
    Then the system should query the events table
    And event details should be retrieved
    And the session should display with "session_type: public"

  # Session Component Display
  Scenario: Session page displays LiveKit room component
    Given I have successfully joined a session
    Then the LiveKitRoomComponent should render
    And video controls should be visible
    And participant list should be available

  Scenario: Session page displays session details
    Given I have successfully joined a session
    Then the SessionDetails component should render
    And it should display:
      | Detail |
      | Session title/name |
      | Start time |
      | End time |
      | Facilitator name |
      | Participant count |

  # User Roles in Session
  Scenario: Swamiji is identified as host/presenter
    Given I'm a swamiji user joining a session I'm teaching
    When the session initializes
    Then my role should be set to "swami"
    And I should have host controls
    And I should be able to manage participants

  Scenario: Devotee is identified as participant/attendee
    Given I'm a devotee user joining a session
    When the session initializes
    Then my role should be set to "devotee"
    And I should have standard participant controls
    And I should not have host controls

  # Session End Time Tracking
  Scenario: Session tracks end time for duration
    Given I join a session
    When the session loads
    Then the sessionEndTime should be set
    And I should see time remaining
    And the duration should match the session definition

  Scenario: User is warned when session is about to end
    Given a session is ending in less than 5 minutes
    When the time tracking updates
    Then I should receive a warning notification
    And the message should say "Session ending soon"

  # Session Token Management
  Scenario: LiveKit token is generated before joining room
    Given I'm initializing a session
    When the token generation occurs
    Then a valid LiveKit token should be created
    And the token should contain room ID
    And the token should contain participant name
    And the token should have appropriate permissions

  Scenario: Server URL is retrieved for LiveKit connection
    Given I'm initializing a session
    When the connection setup occurs
    Then the LiveKit server URL should be set
    And the URL should be valid
    And the connection should use the correct server

  # Error Handling
  Scenario: User gets clear error if session initialization fails
    Given I attempt to join a session
    And the initialization encounters an error
    When the error occurs
    Then an error message should display
    And the specific error should be described
    And I should be offered option to return home

  Scenario: User cannot join session without permission
    Given a private session exists
    And I'm not an invited participant
    When I attempt to join the session
    Then I should receive access denied error
    And I should not be able to enter the session

  # Session Types
  Scenario: Private sessions display private session data
    Given I'm joining a private 1-on-1 session
    When the session loads
    Then it should load from the private_sessions table
    And it should show session_type as "private"
    And it should display both participants

  Scenario: Group events display event data
    Given I'm joining a group event/workshop
    When the session loads
    Then it should load from the events table
    And it should show session_type as "public"
    And it should display all participants

  # Session Information Display
  Scenario: SessionDetails component shows all available information
    Given I'm in a loaded session
    Then the SessionDetails should display:
      | Information |
      | Clear title or name |
      | Accurate start datetime |
      | Accurate end datetime |
      | Facilitator/host name |
      | Number of participants |
      | Session privacy status |

  # No Room ID Provided
  Scenario: User gets error if no room ID in URL
    Given I navigate to the session page without a room ID
    When the session page loads
    Then an error should occur
    And I should see "No room ID provided" message
    And I should be redirected to home page

  # Session Availability
  Scenario: User cannot join session that no longer exists
    Given a session existed but was deleted
    When I attempt to join the session
    Then the query should return no results
    And I should see "Session not found" error
    And I should be redirected home

  # Loading States During Session Init
  Scenario: Loading indicator shows during initialization
    Given I'm joining a session
    When the session is initializing
    Then isLoading should be true
    And loading spinner should display
    And form elements should be disabled

  Scenario: Loading completes after successful initialization
    Given I'm joining a session
    When initialization completes
    Then isLoading should be false
    And the video component should render
    And I should be able to interact with controls

  # Cross-Table Session Lookup
  Scenario: System correctly identifies session type
    Given a room ID could belong to multiple session types
    When the system looks up the session
    Then it should check private_sessions first
    And then check events table
    And it should return the correct session data
    And the session_type should be accurate
