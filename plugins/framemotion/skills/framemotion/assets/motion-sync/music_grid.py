#!/usr/bin/env python3
"""Turn a music map (music_map.py --json) into the bar grid music_edit.py cuts by and the options sync.mjs takes.

    python3 music_map.py song.wav --json map.json
    python3 music_grid.py map.json --out grid.json [--part 2]

A grid holds one tempo. A song that changes tempo in steps gives one grid per part (--part); a song whose tempo
moves all the time has no grid, so its film takes the beat times in map.json one by one. An Earshot sound map of the
song (sound_map.py) works as map.json too.
"""
import argparse
import json
import sys

LIFTS = {"lift": "drop", "drop_out": "breakdown"}      # how a section enters, in music_edit.py's words


def music_of(found):
    """The music map itself; an Earshot sound map (sound_map.py, or Toolbox's) carries it in `music`."""
    if found.get("schema") != "framecore-sound-map/1":
        return found
    if not found.get("music"):
        raise ValueError("this sound map holds no music; run music_map.py on the song, or map it again with --music always")
    return {**found["music"], "warnings": [*found["music"].get("warnings", []), *(w for w in found.get("warnings", []) if w.startswith(("music_under_voice", "partial:")))]}


def grid(found, part=None):
    found = music_of(found)
    tempo, meter = found["tempo"], found.get("meter")
    if tempo["kind"] == "varying":
        low, high = tempo["range_bpm"]
        raise ValueError(f"the tempo moves between {low} and {high} BPM, so one grid would drift; use the beat times in the map")
    if not found.get("bars") or not meter:
        raise ValueError("the map has no bars; nothing marks a beat in this sound")
    parts = tempo["segments"]
    if len(parts) > 1 and part is None:
        listed = "; ".join(f"{i}: {p['bpm']} BPM from {p['start']:.2f} s" for i, p in enumerate(parts, 1))
        raise ValueError(f"the tempo changes, so choose a part with --part ({listed})")
    if not 1 <= (part or 1) <= len(parts):
        raise ValueError(f"--part is 1 to {len(parts)}")
    chosen = parts[(part or 1) - 1]
    beat, count = chosen["period"], meter["beats_per_bar"]
    following = parts[part]["start"] if part and part < len(parts) else float("inf")
    # Whole bars inside the part only: a bar cut short by the end or by the next tempo is left out.
    bars = [b for b in found["bars"] if b["start"] >= chosen["start"] - .02 and b["end"] <= following + .02
            and abs(b["end"] - b["start"] - beat * count) <= .1 * beat]
    if not bars:
        raise ValueError("this part has no whole bar")
    enters = {s["bars"][0]: LIFTS.get(s["enters"]) for s in found.get("sections", [])}
    return {"bpm": 60 / beat, "beats_per_bar": count, "bar1": bars[0]["start"], "downbeat": meter["confidence"],
            **({"warnings": found["warnings"]} if found.get("warnings") else {}),
            "bars": [{"bar": i, "song_bar": b["bar"], "start": b["start"], "mark": enters.get(b["bar"]) or ""} for i, b in enumerate(bars, 1)]}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("map")
    parser.add_argument("--out", required=True, help="the grid music_edit.py reads")
    parser.add_argument("--part", type=int, help="which tempo of a song that changes tempo, from 1")
    args = parser.parse_args()
    with open(args.map, encoding="utf-8") as f:
        found = json.load(f)
    try:
        made = grid(found, args.part)
    except ValueError as error:
        sys.exit(f"music_grid: {error}")
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(made, f, indent=1)
    print(f"{len(made['bars'])} whole bars at {made['bpm']:.3f} BPM, bar 1 at {made['bar1']:.3f} s (bar {made['bars'][0]['song_bar']} of the song), downbeat {made['downbeat']}")
    print(f"sync.mjs, uncut: --bpm {made['bpm']:.5f} --offset-ms {made['bar1'] * 1000:.1f} --beats-per-bar {made['beats_per_bar']}")
    print("\n".join(music_of(found).get("warnings", [])))


if __name__ == "__main__":
    main()
