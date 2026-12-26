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

def main():
    base, ours, theirs = (open(p, encoding='utf-8').read().split('\n') for p in sys.argv[1:4])
    if not (len(base) == len(ours) == len(theirs)):
        # Lines added or removed: only whole-line tag additions are allowed.
        res = merge_seq(base, ours, theirs, lambda l: tokens(l) is not None and all(TAG.fullmatch(t) or not t.strip() for t in tokens(l)))
        if res is None: sys.exit(1)
        sys.stdout.write('\n'.join(res)); return
    res = []
    for b, o, t in zip(base, ours, theirs):
        if o == t or t == b: res.append(o); continue
        if o == b: res.append(t); continue
        tb, to, tt = tokens(b), tokens(o), tokens(t)
        if tb is None or to is None or tt is None: sys.exit(1)
        m = merge_seq(tb, to, tt, lambda x: bool(TAG.fullmatch(x)))
        if m is None: sys.exit(1)
        res.append(''.join(m))
    sys.stdout.write('\n'.join(res))

main()
