# Keeping the tutorial current

These are the release instructions for the journalist editor. The author of a change owns the explanation and demonstration in the same pull request. No separate assignee or approval is needed.

## Before changing a workflow

Describe the task from a first-time reader’s point of view. What can the reader do, where do they start, what do they see, and what is still their decision? Look at the existing [reader guide](README.md) and the relevant lesson in [the tutorial](../tutorial.html). Follow the journey once with a blank editor and again with a saved example.

| What changed | What to check in the same change |
| --- | --- |
| Starting a review, access, sharing or an article link | Update the editor tour, the own-story instructions, applicable FAQ and failure path. Explain what gets sent, to whom and when. |
| Suggestions, scores or evidence | Update a saved example and its explanation. Show a useful edit, a choice to keep something and a limit of the evidence. Confirm the example still matches the calculation. |
| New or moved controls | Teach the action in context. Check the actual label, keyboard order, narrow screen and placement of the tour. Cover new dynamic controls in the browser journey that opens them. |
| Navigation, artwork, layout or a recording | Review the eight shown scenes and phone layout. Refresh the recording if its screen, words, target or interaction have changed. |
| A new task | Add a working example or extend a related one, a task link in the reader guide and an observable test. Keep stable lesson links that people already have. |
| Integration, installation or an option unavailable on some sites | Explain where the feature is available. Update the relevant installation or integration guide. Keep public lessons useful without accounts, special access or a paid request. |

## Check the candidate

Use the [project setup](../AGENTS.md) for Bun, Node, Python and the locked browser test dependencies. From the repository root run `python3 -B scripts/check_tutorial.py`. The checks use fictional material, saved readings and a simulated reviewer. They require no API key. The public deployment command runs the check against the actual staged pages before upload. Distribution also exercises the lessons on a phone in WebKit and checks the packaged installation.

The lesson markup is the inventory. A section with `data-teaches` names the editor controls it covers, using their IDs, a radio group and value or the documented special keys. Controls on the comparison page use a `compare:` prefix. Link that section from the reader guide. For controls quoted by name, mark the exact words with `data-control` so the check compares them with the real label. Use `data-guide` for shared labels in the written guide. The checks report the missing control, link or stale words. Fix the instruction or workflow that drifted. A list of IDs by itself cannot teach a feature.

The recording check replays the actual eight steps against the packaged practice review. It compares what was selected, the demonstrated text, the captions and the video file with the recording evidence. To make a new film, export an offline kit, then run `node scripts/record-tutorial.mjs NEW_DIRECTORY/tutorial.html OUTPUT/footbridge-tour.mp4` with FFmpeg installed. Use a fresh output folder. Review the film beside the working editor. Copy the new movie to the root and the recorder’s matching **footbridge-tour.json** to the learning folder together. Run the checks again.

## Release evidence

In the PR, identify the task, the lesson link, the example you tried and what a first-time reader should see. For an internal change that leaves the reader experience unchanged, one sentence explaining that is enough. On release, verify the deployed build ID, direct tutorial links, film playback, tour, saved exercises and downloads. Try the journey without signing in on a phone and a desktop. Keep the offline kit tied to the same revision.

A test can catch a renamed control or a stale demonstration. It cannot tell whether an explanation will mislead a journalist. Read it from a newcomer’s point of view, including what a reader should do when the result is wrong.
