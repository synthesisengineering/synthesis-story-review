# Review a story in ChatGPT

Synthesis Story Review gives you a second read on a draft or a published story. You can try its editorial questions in an ordinary ChatGPT conversation without installing anything. To follow a rating back to a passage and try an edit side by side with the original, open the [Story Review editor](https://storyreview.synthesiswork.org/).

## Try a complete story

1. Start a new chat and paste the [five-dimension review instructions](claude-project.md#instructions-to-copy). The same plain-text instructions work in either chat service.
2. Add your article under **Draft**. State who will read it. If you want claims checked against a notice, interview or other record, paste the relevant words under **Source**, with a name for the record. Use material you can share under your ChatGPT account’s data settings.
3. Read the passage behind the lowest rating. Decide whether the suggested edit would help your reader. Each of the five qualities gets a word and points out of 100 when the text supports a judgment. The story average gives all five equal weight and appears only when all five have points. Even a sentence the reviewer praises can contain a claim that needs reporting. Compare its wording with the source before filing. [See how to check a suggestion against a notice](claude-project.md#check-the-reading).

For a first exercise, try the [fictional full-length library feature and reporting record](https://storyreview.synthesiswork.org/article-example.html). Compare the model’s advice about the attendance figures with the wording of the gate log. Could a returning visitor count twice?

The chat instructions call for a calculator when showing the average. A chat without one can give you the five scores and their arithmetic expression. The web editor calculates the result directly.

## Which plugin do I have?

Check the version in your plugin details. Both editions supply the editorial questions and a calculator for the five ratings. Your chat provider receives what you paste into the conversation. Follow your newsroom’s rules before sharing any reporting.

- **Standalone 1.1.2** runs in your chat host. Select the plugin in a new chat, then add your draft and any reporting you can share. [Standalone privacy policy](chat-privacy.md).
- **Connected 1.2.0** adds a fictional library story and two tools that compare public records. Read [what leaves the chat](https://storyreview-mcp.synthesiswork.org/privacy) before using a tool. For a review confined to the conversation, disable the connection or use the plain instructions above.

If an older SlopCheck plugin returns a five-position scale, paste the [current instructions](claude-project.md#instructions-to-copy) to request the updated scoring.

## Try the connected edition with a public record

The library gate counted 12 entries one Thursday and 24 the next. Could you write that twice as many people came? [Try the exercise in your browser](https://storyreview-mcp.synthesiswork.org/) without installing a plugin. If you have the connected edition in ChatGPT, select it and ask the same question through the worked review.

> Open Thursday after six in Story Review. Show me what to change, what to keep and whom to call, with the five ratings and the evidence.

The example loads a saved review without asking you for a draft. Look for the brass key, the two reporting questions and the gate log. The count rose, but the observation period grew from one hour to three. One visitor could enter twice. The librarian may have records of distinct visitors. The man at the scanner can tell you what the extra time let him do.

For your own comparison, check the proposed fields. A count check sends two numbers, their unit and both durations. A board check sends two action categories and whether the proposal and time match. Read the original notice yourself before changing a sentence. Keep private figures, quotes, names and passwords out of tool calls.

## Inspect the plugin

Both editions use the [editorial instructions](claude-project.md#instructions-to-copy) and [calculator](chat_score.py). From the repository root, build either ZIP with a new output filename.

- [Standalone listing](chat-plugin/plugin.json) and [instructions](chat-plugin/intro.md) — `python3 scripts/build_chat_plugin.py story-review.zip`
- [Connected listing](chat-plugin/connected.json), [tool instructions](chat-plugin/connected.md) and [service guide](../hosting/reporting/README.md) — `python3 scripts/build_chat_plugin.py --connected story-review-connected.zip`

The [standalone](../tests/test_chat_plugin.py) and [connected](../tests/test_connected_chat.py) package tests inspect the archives. Building a ZIP leaves publication to the maintainer.
