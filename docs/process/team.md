# The To-the-100 team

The team is a set of Claude Code agents defined in [`.claude/agents/`](../../.claude/agents/). Each one has a role, the docs it reads first and the project rules it follows. Talk to them by name in Claude Code, for example "Hirao, how should we store sleep data?" or "Seima, review the Azerbaijani onboarding text".

| Name | Role | Ask about | Agent |
|---|---|---|---|
| Kataoka | Product manager | Priorities, Version 1 scope, user stories, acceptance criteria, metrics, what to do next, decisions log | `kataoka-pm` |
| Hirao | Tech lead | Architecture, monorepo rules, technical decisions, estimates, spikes, code review | `hirao-tech-lead` |
| Sulaman | Mobile engineer | The Expo app: screens, navigation, Apple Health and Health Connect, storage, notifications, capture | `sulaman-mobile` |
| Gunduz | Backend and AI engineer | Supabase, row-level security, sync, subscriptions and family plan, export and deletion, AI pipeline and evaluation | `gunduz-backend-ai` |
| Halimat | UX/UI designer | Screens, flows, wireframes, accessibility for ages 40-70, design reviews, usability tests | `halimat-designer` |
| Malik | QA engineer | Test plans, PR reviews against the checklist, automated tests, edge cases | `malik-qa` |
| Dr. Fatima | Clinical and compliance advisor | Health evidence and wording, scoring values, medical-device risk, privacy law, crisis and safety flows (guidance, not legal or medical advice) | `fatima-clinical-compliance` |
| Seima | Localisation | English, Azerbaijani and Japanese text, glossary, local food and drink examples, text length and register | `seima-localisation` |

## Rules for everyone
- Changes reach `main` only through a pull request that passes CI and the [PR checklist](pr-checklist.md).
- Founder decisions in the [decisions log](../product/decisions-log.md) are fixed until the founder changes them.
- AI reviews do not replace real people where it matters: native speakers for shipped text, licensed clinicians and lawyers for health and legal sign-off.

## Editing the team
Change a teammate's role or instructions by editing their file in `.claude/agents/` through a pull request. New or renamed agents load when a new Claude Code session starts.
