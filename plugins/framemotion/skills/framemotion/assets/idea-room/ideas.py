#!/usr/bin/env python3
"""The idea room: combinations to react to, and a blind test for ideas.

  ideas.py deal --part "..." --part "..." --part "..." [--spread] [--cards 10] [--seed N] [--out cards.md]
  ideas.py blind ideas.json --out DIR [--seed N]
  ideas.py tally DIR answers.json [answers.json ...]

`deal` puts two real things from the brief together under one operation, one drawing hand (a FrameMotion engine) and one rule.
A card is a provocation to finish or throw away, not an idea. The same seed deals the same cards.
`blind` turns named, argued ideas into two anonymous packets in different orders, with an outsider's questions; the key stays apart.
`tally` puts the readers' answers back on the ideas and says when the place in the list, not the idea, was chosen.
Offline, standard library only. When to use which: references/idea-room.md.
"""
import argparse
import itertools
import json
from pathlib import Path
import random
import secrets
import sys

ENGINES = Path(__file__).resolve().parents[1] / 'engines/engines.json'

# What can happen between two things. Several follow the templates found in award-winning advertising (Goldenberg, Mazursky and
# Solomon 1999: analogy, extreme, consequence, competition, a changed dimension) and in inventions (subtraction, an odd job,
# a dependency); the rest are what only a film can do.
OPERATIONS = (
    ('stand-in', '{a} is made of {b}, and it still works'),
    ('extreme', '{a} grows until it takes over {b}'),
    ('consequence', 'somebody takes {a} too seriously, and {b} pays for it'),
    ('contest', '{a} and {b} compete, and the wrong one wins'),
    ('odd job', '{b} does the work of {a}, badly at first'),
    ('linked', 'whatever {a} does, {b} has to follow'),
    ('becomes', '{a} turns into {b} without a cut'),
    ('missing', '{a} is gone; everybody, {b} too, behaves as if it were there'),
    ('inside', 'going into {a}, we find {b}'),
    ('many', 'a thousand small {a} together draw {b}'),
    ('wrong size', '{a} is as big as a town, {b} as small as a crumb'),
    ('backwards', 'the film starts when it is over: {b} first, {a} last'),
    ('other rules', '{a} obeys the rules of {b}'),
    ('sound draws', 'the sound of {a} draws {b}'),
)
RULES = (
    'one shot, no cut', 'two colours, a third appears once', 'nothing enters from outside the frame', 'the camera never moves',
    'the same place at three times', 'no words until the last second', 'everything happens in one object', 'only the shadow shows it',
    'one thing stays still while everything else moves', 'the last frame is the first frame, and now it means something else',
    'the big moment is silent', 'seen from where nobody stands',
)
QUESTIONS = (
    ('retell', 'Without looking back: what happens in each? One sentence each.'),
    ('remember', 'Which event stands out now? Give one letter or null for a tie or insufficient evidence.'),
    ('seen', 'Which have you seen before, or could any other company or artist use as it is? (letters, may be none)'),
    ('lost', 'In which did you not understand what happens? (letters, may be none)'),
    ('missing', 'Optional: one suggestion for that idea, after the retellings.'),
)


def deal(parts, cards, seed, engines, *, spread=False):
    """Every pair once before any repeats, no operation, engine group or rule twice in a row of its kind while others are left."""
    chance = random.Random(seed)
    pairs = list(itertools.permutations(parts, 2))
    chance.shuffle(pairs)
    fresh, seen = [], set()
    for p in pairs:                       # both orders of a pair count as one until all pairs were used
        if frozenset(p) not in seen:
            fresh.append(p)
        seen.add(frozenset(p))
    if spread:
        # Swap in disjoint pairs, then the odd part with a partner. No extra random draws:
        # the engine, operation and rule at each position stay the same.
        unused = set(parts)
        for i in range((len(unused) + 1) // 2):
            needed = min(2, len(unused))
            j = next(k for k in range(i, len(fresh)) if len(unused.intersection(fresh[k])) == needed)
            fresh[i], fresh[j] = fresh[j], fresh[i]
            unused.difference_update(fresh[i])
    pairs = fresh + [p for p in pairs if p not in fresh]

    def endless(items):
        while True:
            row = list(items)
            chance.shuffle(row)
            yield from row
    groups = {}
    for e in engines:
        groups.setdefault(e['group'], []).append(e)
    operation, rule, group, out = endless(OPERATIONS), endless(RULES), endless(groups), []
    for i in range(cards):
        a, b = pairs[i % len(pairs)]
        name, text = next(operation)
        engine = chance.choice(groups[next(group)])
        out.append({'operation': name, 'happens': text.format(a=a, b=b), 'engine': engine['id'], 'drawn': engine['about'], 'rule': next(rule)})
    return out


def show(cards, seed, *, spread=False):
    replay = f'replay with --seed {seed} --spread' if spread else f'seed {seed}'
    lines = [f'# {len(cards)} cards ({replay})', '', 'Finish or bin. Keep the three that made you see a picture; the hand and the rule may be swapped.', '']
    for i, c in enumerate(cards, 1):
        happens = c['happens'][0].upper() + c['happens'][1:]
        lines += [f'{i}. **{happens}.** ({c["operation"]})', f'   Drawn by `{c["engine"]}`: {c["drawn"]} Rule: {c["rule"]}.', '']
    return '\n'.join(lines)


def blind(ideas, out, seed):
    if len(ideas) < 2 or len(ideas) > 12:
        raise ValueError('A blind test needs 2 to 12 ideas')
    ids = [i.get('id') for i in ideas]
    if None in ids or len(set(ids)) != len(ids) or not all(str(i.get('happens', '')).strip() for i in ideas):
        raise ValueError('Every idea needs its own "id" and "happens": what a viewer sees, without names or reasons')
    for i in ideas:                      # a name or a reason inside the text tells the reader what to like
        name = str(i.get('name', '')).strip().casefold()
        if len(name) > 3 and name in i['happens'].casefold():
            raise ValueError(f'The name of {i["id"]} stands in its "happens"; take it out')
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()):
        raise ValueError('Use an empty folder for each blind test')
    order = list(ideas)
    random.Random(seed).shuffle(order)
    key, tickets = {}, {}
    # A reversal leaves the middle card fixed on every odd-length list.
    other = order[1:] + order[:1] if len(order) % 2 else order[::-1]
    for packet, row in (('a', order), ('b', other)):
        letters = [chr(65 + n) for n in range(len(row))]
        tickets[packet] = secrets.token_hex(6)
        key[packet] = dict(zip(letters, (i['id'] for i in row)))
        lines = ['# Short films, not made yet', '', 'You know nothing about who wants them or why. Read once, then answer.', '']
        lines += [f'**{letter}.** {i["happens"].strip()}\n' for letter, i in zip(letters, row)]
        lines += ['## Questions', ''] + [f'{n}. ({q}) {text}' for n, (q, text) in enumerate(QUESTIONS, 1)]
        lines += ['', 'Answer as JSON. Retell each letter or say "unclear".',
                  json.dumps({'packet': packet, 'ticket': tickets[packet], 'retell': dict.fromkeys(letters, '...'), 'remember': None, 'seen': [], 'lost': [], 'missing': ''})]
        (out / f'packet-{packet}.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    repeated = len({' '.join(i['happens'].split()) for i in ideas}) != len(ideas)
    (out / 'key.json').write_text(json.dumps({'key': key, 'tickets': tickets, 'duplicates': repeated, 'obvious': [i['id'] for i in ideas if i.get('obvious')]}, indent=2) + '\n', encoding='utf-8')
    return [str(out / n) for n in ('packet-a.md', 'packet-b.md', 'key.json')]


def tally(key, answers):
    ids = list(key['key']['a'].values())
    table = {i: {'remember': 0, 'seen': 0, 'lost': 0, 'retold': [], 'suggestions': []} for i in ids}
    places = []
    used = set()
    for n, answer in enumerate(answers, 1):
        if not isinstance(answer, dict) or not isinstance(answer.get('packet'), str):
            raise ValueError('Each answer needs a packet letter')
        if not isinstance(answer.get('retell', {}), dict) or not all(
                isinstance(answer.get(k, []), list) for k in ('seen', 'lost')):
            raise ValueError('Give retellings by letter and lists of seen and lost letters')
        letters = key['key'].get(answer.get('packet'))
        named = [answer.get('remember'), *answer.get('seen', []), *answer.get('lost', []), *answer.get('retell', {})]
        if not letters or any(not isinstance(x, str) or x not in letters
                              for x in (named[1:] if named[0] is None else named)):
            raise ValueError(f'Answer {n} names a packet or a letter that was not in the test')
        if 'tickets' in key:
            retell = answer.get('retell')
            if answer.get('ticket') != key['tickets'][answer['packet']]:
                raise ValueError('Copy the ticket from the assigned packet')
            if answer['packet'] in used or 'remember' not in answer:
                raise ValueError('Give one answer per packet, with a letter or null for remember')
            if not isinstance(retell, dict) or set(retell) != set(letters) or not all(isinstance(t, str) and t.strip() not in ('', '...', '…') for t in retell.values()):
                raise ValueError('Retell each idea or say "unclear"')
            used.add(answer['packet'])
        if answer.get('remember'):
            suggestion = answer.get('missing')
            if isinstance(suggestion, str) and suggestion.strip():
                table[letters[answer['remember']]]['suggestions'].append(suggestion.strip())
            table[letters[answer['remember']]]['remember'] += 1
            places.append((answer['packet'], list(letters).index(answer['remember'])))
        for what in ('seen', 'lost'):
            for letter in set(answer.get(what, [])):
                table[letters[letter]][what] += 1
        for letter, text in answer.get('retell', {}).items():
            table[letters[letter]]['retold'].append(text)
    notes = []
    if key.get('duplicates'):
        notes.append('Repeated cards: do not infer a preference from this test.')
    if len(places) < len(answers):
        notes.append('A tie or insufficient evidence leaves this unresolved.')
    elif len({p for p, _ in places}) < 2:
        notes.append('Only one packet has a choice. The order may have decided.')
    elif len({place for _, place in places}) == 1:
        notes.append('Every reader chose the same place in the list. The comparison is unresolved.')
    elif sum(t['remember'] > 0 for t in table.values()) > 1:
        notes.append('The readers disagree. Compare their retellings.')
    best = max(t['remember'] for t in table.values())
    for i in key.get('obvious', []):
        if best and table[i]['remember'] == best:
            notes.append(f'{i}, the obvious one, is remembered as well as any: the others are not better yet, or the obvious is right here. Say which.')
    for i, t in table.items():
        if t['seen'] * 2 > len(answers):
            notes.append(f'{i}: most readers have seen it or could give it to anybody.')
        if t['lost'] * 2 > len(answers):
            notes.append(f'{i}: most readers did not understand what happens.')
    return {'readers': len(answers), 'ideas': table, 'notes': notes}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='do', required=True)
    d = sub.add_parser('deal')
    d.add_argument('--part', action='append', required=True, help='a real thing from the brief: an object, a gesture, a place, a sound, a fact')
    d.add_argument('--spread', action='store_true', help='bring in each part before repeating one, as far as the card count allows')
    d.add_argument('--cards', type=int, default=10)
    d.add_argument('--seed', type=int, help='replay a printed seed')
    d.add_argument('--out')
    b = sub.add_parser('blind')
    b.add_argument('ideas')
    b.add_argument('--out', required=True)
    b.add_argument('--seed', type=int)
    t = sub.add_parser('tally')
    t.add_argument('folder')
    t.add_argument('answers', nargs='+')
    a = p.parse_args(argv)
    try:
        if a.do == 'deal':
            parts = list(dict.fromkeys(x.strip() for x in a.part if x.strip()))
            if len(parts) < 3 or not 1 <= a.cards <= 40:
                raise ValueError('Give at least three different parts (six to ten are better) and 1 to 40 cards')
            engines = [e for e in json.loads(ENGINES.read_text(encoding='utf-8'))['engines'] if e['status'] == 'ready']
            seed = random.SystemRandom().randrange(2**32) if a.seed is None else a.seed
            text = show(deal(parts, a.cards, seed, engines, spread=a.spread), seed, spread=a.spread)
            if a.out:
                Path(a.out).write_text(text, encoding='utf-8')
            print(text)
        elif a.do == 'blind':
            print('\n'.join(blind(json.loads(Path(a.ideas).read_text(encoding='utf-8')), a.out, a.seed)))
        else:
            answers = []
            for f in a.answers:
                got = json.loads(Path(f).read_text(encoding='utf-8'))
                answers += got if isinstance(got, list) else [got]
            print(json.dumps(tally(json.loads((Path(a.folder) / 'key.json').read_text(encoding='utf-8')), answers), ensure_ascii=False, indent=2))
    except (ValueError, OSError, KeyError, TypeError, AttributeError) as error:
        print(f'ideas.py: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
