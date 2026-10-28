#!/bin/bash
# usage: shot.sh name "query" [w h budget]
W=${3:-1100}; H=${4:-860}; B=${5:-3000}
timeout 90 /home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell --no-sandbox --hide-scrollbars --force-device-scale-factor=1.5 --window-size=$W,$H --virtual-time-budget=$B --screenshot="shots/$1.png" "file://$PWD/${OUT:-truck.html}?free=1&$2" 2>/dev/null >/dev/null
