# Organizations Feature Tests
# Captures organization management and membership

Feature: Organizations Management
  Background:
    Given the application is running
    And I am authenticated

  # Organization Viewing
  Scenario: User can see organizations they belong to
    Given I am a member of multiple organizations
    And I navigate to the Organizations view
    Then I should see list of my organizations
    And each organization should display:
      | Field |
      | Organization name |
      | Member count |
      | Description |

  Scenario: User sees organization details
    Given I select an organization from the list
    When the organization details load
    Then I should see:
      | Detail |
      | Organization name |
      | Description |
      | Member list |
      | Facilitator/admin name |
      | Contact information |

  Scenario: Organization admin sees all organization members
    Given I am an organization admin
    When I view organization details
    Then I should see complete member list
    And member roles should display
    And member join dates should show

  # Organization Admin Dashboard
  Scenario: Organization admin can access admin dashboard
    Given I am an organization admin
    When I sign in
    Then the Organization Admin Dashboard should load
    And I should see organization statistics
    And I should see management options

  Scenario: Admin can view member statistics
    Given I am viewing the admin dashboard
    Then I should see:
      | Statistic |
      | Total members |
      | Active members |
      | Swamiji count |
      | Devotee count |

  Scenario: Admin can view event statistics
    Given I am viewing the admin dashboard
    Then I should see:
      | Statistic |
      | Total events |
      | Upcoming events |
      | Completed events |
      | Attendance rate |

  Scenario: Admin can view session statistics
    Given I am viewing the admin dashboard
    Then I should see:
      | Statistic |
      | Total sessions |
      | Private sessions |
      | Group events |

  # Member Management
  Scenario: Organization admin can manage members
    Given I am an organization admin
    When I navigate to the Members section
    Then the MemberManagement component should load
    And I should see options to:
      | Action |
      | View member details |
      | Promote member |
      | Remove member |
      | Assign roles |

  Scenario: Admin can remove a member
    Given I am viewing member management
    When I select a member to remove
    And I confirm the removal
    Then the member should be removed from organization
    And the member list should update
    And the member count should decrease

  Scenario: Admin can promote member to facilitator
    Given I am viewing member management
    When I select a member
    And I promote them to facilitator
    Then their role should update to facilitator
    And they should have facilitator permissions
    And the change should be visible in member list

  # Event Management
  Scenario: Organization admin can create events
    Given I am an organization admin
    When I navigate to the Events section
    And I click "Create New Event"
    Then the event creation form should display
    And I should be able to fill in:
      | Field |
      | Event title |
      | Description |
      | Start date/time |
      | End date/time |
      | Maximum attendees |
      | Privacy setting |

  Scenario: Admin can view all organization events
    Given I am an organization admin
    When I navigate to the Events section
    Then I should see:
      | Information |
      | List of all events |
      | Event dates |
      | Event attendance count |
      | Event status (upcoming/completed) |

  Scenario: Admin can edit event details
    Given I am viewing organization events
    When I select an event
    And I click "Edit"
    Then the event editor should open
    And I should be able to modify event details
    And I should be able to save changes

  Scenario: Admin can cancel an event
    Given I am viewing organization events
    And an upcoming event exists
    When I select the event
    And I click "Cancel Event"
    Then the event should be marked as cancelled
    And participants should be notified
    And the event should be removed from calendar

  # Session Monitoring
  Scenario: Admin can view all sessions
    Given I am an organization admin
    When I navigate to the Sessions section
    Then I should see:
      | Session Information |
      | Session type (private/group) |
      | Facilitator name |
      | Participant count |
      | Session duration |
      | Date and time |

  Scenario: Admin can filter sessions by date
    Given I am viewing sessions
    When I select a date range
    Then the session list should filter to show only that range
    And the count should update accordingly

  Scenario: Admin can view session details
    Given I am viewing sessions
    When I click on a session
    Then I should see:
      | Detail |
      | Session title |
      | Full participant list |
      | Facilitator information |
      | Recording status |
      | Duration |

  # Organization Profile Management
  Scenario: Admin can view organization profile
    Given I am an organization admin
    When I navigate to the Organization Profile section
    Then I should see:
      | Information |
      | Organization name |
      | Founded date |
      | Description |
      | Contact email |
      | Website (if available) |

  Scenario: Admin can edit organization profile
    Given I am viewing the organization profile
    When I click "Edit"
    Then the profile should enter edit mode
    And I should be able to modify:
      | Field |
      | Organization name |
      | Description |
      | Contact information |

  Scenario: Admin can save organization changes
    Given I have edited organization profile
    When I click "Save Changes"
    Then the changes should be saved
    And the profile should update
    And confirmation message should appear

  # Organization Analytics
  Scenario: Admin can view organization analytics
    Given I am an organization admin
    When I navigate to the Analytics section
    Then I should see:
      | Analytics |
      | Member growth chart |
      | Event participation trends |
      | Session attendance statistics |
      | User engagement metrics |

  Scenario: Analytics show membership trends
    Given I am viewing analytics
    Then I should see a chart showing:
      | Data |
      | New members over time |
      | Member retention |
      | Inactive members |

  Scenario: Analytics show event participation
    Given I am viewing analytics
    Then I should see:
      | Metric |
      | Total registrations |
      | Attendance rate |
      | Popular events |
      | Peak attendance times |

  # Organization Settings
  Scenario: Admin can access organization settings
    Given I am an organization admin
    When I navigate to Settings
    Then the PlatformSettings component should display
    And I should see configuration options for:
      | Setting |
      | Notification preferences |
      | Privacy settings |
      | Membership requirements |

  Scenario: Admin can configure notification settings
    Given I am in organization settings
    When I modify notification preferences
    Then I should be able to enable/disable:
      | Notification Type |
      | New member joins |
      | Event updates |
      | Session reminders |
      | Question submissions |

  # Devotee Organization View
  Scenario: Devotee can view organizations they belong to
    Given I am a devotee user
    And I navigate to Organizations
    When the organization list loads
    Then I should see only organizations I'm a member of
    And I should see:
      | Information |
      | Organization name |
      | Number of members |
      | Upcoming events |

  Scenario: Devotee can see organization events
    Given I am viewing my organization
    When I select to view events
    Then I should see all organization events
    And I should be able to register for events
    And I should see event dates and times

  Scenario: Devotee cannot access admin features
    Given I am a devotee viewing organization
    Then I should not see:
      | Feature |
      | Member management |
      | Remove member option |
      | Admin settings |
      | Event creation |

  # Organization Joining
  Scenario: User can join a public organization
    Given I am viewing available organizations
    When I select an organization
    And I click "Join"
    Then I should be added as a member
    And the member count should increase
    And I should see confirmation message

  Scenario: User can leave an organization
    Given I am a member of an organization
    When I navigate to my organizations
    And I click "Leave"
    Then I should be removed from organization
    And I should no longer see its events
    And confirmation message should appear

  # Organization Permissions
  Scenario: Only organization admin can edit organization
    Given I am a regular member of organization
    When I view organization details
    Then the "Edit" button should not appear
    And I should not be able to modify settings

  Scenario: Organization admin has all permissions
    Given I am an organization admin
    When I view organization details
    Then I should have access to:
      | Permission |
      | Edit organization |
      | Manage members |
      | Manage events |
      | View analytics |
      | Configure settings |
