---
title: Git
summary: Staging, committing, branches, stashes, worktrees, merges and remotes, without leaving the window.
packages: git, diff, askpass
---
{{shot:git | The changes of boot.asm side by side: two added lines are marked, with the Git panel below | A diff, and the Git panel}}

{{key:panel.git}} opens the Git panel. PyxForge runs the `git` command for everything here, so what you do in it and in a terminal is the same.

## Changes and commits

Choose a changed file to see it side by side with what it is compared to. The plus and minus signs stage and unstage. Write a message and choose **Commit**. {{cmd:git.diffCurrent}} shows the changes of the file you are in.

Your name and email are Git's own settings. [Settings, Source control](/docs/settings#source-control) edits them for you.

## Branches, stashes and worktrees

{{cmd:git.switchBranch}}, {{cmd:git.createBranch}} and {{cmd:git.deleteBranch}} are in the palette. PyxForge asks before switching with uncommitted changes, and asks twice before deleting a branch whose commits are nowhere else.

{{cmd:git.stash}} puts changes aside, and {{cmd:git.stashApply}} or {{cmd:git.stashPop}} brings them back. {{cmd:git.worktrees}} lists other checkouts of the repository, and opens or removes them. One with uncommitted changes is not removed.

## Remotes

**Fetch**, **Pull** and **Push** say how many commits they would move. A pull only moves the branch forward; when both sides have new commits, PyxForge asks whether to merge or to rebase. A branch without a remote is offered to be published. {{cmd:git.clone}} copies a repository.

Passwords, passphrases and the question whether to trust a new server are asked for in the window. The answers are handed to Git and not kept.

Nothing is fetched on its own unless you choose a schedule in Settings. Even then it never merges.

## Conflicts

When a merge or rebase stops, the panel says so and lists the files in conflict. Edit each one, mark it resolved, and choose {{cmd:git.continue}}, or give up with {{cmd:git.abort}}. PyxForge asks if a file you mark still has conflict markers in it.

## What a repository may run

Reading a repository's status runs none of its code: its hooks, its filters and its file-system monitor are off. A repository can bring its own hooks folder with `core.hooksPath`. PyxForge lists those hooks and runs them only in a folder you [trust](/docs/trust).
