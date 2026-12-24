# Take a reporting question from WordPress into an interview

Synthesis Story Review gives you a second read in the WordPress block editor. In **0.4.0** you can take a question offline, record what you learned and choose which parts to share with an editor. Your post stays in WordPress.

[Read the fictional library story](https://storyreview.synthesiswork.org/article-example.html) if you want to try the editorial exercise before installing anything. A gate counted 12 entries in one hour and 24 in three hours. One reader might cross twice. Would you say twice as many people came?

## Check your installation

Version 0.4.0 requires WordPress 7.0 or later and PHP 7.4 or later. In the WordPress dashboard, look under **Tools → Site Health → Info**. Expand **WordPress** for the site version and **Server** for the PHP version.

Check the version on the [WordPress plugin page](https://wordpress.org/plugins/synthesis-story-review/). If it offers 0.4.0, choose **Plugins → Add Plugin**, search for **Synthesis Story Review** and select **Install Now** and **Activate**. To test a build from this repository, follow the [source installation steps](README.md#installing-the-plugin) on a test site. If your site still runs 0.3.7, the [earlier guide](compatibility-0.3.7.md) explains how to copy a question.

## Try the notebook without an API key

Open **Tools → Story Review** and check the version in the panel. The practice review uses a saved response. Start with two questions that could change different parts of the story.

- **For the branch librarian** — What records, if any, count distinct visitors over comparable periods before and during the trial? The answer could change the attendance claim.
- **For the man at the scanner** — What, if anything, did the extra time let you do? That interview could change the opening even if the library has no visitor count.

1. Under **Start with the reporting**, open **Take questions offline**. Select just the question for the man at the scanner and choose **Download notebook**.
2. Open the downloaded HTML file in a browser. Check that it contains only your chosen contact and question. The contact and question themselves may be sensitive. Keep the file where your newsroom allows reporting material.
3. Leave **What you learned** blank until you have an answer. In **What changes in the story?**, try “Give the gate counts and the hours. Hold the claim about people.”
4. Select only **Story decision**. Read **Selected text**. Change the decision and check that its selection clears. Select it again when the wording is right.
5. Choose **Save text** and open the saved text file. Check that the decision appears on its own. You can also choose **Copy selection** or **Print**. If the interactive controls are unavailable, copy the words directly from the field.

**Save what you need before closing the notebook.** It has no autosave. Reopening the HTML file brings back the original questions. The notebook sends nothing to WordPress or the reviewer. Decide what belongs in the post and edit it yourself.

## Which installations passed?

These results cover the [source build of 0.4.0](https://github.com/synthesisengineering/synthesis-story-review/commit/720ad4551edc87774952adc0810a1dc04e71e0cb). Each test used a separate single site with WordPress Studio and SQLite.

| WordPress | PHP | Fresh activation | Upgrade from 0.3.7 |
| --- | --- | --- | --- |
| 7.2 | 8.3.37 | Passed | Passed |
| 7.2 | 8.4.28 | Passed | Passed |

Both upgrades kept the connection settings and all nine paragraphs of the 553-word draft. All four installations matched the standalone reviewer on 12 request examples each. The checks used fictional reporting and simulated responses. They cover the source package only. A directory download and a Multisite installation need their own checks.

## Before using a real draft

Ask an administrator to check the connection, roles and allowance under **Settings → Story Review**. Open **Story Review** in the block editor. Under **Reading scope**, choose **Preview the story text**. Confirm the reporting records, destination and handling notice before choosing **Run review**. A review can use your site’s allowance.

If a review stops, choose **Check this attempt** before sending the story again. For help, include the WordPress, PHP and plugin versions, connection type and step that failed. Leave out the draft, source material, private addresses and credentials.
