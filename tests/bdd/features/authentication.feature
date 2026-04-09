# Authentication Feature Tests
# Captures current authentication flows and behaviors

Feature: User Authentication
  Background:
    Given the application is running
    And the database is accessible

  # Sign Up Flows
  Scenario: User successfully signs up as a Seeker
    Given I am on the authentication page
    And I select the "Sign Up" tab
    When I enter the following credentials:
      | Field | Value |
      | Full Name | John Devotee |
      | Email | john.devotee@example.com |
      | Password | SecurePass123! |
      | Role | seeker |
    And I click the "Sign Up" button
    Then the system should create a new user account
    And a user profile should be created with role "devotee"
    And the user should receive a verification email
    And I should see the message "Please verify your email"

  Scenario: User successfully signs up as a Swamiji
    Given I am on the authentication page
    And I select the "Sign Up" tab
    When I enter the following credentials:
      | Field | Value |
      | Full Name | Swami Ananda |
      | Email | swami@example.com |
      | Password | SecurePass123! |
      | Role | swamiji |
    And I click the "Sign Up" button
    Then the system should create a new user account
    And a user profile should be created with role "swami"
    And I should see the message "Please verify your email"

  Scenario: User can sign up as Organization Admin
    Given I am on the authentication page
    And I select the "Sign Up" tab
    And organizations exist in the system
    When I enter the following credentials:
      | Field | Value |
      | Full Name | Admin User |
      | Email | admin@example.com |
      | Password | SecurePass123! |
      | Role | organization_admin |
    And I select an organization from the dropdown
    And I click the "Sign Up" button
    Then the system should create a new user account
    And a user profile should be created with role "organization_admin"
    And the profile should be linked to the selected organization

  Scenario: User cannot sign up as Organization Admin without selecting organization
    Given I am on the authentication page
    And I select the "Sign Up" tab
    When I enter the following credentials:
      | Field | Value |
      | Full Name | Admin User |
      | Email | admin@example.com |
      | Password | SecurePass123! |
      | Role | organization_admin |
    And I do not select an organization
    And I click the "Sign Up" button
    Then I should see an error message
    And the message should say "Please select an organization"
    And the account should not be created

  # Sign In Flows
  Scenario: User successfully signs in with valid credentials
    Given a verified user account exists with:
      | Email | user@example.com |
      | Password | SecurePass123! |
    And I am on the authentication page
    And I select the "Sign In" tab
    When I enter the following credentials:
      | Field | Value |
      | Email | user@example.com |
      | Password | SecurePass123! |
    And I click the "Sign In" button
    Then I should be authenticated
    And I should be redirected to the dashboard
    And I should see the user's profile information

  Scenario: User gets error with invalid email/password
    Given I am on the authentication page
    And I select the "Sign In" tab
    When I enter the following credentials:
      | Field | Value |
      | Email | user@example.com |
      | Password | WrongPassword |
    And I click the "Sign In" button
    Then I should see an error message
    And the message should say "Please check your email and password"
    And I should remain on the authentication page

  Scenario: User cannot sign in with unverified email
    Given a user account exists with unverified email
    And I am on the authentication page
    And I select the "Sign In" tab
    When I enter valid credentials for the unverified user
    And I click the "Sign In" button
    Then I should see an error message
    And the message should say "Please verify your email before signing in"

  # Email Verification
  Scenario: User receives email verification link
    Given I have signed up with a new account
    When the verification email is sent
    Then the email should contain a verification link
    And the link should be valid for email verification

  Scenario: User can verify email with valid link
    Given I have received a verification email
    And I click the verification link in the email
    When the system validates the link
    Then my email should be marked as verified
    And I should be able to sign in

  Scenario: User gets error with expired verification link
    Given I have received a verification email
    And the verification link has expired
    When I click the expired verification link
    Then I should see an error message
    And the message should say "The confirmation link has expired or is invalid"
    And I should be prompted to sign up again

  # Sign Out
  Scenario: User successfully signs out
    Given I am signed in to the application
    When I click the "Sign Out" button
    Then my session should be terminated
    And I should be redirected to the landing page
    And I should not have access to protected pages

  # Role-based Dashboard Routing
  Scenario: Devotee is routed to Devotee Dashboard after sign in
    Given a user with role "devotee" signs in
    When the user is authenticated
    Then the user should be redirected to the Index page
    And the Devotee Dashboard should be displayed

  Scenario: Swamiji is routed to Swami Dashboard after sign in
    Given a user with role "swami" signs in
    When the user is authenticated
    Then the user should be redirected to the Index page
    And the Swami Dashboard should be displayed

  Scenario: Organization Admin is routed to Organization Admin Dashboard
    Given a user with role "organization_admin" signs in
    When the user is authenticated
    Then the user should be redirected to the Index page
    And the Organization Admin Dashboard should be displayed

  Scenario: Facilitator is routed to Facilitator Dashboard
    Given a user with role "facilitator" signs in
    When the user is authenticated
    Then the user should be redirected to the Index page
    And the Facilitator Dashboard should be displayed

  # Profile Creation on Sign Up
  Scenario: User profile is automatically created on sign up
    Given I sign up with the following information:
      | Field | Value |
      | Full Name | Test User |
      | Email | test@example.com |
      | Role | seeker |
    When the sign up is successful
    Then a profile record should be created in the database
    And the profile should contain:
      | Field | Value |
      | full_name | Test User |
      | email | test@example.com |
      | user_type | devotee |
    And the profile should have a generated UUID

  # Session Persistence
  Scenario: User session persists after page refresh
    Given I am signed in to the application
    When I refresh the page
    Then my session should still be active
    And I should remain logged in
    And my dashboard should load correctly

  Scenario: User is logged out when session expires
    Given I am signed in to the application
    And my session has expired
    When I attempt to access a protected page
    Then I should be redirected to the authentication page
    And I should be required to sign in again

  # Loading States
  Scenario: Authentication loading state is shown during sign in
    Given I am on the authentication page
    And I enter valid credentials
    When I click the "Sign In" button
    Then a loading indicator should appear
    And the button should be disabled
    And the loading indicator should disappear after authentication completes
