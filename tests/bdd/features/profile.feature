# User Profile Feature Tests
# Captures profile management and viewing functionality

Feature: User Profile Management
  Background:
    Given the application is running
    And I am authenticated

  # Profile Viewing
  Scenario: User can view their profile
    Given I navigate to my profile page
    Then my profile information should load
    And I should see:
      | Field |
      | Full Name |
      | Email |
      | Mobile Number |
      | Bio |
      | Matta Affiliation |
      | Organization |
      | User Type |

  Scenario: Profile displays organization affiliation
    Given I am part of an organization
    And I view my profile
    Then my organization should display
    And it should show the organization name
    And it should be clickable to view org details

  Scenario: Profile shows all available user information
    Given I have filled out my complete profile
    When I view my profile
    Then all fields should display with accurate data
    And empty fields should show placeholder text

  # Profile Editing
  Scenario: User can edit their profile information
    Given I am viewing my profile
    When I click the "Edit Profile" button
    Then the profile should enter edit mode
    And all fields should become editable
    And input fields should contain current values

  Scenario: User can update their full name
    Given I am in profile edit mode
    When I change my full name to "New Name"
    And I click "Save Changes"
    Then the profile should update
    And I should see "New Name" displayed
    And the database should be updated

  Scenario: User can update their bio
    Given I am in profile edit mode
    When I enter a new bio text
    And I click "Save Changes"
    Then the bio should be saved
    And the new bio should display in view mode

  Scenario: User can update their mobile number
    Given I am in profile edit mode
    When I enter a new mobile number
    And I click "Save Changes"
    Then the mobile number should be saved
    And it should display correctly

  Scenario: User can update their Matha Affiliation
    Given I am in profile edit mode
    When I select a Matha Affiliation
    And I click "Save Changes"
    Then the affiliation should be saved
    And it should display in the profile

  Scenario: User can cancel profile edits
    Given I am in profile edit mode
    And I make changes to my profile
    When I click "Cancel"
    Then the changes should be discarded
    And the profile should revert to view mode
    And the original values should remain

  # Profile Save States
  Scenario: Save button shows loading state during save
    Given I am in profile edit mode
    And I make changes
    When I click "Save Changes"
    Then the button should show "Saving..." text
    And the button should be disabled
    And the loading state should persist until save completes

  Scenario: Success message displays after save
    Given I save my profile changes
    When the save completes successfully
    Then I should see a success toast notification
    And the profile should be in view mode
    And the new information should display

  Scenario: Error message displays if save fails
    Given I attempt to save profile changes
    And the save operation fails
    When the error occurs
    Then an error toast should display
    And the user should see the error message
    And the profile should remain in edit mode

  # Profile Database Interactions
  Scenario: Profile updates are persisted to database
    Given I update my profile information
    When I save the changes
    Then the changes should be written to the profiles table
    And the timestamp should update
    And subsequent page loads should show the saved data

  Scenario: Profile queries include organization relationship
    Given I view my profile
    When the profile data is fetched
    Then the query should include organization relationship
    And organization information should be available
    And I should see "organization:organizations(name)" query

  # Role Display
  Scenario: User profile displays their role
    Given I view my profile
    Then my user type should display
    And it should show the correct role:
      | Role |
      | Devotee |
      | Swamiji |
      | Admin |

  # Profile Picture/Avatar
  Scenario: User profile displays avatar or initials
    Given I view my profile
    Then an avatar should display
    And it should show either:
      | Avatar Type |
      | User avatar image |
      | First letter initials |

  # Profile Access Control
  Scenario: User can only edit their own profile
    Given another user's profile exists
    When I attempt to access their profile edit page
    Then I should see read-only view
    And the edit button should not appear
    And I should not be able to modify their data

  Scenario: Unauthenticated user cannot access profile page
    Given I am not authenticated
    When I navigate to the profile page
    Then I should be redirected to the authentication page
    And the profile page should not load

  # Header User Card
  Scenario: User card appears in application header
    Given I am logged in
    And I view the application header
    Then the user card should display
    And it should show my name
    And it should show my role

  Scenario: User card is clickable to view profile
    Given the user card is visible in header
    When I click on the user card
    Then I should navigate to my profile page
    And the profile information should load

  Scenario: User can sign out from header
    Given the user card is visible in header
    When I click the "Sign Out" button
    Then my session should terminate
    And I should be redirected to landing page

  # Header Hover Card Information
  Scenario: Hover card displays detailed user information
    Given I hover over the user card in header
    Then a hover card should appear
    And it should display:
      | Information |
      | Full Name |
      | Email |
      | Mobile Number |
      | Matta Affiliation |
      | Organization |

  # Form Validation
  Scenario: Email field cannot be edited in profile
    Given I am in profile edit mode
    Then the email field should be read-only
    And I should not be able to change my email
    And the email should display but not be editable

  Scenario: Required fields are validated on save
    Given I am in profile edit mode
    When I clear the "Full Name" field
    And I click "Save Changes"
    Then an error should show
    And the message should indicate "Full Name is required"
    And the save should not complete

  # Language Preference
  Scenario: User profile stores language preference
    Given I view my profile
    Then the language preference should display
    And it should show the selected language
    And I should be able to change it if in edit mode

  # Organization Affiliation
  Scenario: Devotee profile shows organization membership
    Given I am a devotee in an organization
    When I view my profile
    Then my organization should display
    And I should see the organization details

  Scenario: Profile without organization shows no org section
    Given I am not part of any organization
    When I view my profile
    Then the organization section should not display
    Or it should show "No organization"

  # Real-time Updates
  Scenario: Profile updates reflect immediately
    Given another user updates their profile
    When I reload the page
    Then the updated information should display
    And I should see the latest data
