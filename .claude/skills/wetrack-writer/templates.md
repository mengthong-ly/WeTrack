# Templates

Fill the shape, then run the plain-words pass in SKILL.md. Drop a section that has nothing to say; keep the order of the rest.

## Task description (Markdown)

```md
**What:** one sentence: the result, in the words the client would use.

**Why it matters:** one or two sentences: who benefits and how.

**Done when**
- [ ] Something a person can see or check, in plain words
- [ ] Another one

**How to check:** the steps a non-technical person follows, numbered.

**Notes:** links (with words, not bare URLs), decisions already made.
```

Example:

```md
**What:** People who forget their password can reset it themselves by email.

**Why it matters:** Support spends about 5 hours a week resetting passwords by hand.

**Done when**
- [ ] The login page has a "Forgot password?" link
- [ ] The email arrives within 1 minute and the link works once
- [ ] An expired link shows a clear message and a way to ask again

**How to check:** 1. Open the login page. 2. Choose "Forgot password?". 3. Enter your email and open the message we send.
```

## Progress note (Markdown)

```md
**Done:** what finished since the last note, as the reader would see it.
**Next:** the next step and its date ("by Fri 20 Nov").
**Need:** what you need from whom, or "Nothing needed."
```

Example:

```md
**Done:** The reset email now sends and the link opens the right page.
**Next:** Add the message for expired links, by Fri 20 Nov.
**Need:** Mara, please send the wording you want in the email by Wed 18 Nov.
```

## Blocked note (Markdown)

```md
**Blocked:** one sentence: what cannot move, and since when.
**Because:** the cause in plain words.
**To unblock:** who does what, by when.
**Effect on the date:** the old date and the new date, or "No change yet; it slips if this is not fixed by Wed 18 Nov."
```

## Review note (Markdown)

```md
**Ready to try:** what it is, in one sentence.
**How to try it:** numbered steps a non-technical person can follow, starting from the page they open.
**Please look at:** the two or three things that matter most.
**Ignore for now:** what is known to be unfinished.
```

Moving the task to Review / Test: post this note in the same go, so the reviewer knows what to do.

## Client update (plain text, no Markdown symbols)

It is copied into email or chat, so use plain `•` bullets and no `**` or `#`. `wetrack_client_update_draft` returns a default; rewrite it, keep every item, and match the tone of `lastSent`.

```text
Hi <Project> team, here's our latest progress (<20 Nov>):

Done
• <what the client can now do or see>

In progress
• <what is underway>, expected by <Fri 27 Nov>

Needs your input
• <the question or approval>, by <Wed 25 Nov>

Dates that moved
• <item>: now <Fri 4 Dec> (was <Fri 27 Nov>), because <plain reason>

Let us know if you have any questions.
```

A section with nothing in it is left out. With nothing needed from the client, say it: "Nothing needed from you this week."

## Boss summary (from `wetrack_report`)

Verdict first, then at most three lines, then what needs a decision.

```md
**Overall: on track, one risk.** 6 of 8 tasks done this week; the Asia project is At risk.

- **Done this week:** the three results that matter, by task title.
- **Needs attention:** each item with its reason ("Overdue by 3 days", "Blocked: waiting for the supplier") and who owns it.
- **Load:** who has too much open work, by first name.

**Decision needed:** one sentence, or "None."
```
