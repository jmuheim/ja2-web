#!/usr/bin/env python3
# Print the results of the last run of tests/run.html (tests/out/results/latest.json), or of a
# given results file. Exit code 1 when a test failed.
import json, sys, os
p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'results', 'latest.json')
r = json.load(open(p))
print('engine %s (reference %s), %s: %s' % (r['engine'], r['ref'], r['started'], r.get('summary', 'not finished')))
session = None
for t in r['tests']:
    if t['session'] != session:
        session = t['session']
        print('\n' + session)
    print('  %-4s %s (%s ms)' % (t['status'], t['name'], t.get('ms')))
    for f in t['failures']:
        print('         FAIL ' + f[:500])
    for n in t['notes']:
        print('         ' + n[:300])
sys.exit(1 if r.get('summary', {}).get('fail') else 0)
