Feature: The speech recording keeps where the lips were and how loud the voice was
  A person says one phrase several times in front of the camera and the
  microphone. The page finds the face in every picture and measures the
  sound a hundred times a second, and what its log keeps of a recording
  is numbers: no picture and no sound. The video and the sound themselves
  are kept beside it, in a file of their own, unless the person says not
  to: with them each repetition can be seen and heard when it is marked.
  The camera and the microphone of
  these scenarios are not there: the page is given a drawing with no face
  in it and a steady tone. The face tracker and the measure of the sound
  are the real ones, run from the files of this server.

  Scenario: Before the camera is turned on
    Given a camera and a microphone are there
    When I open the speech recording
    Then "state_status" says the text "speech_state_idle"
    And "turn_on_button" can be pressed
    And "turn_off_button" cannot be pressed
    And "start_button" cannot be pressed
    And "stop_button" cannot be pressed
    And "save_button" cannot be pressed
    And "browser_notice" is not shown
    And "camera_facts" says the text "speech_unknown"
    And "live_face" says the text "speech_unknown"
    And "tally_pictures" says the text "speech_unknown"
    And "tally_video" says the text "speech_video_none"
    And "save_video_button" cannot be pressed
    And the page looks as its style says
    And leaving the page does not ask before anything happened

  Scenario: The camera and the microphone are turned on
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    Then "state_status" says the text "speech_state_ready"
    And "state_status" has the state "ok"
    And "camera_facts" says the text "speech_camera_value" with "width=640, height=480, rate=30"
    And "live_face" says the text "speech_face_not_seen"
    And "live_lips" says the text "speech_unknown"
    And "live_level" says the text "speech_level_value" with "value=-23"
    And "turn_on_button" cannot be pressed
    And "turn_off_button" can be pressed
    And the camera and the microphone were asked for 1 time

  Scenario: No recording without a phrase
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    Then "state_status" says the text "speech_state_ready"
    And "start_button" cannot be pressed
    When I type "   " into "phrase_input"
    Then "start_button" cannot be pressed
    When I type "Buy Bobby a puppy" into "phrase_input"
    Then "start_button" can be pressed

  Scenario: A recording is made and saved
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    And I type "Buy Bobby a puppy" into "phrase_input"
    And I press "start_button"
    Then "state_status" says the text "speech_state_recording"
    And "start_button" cannot be pressed
    And "phrase_input" cannot be pressed
    And "keep_input" cannot be pressed
    And "tally_video" says the text "speech_video_running"
    And "save_video_button" cannot be pressed
    When I wait 1.5 seconds
    And I press "stop_button"
    Then "state_status" says the text "speech_state_ready"
    And "save_video_button" can be pressed
    And leaving the page asks first
    When I press "save_button"
    Then a file is saved whose name starts with "speech-recording-" and ends with "Z.jsonl"
    And the saved file's first line names the format "open-tests/biofeedback-speech-recording-log"
    And the saved file's types, in no order, are "asked, camera-on, tracker-ready, meter-ready, recording-started, video-started, video-running, clock, picture, loudness, recording-ended, video-ended"
    And the saved file's line of the type "recording-started" says "number=1, phrase=Buy Bobby a puppy"
    And the saved file's line of the type "recording-ended" says "number=1, reason=stopped"
    And the saved file has more than 20 lines of the type "picture"
    And the saved file has more than 100 lines of the type "loudness"
    And the saved recording holds numbers only, in windows of sound that follow one another
    And the saved file says which tracker ran and with which model
    And leaving the page asks first
    When I press "save_video_button"
    Then the video of recording 1 is saved as the file the log names, by its name, its size and the mark of its bytes
    And the saved video can be played: it holds the camera's picture and the sound, for about as long as the recording lasted
    And "tally_video" says the text "speech_video_saved" with "count=1"
    And "save_video_button" cannot be pressed
    And leaving the page does not ask

  Scenario: Numbers only, when the person says so
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    And I type "Buy Bobby a puppy" into "phrase_input"
    And I untick "keep_input"
    And I press "start_button"
    Then "state_status" says the text "speech_state_recording"
    And "tally_video" says the text "speech_video_none"
    When I wait 0.5 seconds
    And I press "stop_button"
    Then "save_video_button" cannot be pressed
    When I press "save_button"
    Then the saved file's types, in no order, are "asked, camera-on, tracker-ready, meter-ready, recording-started, clock, picture, loudness, recording-ended"
    And no video was kept, and the log names none
    And leaving the page does not ask

  Scenario: Turning off ends a recording and gives the camera back
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    And I type "Buy Bobby a puppy" into "phrase_input"
    And I press "start_button"
    And I wait 0.3 seconds
    And I press "turn_off_button"
    Then "state_status" says the text "speech_state_idle"
    And the camera and the microphone were given back
    And "turn_on_button" can be pressed
    And "live_face" says the text "speech_unknown"
    When I press "save_button"
    Then the saved file's line of the type "recording-ended" says "number=1, reason=turned-off"
    And the saved file has 1 line of the type "off"
    And the saved file has 1 line of the type "video-ended"
    And "save_video_button" can be pressed

  Scenario: The person does not allow the camera
    Given a camera and a microphone are there
    And the browser will answer the asking with "NotAllowedError"
    When I open the speech recording
    And I press "turn_on_button"
    Then "state_status" says the text "speech_failed_not_allowed"
    And "state_status" has the state "error"
    And "turn_on_button" can be pressed
    And "start_button" cannot be pressed
    When I press "save_button"
    Then the saved file's line of the type "failed" says "reason=CAMERA_NOT_ALLOWED"

  Scenario: The computer has no camera
    Given a camera and a microphone are there
    And the browser will answer the asking with "NotFoundError"
    When I open the speech recording
    And I press "turn_on_button"
    Then "state_status" says the text "speech_failed_not_found"

  Scenario: The camera stops by itself while a recording runs
    Given a camera and a microphone are there
    When I open the speech recording
    And I press "turn_on_button"
    And I type "Buy Bobby a puppy" into "phrase_input"
    And I press "start_button"
    And I wait 0.3 seconds
    And the camera stops by itself
    Then "state_status" says the text "speech_state_lost"
    And "state_status" has the state "error"
    And the camera and the microphone were given back
    And "turn_on_button" can be pressed
    When I press "save_button"
    Then the saved file's line of the type "recording-ended" says "number=1, reason=MEDIA_ENDED"
    And the saved file has 1 line of the type "lost"
    And the saved file has 1 line of the type "video-ended"

  Scenario: A browser that cannot record
    Given a browser that has no camera to ask for
    When I open the speech recording
    Then "browser_notice" is shown
    And "browser_notice" says the text "speech_browser_unsupported"
    And "turn_on_button" cannot be pressed

  Scenario: The page in Italian, reached from the home page
    Given the API runs
    And my browser asks for pages in "it-IT,it;q=0.9,en;q=0.8"
    When I open the home page
    And I press "speech_recording_link"
    Then the page shown is the speech recording
    And the page is in "it"
    And "state_status" says the text "speech_state_idle"
