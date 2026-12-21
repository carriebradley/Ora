#!/usr/bin/env python3
"""Make a citation-only parser fixture from a saved bible.usccb.org dated page.

Keeps the page's own markup, section labels, citations and "or" markers, plus the
head and date evidence the validator reads and the blocks after the readings
(memorial links, buttons). Every passage text node inside the readings container
is replaced by "[<section> <option> text]", so no Lectionary text is copied and a
parser that mixes options shows the wrong tag. Options are counted in printed
order: 1 is the first printed (default) option.

usage: make_citation_only_fixture.py SAVED.html SOURCE_URL FETCHED_DATE > fixture.html
"""
import re
import sys

KEEP_EXACT = {'r.', 'or', 'or:'}   # 2027-01-10 prints 'OR:'


def readings_region(html):
    start = html.index('<div class="wr-block b-lectionary')
    verse = html.rindex('<', start, html.index('b-verse', start))
    end = html.index('<div class="b-note wr-block small', verse)   # the copyright note block
    return start, verse, end


def blank_passages(region):
    out, label, option = [], '', 1
    in_name = in_addr = in_a = False
    tokens = re.split(r'(<[^>]+>)', region)
    for tok in tokens:
        if tok.startswith('<'):
            low = tok.lower()
            if low.startswith('<h3') and 'class="name"' in low:
                in_name = True
            elif low.startswith('</h3'):
                in_name = False
            elif low.startswith('<p') and 'class="address"' in low:
                in_addr = True
            elif low.startswith('</p') and in_addr:
                in_addr = False
            elif low.startswith('<a '):
                in_a = True
            elif low.startswith('</a'):
                in_a = False
            out.append(tok)
            continue
        text = ' '.join(tok.replace('&nbsp;', ' ').split())
        if not text:
            out.append(tok)
            continue
        if in_name:
            if text.lower().rstrip(':') == 'or':
                option += 1
            else:
                label, option = text, 1
            out.append(tok)
        elif in_addr or in_a or text.lower() in KEEP_EXACT or re.fullmatch(r'R\. \([^)]*\)', text):
            if not (in_addr or in_a) and text.lower().rstrip(':') == 'or':
                option += 1
            out.append(tok)
        else:
            out.append(f'[{label} {option} text]')
    return ''.join(out)


def main(path, url, fetched):
    html = open(path, encoding='utf-8').read()
    head = [l.strip() for l in html.split('\n')
            if re.search(r'<link rel="canonical"|<meta property="og:url"|<title>', l)][:3]
    pager = next(l.strip() for l in html.split('\n') if 'class="pager"' in l and '<time' in l)
    start, verse, end = readings_region(html)
    body = html[start:verse] + blank_passages(html[verse:end])
    body = '\n'.join(l.rstrip() for l in body.split('\n') if l.strip())
    print(f'<!DOCTYPE html>\n<!-- Citation-only fixture from {url} (fetched {fetched}). Markup, labels, citations and '
          f'"or" markers are the page\'s own; passage text is replaced by [section option text]. -->\n'
          f'<html><head>\n' + '\n'.join(head) + '\n</head><body>\n' + pager + '\n' + body + '\n</body></html>')


if __name__ == '__main__':
    main(*sys.argv[1:4])
