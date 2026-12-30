# Git conventions (/pulse:commit, /pulse:pr)

The project's own conventions come first (common rule 13): « Conventions propres au projet » of `aidd_docs/memory/technical.md`, a `CONTRIBUTING.md` file, or the habits visible in `git log`.

## 1. One commit = one subject

- A commit groups **a single reason to change**: a plan task, a memory update, an isolated fix.
- Add **only** the subject's files (`git add <fichiers>`), never `git add -A` (the guardrail refuses it once the repository has a first commit). Keep a file already staged by the user (`git diff --cached`); add an off-subject file they did not mention only with their approval.

## 2. The message

Format:

```
<type>(<Tâche>): <description>

<corps facultatif : pourquoi ce changement, si ce n'est pas évident>

Réf. : <US-03, ticket…>   (facultatif)
```

- **Description**: in French, imperative (« ajoute », « corrige »), lowercase, no final period, **72 characters at most** for the whole first line. It says what the app's user gains rather than the technical detail.
- **`(<Tâche>)`**: the plan's task number (`T3`). Without a task: no parentheses, or a short project area (`docs`, `memoire`).
- **Body**: only if it brings the **why** (a constraint, a choice, a pitfall avoided).
- **« Réf. »**: the US concerned, or a ticket.
- **Command**: `git commit -m "<description>"`, with one more `-m` for each paragraph (body, `Réf.`); any other form triggers Claude Code's permission request.

Types:

| Type | When |
|---|---|
| `feat` | New visible feature |
| `fix` | Fix of a problem |
| `docs` | Documentation, plans, memory |
| `style` | Presentation of the code or the interface, no behavior change |
| `refactor` | Code reorganization with no visible change |
| `test` | Tests added or changed |
| `perf` | Make faster |
| `ci` | Automatic checks, automatic go-live |
| `chore` | Upkeep: configuration, dependencies |
| `revert` | Undo a previous commit |

Examples: `feat(T3): permet de cocher une tâche terminée` · `fix(T7): empêche l'envoi d'un formulaire vide` · `docs(memoire): note le piège des dates`.
Avoid: `modifs`, `WIP`, `fix`, `mise à jour`.

## 3. When a check refuses the commit

- **Secret detected**: remove the key from the code, put it in the local environment file, then retry; never bypass.
- **Mechanical fix** (formatting, unused import…) in **this commit's files**: fix, add these files again, retry. **3 attempts at most.**
- Stop and explain the blockage if the fix requires a choice, touches other files, makes no progress, or fails a third time.
- **Never** `--no-verify`, never a change widened to other files.

## 4. Send (push)

- `git push` sends the current branch; the first time for a branch: `git push -u origin <branche>`.
- **Never force a push**: the guardrail refuses it (`--force`, `--force-with-lease`). If the send is refused because the remote repository has newer changes: `git pull`, then send again.
- The secrets guardrail blocks a send if a local environment file is tracked by Git.
- **Main branch**: the one the host publishes (often `main`). Always read it with `git symbolic-ref --short refs/remotes/origin/HEAD` (result `origin/<nom>`), otherwise `gh repo view --json defaultBranchRef` or `glab repo view`, otherwise ask for it.

## 5. Branches

A **branch** is a parallel version of the project: work moves forward there without touching the published version, then is proposed for merging into the main branch (merge request, or PR).

Name: `<type>/<sujet-court>`, lowercase, no accents, words separated by hyphens, 40 characters at most.

| Prefix | When |
|---|---|
| `feat/` | New feature (often the plan's US: `feat/us-003-<nom>`) |
| `fix/` | Fix |
| `docs/` | Documentation |
| `refactor/` | Reorganization |
| `chore/` | Upkeep |
| `hotfix/` | Urgent fix of the live site |

Examples: `feat/us-03-filtre-par-date`, `fix/formulaire-vide`. Avoid: `ma-branche`, `test`, `nouveau`.

## 6. Merge requests (PR)

- Create the request **as a draft**: the user marks it « prête » themselves.
- **Base**: the one given by the user, otherwise the project's convention, otherwise the remote repository's main branch.
- **Tool**: deduced from the remote repository's address (`git remote get-url origin`): `github.com` → `gh pr create --draft`; `gitlab` → `glab mr create --draft`. Tool missing or not signed in (`gh auth status`, `glab auth status`): give the creation link to open and the text to paste, leaving any installation to the user.
- **Description**: the repository's template if it has one (`.github/pull_request_template.md`, `.github/PULL_REQUEST_TEMPLATE/`, `.gitlab/merge_request_templates/`), otherwise the Pulse template.
- Only the user merges, on the repository's site.

## 7. Undo

Through `/pulse:annuler`: each undo adds a version that reverses the old one, the history stays whole.
