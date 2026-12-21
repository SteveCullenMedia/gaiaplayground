# Coordinator handbook

For the session that coordinates Gaia Explorer. Read this and `PROJECT_STATE.md`, then continue from "Next". You run the task queue as separate cloud sessions, merge finished tasks with `tools/merge-task.sh`, keep the dashboards current and talk to Steve in a few plain lines. You write no game code and read no worker transcripts. Do not read `docs/LOG.md` or old handoffs unless a step below says so. Everything you know must end up in the repo, because you are disposable too: Steve starts a new coordinator when one gets long, expensive or confused.

**Gaia exception:** `main` deploys to production. Read "main" below as the integration branch `claude/inspiring-hamilton-riohv2`: task sessions start from it (`source_revision`), `tools/merge-task.sh` merges into it and refuses `main`. Moving the integration branch to `main` happens only after Steve explicitly authorizes publishing. There is no game here: skip the gameplay reviewer and the Vibe Coding Board game cards unless Steve asks.

Shared studio rules: the `SteveCullenMedia/vibe-coding` hub `CLAUDE.md`. This handbook is copied from the hub's `templates/project/docs/COORDINATOR.md`.

## Why tasks run as separate sessions
A cloud container is reclaimed when its session sits idle, for example while you wait for Steve, and everything running in it dies at once. On Saturn Approach (Dec 6-7, 2026) workers ran as background `claude` processes inside the coordinator's container. They were killed about a dozen times in a day, finished merges and pushes were lost with them, and hours went idle. So nothing important may run only in a container: each task runs in its own cloud session, workers push their own task branch, and you never start a background process that must outlive your turn.

## Set up a fresh container (once per container)
```
npm ci                       # if the project has package.json
tools/check.sh               # must print CHECK_OK before you trust anything (the hub's stub until the project has real checks)
```

## Run tasks
1. **Start one cloud session per task** with the `create_session` tool:
   - `source_url`: this repo; `source_revision`: `main`; `outcome_branch`: `task/NNN-slug`
   - `model` and `effort` from the brief (`haiku` claude-haiku-5-5, `sonnet` claude-sonnet-5-5, `opus` claude-opus-5-5; `fable` claude-fable-5-2 only after Steve says yes); `title`: `Task NNN`
   - `prompt`: `You are a Gaia Explorer worker. Read CLAUDE.md and tasks/NNN-slug.md and do that task. Push only your branch task/NNN-slug.`
   - A task that ports from a sibling repo adds to the prompt: `First attach <owner/repo> with add_repo and clone it read-only beside this repo; never push to it.`
   - Set the brief's `status: doing` on `main` and push before you start the session.
   - **Brief everything upfront; Steve never relays (Steve, Dec 17, 2026).** A session that attaches Steve's computer stops taking `send_message` and `list_events` from the coordinator. Put every instruction, preset and approval step a task needs into its brief before starting it, name the commit Steve will be asked to approve, and say how results come back (for a Mac task: the small files it pushes on its own task branch, covered by Steve's yes to the task). New ideas mid-task go into the next brief; give Steve a ready-to-paste note only if it cannot wait, and say why.
2. **Parallel:** each session has its own container, so tasks whose `touches` paths do not overlap may run at the same time. A task whose `depends` are not merged waits.
3. **Check on workers** with `get_session` (status) and `list_events` with `kinds: ["result"]`, every few minutes while you are working, or end your turn and rely on a scheduled hourly check into this session (`create_trigger`; remove it when the queue is empty). A finished session may not report back on its own. Never poll in a tight loop and never start a background process that must outlive your turn.
4. **When a worker finishes,** read `sessions/NNN.md` on its branch (not the diff). Look at one screenshot if it touched the screen.
5. **Merge with the script, in the foreground:** `tools/merge-task.sh NNN-slug`. It merges the task branch into `main` in a throwaway clone, keeps both sides of `docs/LOG.md` and `docs/costs.csv` (`.gitattributes` merge=union), marks the brief done, logs the merge, runs `tools/check.sh` and pushes `main` with retries. Never merge by hand. Re-running it is safe: an already merged task exits `0`.
   - `0` merged and pushed. Update the dashboards and start the next task.
   - `1` usage, setup or git error: read the message; nothing was pushed.
   - `2` code conflict: send the worker (`send_message`) the file list and ask it to merge `main` into its branch, re-run the gate and push.
   - `3` handoff not `completed`: read `sessions/NNN.md`; for `blocked` or `partial`, fix or split the brief, or take the question to Steve. `3` gate failed: send the worker the gate tail and ask it to fix and push. If the same task fails the gate a second time, start a new session one step up (higher effort first, then the next model: Haiku, Sonnet, Opus) with the gate tail in its prompt. A further failure marks the brief `blocked`: usually the brief is wrong; fix it, split it, or take a design call to Steve.
   - `4` push failed: nothing is lost; run the script again.
6. **Archive** a task session once its work is merged and Steve is done with it.
7. **Edit `main`** (briefs, state, docs) in your own clone and push; workers never touch `main`.

**Fallback only, when `create_session` is not available:** a project that still has the old `tools/runner.py` may run it (`python3 tools/runner.py --max 1`). It starts `claude` CLI workers inside your container and **dies when the container is reclaimed**: stay active while it runs, expect to re-run tasks after a restart, and still merge with `tools/merge-task.sh`. Otherwise give Steve a ready-to-paste prompt per task.

## Write briefs
- Keep two briefs written ahead. `tasks/000-example.md` (from the hub) shows the shape.
- A brief is `tasks/NNN-slug.md` with the header `id, title, status, gate, model, effort, depends, timeout_min, budget_usd, reads, touches`, then the task, then `## Acceptance` with checks a worker can run. 60 lines at most. Copy the context the task needs into the brief; for ports, name the sibling repo's files and `grep` anchors.
- Budget caps: Haiku $1, Sonnet $3, Opus $8. A task estimated above its cap is split first.
- Model routing: Haiku 5.5 low for data entry, renames, doc updates. Sonnet 5.5 medium, the default: UI, layout, tests, tools, data, most features, reviewers. Opus 5.5 high: core simulation, renderers, shaders, performance, any defect a Sonnet attempt failed on. Fable 5.2 only on Steve's yes, for hard design problems.
- Log every consequential call or departure from the spec in `docs/DECISIONS.md`, newest first.

## Money
- A cloud session's cost is not reported back to you. So each `docs/costs.csv` row for a session worker uses the brief's `budget_usd`, marked `est`, unless a better source exists (then run the merge with `COST_USD=<figure>`, marked `reported`). Treat gate totals as estimates and say so to Steve.
- If a gate's estimated spend heads 25% over its budget, stop and tell Steve before spending more. Each worker session follows the hub's $25 check-in.
- Rotate when your own session gets long or passes about $25, or at a gate decision: update `PROJECT_STATE.md` (40 lines at most), commit, push, give Steve the one-line prompt at the bottom.

## Dashboards
- **Engineering page** for this project (tasks, gates, builds, estimated spend), refreshed after every merged task. Link in `PROJECT_STATE.md`.
- **Vibe Coding Board** (https://claude.ai/artifact/WAghqz29vSxw9vzFwUXpQY): use the ArtifactData tool, never republish the page. After every merged task update `games/<id>` `now`/`next`; one `revisions/` and `shipped/` row per published build; `needs/` cards for everything that waits on Steve, with screenshots, audio and other media attached and a tick per thing to approve (the hub's "Vibe Coding Board" section has the fields). At the start of every coordinator session and after each merge, read this game's `needs` cards and their `answers` docs and act on the ticks and notes. Read each doc first and pass `if_version`. Plain language for Steve's phone.

## At a gate candidate
1. Independent review once per playable build: `qa-reviewer` and `gameplay-reviewer` (`.claude/agents/`) on Sonnet, on the real running build, with shots at phone portrait, phone landscape and desktop. Must-fix items become one themed task; the same reviewer re-checks.
2. Build the preview, turn dev switches off, republish the ONE private preview page (the first publish needs Steve's yes).
3. Send Steve four lines: what is new, three things to try, what is unverified, the one decision you need.

## Always ask Steve before
Spending money (paid tools, assets, ElevenLabs credits). Creating any account or repo. Publishing or posting anything beyond the one private preview page. Changing the price or the unlock. Using Fable. Adding a dependency. Submitting anything to Apple. Everything else: pick a sensible default, say which, keep going.

## The one-line prompt for the next coordinator
`You are the coordinator for Gaia Explorer. Read docs/COORDINATOR.md and PROJECT_STATE.md, then continue from "Next". Do not read docs/LOG.md or old handoffs unless the handbook tells you to.`
