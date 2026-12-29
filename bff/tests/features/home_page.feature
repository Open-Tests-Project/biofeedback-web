Feature: The home page shows the state of the platform
  A person who has just started the platform sees at once whether its parts
  are in place: the API, and a browser that can reach a Bluetooth sensor.

  Scenario: The API runs
    Given the API runs
    When I open the home page
    Then the page is in "en"
    And "api_status" says the text "home_api_running"
    And "api_status" has the state "ok"
    And the page looks as its style says

  Scenario: The API does not run
    Given the API does not run
    When I open the home page
    Then "api_status" says the text "home_api_not_reached"
    And "api_status" has the state "error"

  Scenario: The page in Italian
    Given the API runs
    And my browser asks for pages in "it-IT,it;q=0.9,en;q=0.8"
    When I open the home page
    Then the page is in "it"
    And "api_status" says the text "home_api_running"

  Scenario: The page says what the browser can do
    # A page at 127.0.0.1 is at a secure address, and Chrome has Web
    # Bluetooth; whether the computer of the run has a Bluetooth radio that
    # is on is not the page's to decide, so both answers are right here.
    Given the API runs
    When I open the home page
    Then "browser_status" says one of the texts "home_browser_ready, home_browser_no_radio"
