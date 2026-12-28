# Review a selection or a published article in Chrome or Edge

![Story Review pencil and page](icons/icon-32.png) Look for the pencil on a plum square in your toolbar. It opens Synthesis Story Review at [storyreview.synthesiswork.org](https://storyreview.synthesiswork.org/). You can read the text there before you send it to a reviewer.

## Try a passage without requesting a review

1. Open the pencil. Press Tab to reach **Or paste text**, press Enter, then Tab into the text box. Try “The library stayed open until nine on Thursday.”
2. Tab to **Open pasted text in the editor** and press Enter. A new tab should show that sentence and **Review this excerpt**. You can edit the passage or close the tab here. The extension follows your light or dark theme.
3. To try a selection instead, highlight a paragraph on a page you can share. Open the pencil and choose **Open my selection in the editor**, or right-click the paragraph and choose **Review this selection in Synthesis Story Review**.

To check a longer selection, open [Thursday after six](https://storyreview.synthesiswork.org/article-example.html), expand **Read the complete article** and select the text inside **Practice draft**. In the editor, look for **553 words · 9 paragraphs**. If the page only supplies the words, check paragraph breaks against the original before asking for a review.

## Bring in a whole article

Choose **Preview this article** in the toolbar or **Preview this article in Synthesis Story Review** in the page’s context menu. Check the address in the editor before choosing **Preview article**. That step asks the site to retrieve the public page. Compare the headline, opening and last paragraph with the original.

If the publisher blocks access, paste text you have permission to share. If you pasted a whole story through the toolbar, check the text and choose **I’ve checked the whole article**. The review button changes to **Review my draft**. Leave a partial passage marked as an excerpt.

The extension puts your selection in the public editor tab and keeps it out of the address bar and extension storage. Choosing either review button sends the text and attached reporting to the reviewer shown there. Read the [extension privacy policy](PRIVACY.md) and [how the editor handles a draft](https://storyreview.synthesiswork.org/#draft-privacy).

## Local install (developer mode) for testing

1. Download or clone the [source repository](https://github.com/synthesisengineering/synthesis-story-review). Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Turn on **Developer mode**, choose **Load unpacked** and select the checkout’s `extensions/chrome` folder. Open the browser’s extensions menu to locate or pin Synthesis Story Review.
3. On a public article, try a context-menu selection and compare its exact words with what appears in the editor. You decide when to send a review.

If you installed this extension under the name SlopCheck, update your checkout and choose **Reload** on its extension card. Chrome or Edge may ask you to allow access to the new editor at storyreview.synthesiswork.org. Then try a selection.

## Distribute a browser extension

The [manifest](manifest.json) defines the version, icons and permissions. Package the contents with the manifest at the archive root. Check that both `icons` and `action.default_icon` point to the same 16, 32, 48 and 128 pixel images. Pin the extension and check the pencil at standard and high display densities.

Store publication is a separate decision for the operator. The stores describe their own submission requirements. [Chrome Web Store](https://developer.chrome.com/docs/webstore/publish) · [Microsoft Edge Add-ons](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)
