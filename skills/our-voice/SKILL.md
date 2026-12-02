---
name: our-voice
description: Use for every piece of text the user sends to GitHub (issue comments, PR bodies, review replies). Writes short, casual, first-person English that reads like the user typed it. Keeps text inside open-source maintainer rules (no AI walls).
---

# our-voice — how we write to GitHub

## Non-negotiable
- English only.
- Max ~6 short lines for issue comments, ~10 for PR bodies.
- First person ("I", "my machine"), no marketing tone.
- No bullet-list spam: at most one short list, and only if it genuinely helps.
- No tables, no headers, no emoji rows, no em dashes, no "I've taken the liberty".
- Never promise what is not done in the PR.
- One idea per sentence. A maintainer should scan it in 10 seconds.

## Source voice (sample of how the user types)
"bro system thoda low spec hai i3 8gb ram"
"lekin mere system me code ki dikkat h"
"bhai is repo me contribute karna h"

Translate that spirit, not the words: direct, a bit casual, honest about machine limits, zero fluff.

## Before sending anything
Self-check:
1. Under the line limit?
2. Does it link the issue (`Fixes #NNN` in PR body)?
3. Does it include proof only if real (screenshots, typecheck result)?
4. Would the user be ok sending this as-is? If any doubt, rewrite shorter.
5. If the text cannot be under the limits, the change is probably too big — tell the user instead of posting.

## PR body template (keep it this small)
```
Fixes #NNN

<one sentence problem in plain words>

<one or two sentences what you changed and why it fixes it>

Tested: <what you actually ran on Windows, e.g. typecheck, manual steps>.
```
