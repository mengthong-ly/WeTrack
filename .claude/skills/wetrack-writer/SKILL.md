---
name: wetrack-writer
description: Write text for WeTrack that non-technical readers understand and learn from. Use before drafting or rewriting a WeTrack task description, progress note, blocked or review note, client update, boss summary or report, or any WeTrack text a client, manager or teammate outside engineering will read. Pairs with the `wetrack` skill, which reads and writes the data.
---

# WeTrack writer

The reader knows the project and not the technology: a client, a boss, a designer, a teammate in the next role, the person who opens this task in three months. A good WeTrack text lets them know what happened, what it means for them and what comes next, and leaves them knowing one thing more than before.

The `wetrack` skill (or the `wetrack_*` tools) reads and writes the data. This skill decides the words.

## Workflow

1. **Name the reader and the outcome.** Take the reader from the user's request; with none given, the reader is a smart colleague with no technical background. Done when you can finish this sentence: "After reading, ___ knows ___ and can ___."
2. **Gather the facts from WeTrack.** `wetrack_get_task` for the description, notes and sub-tasks; `wetrack_report` for the bigger picture; `wetrack_client_update_draft` for a client update (what changed, plus the last message sent, to match its tone). Done when every claim in your text traces to something you read or the user told you. A date, percentage or reason you do not have is a question for the user, never a guess.
3. **Draft in the shape of the document type** from [templates.md](templates.md). Pick the type from this table:

   | Text | Reader acts on it by | Shape |
   | --- | --- | --- |
   | Task description | starting the work | what and why, done when, how to check |
   | Progress note | knowing where it stands | done, next, need |
   | Blocked note | unblocking it | what is stuck, who can fix it, by when |
   | Review note | testing it | what to look at, how to try it, what to ignore |
   | Client update | knowing where the project is | plain text: done, in progress, needs you, date moves |
   | Boss summary | deciding where to look | verdict first, then three lines |

4. **Run the plain-words pass** below. Done when every line of the checklist holds, checked line by line.
5. **Write it into WeTrack** with the `wetrack` tools: `description` up to 5000 characters, a note 1-5000. A client update is not written through the tools: give the text to the user to send from Client updates in the app.
   - A note notifies people. Post it when the user asked for it; otherwise show the text first.
   - A new description replaces the old one, and the API keeps no history. Read the old one first, keep every fact in it, and tell the user what changed.
6. **Report back** with the final text and what you did with it.

## The plain-words pass

Lead with the point.
- The first sentence carries the result or the ask. A reader who stops there still has the main thing.
- Bad news comes first and plain: "This is 3 days late because the supplier changed the file format. New date: Fri 20 Nov." Blame has no place in it.

Short and concrete.
- One idea per sentence, about 15-20 words. One topic per paragraph.
- Everyday words: "use", "fix", "start". The actor comes first: "Dara fixed the login page."
- Say the effect, not the mechanism: "Customers can now pay with cards from other countries" in place of "Added multi-currency support to the checkout API."

Teach the words that stay. This is how a non-technical reader learns the vocabulary.
- Replace a technical word with what it does for the reader. When the word must stay (the reader will meet it again, such as *staging* or *API*), explain it once in brackets and then use that exact word every time: "staging (our private test copy of the website)".
- A new idea gets one line starting `In plain words:`. Use it at most once per text.

Exact facts.
- Dates carry the weekday: "Fri 20 Nov". "Tomorrow" and "end of day" age badly in a note read next week.
- Numbers carry their unit and their whole: "6 of 8 tasks done", "about 2 days of work".
- Status uses the app's labels: Not started, In progress, Review / Test, Blocked, Completed. Priority: Urgent, Normal, No rush. Project health: Behind, At risk, On track, All done.
- People by first name, tasks by title. Task ids, file paths, branch names, commit hashes and stack traces stay out. A developer line, when the team needs one, goes last under `For developers:`.

Easy to scan, in Markdown (descriptions and notes render it; client updates are plain text).
- A short heading per section when the text has three or more. `-` bullets for three or more items. `- [ ]` checklists for steps and "done when". `**Bold**` for the one thing to remember.
- Write in the language the thread or the user already uses. Short sentences also help people who read it in a second language.

## Checklist before writing

- [ ] First-sentence test: the first sentence alone tells the reader the main thing.
- [ ] Stranger test: someone who has never seen the code can act on it.
- [ ] Every technical word is replaced, or explained once and used the same way after.
- [ ] Every date has its weekday and every number its unit.
- [ ] Every claim traces to a source; nothing is guessed.
- [ ] The reader's next step is written out: who does what by when, or "nothing needed from you".
