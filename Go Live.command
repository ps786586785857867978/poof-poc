#!/usr/bin/env bash
# Double-click this file in Finder to put the Poof POC online.
cd "$(dirname "$0")"
bash ./go-live.sh
status=$?
echo
if [ $status -eq 0 ]; then echo "Finished."; else echo "Stopped with an error (see above). You can double-click this file again."; fi
read -r -p "Press Return to close this window."
