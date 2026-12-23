# Artist research

`artist.py` collects the facts and pictures a concept for an artist's song stands on. What to do with them: [the song and the artist](../../references/song-and-artist.md).

```bash
python3 artist.py identify song.mp3 --out research                    # tags, cover, file name; offline
python3 artist.py lookup "Artist" "Title" --country PL --out research  # artist.json, videos.jpg, covers.jpg
python3 artist.py watch https://youtu.be/... clip.mp4 --out research   # watched.json, watched.jpg
```

| It reads | What is sent | What it gives |
| --- | --- | --- |
| the file, with FFmpeg | nothing | artist, title, album, date, genre, embedded lyrics and cover, and whether that came from tags or from the file name |
| [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) (open catalogue, one request a second) | artist, title | who has this name, genres, releases, official links and socials |
| [Apple's search](https://performance-partners.apple.com/search-api) (public, no account) | artist | music videos and covers; up to four public previews of about 30 s are looked at for five frames and the cutting pace, then deleted |
| YouTube's public title and stills | the video's id | title, channel, cover and three moments; no video is downloaded |

Python 3.10 or newer, Pillow, FFmpeg. It reaches only these hosts and says in `notes` when one did not answer. `--id` picks an artist by MusicBrainz id when several share a name (`same_name` lists them), `--previews 0` skips the previews.

The pictures belong to their owners: they are for looking, stay in the research folder and never enter a film. Terms of the services are theirs; do not run it in a loop over many artists.
