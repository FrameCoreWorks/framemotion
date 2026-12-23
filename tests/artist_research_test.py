"""Research of an artist: the file's own clues, namesakes, only the named hosts, and sheets from canned answers (no network)."""
import importlib.util
import io
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock
import urllib.error

ROOT = Path(__file__).resolve().parents[1] / 'plugins/framemotion'
SKILL = ROOT / 'skills/framemotion'
spec = importlib.util.spec_from_file_location('artist', SKILL / 'assets/artist-research/artist.py')
artist = importlib.util.module_from_spec(spec)
spec.loader.exec_module(artist)
try:
    from PIL import Image
except ImportError:
    Image = None
READY = Image and shutil.which('ffmpeg')


def picture(colour='#c03020', size=(320, 180)):
    out = io.BytesIO()
    Image.new('RGB', size, colour).save(out, 'JPEG')
    return out.getvalue()


def answers(url, limit=0):
    """What the catalogues would say about a made-up artist with a namesake."""
    if '/ws/2/artist?' in url:
        return json.dumps({'artists': [
            {'id': 'other', 'name': 'Mewa', 'score': 100, 'disambiguation': 'metal band', 'area': {'name': 'Chile'}},
            {'id': 'right', 'name': 'Mewa', 'score': 90, 'tags': [{'name': 'indie pop', 'count': 3}], 'area': {'name': 'Poland'}}]}).encode()
    if '/ws/2/recording?' in url:
        return json.dumps({'recordings': [{'title': 'Zorza', 'artist-credit': [{'artist': {'id': 'right'}}]}]}).encode()
    if '/ws/2/artist/right' in url:
        return json.dumps({'name': 'Mewa', 'type': 'Group', 'area': {'name': 'Poland'}, 'genres': [{'name': 'indie pop', 'count': 3}],
                           'relations': [{'type': 'youtube', 'url': {'resource': 'https://www.youtube.com/@mewa'}}, {'type': 'discogs', 'url': {'resource': 'https://x'}}],
                           'release-groups': [{'title': 'Old', 'first-release-date': '2019', 'primary-type': 'Album'}, {'title': 'Zorza', 'first-release-date': '2026-05-01', 'primary-type': 'Single'}]}).encode()
    if 'itunes.apple.com/search' in url:
        art = 'https://is1-ssl.mzstatic.com/a/100x100bb.jpg'
        if 'musicVideo' in url:
            return json.dumps({'results': [{'trackName': 'Zorza', 'artistName': 'Mewa', 'releaseDate': '2026-05-02T00', 'artworkUrl100': art},
                                           {'trackName': 'Not them', 'artistName': 'Mewandowski', 'releaseDate': '2026-06-02T00', 'artworkUrl100': art}]}).encode()
        return json.dumps({'results': [{'collectionName': 'Zorza', 'artistName': 'Mewa', 'releaseDate': '2026-05-01T00', 'artworkUrl100': art}]}).encode()
    if 'mzstatic.com' in url:
        assert '600x600bb' in url
        return picture()
    raise urllib.error.URLError('offline')


class ArtistResearchTest(unittest.TestCase):
    def test_file_names_give_artist_and_title(self):
        for name, want in {'03. Mewa - Zorza (Official Video) [320]': ('Mewa', 'Zorza'), 'Mewa_-_Zorza_-_Remix': ('Mewa', 'Zorza - Remix'),
                           'demo 4 final': (None, 'demo 4 final'), 'Mewa – Zorza (master)': ('Mewa', 'Zorza')}.items():
            with self.subTest(name):
                self.assertEqual(artist.from_name(name), want)

    def test_only_the_named_hosts_are_read(self):
        for url in ('http://musicbrainz.org/ws/2/', 'https://musicbrainz.org.evil.example/x', 'https://example.com/a.jpg', 'file:///etc/passwd'):
            with self.subTest(url), self.assertRaises(ValueError):
                artist.fetch(url)
        self.assertTrue(artist.allowed('https://is1-ssl.mzstatic.com/a.jpg'))

    def test_youtube_links(self):
        for url in ('https://youtu.be/dQw4w9WgXcQ?t=3', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ',
                    'https://music.youtube.com/watch?v=dQw4w9WgXcQ'):
            self.assertEqual(artist.youtube_id(url), 'dQw4w9WgXcQ', url)
        for url in ('https://vimeo.com/1', 'https://youtube.com/@mewa', 'https://example.com/watch?v=dQw4w9WgXcQ'):
            self.assertIsNone(artist.youtube_id(url), url)

    @unittest.skipUnless(READY, 'Pillow and FFmpeg are needed')
    def test_identify_says_where_a_name_came_from(self):
        with tempfile.TemporaryDirectory() as d:
            tagged, bare = Path(d) / 'x.mp3', Path(d) / 'Mewa - Zorza.wav'
            tone = ['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'sine=duration=1']
            subprocess.run([*tone, '-metadata', 'artist=Mewa', '-metadata', 'title=Zorza', str(tagged)], check=True)
            subprocess.run([*tone, str(bare)], check=True)
            a, b = artist.identify(tagged), artist.identify(bare)
            self.assertEqual((a['artist'], a['title'], a['from']['artist'], a['kind']), ('Mewa', 'Zorza', 'tags', 'audio'))
            self.assertEqual((b['artist'], b['from']['artist']), ('Mewa', 'file name'))
            self.assertIn('guess', b['next'])

    @unittest.skipUnless(READY, 'Pillow and FFmpeg are needed')
    def test_lookup_finds_the_right_namesake_by_the_song_and_draws_the_sheets(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(artist, 'fetch', answers):
            got = artist.lookup('Mewa', 'Zorza', d)
            self.assertTrue(got['sure_who_it_is'])
            self.assertEqual((got['artist']['from'], got['artist']['genres'], got['artist']['links']), ('Poland', ['indie pop'], {'youtube': ['https://www.youtube.com/@mewa']}))
            self.assertEqual([r['title'] for r in got['artist']['releases']], ['Zorza', 'Old'])
            self.assertEqual([v['title'] for v in got['videos']], ['Zorza'])   # another person's name that starts alike is left out
            self.assertEqual(len(got['sheets']), 2)
            self.assertTrue(all(Path(s).stat().st_size > 1000 for s in got['sheets']))
            unsure = artist.lookup('Mewa', None, d, previews=0)
            self.assertFalse(unsure['sure_who_it_is'])
            self.assertIn('--id', ' '.join(unsure['notes']))

    @unittest.skipUnless(READY, 'Pillow and FFmpeg are needed')
    def test_no_network_is_said_not_hidden(self):
        def down(url, limit=0):
            raise urllib.error.URLError('offline')
        with tempfile.TemporaryDirectory() as d, mock.patch.object(artist, 'fetch', down):
            got = artist.lookup('Mewa', 'Zorza', d)
            self.assertIsNone(got['artist'])
            self.assertGreaterEqual(len(got['notes']), 3)

    @unittest.skipUnless(READY, 'Pillow and FFmpeg are needed')
    def test_black_bars_are_not_the_artists_colour(self):
        wide = Image.new('RGB', (320, 180), 'black')
        wide.paste('#40a0c0', (60, 0, 260, 180))
        self.assertEqual(artist.bare(wide).size, (200, 180))
        night = Image.new('RGB', (320, 180), 'black')
        night.paste('#ffffff', (0, 40, 100, 90))
        self.assertEqual(artist.bare(night).size, (320, 180))   # a dark picture with a light corner is not a bar

    def test_the_skill_starts_it_unasked(self):
        skill = (SKILL / 'SKILL.md').read_text()
        self.assertIn('references/song-and-artist.md', skill)
        self.assertIn('artist.py identify', skill)
        for file in ('standalone-brief.md', 'reel-workflow.md', 'discovery.md'):
            self.assertIn('song-and-artist.md', (SKILL / 'references' / file).read_text(), file)


if __name__ == '__main__':
    unittest.main()
