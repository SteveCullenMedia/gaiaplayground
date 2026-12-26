#!/usr/bin/env python3
"""Three-way merge of a stamped shell where each side only added <script>/<link> tags.

Usage: merge-tags.py BASE OURS THEIRS > OUT   (inputs already have ?v= hashes masked)
Exit 0 with the merged file, or 1 if any difference is not a pure tag addition.
Used by tools/merge-task.sh: every feature task adds its own script tag to the same line of
dist/explorer/index.html, so every merge after the first conflicted. The gate runs on the result.
"""
import difflib, re, sys

TAG = re.compile(r'<script\b[^<>]*>\s*</script>|<link\b[^<>]*>')

def tokens(line):
    """Split a line into tags and the text between them; None if the line has no tags."""
    out, pos = [], 0
    for m in TAG.finditer(line):
        if m.start() > pos: out.append(line[pos:m.start()])
        out.append(m.group(0)); pos = m.end()
    if pos < len(line): out.append(line[pos:])
    return out if any(TAG.fullmatch(t) for t in out) else None

def merge_seq(base, ours, theirs, is_addable):
    """Keep ours; insert what theirs added (only items is_addable accepts) after its predecessor."""
    sm = difflib.SequenceMatcher(a=base, b=theirs, autojunk=False)
    added = []   # (anchor item in base or None, [new items])
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == 'equal': continue
        if op != 'insert': return None            # theirs removed or changed something
        new = theirs[j1:j2]
        if not all(is_addable(t) for t in new): return None
        added.append((base[i1 - 1] if i1 else None, new))
    sm = difflib.SequenceMatcher(a=base, b=ours, autojunk=False)
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op in ('replace', 'delete'): return None  # ours removed or changed something
        if op == 'insert' and not all(is_addable(t) for t in ours[j1:j2]): return None
    out = list(ours)
    for anchor, new in added:
        new = [t for t in new if t not in out]
        if anchor is None: at = 0
        elif anchor in out: at = out.index(anchor) + 1
        else: return None
        while at < len(out) and out[at] not in base and is_addable(out[at]): at += 1  # after ours' own additions
        out[at:at] = new
    return out

def merge_hunk(b, o, t):
    """Resolve one conflict hunk (lists of lines) or return None."""
    if len(b) == len(o) == len(t):
        res = []
        for lb, lo, lt in zip(b, o, t):
            if lo == lt or lt == lb: res.append(lo); continue
            if lo == lb: res.append(lt); continue
            tb, to, tt = tokens(lb), tokens(lo), tokens(lt)
            if tb is None or to is None or tt is None: return None
            m = merge_seq(tb, to, tt, lambda x: bool(TAG.fullmatch(x)))
            if m is None: return None
            res.append(''.join(m))
        return res
    tagline = lambda l: tokens(l) is not None and all(TAG.fullmatch(x) or not x.strip() for x in tokens(l))
    return merge_seq(b, o, t, tagline)

def main():
    """Run git merge-file --diff3 and resolve each conflict hunk on its own."""
    import subprocess
    base, ours, theirs = sys.argv[1:4]
    r = subprocess.run(['git', 'merge-file', '-p', '--diff3', ours, base, theirs], capture_output=True, text=True)
    if r.returncode < 0: sys.exit(1)
    out, mode, o, b, t = [], None, [], [], []
    for line in r.stdout.split('\n'):
        if mode is None and line.startswith('<<<<<<< '): mode, o, b, t = 'o', [], [], []; continue
        if mode == 'o' and line.startswith('||||||| '): mode = 'b'; continue
        if mode in ('o', 'b') and line == '=======': mode = 't'; continue
        if mode == 't' and line.startswith('>>>>>>> '):
            m = merge_hunk(b, o, t)
            if m is None: sys.exit(1)
            out.extend(m); mode = None; continue
        {'o': o, 'b': b, 't': t}.get(mode, out).append(line)
    if mode is not None: sys.exit(1)
    sys.stdout.write('\n'.join(out))

main()
