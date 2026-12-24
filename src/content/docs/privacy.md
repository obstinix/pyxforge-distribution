---
title: Privacy
summary: No account, no telemetry, and nothing on the network that you did not ask for.
packages: update, crash
---
PyxForge collects nothing about you. It has no account, no telemetry, no analytics and no advertising, and it sends no crash reports.

## When it uses the network

Only for these, and only when you ask:

| What | When | Where it connects |
|---|---|---|
| Looking for updates | You choose {{cmd:help.updates}}, or once a week if you switched that on. It is off at first | `api.github.com` |
| Installing a toolchain | You choose Install | The publisher's address, shown before |
| Git | You clone, fetch, pull or push, or chose a schedule for fetching | Your own remotes |
| Your programs | You build, run or use the terminal | Wherever those connect |

The request for updates asks for the latest release and carries nothing that identifies you or your computer.

## What stays with you

Settings, recent files, layouts, notes and logs are in [folders on your computer](/docs/files). Crash logs are there for you to read, and to attach to a report if you want to.

## This website

This site sets no cookies and uses no analytics. It keeps one thing in your browser, the design you chose, and only there. If you drop a file on the [download page](/download), your browser works out its checksum; the file goes nowhere.

The app's full [privacy policy](https://github.com/obstinix/PyxForge/blob/main/PRIVACY.md) is in its repository, with its history.
