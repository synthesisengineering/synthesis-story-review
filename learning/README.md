# A second read for a story you know

Synthesis Story Review gives writers and editors an AI reading of a draft. You can follow a suggestion to the words that prompted it, compare a claim with a record and decide which passages to keep. The writer and editor own the final decisions.

| What you want to do | Where to start | What to take away |
| --- | --- | --- |
| See an edit in about a minute | [Watch the captioned example](https://storyreview.synthesiswork.org/tutorial.html#film) or [download the film](../footbridge-tour.mp4) | How to change advice without changing a fact |
| Try the first edit | [Two-minute exercise](https://storyreview.synthesiswork.org/tutorial.html#first-read) | A lead, a detail to keep and a question |
| Work in the editor | [Practice on a service story](https://storyreview.synthesiswork.org/tutorial.html#practice) | Which words the reader can act on |
| Edit a complete feature | [Thursday after six](https://storyreview.synthesiswork.org/article-example.html) | A defensible claim and a reason to preserve a scene |
| Review your own writing | [Walk through the editor](https://storyreview.synthesiswork.org/#tour) | What goes to the reviewer and how to ask a useful question |
| Compare editorial calls | [Worksheet](https://storyreview.synthesiswork.org/tutorial.html#desk-card) | A decision and supporting evidence to discuss |
| Investigate a result | [Task guide](https://storyreview.synthesiswork.org/tutorial.html#field-guide) | How to read the ratings, compare drafts or check a quotation |
| Show what the tool missed | [Feedback example](https://storyreview.synthesiswork.org/tutorial.html#feedback) | A specific observation another editor can use |

For a story of your own, [walk through a submission](https://storyreview.synthesiswork.org/tutorial.html#own-story), [check a link or a publisher edition](https://storyreview.synthesiswork.org/tutorial.html#link-help) or [choose a reviewer](https://storyreview.synthesiswork.org/tutorial.html#methods). Afterward you can [save an editorial record](https://storyreview.synthesiswork.org/tutorial.html#save-review) or [compare two drafts](https://storyreview.synthesiswork.org/tutorial.html#compare-drafts).

You can paste a draft and a source while the review controls load. The editor waits for you to choose **Review my draft**. Read the name of the service beside the button before you send anything. If the button stays unavailable, save a copy of your work before reloading the page.

## Read once before the reviewer does

Imagine a parent walking a child to school. A notice says the Mill Street footbridge will close for the morning. The story opens by asking whether you’re walking across Mill Street. A parent crossing at street level could take an unnecessary detour. Naming the footbridge fixes that. The word “signed” earns its place in the directions because it gives a walker something to look for.

That’s the habit worth practicing. Ask what a reader could misunderstand, find the precise words and decide what would improve them. A high score can coexist with a factual mistake. A clumsy sentence might contain the detail a reader needs most.

## Teach this in ten minutes

Have two editors work from the same version of a familiar published story. With a group, form pairs. The fictional library feature works when you don’t have a story ready. Give everyone a separate copy of the worksheet.

1. **Two minutes alone.** Read before opening the feedback. Write a first edit and a sentence you would defend. In the library example, use the [original story](https://storyreview.synthesiswork.org/article-example.html#original-story) and [two records](https://storyreview.synthesiswork.org/article-example.html#original-record).
2. **Four minutes on one reading.** Share the same result. Ask each person to find one helpful note and one they’d question. Follow each to the actual passage. Open the source before deciding whether the reviewer has a point. If you made a change, reread the paragraph around it.
3. **Four minutes together.** Compare the choices you made alone. Read the two versions aloud. Ask what changes for the reader, what you would ask the reporter and which decision you would make differently next time.

For a solo session, fold the paper or cover your notes before viewing the review. Then compare your first impressions. If you already know the examples, try the [schools headline](https://storyreview.synthesiswork.org/tutorial.html#new-case) before opening the suggested answer.

## Try a review on your own site

Open **Your draft**. Paste a copy of a story, or paste a public link and check the text in **Preview article**. If a site offers a partial story, paste the text you have permission to use. A publisher can authorize its own installation to retrieve a complete edition.

After adding the text, ask one question about your audience. Select **Add reporting** for a claim check. Give each record a name and include enough of the surrounding language to preserve its meaning. Identify the AI service by **Review my draft** before sharing the material. Reviewer choices and funding vary by site. Your saved practice exercises need neither a reviewer account nor a paid request.

Open a rating and read the passage in context. **Keep** preserves wording. **Adapt** lets you write an alternative. Read what the button will do before choosing **Use**. Some suggestions add a task to the editing list. An offered replacement can change your working copy. Take the final version back to your own editing system.

A source only answers the question it addresses. A posting about opening hours can establish the schedule. To verify how the change affected a resident, interview the resident. Open **Take questions offline** when it appears, select the questions you want and download the notebook. Save any notes you need before closing it.

## When the reviewer gets it wrong

A useful report is short. Describe the suggestion, the better decision and what a reader gains. Where the editor offers **Feedback**, check the preview and choose **Copy feedback**. Paste it into a private message for your editor or the person who invited you. A [public issue](https://github.com/synthesisengineering/synthesis-story-review/issues/new?template=editorial-feedback.md) should use public or invented material. A rating or a change in points alone is hard to act on.

## Run a workshop offline

With the repository’s locked dependencies, Bun and Playwright Chromium installed as described in the [contribution guide](../AGENTS.md), run `node scripts/package-tutorial.mjs NEW_DIRECTORY` from the root. Open `tutorial.html` inside the resulting folder, or distribute that folder as a ZIP. Keep the files together. The package contains the guided editor with a fictional draft, the saved readings, the captioned film and its text, a comparison, a printable worksheet and the license. The offline tour omits the live submission module. Notes stay in the tab until you copy, print or download them.

Run `node --test tests/browser/tutorial.test.mjs` to check both interaction and privacy. After packaging, run `node tests/browser/offline-tutorial.mjs NEW_DIRECTORY` with Chromium and WebKit installed to verify both examples with network access blocked. To refresh the film after the teaching copy or controls change, run `node scripts/record-tutorial.mjs NEW_DIRECTORY/tutorial.html NEW_MOVIE.mp4` with FFmpeg on the path. It reads the eight descriptions from the tutorial, exercises the saved review, checks that the edit worked and records only the fictional exercise. Inspect all eight frames, then replace the movie and its recording evidence together as described in the [maintenance guide](maintenance.md). No live review is needed.
