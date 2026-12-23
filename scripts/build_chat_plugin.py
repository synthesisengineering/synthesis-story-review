"""Build a standalone or connected directory ZIP from the same guide and calculator."""
import argparse
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLATFORMS = ROOT / "platforms"
PLUGIN = PLATFORMS / "chat-plugin"
SKILL = "skills/review-writing/"


def instructions(connected=False):
    guide = (PLATFORMS / "claude-project.md").read_text(encoding="utf-8")
    heading = "## Instructions to copy\n"
    if guide.count(heading) != 1:
        raise ValueError("Expected one section of chat instructions")
    section = guide.split(heading)[1].split("\n## ", 1)[0]
    if section.count("```text\n") != 1 or section.count("```") != 2:
        raise ValueError("Expected one complete text block in the chat instructions")
    body = section.split("```text\n")[1].split("\n```")[0]
    if not body.strip() or "```" in body:
        raise ValueError("Missing or incomplete chat instructions")
    intro = (PLUGIN / ("connected.md" if connected else "intro.md")).read_text(encoding="utf-8").rstrip()
    return (intro + "\n\n" + body + "\n").encode("utf-8")


def build(connected=False):
    files = {
        "plugin.json": (PLUGIN / "plugin.json").read_bytes(),
        SKILL + "SKILL.md": instructions(connected),
        SKILL + "scripts/chat_score.py": (PLATFORMS / "chat_score.py").read_bytes(),
        "assets/story-review.png": (ROOT / "extensions/chrome/icons/icon-128.png").read_bytes(),
        "LICENSE": (ROOT / "LICENSE").read_bytes(),
    }
    if connected:
        # Use the Codex layout for OpenAI's per-server auth declaration.
        # The portable 1.0 MCP schema disallows that additional property.
        meta = json.loads(files.pop("plugin.json"))
        del meta["$schema"]
        meta["skills"] = "./skills/"
        meta["mcpServers"] = "./.mcp.json"
        edition = json.loads((PLUGIN / "connected.json").read_bytes())
        info = meta["extensions"]["com.openai"]
        meta["interface"] = info.pop("interface")
        meta["interface"].update(edition.pop("interface"))
        for key in ("review", "publication"):
            info[key] = edition.pop(key)
        meta.update(edition)
        files[".codex-plugin/plugin.json"] = (json.dumps(meta, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        files[".mcp.json"] = (PLUGIN / "mcp.json").read_bytes()
    stream = BytesIO()
    with ZipFile(stream, "w") as archive:
        for name, data in files.items():
            # Fixed metadata and uncompressed entries give the same bytes across hosts.
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)
    return stream.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--connected", action="store_true", help="Include the public reporting tools")
    parser.add_argument("archive", type=Path, help="New ZIP file to create")
    args = parser.parse_args()
    data = build(args.connected)
    try:
        with args.archive.open("xb") as target:
            target.write(data)
    except OSError as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
