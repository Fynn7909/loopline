#!/bin/bash
# Wiederholt einen Lauf, falls der Dev-Server die Seite wegen fremder Dateiänderungen neu lädt.
for i in 1 2 3 4; do node "$(dirname "$0")/run.mjs" "$@" 2>&1 | grep -v "NAV\|404\|WARN" > /tmp/ll-run.$$ ; if grep -q "Execution context" /tmp/ll-run.$$; then sleep 3; else cat /tmp/ll-run.$$; rm -f /tmp/ll-run.$$; exit 0; fi; done; cat /tmp/ll-run.$$; rm -f /tmp/ll-run.$$
