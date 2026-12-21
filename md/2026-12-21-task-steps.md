# Step-by-step "What to do" for every role — 21 Dec 2026

Deployed to production. 100 backend tests, type checks and the frontend build pass.
The task page was checked in Chrome on laptop and phone sizes.

- Every standard task (46, across all 8 roles) has 4 or more small steps inside its "What to do" box. Before this, steps needed a database change that hasn't been made.
- The first step can be done in about 15 minutes. The next one to do is highlighted.
- Tasks that start from a teammate's work begin with reading it. Every list ends with sharing the work and handing it in.
- For the "build a slice" engineering task, the branch and switch names come from the squad's own task, such as `feat/referral-programme`.
- Handing in the work ticks everything.
- The steps say what to do and in what order, not the answer, because the work is graded.
- Tasks added from meeting notes get a general list.

**Ticks** are kept in the learner's browser for now. After `backend/supabase/migrations/20261029000004_task_checklists.sql` is run, they are saved with the task and squad progress shows them.

To change the wording: `backend/src/content/taskSteps.ts`.
