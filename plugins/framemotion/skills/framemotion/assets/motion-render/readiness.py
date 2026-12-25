#!/usr/bin/env python3
"""Inventory local motion tools without installing packages or launching a render."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import sys


def inventory():
    plugin = Path(__file__).resolve().parents[4]
    workspace = Path(os.environ.get('FRAMECORE_STUDIO_WORKSPACE', '~/.framecore-studio/workspace')).expanduser()
    browsers = ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser')
    return {
        'plugin_version': json.loads((plugin / 'plugin.json').read_text(encoding='utf-8'))['version'],
        'python': sys.version.split()[0],
        'pillow_found': importlib.util.find_spec('PIL') is not None,
        'ffmpeg': shutil.which('ffmpeg'),
        'imageio_ffmpeg_found': importlib.util.find_spec('imageio_ffmpeg') is not None,
        'ffprobe': shutil.which('ffprobe'),
        'node': shutil.which('node'),
        'browsers_on_path': [name for name in browsers if shutil.which(name)],
        'engine_modules_directory': (workspace / 'engines/node_modules').is_dir(),
        'render_check': 'NOT_RUN',
    }


if __name__ == '__main__':
    print(json.dumps(inventory()))
