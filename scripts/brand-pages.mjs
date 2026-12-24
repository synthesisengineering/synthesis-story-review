import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { editorIdentity, readInstallation, renderInstallation } from "../hosting/installation.mjs";

const [config, directory] = process.argv.slice(2);
const installation = await readInstallation(config);
const identity = await editorIdentity("Public site");
// Pages ships the header in the document. Only the repository's fixed artwork is
// inline. An installation's custom image always stays in its own file.
const marker = "<!-- installation-name -->";
const symbol = installation ? "" : (await readFile(join(directory, "story-review.svg"), "utf8"))
  .trim().replace('<svg ', '<svg class="suite-symbol" aria-hidden="true" focusable="false" ')
  .replace(/<title>[^<]*<\/title>/, "");
for (const name of await readdir(directory)) {
  if (!name.endsWith(".html")) continue;
  const file = join(directory, name);
  const html = renderInstallation(await readFile(file, "utf8"), installation, identity);
  if (symbol && !html.includes(marker)) throw new Error("Missing editor name in " + name);
  await writeFile(file, symbol ? html.replace(marker, () => symbol + marker) : html);
}
if (installation?.logo) await writeFile(join(directory, installation.logo.file), installation.logo.bytes);
process.stdout.write(identity.version);
