Feature: The paced breathing runs a session of rest and of breathing at a set pace
  A session is the blocks of a protocol one after the other: a rest, in
  which nothing is shown to follow, and a paced block, in which a circle
  grows and shrinks at six breaths a minute and a person breathes with it.
  With a strap connected, the beats are recorded meanwhile, and measured
  part by part. Nothing of the heart is shown while a session runs: that
  would be feedback, and this page is the breathing without it. The strap
  of these scenarios is not there, and the clock of the page stands still
  until a scenario moves it on, so that none waits fifteen minutes and
  none depends on how fast the computer is.

  Scenario: Before the session starts
    Given a strap is near
    When I open the paced breathing
    Then "settings" says the text "pacer_settings_value" with "minutes=15"
    And the session has 3 parts
    And part 1 of the session says the text "pacer_part_rest" with "minutes=5"
    And part 2 of the session says the text "pacer_part_paced" with "minutes=5, pace=6, in=5, out=5"
    And part 3 of the session says the text "pacer_part_rest" with "minutes=5"
    And "strap_status" says the text "pacer_strap_idle"
    And "connect_button" can be pressed
    And "disconnect_button" cannot be pressed
    And "start_button" can be pressed
    And "setup" is shown
    And "breathing" is not shown
    And "done" is not shown
    And "browser_notice" is not shown
    And the page looks as its style says
    And leaving the page does not ask before anything happened

  Scenario: The session is run without a strap: a rest, the circle, a rest
    Given a strap is near
    When I open the paced breathing
    And I press "start_button"
    Then "breathing" is shown
    And "setup" is not shown
    And "page_header" is not shown
    And "page_note" is not shown
    And "word" says the text "pacer_word_rest"
    And "rest_hint" says the text "pacer_rest_hint"
    And "part" says the text "pacer_part_value" with "number=1, count=3"
    And "circle" has the state "rest"
    And the circle cannot be seen
    And "breathing_notice" is not shown
    When 2.2 seconds go by
    Then "time_left" says the text "pacer_left_value" with "time=4:58"
    # The rest is over: the circle comes, and the time left is the paced part's.
    When 298 seconds go by
    Then "word" says the text "pacer_word_in"
    And "part" says the text "pacer_part_value" with "number=2, count=3"
    And "circle" has the state "in"
    And the circle can be seen
    And "rest_hint" is not shown
    And "time_left" says the text "pacer_left_value" with "time=5:00"
    When 2 seconds go by
    Then "time_left" says the text "pacer_left_value" with "time=4:58"
    And the circle is between 60 and 62 percent of its full width
    When 3.3 seconds go by
    Then "word" says the text "pacer_word_out"
    And "circle" has the state "out"
    And the circle is between 92 and 94 percent of its full width
    When 5 seconds go by
    Then "word" says the text "pacer_word_in"
    # The paced part is over: a rest again.
    When 290 seconds go by
    Then "word" says the text "pacer_word_rest"
    And "part" says the text "pacer_part_value" with "number=3, count=3"
    And "circle" has the state "rest"
    And "time_left" says the text "pacer_left_value" with "time=5:00"
    When I press "stop_button"
    Then "done" is shown
    And "breathing" is not shown
    And "page_header" is shown
    And "summary_ended" says the text "pacer_ended_stopped"
    And "summary_lost" says the text "pacer_count_value" with "value=0"
    And 3 parts were recorded
    And in part 1 "part_title" says the text "pacer_block_rest_title" with "number=1"
    And in part 1 "part_ended" says the text "pacer_ended_finished"
    And in part 1 "part_breaths_line" is not shown
    And in part 2 "part_title" says the text "pacer_block_paced_title" with "number=2"
    And in part 2 "part_ended" says the text "pacer_ended_finished"
    And in part 2 "part_breaths" says the text "pacer_count_value" with "value=2"
    And in part 2 "part_received" says the text "pacer_count_value" with "value=0"
    And in part 2 "part_left_out" says the text "pacer_unknown"
    And in part 2 "part_sdnn" says the text "pacer_unknown"
    And in part 2 "part_clock" says the text "pacer_unknown"
    And in part 3 "part_title" says the text "pacer_block_rest_title" with "number=3"
    And in part 3 "part_ended" says the text "pacer_ended_stopped"
    When I press "again_button"
    Then "setup" is shown
    And "done" is not shown
    And "start_button" can be pressed

  Scenario: The session goes on to its end, and the beats of a strap are measured in the part they came in
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    Then "strap_status" says the text "pacer_strap_connected" with "name=Polar H10 12345678"
    And "strap_status" has the state "ok"
    And "connect_button" cannot be pressed
    And "disconnect_button" can be pressed
    When I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When the strap sends "10 3C 00 04"
    And 300.5 seconds go by
    Then "word" says the text "pacer_word_in"
    When the strap sends "10 3C 00 04"
    And the strap sends "10 3C 34 04 00 04"
    And 300 seconds go by
    Then "word" says the text "pacer_word_rest"
    When 300 seconds go by
    Then "done" is shown
    And "summary_ended" says the text "pacer_ended_finished"
    And 3 parts were recorded
    And in part 1 "part_received" says the text "pacer_count_value" with "value=1"
    And in part 1 "part_sdnn" says the text "pacer_unknown"
    And in part 2 "part_ended" says the text "pacer_ended_finished"
    And in part 2 "part_breaths" says the text "pacer_count_value" with "value=1"
    And in part 2 "part_received" says the text "pacer_count_value" with "value=3"
    And in part 2 "part_left_out" says the text "pacer_left_out_value" with "left=0, received=3, percent=0"
    And in part 2 "part_sdnn" says the text "pacer_ms_value" with "value=29.3"
    And in part 2 "part_rmssd" says the text "pacer_ms_value" with "value=50.8"
    And in part 2 "part_pnn50" says the text "pacer_percent_value" with "value=66.7"
    And in part 3 "part_received" says the text "pacer_count_value" with "value=0"
    And in part 3 "part_ended" says the text "pacer_ended_finished"
    When I press "save_button"
    Then the saved file's line of the type "pacer-ended" says "reason=finished"
    And the saved file's phases are "in 1"
    And the saved file has 3 lines of the type "block"

  Scenario: The session starts when Start is pressed, however long the page was open
    Given a strap is near
    When I open the paced breathing
    And 7 seconds go by
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    And "time_left" says the text "pacer_left_value" with "time=5:00"
    When 4 seconds go by
    Then "time_left" says the text "pacer_left_value" with "time=4:56"
    When 296.5 seconds go by
    Then "word" says the text "pacer_word_in"
    And the circle is between 36 and 38 percent of its full width
    When 3.5 seconds go by
    Then "time_left" says the text "pacer_left_value" with "time=4:56"
    And "word" says the text "pacer_word_in"
    And the circle is between 85 and 87 percent of its full width

  Scenario: What came before the start and after the end is in the log and not in the measures
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    And the strap sends "10 3C 00 04"
    # A packet that arrives at the very moment a block begins is the
    # block's, and one that arrives as it ends is not: the clock of these
    # scenarios is moved on, so that neither is the case here.
    And 1 second goes by
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When the strap sends "10 3C 34 04 00 04"
    And 1 second goes by
    And I press "stop_button"
    Then 1 part was recorded
    And in part 1 "part_received" says the text "pacer_count_value" with "value=2"
    And in part 1 "part_ended" says the text "pacer_ended_stopped"
    # What comes once the session is over changes nothing of what is said.
    When the strap sends "10 3C 00 04 00 04"
    And the strap goes out of reach
    Then in part 1 "part_received" says the text "pacer_count_value" with "value=2"
    And "summary_lost" says the text "pacer_count_value" with "value=0"
    When I press "again_button"
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When I press "stop_button"
    Then in part 1 "part_received" says the text "pacer_count_value" with "value=0"
    When I press "save_button"
    Then the saved file has 3 lines of the type "packet"
    And the saved file has 1 line of the type "lost"
    And the saved file has 2 lines of the type "block"
    And the saved file has 0 lines of the type "phase"
    And the saved file has 2 lines of the type "pacer-started"
    And the saved file has 2 lines of the type "pacer-ended"

  Scenario: The time the beats add up to is said beside the time on the clock
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    # Before the start: in the log, and no part of the figure.
    And the strap sends "10 3C 00 04"
    And 3 seconds go by
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    # The beats of the first packet ended before it came; a packet with no
    # beat is not counted; then two seconds of beats, and half a second.
    When the strap sends "10 3C 00 08"
    And 1 second goes by
    And the strap sends "10 3C"
    And 1 second goes by
    And the strap sends "10 3C 00 04 00 04"
    And 1.5 seconds go by
    And the strap sends "10 3C 00 02"
    And 2 seconds go by
    And the strap sends "10 3C"
    And I press "stop_button"
    Then in part 1 "part_received" says the text "pacer_count_value" with "value=4"
    And in part 1 "part_clock" says the text "pacer_clock_value" with "beats=2.5, clock=3.5"
    # What comes once the session is over is no part of it.
    When 1 second goes by
    And the strap sends "10 3C 00 04"
    And the strap goes out of reach
    Then "summary_lost" says the text "pacer_count_value" with "value=0"
    And in part 1 "part_clock" says the text "pacer_clock_value" with "beats=2.5, clock=3.5"
    # The next session has its own.
    When 1 second goes by
    And I press "again_button"
    And I press "connect_button"
    Then "strap_status" says the text "pacer_strap_connected" with "name=Polar H10 12345678"
    When I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When the strap sends "10 3C 00 04"
    And 1 second goes by
    And I press "stop_button"
    Then in part 1 "part_received" says the text "pacer_count_value" with "value=1"
    And in part 1 "part_clock" says the text "pacer_unknown"

  Scenario: The beats of each part are its own
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When the strap sends "10 3C 00 04 00 04"
    And 299 seconds go by
    And the strap sends "10 3C 00 04"
    And 1.5 seconds go by
    Then "word" says the text "pacer_word_in"
    When the strap sends "10 3C 34 04"
    And 1 second goes by
    And the strap sends "10 3C 00 04"
    And 1 second goes by
    And I press "stop_button"
    Then 2 parts were recorded
    And in part 1 "part_received" says the text "pacer_count_value" with "value=3"
    And in part 1 "part_sdnn" says the text "pacer_ms_value" with "value=0"
    And in part 1 "part_ended" says the text "pacer_ended_finished"
    And in part 2 "part_received" says the text "pacer_count_value" with "value=2"
    And in part 2 "part_sdnn" says the text "pacer_ms_value" with "value=35.9"
    And in part 2 "part_clock" says the text "pacer_clock_value" with "beats=1, clock=1"
    And in part 2 "part_ended" says the text "pacer_ended_stopped"

  Scenario: The log says how the session was set and what it showed
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When 300.2 seconds go by
    Then "word" says the text "pacer_word_in"
    When the strap sends "10 3C 00 04"
    And 5 seconds go by
    Then "word" says the text "pacer_word_out"
    When 5 seconds go by
    Then "word" says the text "pacer_word_in"
    When I press "stop_button"
    Then leaving the page asks first
    When I press "save_button"
    Then a file is saved whose name starts with "paced-breathing-" and ends with ".jsonl"
    And the saved file's first line names the format "open-tests/biofeedback-paced-breathing-log" in its version 2
    And the saved file's line of the type "pacer-started" says "totalMs=900000, shape=circle, motion=linear, smallestScale=0.3, strap=true"
    And the saved file's start names the blocks "before rest 0 300000, paced paced 300000 600000, after rest 600000 900000"
    And the saved file's blocks are "1 before rest, 2 paced paced"
    And the saved file's phases are "in 1, out 1, in 2"
    And the saved file's line of the type "pacer-ended" says "reason=stopped"
    And the saved file has 1 line of the type "packet"
    And leaving the page does not ask

  Scenario: A phase that was not shown is not in the log
    Given a strap is near
    When I open the paced breathing
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When 300.2 seconds go by
    Then "word" says the text "pacer_word_in"
    When 27 seconds go by
    Then "word" says the text "pacer_word_out"
    When I press "stop_button"
    Then in part 2 "part_breaths" says the text "pacer_count_value" with "value=1"
    When I press "save_button"
    Then the saved file's phases are "in 1, out 3"
    And the saved file's line of the type "pacer-started" says "strap=false"

  Scenario: A session file is saved for a participant, and the shared rules accept it
    Given a strap is near
    When I open the paced breathing
    Then "session_status" says the text "pacer_session_none"
    And "save_session_button" cannot be pressed
    When I type "P-014" into "participant_input"
    And I type "3" into "session_number_input"
    Then "session_status" says the text "pacer_session_ready" with "participant=P-014, number=3"
    And "session_status" has the state "ok"
    When I press "connect_button"
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When the strap sends "10 3C 00 04"
    And 300.2 seconds go by
    Then "word" says the text "pacer_word_in"
    When the strap sends "10 3C 34 04 00 04"
    And 5 seconds go by
    Then "word" says the text "pacer_word_out"
    When I press "stop_button"
    Then in part 1 "part_received" says the text "pacer_count_value" with "value=1"
    And in part 2 "part_received" says the text "pacer_count_value" with "value=2"
    And "summary_session" says the text "pacer_session_file_ready" with "participant=P-014, number=3"
    When I press "save_session_button"
    Then a session file is saved that the shared rules accept
    And the saved session says "participant=P-014, sessionNumber=3, protocol=paced-breathing-six, protocolVersion=0.2.0"
    And the saved session says "blocks=before paced, ended=finished stopped, packets=1 1, received=1 2, phases=in 1 out 1"
    And the saved session says "connections=1, sensor=Polar H10 12345678"
    And what the page says of each part is what the saved session holds

  Scenario: A session that went on to its end is saved with its three blocks
    Given a strap is near
    When I open the paced breathing
    And I type "P-2" into "participant_input"
    And I type "1" into "session_number_input"
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When 900.5 seconds go by
    Then "done" is shown
    And "summary_ended" says the text "pacer_ended_finished"
    When I press "save_session_button"
    Then a session file is saved that the shared rules accept
    And the saved session says "blocks=before paced after, ended=finished finished finished, packets=0 0 0, connections=0, sensor=null"

  Scenario: Without a participant code the session is run and no session file is written
    Given a strap is near
    When I open the paced breathing
    And I press "start_button"
    Then "word" says the text "pacer_word_rest"
    When I press "stop_button"
    Then "summary_session" says the text "pacer_session_file_none"
    And "save_session_button" cannot be pressed
    And "save_button" can be pressed

  Scenario: Nothing is started with half of whose session it is
    Given a strap is near
    When I open the paced breathing
    Then "start_button" can be pressed
    When I type "2" into "session_number_input"
    Then "session_status" says the text "pacer_session_no_code"
    And "session_status" has the state "error"
    And "start_button" cannot be pressed
    When I type "P-1" into "participant_input"
    Then "session_status" says the text "pacer_session_ready" with "participant=P-1, number=2"
    And "start_button" can be pressed
    When I type "000" into "session_number_input"
    Then "session_status" says the text "pacer_session_bad_number"
    And "start_button" cannot be pressed

  Scenario: The strap's connection is lost while a session runs
    Given a strap is near
    When I open the paced breathing
    And I press "connect_button"
    And I press "start_button"
    And the strap sends "10 3C 00 04 00 04 00 04"
    And the strap goes out of reach
    Then "breathing_notice" says the text "pacer_strap_lost_breathing"
    And "breathing_notice" is shown
    And "word" says the text "pacer_word_rest"
    When 1 second goes by
    And I press "stop_button"
    Then "summary_lost" says the text "pacer_count_value" with "value=1"
    And in part 1 "part_received" says the text "pacer_count_value" with "value=3"
    When I press "again_button"
    Then "strap_status" says the text "pacer_strap_lost"
    And "strap_status" has the state "error"
    When I press "connect_button"
    Then "strap_status" says the text "pacer_strap_connected" with "name=Polar H10 12345678"
    And the person was asked to choose a strap 1 time
    # The next session counts its own lost connections.
    When I press "start_button"
    Then "word" says the text "pacer_word_rest"
    And "breathing_notice" is not shown
    When I press "stop_button"
    Then "summary_lost" says the text "pacer_count_value" with "value=0"

  Scenario: Nothing is started while a strap is half connected
    Given a strap is near
    And the strap will answer late
    When I open the paced breathing
    And I press "connect_button"
    Then "strap_status" says the text "pacer_strap_connecting"
    And "start_button" cannot be pressed
    And "disconnect_button" can be pressed
    When I press "disconnect_button"
    Then "strap_status" says the text "pacer_strap_closed"
    And "start_button" can be pressed

  Scenario: The list of straps is closed without a choice
    Given a strap is near
    And the person will close the list without choosing
    When I open the paced breathing
    And I press "connect_button"
    Then "strap_status" says the text "pacer_failed_chooser"
    And "start_button" can be pressed

  Scenario: A browser without Bluetooth can still run the session
    Given a browser that has no Bluetooth
    When I open the paced breathing
    Then "browser_notice" says the text "browser_unsupported"
    And "connect_button" cannot be pressed
    And "start_button" can be pressed
    When I press "start_button"
    Then "word" says the text "pacer_word_rest"
    And "browser_notice" is not shown

  Scenario: The paced breathing in Italian
    Given a strap is near
    And my browser asks for pages in "it"
    When I open the paced breathing
    Then the page is in "it"
    And "settings" says the text "pacer_settings_value" with "minutes=15"
    And part 2 of the session says the text "pacer_part_paced" with "minutes=5, pace=6, in=5, out=5"
    When I press "start_button"
    Then "word" says the text "pacer_word_rest"
    And "rest_hint" says the text "pacer_rest_hint"
    When 300.2 seconds go by
    Then "word" says the text "pacer_word_in"
    When 5 seconds go by
    Then "word" says the text "pacer_word_out"
    When I press "stop_button"
    Then in part 2 "part_title" says the text "pacer_block_paced_title" with "number=2"

  Scenario: The home page leads to the paced breathing
    Given the API runs
    When I open the home page
    And I press "paced_breathing_link"
    Then the page shown is the paced breathing
