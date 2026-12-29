Feature: The API says that it runs
  The page of the platform asks this before anything else, so that a person
  is told when the API is not there and not left with a page that does nothing.

  Scenario: The health names the service and its version
    When I send GET to "/v1/health"
    Then the answer has the status 200
    And the answer's code is 200
    And the answer's data has "service" equal to "biofeedback-api"
    And the answer's data has a "version"

  Scenario: A path that does not exist
    When I send GET to "/v1/nothing"
    Then the answer has the status 404
    And the answer's code is 404
