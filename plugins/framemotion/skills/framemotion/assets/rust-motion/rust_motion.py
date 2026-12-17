#!/usr/bin/env python3
"""Rust Motion launcher: the fast native 2D renderer, installed once from a pinned release, only on the user's yes.

  python3 rust_motion.py check             JSON: platform, installed, version, declined, install folder (writes nothing)
  python3 rust_motion.py install --yes     download the pinned release for this platform (about 10-14 MB), verify its SHA-256, unpack
  python3 rust_motion.py decline | reset   remember "not now" / forget it
  python3 rust_motion.py render SCRIPT.rhai OUT.mp4 [--props FILE] [--size 1080x1920] [--fps 30] [--seconds 10]
                                           render a Rhai scene on the CPU (native backend); fonts folder and script folder are the sandbox
  python3 rust_motion.py frame SCRIPT.rhai OUT.png --at SECONDS [same options]   one control frame

Nothing is installed without --yes. The release is Rust Motion 1.3.0 (MIT OR Apache-2.0, sjkim1127/rust-motion, tag v1.3.0,
commit 7277aabc44d51789ba3c1f5607fce4894dbb4668); a download whose SHA-256 differs from the table is deleted. Standard library only.
"""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

VERSION = '1.3.0'
TAG_COMMIT = '7277aabc44d51789ba3c1f5607fce4894dbb4668'
BASE = f'https://github.com/sjkim1127/rust-motion/releases/download/v{VERSION}/'
ASSETS = {
    'linux-x86_64': ('rust-motion-cli-linux-x86_64.tar.gz', 12663778, 'c770e7d74cb09d6c553d45b39482d1e713ce2ca19cfcf9674e52c77fc48afe80'),
    'macos-aarch64': ('rust-motion-cli-macos-aarch64.tar.gz', 10628406, 'c42a4503000f5b830e525beca60cf055897f39d67d7047bddd6067a5ba59019d'),
    'macos-x86_64': ('rust-motion-cli-macos-x86_64.tar.gz', 11625295, '09745e83d1ee0b40535d83f304a36685be95089c7e3e5b5a133f28cf620a9776'),
    'windows-x86_64': ('rust-motion-cli-windows-x86_64.zip', 14066407, 'b455d9b23982fa7b8b637c653b13d447ff381871c65140bbd268eb9b832392cf'),
}
HOME = Path(os.environ.get('FRAMEMOTION_HOME') or Path.home() / '.framecore-works' / 'framemotion')
SETTINGS = Path(os.environ.get('FRAMEMOTION_SETTINGS') or HOME / 'settings.json')
FONTS = Path(__file__).resolve().parents[1] / 'fonts'


def platform_key():
    system = {'linux': 'linux', 'darwin': 'macos', 'win32': 'windows'}.get(sys.platform)
    machine = platform.machine().lower()
    arch = {'x86_64': 'x86_64', 'amd64': 'x86_64', 'arm64': 'aarch64', 'aarch64': 'aarch64'}.get(machine)
    key = f'{system}-{arch}'
    return key if key in ASSETS else None


def install_dir():
    return HOME / 'rust-motion' / VERSION


def binary_path():
    return install_dir() / ('rust-motion.exe' if sys.platform == 'win32' else 'rust-motion')


def load_settings():
    try:
        return json.loads(SETTINGS.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def save_settings(data):
    SETTINGS.parent.mkdir(parents=True, exist_ok=True)
    tmp = SETTINGS.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')
    tmp.replace(SETTINGS)


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


def check_download(path, key):
    """True only when the file is the pinned release asset for this platform."""
    _, size, expected = ASSETS[key]
    return Path(path).stat().st_size == size and sha256_of(path) == expected


def installed_version():
    binary = binary_path()
    if not binary.is_file():
        return None
    try:
        run = subprocess.run([str(binary), '--version'], capture_output=True, text=True, timeout=30)
        return run.stdout.strip() or None
    except (OSError, subprocess.SubprocessError):
        return None


def command_check():
    key = platform_key()
    declined = load_settings().get('rust_motion_offer', {}).get('answer') == 'not_now'
    print(json.dumps({'platform': key, 'supported': key is not None, 'pinned_version': VERSION,
                      'download_mb': round(ASSETS[key][1] / 1e6, 1) if key else None,
                      'installed': installed_version(), 'declined': declined,
                      'folder': str(install_dir()), 'settings': str(SETTINGS)}, indent=2))
    return 0


def command_install(args):
    key = platform_key()
    if key is None:
        print('No prebuilt Rust Motion release for this platform (Linux x64, macOS, Windows x64 only).', file=sys.stderr)
        return 2
    if not args.yes:
        print(f'Would download {ASSETS[key][0]} ({ASSETS[key][1] / 1e6:.1f} MB) into {install_dir()}. Run again with --yes after the user agrees.')
        return 3
    if installed_version():
        print(f'already installed: {installed_version()}')
        return 0
    name = ASSETS[key][0]
    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / name
        request = urllib.request.Request(BASE + name, headers={'User-Agent': 'framemotion-rust-motion'})
        with urllib.request.urlopen(request, timeout=120) as response, open(archive, 'wb') as out:
            shutil.copyfileobj(response, out)
        if not check_download(archive, key):
            print('Downloaded file does not match the pinned size and SHA-256; nothing was installed.', file=sys.stderr)
            return 4
        target = install_dir()
        target.mkdir(parents=True, exist_ok=True)
        if name.endswith('.zip'):
            with zipfile.ZipFile(archive) as bundle:
                bundle.extractall(target)
        else:
            with tarfile.open(archive) as bundle:
                for member in bundle.getmembers():
                    if member.name.startswith(('/', '..')) or '..' in Path(member.name).parts or not member.isfile():
                        continue
                    member.name = Path(member.name).name
                    bundle.extract(member, target)
    binary = binary_path()
    if not binary.is_file():
        print('The archive held no rust-motion binary.', file=sys.stderr)
        return 5
    binary.chmod(0o755)
    data = load_settings()
    data.pop('rust_motion_offer', None)
    save_settings(data)
    print(f'installed: {installed_version()} at {binary}')
    return 0


def command_offer(answer):
    data = load_settings()
    if answer:
        data['rust_motion_offer'] = {'answer': answer, 'date': datetime.date.today().isoformat()}
    else:
        data.pop('rust_motion_offer', None)
    save_settings(data)
    print('remembered: not now' if answer else 'forgotten')
    return 0


def command_render(args, still):
    binary = binary_path()
    if not binary.is_file():
        print('Rust Motion is not installed: run `check`, ask the user, then `install --yes`.', file=sys.stderr)
        return 2
    script = Path(args.script).resolve()
    width, height = (int(v) for v in args.size.lower().split('x'))
    frames = max(1, round(args.seconds * args.fps))
    cmd = [str(binary), 'render', '--script', str(script), '--output', str(Path(args.out).resolve()),
           '--width', str(width), '--height', str(height), '--fps', str(args.fps), '--duration', str(frames),
           '--backend', 'native', '--sandbox-root', str(script.parent), '--sandbox-root', str(FONTS)]
    props = {}
    if args.props:
        props = json.loads(Path(args.props).read_text(encoding='utf-8'))
    props.setdefault('font', str(FONTS / 'inter' / 'Inter-Bold.ttf'))
    props_file = Path(tempfile.mkdtemp()) / 'props.json'
    props_file.write_text(json.dumps(props), encoding='utf-8')
    cmd += ['--props', str(props_file)]
    if still:
        frame = min(frames - 1, max(0, round(args.at * args.fps)))
        cmd += ['--codec', 'png', '--frame-start', str(frame), '--frame-end', str(frame)]
    else:
        cmd += ['--crf', str(args.crf)]
    try:
        return subprocess.run(cmd).returncode
    finally:
        shutil.rmtree(props_file.parent, ignore_errors=True)


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('check')
    install = sub.add_parser('install')
    install.add_argument('--yes', action='store_true')
    sub.add_parser('decline')
    sub.add_parser('reset')
    for name in ('render', 'frame'):
        p = sub.add_parser(name)
        p.add_argument('script')
        p.add_argument('out')
        p.add_argument('--props')
        p.add_argument('--size', default='1080x1920')
        p.add_argument('--fps', type=int, default=30)
        p.add_argument('--seconds', type=float, default=10.0)
        p.add_argument('--crf', type=int, default=20)
        if name == 'frame':
            p.add_argument('--at', type=float, required=True)
    args = parser.parse_args(argv)
    if args.command == 'check':
        return command_check()
    if args.command == 'install':
        return command_install(args)
    if args.command == 'decline':
        return command_offer('not_now')
    if args.command == 'reset':
        return command_offer(None)
    return command_render(args, still=args.command == 'frame')


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
