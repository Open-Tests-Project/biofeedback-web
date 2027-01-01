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
    # A page at 127.0.0.1 is at a secure address, so the page never says
    # that it is not. The rest is not the page's to decide and depends on
    # the computer of the run: whether it has a Bluetooth radio that is on,
    # and whether its Chrome has Web Bluetooth at all, which Chrome on Linux
    # does not without its flag for experimental web features (the Web
    # Bluetooth group's page on what each browser does, read on 1 January
    # 2027). All three answers are right here; each is held to its cause in
    # the unit tests of describeBrowser.
    Given the API runs
    When I open the home page
    Then "browser_status" says one of the texts "browser_ready, browser_no_radio, browser_unsupported"
