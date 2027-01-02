Feature: The marks say where each repetition of a phrase begins and ends
  A person opens a recording saved by the speech recording and sees the
  opening of the lips and the loudness of the voice over its time. The
  page proposes a start and an end for each repetition, and the person
  corrects them: only a person knows where a phrase began. From the marks
  the page works out the spatiotemporal index with the shared rules, and
  the marks are saved in a file of their own. The recording of these
  scenarios is made up: a drawn face whose lips open three times in each
  of four repetitions, 400 ms an opening, and a voice that is a number.
  Nothing of it leaves the page. The two indexes named here, 5.8 with the
  marks as proposed and 30.9 with one start moved by a fifth of a second,
  are what the reference rules of the shared repository give for the same
  recording and marks.

  Background:
    Given the API runs

  Scenario: Before a recording is opened
    When I open the marks
    Then "state_status" says the text "marks_state_none"
    And "state_status" has the state "waiting"
    And "add_button" cannot be pressed
    And "save_button" cannot be pressed
    And "recording_select" cannot be pressed
    And "log_phrase" says the text "marks_unknown"
    And "index_value" says the text "marks_unknown"
    And "index_taken" says the text "marks_unknown"
    And "index_signal" says the text "marks_signal_value" with "upper=0, lower=17, left=33, right=263"
    And "index_settings" says the text "marks_settings_value" with "points=1,000, first=20, step=20, values=1,000, gap=50"
    And "hint_status" says the text "marks_hint_none"
    And "video_status" says the text "marks_video_no_log"
    And "video_input" cannot be pressed
    And "player" is not shown
    And 0 repetitions are listed
    And the drawing shows nothing
    And the page looks as its style says
    And leaving the page does not ask before anything happened

  Scenario: A recording is opened and its repetitions are proposed
    When I open the marks
    And I choose a made-up recording
    Then "state_status" says the text "marks_state_open" with "name=speech-recording-20270101T102030Z.jsonl"
    And "state_status" has the state "ok"
    And "log_phrase" says the text "marks_phrase_value" with "phrase=Buy Bobby a puppy"
    And "log_length" says the text "marks_seconds_value" with "value=9"
    And "log_pictures" says the text "marks_count_value" with "value=226"
    And "log_not_taken" says the text "marks_count_value" with "value=0"
    And 4 repetitions are listed
    And repetition 1 starts at "1.100" and ends at "1.900"
    And repetition 4 starts at "7.100" and ends at "7.900"
    And in repetition 1 "repetition_title" says the text "marks_repetition_title" with "number=1"
    And in repetition 1 "repetition_given" says the text "marks_given_taken" with "length=800, pictures=20"
    And in repetition 1 "repetition_given" has the state "ok"
    And in repetition 1 "repetition_origin" says the text "marks_origin_proposed"
    And "index_value" says the text "marks_index_value" with "value=5.8"
    And "index_taken" says the text "marks_taken_value" with "taken=4, all=4"
    And the drawing shows the lips, how fast they move and the voice, with 8 marks on 4 bands
    And the repetitions are laid over one another in 4 lines, 0 of them chosen
    And "add_button" can be pressed
    And "save_button" can be pressed
    And "recording_select" cannot be pressed
    And leaving the page does not ask before anything happened

  Scenario: A mark is typed, and the index follows
    When I open the marks
    And I choose a made-up recording
    And I type "1.3" as the start of repetition 1
    Then repetition 1 starts at "1.300" and ends at "1.900"
    And in repetition 1 "repetition_given" says the text "marks_given_taken" with "length=600, pictures=15"
    And in repetition 1 "repetition_origin" says the text "marks_origin_moved"
    And in repetition 2 "repetition_origin" says the text "marks_origin_proposed"
    And "index_value" says the text "marks_index_value" with "value=30.9"
    And "index_taken" says the text "marks_taken_value" with "taken=4, all=4"
    And leaving the page asks first

  Scenario: What is typed and is no time changes nothing
    When I open the marks
    And I choose a made-up recording
    And I type "-" as the end of repetition 2
    Then repetition 2 starts at "3.100" and ends at "3.900"
    And in repetition 2 "repetition_origin" says the text "marks_origin_proposed"
    And leaving the page does not ask before anything happened

  Scenario: A click on the drawing puts the chosen mark there
    When I open the marks
    And I choose a made-up recording
    And I choose the end of repetition 1
    Then "hint_status" says the text "marks_hint_end" with "number=1"
    And the repetitions are laid over one another in 4 lines, 1 of them chosen
    When I click the drawing at 2.05 seconds
    Then repetition 1 starts at "1.100" and ends at "2.050"
    And in repetition 1 "repetition_origin" says the text "marks_origin_moved"
    And leaving the page asks first

  Scenario: The drawing is moved along to the mark that is chosen
    When I open the marks
    And I choose a made-up recording
    Then the start of repetition 1 can be seen in the drawing
    When I choose the end of repetition 4
    Then "hint_status" says the text "marks_hint_end" with "number=4"
    And the end of repetition 4 can be seen in the drawing
    When I choose the start of repetition 1
    Then the start of repetition 1 can be seen in the drawing

  Scenario: A click on the drawing moves nothing before a mark is chosen
    When I open the marks
    And I choose a made-up recording
    And I click the drawing at 2.05 seconds
    Then repetition 1 starts at "1.100" and ends at "1.900"
    And "hint_status" says the text "marks_hint_none"
    And leaving the page does not ask before anything happened

  Scenario: A repetition whose marks give no record is left out, and the page says why
    When I open the marks
    And I choose a made-up recording
    And I type "1.5" as the end of repetition 2
    Then in repetition 2 "repetition_given" says the text "marks_given_no_length"
    And in repetition 2 "repetition_given" has the state "error"
    And "index_taken" says the text "marks_taken_value" with "taken=3, all=4"
    And the repetitions are laid over one another in 3 lines, 0 of them chosen
    When I type "60" as the end of repetition 3
    Then in repetition 3 "repetition_given" says the text "marks_given_outside"
    And "index_taken" says the text "marks_taken_value" with "taken=2, all=4"
    When I type "3.9" as the end of repetition 2
    Then in repetition 2 "repetition_given" says the text "marks_given_taken" with "length=800, pictures=20"
    And "index_taken" says the text "marks_taken_value" with "taken=3, all=4"

  Scenario: Repetitions are removed and one is added
    When I open the marks
    And I choose a made-up recording
    And I remove repetition 2
    Then 3 repetitions are listed
    And repetition 2 starts at "5.100" and ends at "5.900"
    And "index_taken" says the text "marks_taken_value" with "taken=3, all=3"
    When I press "add_button"
    Then 4 repetitions are listed
    And repetition 1 starts at "0.000" and ends at "1.000"
    And in repetition 1 "repetition_origin" says the text "marks_origin_added"
    And in repetition 1 "repetition_given" says the text "marks_given_flat"
    And "hint_status" says the text "marks_hint_start" with "number=1"
    And "index_taken" says the text "marks_taken_value" with "taken=3, all=4"
    When I remove repetition 4
    And I remove repetition 3
    Then 2 repetitions are listed
    And "index_value" says the text "marks_index_too_few"
    And "index_taken" says the text "marks_taken_value" with "taken=1, all=2"

  Scenario: The marks are saved, with where each comes from
    When I open the marks
    And I choose a made-up recording
    And I type "1.3" as the start of repetition 1
    And I remove repetition 3
    And I press "add_button"
    And I press "save_button"
    Then the marks are saved in a file named "speech-marks-20270101T102030Z-1.json"
    And the saved marks name the recording that was chosen, by its name and the fingerprint of its bytes
    And the saved marks are of recording 1, the phrase "Buy Bobby a puppy"
    And the saved marks are "5000-6000 added, 6300-6900 moved, 8100-8900 proposed, 12100-12900 proposed"
    And the saved marks give 3 records and leave out "flat-record"
    And the index in the saved marks is the one the page shows, with the settings it was worked out with
    And the saved marks hold no point of a face and no sound
    And leaving the page does not ask

  Scenario: A file with two recordings
    When I open the marks
    And I choose a made-up file of two recordings
    Then "recording_select" can be pressed
    And 4 repetitions are listed
    When I choose recording 2 of the file
    Then 2 repetitions are listed
    And "log_phrase" says the text "marks_phrase_value" with "phrase=Mommy bakes pot pies"
    And repetition 1 starts at "1.100" and ends at "1.900"
    And "index_taken" says the text "marks_taken_value" with "taken=2, all=2"
    When I press "save_button"
    Then the marks are saved in a file named "speech-marks-20270101T102030Z-2.json"
    And the saved marks are of recording 2, the phrase "Mommy bakes pot pies"
    And the saved marks are "21100-21900 proposed, 23100-23900 proposed"

  Scenario: A recording saved without its video is marked from the drawing alone
    When I open the marks
    And I choose a made-up recording
    Then 4 repetitions are listed
    And "video_status" says the text "marks_video_not_kept"
    And "video_input" cannot be pressed
    And "player" is not shown
    And in repetition 1 "repetition_play" cannot be pressed
    When I press "save_button"
    Then the saved marks name no video

  Scenario: A repetition is seen and heard from its start to its end
    When I open the marks
    And I choose a short made-up recording that names its video
    Then 2 repetitions are listed
    And repetition 2 starts at "2.100" and ends at "2.900"
    And "video_status" says the text "marks_video_none" with "file=speech-recording-20270101T102030Z-1.webm"
    And "video_status" has the state "waiting"
    And "video_input" can be pressed
    And "player" is not shown
    And in repetition 2 "repetition_play" cannot be pressed
    When I choose the video of that recording
    Then "video_status" says the text "marks_video_open" with "name=speech-recording-20270101T102030Z-1.webm"
    And "video_status" has the state "ok"
    And "player" is shown
    And in repetition 2 "repetition_play" can be pressed
    When I play repetition 2
    Then the video played from 2.1 seconds of the recording and stopped at 2.9 seconds, and the moving line with it
    When I choose the start of repetition 1
    Then the video shows the picture of 0.5 seconds of the recording, and the moving line stands there
    When I type "0.8" as the start of repetition 1
    Then the video shows the picture of 0.8 seconds of the recording, and the moving line stands there
    When I press "save_button"
    Then the saved marks name the video by its name and the mark of its bytes, and say it was open
    And the saved marks hold no point of a face and no sound

  Scenario: A video of another recording is refused
    When I open the marks
    And I choose a short made-up recording that names its video
    And I choose a video of another recording
    Then "video_status" says the text "marks_video_other"
    And "video_status" has the state "error"
    And "player" is not shown
    And in repetition 1 "repetition_play" cannot be pressed
    When I choose a file that is no video as the video
    Then "video_status" says the text "marks_video_other"
    When I choose the video of that recording
    Then "video_status" says the text "marks_video_open" with "name=speech-recording-20270101T102030Z-1.webm"
    And "player" is shown
    When I press "save_button"
    Then the saved marks name the video by its name and the mark of its bytes, and say it was open
    # Another recording is not this video's.
    When I choose a made-up recording
    Then "video_status" says the text "marks_video_not_kept"
    And "player" is not shown
    And in repetition 1 "repetition_play" cannot be pressed

  Scenario: A log that does not name its video takes the file the person chooses
    When I open the marks
    And I choose a short made-up recording whose video the log does not name
    Then "video_status" says the text "marks_video_unnamed"
    And "video_input" can be pressed
    When I choose a file that is no video as the video
    Then "video_status" says the text "marks_video_not_read"
    And "video_status" has the state "error"
    And "player" is not shown
    When I choose the video of that recording
    Then "video_status" says the text "marks_video_open" with "name=speech-recording-20270101T102030Z-1.webm"
    And in repetition 1 "repetition_play" can be pressed

  Scenario: A file that is no recording is said, and another can be chosen after it
    When I open the marks
    And I choose a file that is no recording
    Then "state_status" says the text "marks_state_not_a_log"
    And "state_status" has the state "error"
    And 0 repetitions are listed
    And "save_button" cannot be pressed
    And "add_button" cannot be pressed
    When I choose a made-up recording
    Then "state_status" says the text "marks_state_open" with "name=speech-recording-20270101T102030Z.jsonl"
    And 4 repetitions are listed
    When I choose the start of repetition 2
    And I type "3.2" as the start of repetition 2
    And I choose a file that is no recording
    Then "state_status" says the text "marks_state_not_a_log"
    And 0 repetitions are listed
    And the drawing shows nothing
    And "hint_status" says the text "marks_hint_none"
    And "index_value" says the text "marks_unknown"
    And "save_button" cannot be pressed

  Scenario: A recording without the points of the lips
    When I open the marks
    And I choose a made-up recording whose pictures lack the points of the lips
    Then "state_status" says the text "marks_state_points"
    And "state_status" has the state "error"
    And 0 repetitions are listed
    And "save_button" cannot be pressed

  Scenario: The page in Italian, reached from the home page
    Given my browser asks for pages in "it-IT,it;q=0.9,en;q=0.8"
    When I open the home page
    And I press "speech_marks_link"
    Then the page shown is the marks
    And the page is in "it"
    And "state_status" says the text "marks_state_none"
    And "index_settings" says the text "marks_settings_value" with "points=1000, first=20, step=20, values=1000, gap=50"
