"""Run the directory builder and the calculator exactly as a writer's host does."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SKILL = 'skills/review-writing/'
HOST = 'https://storyreview-mcp.synthesiswork.org'


class ConnectedPackage(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)

    def build(self, name, *options):
        path = self.folder / name
        subprocess.run([sys.executable, '-B', str(ROOT / 'scripts/build_chat_plugin.py'),
                        *options, str(path)], cwd=self.folder, check=True)
        return path

    def test_writers_can_find_the_right_privacy_notice_before_using_a_tool(self):
        guide = (ROOT / 'platforms/gpt-store.md').read_text(encoding='utf-8')
        standalone_notice = (ROOT / 'platforms/chat-privacy.md').read_text(encoding='utf-8')
        with ZipFile(self.build('standalone.zip')) as package:
            standalone = json.loads(package.read('plugin.json'))
            self.assertNotIn('.mcp.json', package.namelist())
        with ZipFile(self.build('connected.zip', '--connected')) as package:
            connected = json.loads(package.read('.codex-plugin/plugin.json'))
            policy = connected['interface']['privacyPolicyURL']
            cases = connected['extensions']['com.openai']['review']['test_cases']
        for page in (guide, standalone_notice):
            self.assertIn(standalone['version'], page)
            self.assertIn(connected['version'], page)
            self.assertIn('](' + policy + ')', page)
        self.assertIn('](chat-privacy.md)', guide)
        self.assertIn('](../hosting/reporting/README.md)', guide)
        example = next(c for c in cases['positive'] if c['tools_triggered'] == 'get_library_review')
        self.assertIn(example['prompt'], guide)

    def test_package_is_distinct_and_repeatable(self):
        old = self.build('old.zip')
        self.assertEqual(hashlib.sha256(old.read_bytes()).hexdigest(),
                         '204a9f4abeb1c41ba5184d0203df4aa6fa1f5234e575f626f9679d26c8fd3fc9')
        new = self.build('connected.zip', '--connected')
        self.assertEqual(new.read_bytes(), self.build('again.zip', '--connected').read_bytes())
        with ZipFile(new) as z, ZipFile(old) as prior:
            entries = (set(prior.namelist()) - {'plugin.json'}) | {'.codex-plugin/plugin.json', '.mcp.json'}
            self.assertEqual(sorted(z.namelist()), sorted(entries))
            for path in ['LICENSE', SKILL+'scripts/chat_score.py', 'assets/story-review.png']:
                self.assertEqual(z.read(path), prior.read(path))
            self.assertEqual(json.loads(z.read('.mcp.json')), {'mcpServers': {
                'story-review': {'url': HOST+'/mcp',
                                 'extensions': {'com.openai': {'auth': {'type': 'none'}}}}}})
            meta = json.loads(z.read('.codex-plugin/plugin.json'))
            self.assertNotIn('$schema',meta)
            self.assertEqual(meta['skills'],'./skills/')
            self.assertEqual(meta['mcpServers'],'./.mcp.json')
            self.assertEqual(meta['version'], '1.2.0')
            info = meta['extensions']['com.openai']
            ui = meta['interface']
            self.assertNotIn('interface', info)
            for key in ('displayName','shortDescription'):
                self.assertTrue(0 < len(ui[key]) <= 30, key)
            self.assertIn('capabilities', ui)
            self.assertEqual(info['review']['demo_recording_url'],HOST+'/walkthrough.mp4')
            for name, route in [('privacyPolicyURL','privacy'), ('termsOfServiceURL','terms'), ('supportURL','support')]:
                self.assertEqual(ui[name],HOST+'/'+route)
            self.assertTrue(1 <= len(ui['defaultPrompt']) <= 3)
            self.assertTrue(all(0 < len(p) <= 128 for p in ui['defaultPrompt']))
            self.assertIn('release_notes', info['publication'])
            cases = info['review']['test_cases']
            self.assertEqual((len(cases['positive']),len(cases['negative'])), (5,3))
            skill = z.read(SKILL+'SKILL.md').decode()
            self.assertTrue(skill.startswith('---\nname: review-writing\n'))
            guide = prior.read(SKILL+'SKILL.md').decode()
            self.assertIn(guide[guide.index('Read my draft as an editor'):], skill)
            self.assertIn('confidential',skill.lower())
            for case in cases['positive']:
                self.assertIn(case['tools_triggered'],skill)
                self.assertIn('expected_behavior',case)
            for case in cases['negative']:
                self.assertNotIn('tools_triggered',case)
            script=self.folder/'score.py'
            script.write_bytes(z.read(SKILL+'scripts/chat_score.py'))
            rating=json.loads(subprocess.check_output([sys.executable,'-I','-B',str(script),'82','84','86','48','94']))
            self.assertEqual(rating['average'],78.8)
