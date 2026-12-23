# Story Review reporting tools

A reporter can try a complete feature in ChatGPT or Codex and check two kinds of claims. A count of entries can include a returning visitor. A notice that schedules discussion leaves the timing of a vote open. These checks complement a writing review in the conversation.

The connected ZIP uses the [Codex layout accepted by OpenAI](https://developers.openai.com/plugins/deploy/submission). The root MCP file declares a public HTTPS server with no login. The portable Agent Plugins 1.0 MCP schema accepts a transport type, URL and headers, but does not allow the server-specific authentication extension required by the directory. The standalone ZIP uses the portable format and has no server.

## Boundaries

- `get_library_review` accepts no arguments. It returns the fictional [library feature](../../library-reading.mjs), records and saved editorial ratings. The question about the board and the interview prompt run through the editor's [reporting rules](../../writer-review.mjs). This example is independent of the writing review for a writer’s own article.
- `compare_attendance_counts` compares public tallies using five fields. Count the same unit each time. Durations are whole minutes. Entry rates have units of crossings per hour. Distinct visitors have no hourly rate. A zero baseline has no percentage change.
- `compare_board_actions` compares labels the writer and host identified. Confirm the actual source words separately. There is no input field for a quotation, draft, name, URL or access token.
- The host still processes the conversation. A request reaches Cloudflare before validation. Do not use private material in calls. The service does not log content, maintain a database, make outbound model requests or spend the browser editor's allowance. Its public tools have no authority to access a private installation.
- This Worker has its own hostname and no binding to the editor, the private [stdio adapter](../MACHINE-REVIEW.md), the email Worker or a model credential. Review the [privacy notice](site/privacy.html) and [terms](site/terms.html) before any change to the fields or operator.

## Check the comparison in a chat

Suppose a library counts 24 distinct visitors one Thursday and 36 during the same two hours a week later. The later count is 12 higher, 1.5 times the first count, a 50% increase. One person could visit in both hours and count only once for the entire period. Ask for separate hourly counts before reporting an hourly average.

In a host that renders [MCP Apps](https://developers.openai.com/plugins/build/chatgpt-ui), the attendance tool offers a comparison beside the conversation. Open **What can I report?** to see the evidence and limits. When the periods differ in length, the comparison shows both durations and leaves out the ratio and percentage. With a starting count of zero, neither relative measure is defined.

The view reads the tool result supplied by the host. It makes no network requests, stores no figures and has no controls for sending messages. The other two tools have no view. A text client still receives the explanation and structured data. Check the host’s own wording separately. A client can omit a figure when summarizing a correct result.

## Build and test

Run from the repository root with Node 22 or later, Python 3.9 or later and Wrangler 4.93.1. Use an empty output directory. The Python builder refuses to overwrite a ZIP.

~~~sh
npm ci --prefix hosting --ignore-scripts --no-audit --no-fund
npm ci --prefix tests/browser --ignore-scripts --no-audit --no-fund
python3 -B -m unittest discover -s tests -p 'test_*chat*.py'
node --test hosting/tests/reporting-mcp.test.mjs
node --test tests/browser/attendance-view.test.mjs
STORY_REVIEW_TEST_BROWSER=webkit node --test tests/browser/attendance-view.test.mjs
python3 -B scripts/build_chat_plugin.py --connected "$OUTPUT/synthesis-story-review-1.2.0.zip"
wrangler dev --local --config hosting/reporting/wrangler.toml --ip 127.0.0.1 --port 8787
~~~

The comparison tests use a local host with a sandboxed frame. Install the locked browser test dependencies and the corresponding Chromium and WebKit browsers first. For a live host test, use the same public example and inspect both the card and the written answer. Check for the three measures, comparable periods and the absence of an unsupported hourly estimate or claim about cause.

With the Worker running, use another terminal in the repository. Install the browser versions matching the lockfile in `tests/browser`. The official client reads the connection in the actual ZIP. It accepts only loopback for local testing and the named product origin for a live check.

~~~sh
node hosting/reporting/trial.mjs http://127.0.0.1:8787 "$OUTPUT/synthesis-story-review-1.2.0.zip" "$OUTPUT"
node tests/browser/reporting.mjs http://127.0.0.1:8787 "$OUTPUT" --record
ffmpeg -n -i "$OUTPUT/walkthrough.webm" -an -c:v libx264 -pix_fmt yuv420p -crf 16 -movflags +faststart "$OUTPUT/walkthrough.mp4"
~~~

The recording covers the reporting tools directly, including three examples that stay on the page. It does not simulate chat-provider behavior. Inspect the recording and include it as `site/walkthrough.mp4` in the release. Run an independent dry build of the completed Worker. Inspect the domain, files, rate limit, disabled preview URLs and absence of credentials. Deploy only with the operator’s authorization.

## Operations

The publisher maintains the service. A new operator must provide their own domain, rate limit namespace, contact details, policies and monitoring. Keep any hostname challenge separate from the source package. Never replace another service's verification token. Domain verification follows the portal's specific challenge.

For [OpenAI domain verification](https://developers.openai.com/plugins/deploy/submission), confirm that the portal names the origin in the plugin’s MCP configuration. Check who owns the target and whether a challenge is already in use. On the dedicated Worker, set `OPENAI_APPS_CHALLENGE` to the one public proof supplied for that hostname. Keep the value out of Git and the ZIP. Verify the exact bytes of the HTTPS response at `/.well-known/openai-apps-challenge` against the portal before connecting. The service returns 404 on other hosts and when the proof is absent or contains whitespace.

Check `GET /health` for the expected service name, version and active flag. Check `tools/list` and exercise the example from an external MCP client to prove functionality. Health alone cannot prove the content of a reply. The edge rate limiter is per connecting address and location. A host may share an address among many writers. A limited client gets HTTP 429 and a retry interval. For an incident, an authorized operator can set ENABLED to false to pause MCP calls. The health check should return 503. Recheck the public endpoint and the editor independently.

Use a fresh output folder for the live test. Replace the loopback origin with the exact origin from the ZIP and omit `--record`. Never send deliberately invalid requests or private stories to production. Verify all five tool cases, the three local-only cases, both screens and the recording. Repeat the prompts in the intended chat host before directory submission. Inspect the actual arguments and keep chat-host findings separate from these direct transport tests.
