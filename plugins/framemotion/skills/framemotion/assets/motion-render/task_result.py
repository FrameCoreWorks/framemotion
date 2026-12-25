#!/usr/bin/env python3
"""Write FrameMotion's framecore-task-result/1 envelope for a motion task (brief, storyboard, build, render,
review or sound), so a caller such as Creative Studio can check the delivered files by their hashes.

  python3 task_result.py --operation render --output film.mp4:master [--output still.png:still] \
      [--input brief.md:brief] [--request request.json] [--summary render-summary.json] \
      [--check "frame QA every 0.5 s=pass"] [--not-run "Mac GPU render=Mac is off"] \
      [--warning TEXT] [--status succeeded] [--host claude-code] --out result.json

`--summary` is the JSON line render.py prints; its glyph check, missing glyphs and text overflow become evidence.
The status follows the checks: a failed check (or no delivered file) makes it `failed`, a check not run or a render without checks `partial`;
`--status` may name another state or a worse one, and one better than the checks show is refused (K-1).
The envelope is validated against the shared schema (contracts/framecore-task.schema.json) before it is written,
and an existing --out is never overwritten. Exit codes: 0 written, 1 refused or invalid, 2 bad arguments.
Standard library only.
"""
import argparse
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parents[3]   # plugins/framemotion
SUCCESS = ('succeeded', 'partial', 'failed')   # best first
OPERATIONS = ('brief', 'storyboard', 'build', 'render', 'review', 'sound')
KINDS = {'.mp4': 'video', '.mov': 'video', '.webm': 'video', '.gif': 'image', '.png': 'image', '.jpg': 'image',
         '.jpeg': 'image', '.webp': 'image', '.svg': 'image', '.wav': 'audio', '.m4a': 'audio', '.mp3': 'audio',
         '.json': 'data', '.md': 'text', '.txt': 'text', '.html': 'html', '.srt': 'captions', '.vtt': 'captions'}


def load_contract():
    """The shared offline schema validator (the same file the bundled Earshot launcher uses)."""
    spec = importlib.util.spec_from_file_location('fm_contract', HERE.parent / 'earshot' / 'scripts' / 'contract.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        for block in iter(lambda: handle.read(1 << 20), b''):
            digest.update(block)
    return digest.hexdigest()


def split_role(text):
    """`path:role` (the role is optional; a Windows drive letter is not a role)."""
    path, sep, role = text.rpartition(':')
    if not sep or not path or '/' in role or '\\' in role or len(path) == 1:
        return text, None
    return path, role


def file_entry(text, output):
    path, role = split_role(text)
    file = Path(path).expanduser().resolve()
    if not file.is_file():
        raise ValueError(f'{"output" if output else "input"} {path} is not a file')
    entry = {'path': str(file), 'sha256': sha256(file), 'bytes': file.stat().st_size, 'role': role}
    if output:
        entry.update({'media_kind': KINDS.get(file.suffix.lower()), 'hash_source': 'provider'})
    return entry


def pair(text, what):
    name, sep, value = text.rpartition('=')
    if not sep or not name.strip() or not value.strip():
        raise ValueError(f'give {what} as "name=value"')
    return name.strip(), value.strip()


def build(args, contract):
    request = {}
    if args.request:
        request = json.loads(Path(args.request).read_text(encoding='utf-8'))
        problems = contract.validate(request, 'request')
        if problems:
            raise ValueError('request is not a framecore-task-request/1: ' + '; '.join(problems[:3]))
        asked = request['provider']
        if (asked.get('plugin'), asked.get('capability')) != ('framemotion', 'framemotion'):
            raise ValueError('the request is addressed to another provider')
        if asked['operation'] != args.operation:
            raise ValueError(f"the request asks for {asked['operation']!r}, not {args.operation!r}")
    version = json.loads((PLUGIN / 'plugin.json').read_text(encoding='utf-8'))['version']
    outputs = [file_entry(o, True) for o in args.output]
    inputs = [file_entry(i, False) for i in args.input]
    # The caller's inputs must be the files it sent: a changed input is an error, not a silent substitution.
    for wanted in request.get('inputs') or []:
        file = Path(wanted['path']).expanduser().resolve()
        if not file.is_file() or sha256(file) != wanted['sha256']:
            raise ValueError(f"requested input {wanted['path']} is missing or changed since the request")
        if all(i['path'] != str(file) for i in inputs):
            inputs.append({'path': str(file), 'sha256': wanted['sha256'], 'bytes': file.stat().st_size, 'role': wanted.get('role')})
    evidence, unexecuted, warnings = [], [], list(args.warning)
    for text in args.check:
        name, result = pair(text, '--check')
        if result not in ('pass', 'fail'):
            raise ValueError(f'--check result must be pass or fail, not {result!r}')
        evidence.append({'check': name, 'result': result})
    for text in args.not_run:
        name, reason = pair(text, '--not-run')
        evidence.append({'check': name, 'result': 'not_run', 'detail': reason})
        unexecuted.append({'check': name, 'reason': reason})
    if args.summary:
        summary = json.loads(Path(args.summary).read_text(encoding='utf-8').strip().splitlines()[-1])
        glyphs = summary.get('glyph_check')
        if glyphs == 'NOT_RUN':
            evidence.append({'check': 'glyph check', 'result': 'not_run', 'detail': 'no fontTools and no outline from the font'})
            unexecuted.append({'check': 'glyph check', 'reason': 'no fontTools and no outline from the font'})
        elif glyphs in ('fonttools', 'pillow'):
            missing = summary.get('missing_glyphs') or []
            evidence.append({'check': 'glyph check', 'result': 'fail' if missing else 'pass', 'scope': glyphs,
                             'detail': missing or None})
        if summary.get('text_overflow'):
            evidence.append({'check': 'text fits its column', 'result': 'fail', 'detail': summary['text_overflow']})
        if summary.get('font_warning'):
            warnings.append(summary['font_warning'])
    if args.operation == 'render' and outputs and not evidence:
        unexecuted.append({'check': 'render verification', 'reason': 'No render checks were supplied.'})
    failed = any(e['result'] == 'fail' for e in evidence)
    earned = 'failed' if failed or not outputs else 'partial' if unexecuted else 'succeeded'
    # Whoever builds does not grade: the checks set the status. --status may name another non-success state
    # (blocked, needs_input, ...) or a worse one, never a better one than the checks show.
    if args.status in SUCCESS and SUCCESS.index(args.status) < SUCCESS.index(earned):
        raise ValueError(f'--status {args.status} claims more than the checks show ({earned}: '
                         + ('a failed check' if failed else 'no delivered file' if not outputs else 'a check not run') + ')')
    status = args.status or earned
    errors = [{'code': 'CHECK_FAILED', 'message': f"check failed: {e['check']}", 'next_action': None}
              for e in evidence if e['result'] == 'fail']
    return {
        'contract': 'framecore-task-result/1',
        'task_id': request.get('task_id'),
        'origin': request.get('origin', 'standalone'),
        'requester': request.get('requester'),
        'owner': request.get('owner'),
        'provider': {'plugin': 'framemotion', 'version': version, 'capability': 'framemotion',
                     'operation': args.operation, 'command': None},
        'status': status,
        'host': args.host or request.get('host'),
        'model': request.get('model'),
        'inputs': inputs,
        'outputs': outputs,
        'readiness': {'state': 'ready', 'command': None, 'observed_at': None, 'details': None},
        'commands_run': [],
        'verification_evidence': evidence,
        'warnings': warnings,
        'errors': errors,
        'unexecuted_checks': unexecuted,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--operation', required=True, choices=OPERATIONS)
    parser.add_argument('--output', action='append', default=[], help='a delivered file, path[:role]')
    parser.add_argument('--input', action='append', default=[], help='a file the task used, path[:role]')
    parser.add_argument('--request', help="the caller's framecore-task-request/1")
    parser.add_argument('--summary', help="render.py's JSON summary line, saved to a file")
    parser.add_argument('--check', action='append', default=[], help='"check name=pass|fail"')
    parser.add_argument('--not-run', action='append', default=[], help='"check name=reason"')
    parser.add_argument('--warning', action='append', default=[])
    parser.add_argument('--status', choices=('succeeded', 'partial', 'needs_input', 'needs_consent', 'blocked',
                                             'refused', 'failed', 'cancelled'))
    parser.add_argument('--host')
    parser.add_argument('--out', required=True)
    args = parser.parse_args(argv)
    out = Path(args.out)
    if out.exists():
        print(f'framemotion: {out} exists; choose a new result file', file=sys.stderr)
        return 1
    contract = load_contract()
    try:
        envelope = build(args, contract)
    except (OSError, ValueError) as error:
        print(f'framemotion: {error}; no result written', file=sys.stderr)
        return 1
    problems = contract.validate(envelope, 'result')
    if problems:
        print('framemotion: envelope not written: ' + '; '.join(problems[:5]), file=sys.stderr)
        return 1
    out.write_text(json.dumps(envelope, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps({'result': str(out), 'status': envelope['status'], 'outputs': len(envelope['outputs'])}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
