# The model of the face tracker

`face_landmarker.task` is the model MediaPipe's Face Landmarker works
with: a bundle of three models, one that finds a face in a picture, one
that finds 478 points on it, and one the pages do not use.

| | |
|---|---|
| Taken from | `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task` |
| Taken on | 1 January 2027 |
| Last changed there | 3 May 2023 |
| Size | 3,758,596 bytes |
| SHA-256 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| Made by | Google |
| Licence | Apache License 2.0, as the model cards of its three models link to |

It is kept here, and not fetched when a page is opened, for two reasons.
A page of this platform asks nothing of another computer, and a scenario
holds it to that. And a recording is made with one model, known by its
hash: the page writes the hash of the bytes it handed the tracker into
every log, and a model that changed would show there.

It is not edited. To take another, replace the file, write its facts
here, and expect the numbers of a recording to change with it.
