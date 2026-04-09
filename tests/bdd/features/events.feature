# Events Management Feature Tests
# Captures event creation, management, and participation

Feature: Events Management
  Background:
    Given the application is running
    And I am authenticated

  # Event Calendar Display
  Scenario: Event Calendar displays upcoming events
    Given I am viewing the Event Calendar
    When events exist for upcoming dates
    Then the calendar should show:
      | Element |
      | Event dates highlighted |
      | Event count per day |
      | Event titles in month view |

  Scenario: Calendar navigates between months
    Given the Event Calendar is displayed
    When I click the next/previous month buttons
    Then the calendar should change months
    And events for new month should display
    And all events should update accordingly

  Scenario: Event Calendar shows event details on selection
    Given an event exists on the calendar
    When I click on an event date
    Then event details should display:
      | Information |
      | Event title |
      | Date and time |
      | Location/room |
      | Facilitator name |
      | Attendee count |
      | Description |

  # Event Creation (Admin/Facilitator)
  Scenario: Organization admin can create event
    Given I am an organization admin
    When I navigate to event creation
    And I fill in event details:
      | Field | Value |
      | Title | Spiritual Workshop |
      | Description | Learn meditation techniques |
      | Start Date/Time | 2025-02-15 10:00 |
      | End Date/Time | 2025-02-15 12:00 |
      | Max Attendees | 30 |
      | Privacy | Public |
    And I click "Create Event"
    Then the event should be created
    And it should appear on calendar
    And confirmation message should show

  Scenario: Event requires mandatory fields
    Given I am creating an event
    When I leave required fields empty
    And I attempt to save
    Then an error should appear
    And the message should indicate required fields
    And the event should not be created

  Scenario: Event can be created as private
    Given I am creating an event
    When I select Privacy = "Private"
    And I create the event
    Then only organization members can see it
    And it should be marked as private
    And only authorized users can join

  Scenario: Event can be created as public
    Given I am creating an event
    When I select Privacy = "Public"
    And I create the event
    Then all users can see and register
    And it should appear in public listings
    And anyone can join

  # Event Registration
  Scenario: User can register for public event
    Given I am viewing an event
    When the event is public
    And I click "Register" or "Join"
    Then I should be added to attendee list
    And my status should show "Registered"
    And I should receive confirmation

  Scenario: User receives confirmation for registration
    Given I register for an event
    When registration succeeds
    Then a confirmation message should appear
    And I should see "Successfully registered"
    And a calendar reminder should be offered

  Scenario: User cannot register twice for same event
    Given I am already registered for an event
    When I attempt to register again
    Then I should see "Already registered" message
    And no duplicate registration should occur

  Scenario: User can cancel registration
    Given I am registered for an event
    When I click "Cancel Registration"
    Then I should be removed from attendee list
    And confirmation should appear
    And I can re-register if I change mind

  # Event Attendance
  Scenario: Attendee can join event at scheduled time
    Given the event start time has arrived
    When I navigate to the event
    Then a "Join" button should be available
    And I should be able to enter the session
    And LiveKit room should open

  Scenario: Event shows attendee list
    Given I am in an event session
    Then I should see list of attendees
    And each attendee's name should display
    And participant count should show

  Scenario: Event shows facilitator/host
    Given I am in an event session
    Then the facilitator should be clearly identified
    And their name and role should display
    And they should have host controls

  # Event Editing (Admin/Creator)
  Scenario: Event creator can edit event details
    Given I created an event
    When I click "Edit"
    Then I should be able to modify:
      | Field |
      | Event title |
      | Description |
      | End time |
      | Max attendees |
    And I should be able to save changes

  Scenario: Event changes don't affect existing registrations
    Given I modify an event
    And users are already registered
    When I save changes
    Then registered users should remain registered
    And they should be notified of changes
    And the change should take effect

  # Event Cancellation
  Scenario: Event creator can cancel event
    Given I created an event
    When I click "Cancel Event"
    And I confirm cancellation
    Then the event should be marked cancelled
    And all attendees should be notified
    And registrations should be cleared
    And event should not appear in calendar

  Scenario: Cancelled event sends notification to attendees
    Given I cancel an event with registered attendees
    When cancellation is confirmed
    Then each attendee should receive notification
    And the message should explain cancellation
    And they should be offered alternative events

  # Event Reminders
  Scenario: User receives reminder before event
    Given I am registered for an event
    When the event is 1 hour away
    Then I should receive a notification
    And the message should say "Event starting in 1 hour"
    And a "Join" button should be included

  Scenario: Event reminder can be dismissed
    Given I receive an event reminder
    When I dismiss the notification
    Then it should close
    And I can still join event manually
    And no duplicate reminders should appear

  # Event Listing
  Scenario: User can see their registered events
    Given I navigate to "My Events" or similar
    When my page loads
    Then I should see:
      | Event Information |
      | Events I've registered for |
      | Upcoming events first |
      | Event dates and times |
      | Event titles |

  Scenario: User can filter events
    Given I am viewing events
    When I apply filters:
      | Filter Type |
      | By date range |
      | By facilitator |
      | By topic/category |
    Then events should filter accordingly
    And count should update

  Scenario: User can search for events
    Given I am viewing events
    When I search for keyword
    Then matching events should display
    And search should check title and description
    And results should update as I type

  # Event Statistics
  Scenario: Event shows attendance statistics
    Given an event has concluded
    When I view event details
    Then I should see:
      | Statistic |
      | Registered count |
      | Attended count |
      | Attendance rate |
      | Duration of event |

  # Event Notifications
  Scenario: Event creator receives registration notification
    Given I created an event
    When a user registers
    Then I should receive notification
    And message should say "[Name] registered for [Event]"

  Scenario: Attendees notified of event updates
    Given I am registered for event
    When event details are updated
    Then I should receive notification
    And it should describe the changes

  # Integration with Dashboard
  Scenario: Dashboard shows upcoming events
    Given I am viewing dashboard
    When I check events section
    Then I should see upcoming events
    And count of registered events
    And quick access to calendar

  Scenario: Dashboard shows featured events
    Given I am on dashboard
    When featured/public events exist
    Then I should see them highlighted
    And I should be able to register directly
    And they should appear on featured list

  # Event Permissions
  Scenario: Only event creator can modify event
    Given I did not create an event
    When I view event details
    Then "Edit" button should not appear
    And I should not be able to modify it

  Scenario: Organization admin can override event settings
    Given I am organization admin
    And an event exists
    When I access event management
    Then I should be able to edit any event
    And I should be able to cancel any event
    And I have full control

  # Event Capacity Management
  Scenario: Event shows capacity status
    Given an event has max attendees set
    When I view the event
    Then I should see:
      | Information |
      | Capacity limit |
      | Current registrations |
      | Spots available |

  Scenario: Event blocks registration when full
    Given an event is at max capacity
    When I attempt to register
    Then I should see "Event is full" message
    And registration should not complete
    And waitlist option may be offered

  # Event Types
  Scenario: Different event types display correctly
    Given events of different types exist (workshop, session, class)
    When I view the calendar
    Then each type should display appropriately
    And type should be indicated visually
    And descriptions should mention type
