Feature: The sensor check shows what a heart-rate strap sends
  Before anything is built on a strap, a person looks at what it really
  sends: how often, how many beats at a time, and what happens when the
  connection is lost. The strap of these scenarios is not there: the page
  is given a pretended one, which sends what each scenario says.

  Scenario: Before a strap is connected
    Given a strap is near
    When I open the sensor check
    Then "connection_status" says the text "sensor_state_idle"
    And "connect_button" can be pressed
    And "reconnect_button" cannot be pressed
    And "disconnect_button" cannot be pressed
    And "save_button" cannot be pressed
    And "browser_notice" is not shown
    And "heart_rate" says the text "sensor_unknown"
    And "count_packets" says the text "sensor_count_value" with "value=0"
    And "measures_marked" says the text "sensor_unknown"
    And "measures_left_out" says the text "sensor_unknown"
    And "measures_sdnn" says the text "sensor_unknown"
    And "measures_note" says the text "sensor_measures_note" with "share=25, spreads=2, nearer=7"

  Scenario: A strap is connected and says what it is
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    And "connection_status" has the state "ok"
    And "device_name" says the text "sensor_fact_value" with "value=Polar H10 12345678"
    And "device_manufacturer" says the text "sensor_fact_value" with "value=Polar Electro Oy"
    And "device_model" says the text "sensor_fact_value" with "value=H10"
    And "device_firmware" says the text "sensor_fact_value" with "value=5.0.0"
    And "device_battery" says the text "sensor_battery_value" with "value=87"
    And "connect_button" cannot be pressed
    And "disconnect_button" can be pressed

  Scenario: What the strap sends is shown and counted
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "16 3E B4 03 C6 03"
    Then "heart_rate" says the text "sensor_heart_rate_value" with "value=62"
    And "contact" says the text "sensor_contact_detected"
    And "last_intervals" says the text "sensor_intervals_value" with "values=925.8 · 943.4"
    When the strap sends "16 3F 00 04"
    And the strap sends "16 40"
    And the strap sends "20 48"
    Then "heart_rate" says the text "sensor_heart_rate_value" with "value=64"
    And "last_intervals" says the text "sensor_intervals_none"
    And "count_packets" says the text "sensor_count_value" with "value=4"
    And "count_refused" says the text "sensor_count_value" with "value=1"
    And "count_intervals" says the text "sensor_count_value" with "value=3"
    And "per_packet" says the text "sensor_per_packet_value" with "none=1, one=1, two=1, more=0"
    And "count_lost" says the text "sensor_count_value" with "value=0"

  Scenario: The measures of the times between beats
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=0, received=1, percent=0"
    And "measures_sdnn" says the text "sensor_unknown"
    And "measures_rmssd" says the text "sensor_unknown"
    And "measures_pnn50" says the text "sensor_unknown"
    When the strap sends "10 3C 34 04 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=0, received=3, percent=0"
    And "measures_sdnn" says the text "sensor_ms_value" with "value=29.3"
    And "measures_rmssd" says the text "sensor_ms_value" with "value=50.8"
    And "measures_pnn50" says the text "sensor_percent_value" with "value=66.7"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=3, differences=2, runs=1"

  Scenario: A missed beat is marked and left out of the measures
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04"
    And the strap sends "10 1E 00 08"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=1, received=11, percent=9.1"
    And "measures_left_out" says the text "sensor_marked_value" with "marked=1, received=11, percent=9.1"
    And "measures_sdnn" says the text "sensor_ms_value" with "value=0"
    And "measures_rmssd" says the text "sensor_ms_value" with "value=0"
    And "measures_pnn50" says the text "sensor_percent_value" with "value=0"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=10, differences=8, runs=2"

  Scenario: The beats between two close marks are left out with them
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04"
    And the strap sends "10 1E 00 08"
    And the strap sends "10 3C 00 04 00 04 00 04"
    And the strap sends "10 1E 00 08"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=2, received=15, percent=13.3"
    And "measures_left_out" says the text "sensor_marked_value" with "marked=5, received=15, percent=33.3"
    And "measures_sdnn" says the text "sensor_ms_value" with "value=0"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=10, differences=8, runs=2"

  Scenario: A strap off the skin sends long times in a row, and they are marked
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04"
    And the strap sends "10 00 28 23 10 27 1C 25"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=3, received=43, percent=7"
    And "measures_left_out" says the text "sensor_marked_value" with "marked=3, received=43, percent=7"
    And "measures_sdnn" says the text "sensor_ms_value" with "value=0"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=40, differences=38, runs=2"

  Scenario: Two marks are not close across a lost connection
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04"
    And the strap sends "10 1E 00 08"
    And the strap sends "10 3C 00 04"
    And the strap goes out of reach
    And I press "reconnect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    When the strap sends "10 3C 00 04"
    And the strap sends "10 1E 00 08"
    And the strap sends "10 3C 00 04 00 04 00 04 00 04"
    Then "measures_marked" says the text "sensor_marked_value" with "marked=2, received=12, percent=16.7"
    And "measures_left_out" says the text "sensor_marked_value" with "marked=2, received=12, percent=16.7"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=10, differences=6, runs=4"

  Scenario: No difference is taken across a lost connection or a packet that cannot be read
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C E8 03 F2 03"
    And the strap goes out of reach
    And I press "reconnect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    When the strap sends "10 3C 4C 04 56 04"
    Then "measures_sdnn" says the text "sensor_ms_value" with "value=56.7"
    And "measures_rmssd" says the text "sensor_ms_value" with "value=9.8"
    And "measures_pnn50" says the text "sensor_percent_value" with "value=0"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=4, differences=2, runs=2"
    When the strap sends "20 48"
    And the strap sends "10 3C B0 04"
    Then "measures_rmssd" says the text "sensor_ms_value" with "value=9.8"
    And "measures_from" says the text "sensor_measured_from_value" with "intervals=5, differences=2, runs=3"

  Scenario: Another strap starts the measures again
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "10 3C 00 04 34 04 00 04"
    Then "measures_sdnn" says the text "sensor_ms_value" with "value=29.3"
    When I press "disconnect_button"
    Then "measures_sdnn" says the text "sensor_ms_value" with "value=29.3"
    When I press "connect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    And "measures_marked" says the text "sensor_unknown"
    And "measures_sdnn" says the text "sensor_unknown"

  Scenario: The connection is lost and made again
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "16 3E 00 04"
    And the strap goes out of reach
    Then "connection_status" says the text "sensor_state_lost"
    And "connection_status" has the state "error"
    And "count_lost" says the text "sensor_count_value" with "value=1"
    And "reconnect_button" can be pressed
    And "disconnect_button" cannot be pressed
    When I press "reconnect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    And the person was asked to choose a strap 1 time
    When the strap sends "16 3F 00 04"
    Then "count_packets" says the text "sensor_count_value" with "value=2"

  Scenario: The time the beats add up to is held against the clock, each connection by itself
    Given a strap is near
    When I open the sensor check with a clock that is moved on
    And I press "connect_button"
    And the strap sends "16 3E 00 08"
    Then "count_packets" says the text "sensor_count_value" with "value=1"
    And "time_covered" says the text "sensor_unknown"
    # A packet with no beat is not counted; then two seconds of beats.
    When 1 second goes by
    And the strap sends "16 3E"
    And 1 second goes by
    And the strap sends "16 3E 00 04 00 04"
    Then "time_covered" says the text "sensor_covered_value" with "beats=2, clock=2"
    # The half minute without a connection is held against no beat, and
    # the first packet of the next one adds nothing.
    When 10 seconds go by
    And the strap goes out of reach
    And 30 seconds go by
    And I press "reconnect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    When the strap sends "16 3F 00 04"
    Then "count_packets" says the text "sensor_count_value" with "value=4"
    And "time_covered" says the text "sensor_covered_value" with "beats=2, clock=2"
    When 1.5 seconds go by
    And the strap sends "16 3F 00 02"
    Then "time_covered" says the text "sensor_covered_value" with "beats=2.5, clock=3.5"
    # Another strap starts again.
    When I press "disconnect_button"
    And I press "connect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    And "time_covered" says the text "sensor_unknown"

  Scenario: The person disconnects
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "16 3E 00 04"
    And I press "disconnect_button"
    Then "connection_status" says the text "sensor_state_closed"
    And "count_lost" says the text "sensor_count_value" with "value=0"
    And "connect_button" can be pressed
    And the strap was told to stop sending

  Scenario: The log holds every packet as it came
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    Then "connection_status" says the text "sensor_state_connected" with "name=Polar H10 12345678"
    When the strap sends "16 3E B4 03 C6 03"
    And the strap sends "20 48"
    And the strap goes out of reach
    And I press "save_button"
    Then a file is saved whose name starts with "sensor-check-" and ends with ".jsonl"
    And the saved file's first line names the format "open-tests/biofeedback-sensor-check-log"
    And the saved file's lines are of the types "connecting, connected, packet, packet, lost"
    And the saved file's packets are "16 3E B4 03 C6 03" and "20 48"

  Scenario: The list of straps is closed without a choice
    Given a strap is near
    And the person will close the list without choosing
    When I open the sensor check
    And I press "connect_button"
    Then "connection_status" says the text "sensor_failed_chooser"
    And "connect_button" can be pressed

  Scenario: The strap does not answer
    Given a strap is near
    And the strap will not answer
    When I open the sensor check
    And I press "connect_button"
    Then "connection_status" says the text "sensor_failed_not_reached"
    And "connection_status" has the state "error"

  Scenario: A strap that does not answer is given up, and is let go when it answers after all
    Given a strap is near
    And the strap will answer late
    When I open the sensor check
    And I press "connect_button"
    Then "connection_status" says the text "sensor_state_connecting"
    And "connect_button" cannot be pressed
    When I press "disconnect_button"
    Then "connection_status" says the text "sensor_state_closed"
    And "connect_button" can be pressed
    When the strap answers
    Then the strap is not connected
    And "connection_status" says the text "sensor_state_closed"
    And "count_packets" says the text "sensor_count_value" with "value=0"

  Scenario: Leaving the page with a log that was not saved
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "16 3E 00 04"
    Then leaving the page asks first
    When I press "save_button"
    Then leaving the page does not ask

  Scenario: A browser without Bluetooth
    Given a browser that has no Bluetooth
    When I open the sensor check
    Then "browser_notice" says the text "browser_unsupported"
    And "connect_button" cannot be pressed

  Scenario: The sensor check in Italian
    Given a strap is near
    And my browser asks for pages in "it"
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "16 3E B4 03 C6 03"
    Then the page is in "it"
    And "last_intervals" says the text "sensor_intervals_value" with "values=925,8 · 943,4"
    And "measures_rmssd" says the text "sensor_ms_value" with "value=17,6"
    And "measures_marked" says the text "sensor_marked_value" with "marked=0, received=2, percent=0"
    And "measures_left_out" says the text "sensor_marked_value" with "marked=0, received=2, percent=0"

  Scenario: A large number is written as the page's language writes it
    Given a strap is near
    When I open the sensor check
    And I press "connect_button"
    And the strap sends "01 E8 03"
    Then "heart_rate" says the text "sensor_heart_rate_value" with "value=1,000"

  Scenario: The home page leads to the sensor check
    Given the API runs
    When I open the home page
    And I press "sensor_check_link"
    Then the page shown is the sensor check
