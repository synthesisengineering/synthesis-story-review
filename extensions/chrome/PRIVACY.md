# Privacy policy for the Synthesis Story Review browser extension

The extension opens a passage or a public article link in the [Story Review editor](https://storyreview.synthesiswork.org/). You choose the material. You can check, edit or clear it before asking for a review.

## What happens when you use the pencil or right-click

- **A selection or pasted passage** goes into the draft field in a new editor tab. The extension keeps the words out of the address bar.
- **An article link** places the current page address in that field. An address can contain private information, including a search or an access token. Inspect it before using the extension. Use only public links you can share.
- **Opening the editor** loads a website. The host receives ordinary web requests, including your IP address. The extension puts the material into the page in your browser. It does not submit a review or send a copy to a separate extension server.

Choose **Preview article** in the editor to ask the site to retrieve a link. The site receives the address and requests the article from its publisher. The extension does not transfer your login or cookies to the editor.

Choose **Review this excerpt** or **Review my draft** to request a review. The provider named in the editor receives the text and any question, audience note or reporting you include. For a sponsored review, the site sends the request. With a personal provider key, the browser sends it directly. Read [how the public editor handles submissions](https://storyreview.synthesiswork.org/faq.html#privacy) before sharing sensitive material.

## Permissions and storage

- `activeTab` gives temporary access to the page you invoke the extension on. It lets the toolbar obtain the page address or work with your selection.
- `contextMenus` adds the two right-click actions for a selection or page.
- `scripting` reads a requested selection and fills the editor’s empty draft field. The extension requests ongoing site access only for https://storyreview.synthesiswork.org/ so it can fill that field.

The extension does not keep a history of what you read, save a copy of your text, track you across sites or send analytics. It does not sell your data or use it for advertising. Clear the editor or close the tab when you finish. Removing the extension stops future transfers. It cannot retract a request you already sent. The website host and any provider you choose have their own logging and retention rules.

The extension’s use and transfer of information received from Google APIs follow the [Chrome Web Store User Data Policy, including its Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use).

For help, [open a public issue](https://github.com/synthesisengineering/synthesis-story-review/issues) with a fictional example. Leave private drafts, source names and account details out of the issue.
