# Dashboard Feature Tests
# Captures all dashboard behaviors for different user roles

Feature: User Dashboards
  Background:
    Given the application is running
    And the user is authenticated

  # Devotee Dashboard
  Feature: Devotee Dashboard
    Background:
      Given I am a devotee user
      And I am on the dashboard page

    Scenario: Devotee Dashboard displays welcome section
      Then I should see the "Devotee Dashboard" title
      And I should see a welcome card
      And the welcome card should contain spiritual greeting text

    Scenario: Devotee Dashboard displays navigation options
      Then I should see navigation buttons for:
        | Button |
        | Live Session |
        | Spiritual Guidance |
        | Community Hub |
        | Organizations |
      And each button should be clickable

    Scenario: Devotee can navigate to Live Session view
      When I click the "Live Session" button
      Then the view should change to "Live Session"
      And a back button should appear
      And I should see EventCalendar or featured live sessions

    Scenario: Devotee can navigate to Spiritual Guidance view
      When I click the "Spiritual Guidance" button
      Then the view should change to "Spiritual Guidance"
      And the SpiritualGuidanceChat component should display
      And I should be able to chat with AI assistant

    Scenario: Devotee can navigate to Community Hub view
      When I click the "Community Hub" button
      Then the view should change to "Community Hub"
      And the CommunityHub component should display

    Scenario: Devotee can navigate to Organizations view
      When I click the "Organizations" button
      Then the view should change to "Organizations"
      And I should see OrganizationsManagement component
      And I should see list of organizations I'm part of

    Scenario: Devotee can go back from sub-views
      Given I am viewing a sub-view in the dashboard
      When I click the "Back to Dashboard" button
      Then I should return to the main dashboard view
      And all navigation buttons should be visible again

    Scenario: Devotee Dashboard shows statistics
      Then I should see statistics cards for:
        | Statistic |
        | Active Sessions |
        | Registered Events |
      And the statistics should display current values
      And the values should update in real-time

    Scenario: Devotee cannot see Swamiji-only views
      Then I should not see "Session Requests" option
      And I should not see "Questions" option
      And I should not see "Schedule Session" option

  # Swami Dashboard
  Feature: Swami Dashboard
    Background:
      Given I am a swamiji user
      And I am on the dashboard page

    Scenario: Swami Dashboard displays welcome section
      Then I should see the "Swamiji Dashboard" title
      And I should see a welcome card addressed to Swamiji

    Scenario: Swami Dashboard displays swami-specific options
      Then I should see navigation buttons for:
        | Button |
        | Schedule Session |
        | My Sessions |
        | AI Assistant |
        | Session Requests |
        | Questions |
      And each button should be clickable

    Scenario: Swami can schedule a session
      When I click the "Schedule Session" button
      Then the view should change to "Schedule Session"
      And the SessionScheduler component should display
      And I should see a form to create new sessions

    Scenario: Swami can view their sessions
      When I click the "My Sessions" button
      Then the view should change to "My Sessions"
      And the SessionList component should display
      And I should see sessions I've created or will teach

    Scenario: Swami can access AI Assistant
      When I click the "AI Assistant" button
      Then the view should change to "AI Assistant"
      And the ScriptureAssistant component should display

    Scenario: Swami can view session requests
      When I click the "Session Requests" button
      Then the view should change to "Session Requests"
      And the SessionRequestsList component should display
      And I should see requests from devotees

    Scenario: Swami can view questions
      When I click the "Questions" button
      Then the view should change to "Questions"
      And the QuestionsList component should display
      And I should see questions from community

    Scenario: Swami gets notified when devotee raises hand
      Given I am in a live session
      And a devotee raises their hand
      When the hand raise event occurs
      Then I should receive a notification
      And the notification should say "[Name] raised their hand"

    Scenario: Swami Dashboard shows session statistics
      Then I should see statistics cards for:
        | Statistic |
        | Upcoming Sessions |
        | Total Sessions |
        | Participants Today |

  # Organization Admin Dashboard
  Feature: Organization Admin Dashboard
    Background:
      Given I am an organization admin user
      And I am on the dashboard page

    Scenario: Organization Admin Dashboard displays organization info
      Then I should see the organization name
      And I should see organization statistics
      And I should see member count

    Scenario: Organization Admin can manage events
      When I click the "Events" button
      Then I should see event management interface
      And I should be able to view all organization events
      And I should be able to create new events

    Scenario: Organization Admin can manage members
      When I click the "Members" button
      Then the MemberManagement component should display
      And I should see list of organization members
      And I should be able to manage member roles

    Scenario: Organization Admin can view analytics
      When I click the "Analytics" button
      Then the OrganizationAnalytics component should display
      And I should see participation metrics
      And I should see engagement statistics

    Scenario: Organization Admin can update settings
      When I click the "Settings" button
      Then the PlatformSettings component should display
      And I should be able to configure organization settings

    Scenario: Organization Admin can view organization profile
      When I click the organization name or profile icon
      Then the OrganizationProfile component should display
      And I should see organization details

  # Facilitator Dashboard
  Feature: Facilitator Dashboard
    Background:
      Given I am a facilitator user
      And I am on the dashboard page

    Scenario: Facilitator Dashboard displays platform statistics
      Then I should see total user count
      And I should see total sessions count
      And I should see total events count
      And I should see total organizations count

    Scenario: Facilitator can view and manage users
      When I click the "Users" button
      Then I should see list of all platform users
      And I should be able to search users
      And I should be able to view user details
      And I should be able to modify user information

    Scenario: Facilitator can view and manage sessions
      When I click the "Sessions" button
      Then I should see list of all sessions
      And I should be able to filter sessions
      And I should be able to view session details

    Scenario: Facilitator can view and manage events
      When I click the "Events" button
      Then I should see list of all events
      And I should be able to filter events
      And I should be able to modify event information

    Scenario: Facilitator can view platform analytics
      When I click the "Analytics" button
      Then I should see detailed platform statistics
      And I should see usage trends
      And I should see user engagement metrics

    Scenario: Facilitator can manage organizations
      When I click the "Organizations" button
      Then I should see list of all organizations
      And I should be able to add new organizations
      And I should be able to modify organizations

  # Navigation and State Management
  Feature: Dashboard Navigation and State
    Background:
      Given I am on the dashboard page

    Scenario: Back button works correctly from sub-views
      Given I am viewing a sub-view
      When I click the "Back" button
      Then I should return to the main dashboard
      And the view state should be reset

    Scenario: Dashboard state persists during navigation
      Given I navigate to a sub-view
      And I make selections or inputs
      When I navigate back to main dashboard
      And I navigate to the same sub-view again
      Then my previous state should be maintained

    Scenario: Multiple sub-views can be navigated sequentially
      When I navigate to sub-view A
      And I navigate back to dashboard
      And I navigate to sub-view B
      Then sub-view B should display correctly
      And the navigation flow should work smoothly

    Scenario: Dashboard loads user profile information
      Then I should see my name in the header
      And I should see my role badge
      And I should be able to click on my profile to view details

    Scenario: User profile card displays in header
      Then the header should show user profile information
      And I should be able to see a hover card with:
        | Information |
        | Full Name |
        | Email |
        | Mobile Number |
        | Matta Affiliation |

  # Dashboard Loading States
  Feature: Dashboard Loading and Error States
    Background:
      Given I am viewing the dashboard

    Scenario: Dashboard shows loading indicators while fetching data
      When the dashboard is loading
      Then loading skeletons or spinners should be visible
      And the layout should be preserved during loading

    Scenario: Dashboard displays error message if data fetch fails
      Given the data fetch fails
      When the error occurs
      Then an error message should be displayed
      And the user should have option to retry

    Scenario: Statistics show 0 if no data available
      Given there is no data for statistics
      Then statistics should display "0"
      And the cards should still render properly

  # Notification Integration
  Feature: Dashboard Notifications
    Background:
      Given I am on the dashboard

    Scenario: User receives notification when navigated from other page
      Given I'm on another page with a notification link
      When I click the notification link
      Then I should be navigated to the dashboard
      And the appropriate view should be loaded

    Scenario: Notifications trigger view changes
      Given a notification navigation data is received
      Then the appropriate dashboard view should open
      And the user should see the relevant content
