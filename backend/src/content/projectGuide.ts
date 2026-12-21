import { PROJECT_PASS_MARK, PROJECT_WEIGHTS } from "../domain/constants.js";

// The detailed project brief every squad member sees on the Board: what the project is for, what the
// team has to finish, how to work together through the milestones, how to submit and how it's graded.
// The template's own brief (the "what you're building" paragraph) stays in project_templates; this
// adds the parts that are the same for every company at a level, so partner briefs get them too.

export type LevelGuide = {
  /** One line: why this project exists in the journey. */
  purpose: string;
  /** What the squad is trying to achieve, as outcomes. */
  goals: string[];
  /** The team's definition of done. */
  done: string[];
  /** Skills this project practises. */
  skills: string[];
  /** How to work together, phase by phase (matches the level's milestones). */
  phases: Array<{ milestone: string; what: string }>;
  /** Advice specific to this level. */
  tips: string[];
};

export const LEVEL_GUIDES: Record<number, LevelGuide> = {
  1: {
    purpose: "This is a warm-up. The feature is small on purpose. What matters is learning how your squad works together.",
    goals: [
      "Finish one small feature that works.",
      "Every role hands in their part before the deadline.",
      "Agree how you'll talk: when you check in, where questions go, and that the PM decides if you disagree.",
    ],
    done: [
      "The plan is posted and everyone understands it.",
      "Every role has submitted their task.",
      "Everyone has checked in and reviewed their teammates.",
    ],
    skills: ["Reading a brief", "Using a task board", "Handing work over", "Submitting work"],
    phases: [
      { milestone: "plan", what: "Say hi in Squad chat and agree a check-in time. The PM posts the plan. Read it and ask questions." },
      { milestone: "build", what: "The designer hands the screens to the engineer. The engineer builds the feature. QA tests it and reports bugs." },
      { milestone: "ship", what: "Fix the bugs. Finish the release note and launch message. The PM checks that everything is in." },
    ],
    tips: [
      "Keep it small. Finishing together beats a big half-built feature.",
      "Stuck waiting for someone? Say so in chat on day one.",
      "Read your work once before you submit. You can't edit it after.",
    ],
  },
  2: {
    purpose: "Now everyone's work depends on someone else's. You'll practise handing work over on time.",
    goals: [
      "Build a fuller version that needs every role.",
      "Agree early who needs what, and by when.",
      "Have the guide, dashboard and campaign ready on launch day.",
    ],
    done: [
      "Everyone has agreed the plan and the hand-off dates.",
      "The designs, backend and screens match each other and are tested.",
      "The guides, dashboard, campaign and launch checklist are finished.",
    ],
    skills: ["Following a plan", "Planning hand-offs", "Designing for engineers", "Launching together"],
    phases: [
      { milestone: "plan", what: "The PM writes the plan. Each role replies with what they need and when they'll finish." },
      { milestone: "design", what: "The designer finishes the screens and explains them to the engineer. The analyst decides what to measure." },
      { milestone: "build", what: "Engineers build the backend, then the screens. QA plans and writes tests. DevOps sets up test links." },
      { milestone: "ship", what: "The guides and campaign are finished. The PM runs the checklist and decides: launch or wait." },
    ],
    tips: [
      "Post the hand-off dates in chat and update them when they change.",
      "Engineers: show the writer and QA how the API will look before it's finished.",
      "Write decisions in meeting notes, so AI teammates and new people follow them.",
    ],
  },
  3: {
    purpose: "In most jobs you take over something that already exists. Here you'll fix a messy product you didn't build.",
    goals: [
      "Find what's broken and put the worst problems first.",
      "Fix them properly, so they don't come back.",
      "Leave clear notes for the next team.",
    ],
    done: [
      "There's one list of problems, each with an owner.",
      "The worst bugs are fixed and tested, and alerts are on.",
      "The docs and an honest handover note are written.",
    ],
    skills: ["Understanding someone else's work", "Choosing what matters most", "Fixing the real cause", "Handing over"],
    phases: [
      { milestone: "plan", what: "Everyone looks for problems in their own area. Put them all in one list." },
      { milestone: "build", what: "Engineers fix the worst bugs and add tests. DevOps fixes the build. QA checks nothing else broke. The analyst fixes the data." },
      { milestone: "ship", what: "The writer documents the app. The marketer writes to users. The PM writes the handover." },
    ],
    tips: [
      "Write down what you're guessing. Some guesses will be wrong.",
      "Fix lost data and money problems first.",
      "Be honest about what's still broken. Hiding it costs more marks.",
    ],
  },
  4: {
    purpose: "Building isn't the end. You'll release something to users, watch it and see if it worked.",
    goals: [
      "Release to a few people first, then everyone.",
      "Set your targets before launch.",
      "Help users after launch, with guides and monitoring.",
    ],
    done: [
      "There's a release plan with targets.",
      "The feature is built, tested, released and being watched.",
      "The help articles and launch are out, and you've compared the results with your targets.",
    ],
    skills: ["Releasing in stages", "Setting targets", "Watching a live product", "Reporting results"],
    phases: [
      { milestone: "plan", what: "The PM sets the release plan and targets. The designer designs the feature." },
      { milestone: "build", what: "Engineers build it behind an on/off switch. DevOps sets up the dashboard and a way to undo the release." },
      { milestone: "ship", what: "QA approves it or stops it. DevOps releases it in stages. The guides and launch go out." },
      { milestone: "measure", what: "The analyst checks the results. The PM writes what happened and what to do next." },
    ],
    tips: [
      "Agree the targets before launch, not after.",
      "Practise undoing the release. It's part of your grade.",
      "Two things changing together doesn't mean one caused the other.",
    ],
  },
  5: {
    purpose: "This is the big one. Your squad builds a whole product, and it's the project employers will look at most.",
    goals: [
      "Find a real problem and choose a first version you can build in about four weeks.",
      "Build, test and launch it as one team.",
      "Show it on demo day, with each of you explaining your part.",
    ],
    done: [
      "You've talked to users, chosen what to build and planned who does what.",
      "The product is built, tested, live and documented.",
      "Everyone has submitted a demo summary and recording link.",
    ],
    skills: ["Finding a real problem", "Planning in sprints", "Shipping a whole product", "Presenting your work"],
    phases: [
      { milestone: "plan", what: "The PM talks to 3 people the product is for. Join in if you can. Then agree what you'll build first." },
      { milestone: "design", what: "The PM splits the work into two sprints. The designer draws the screens. The analyst decides what to track." },
      { milestone: "build", what: "Engineers build the main parts with tests. DevOps keeps everything running. QA checks quality." },
      { milestone: "ship", what: "Launch: the guides, landing page and final approval." },
      { milestone: "demo", what: "The PM prepares the team's story. Each of you submits a short summary and a recording link in Demo day, in the workspace." },
    ],
    tips: [
      "Do the hardest part first. Polish later.",
      "Write decisions down as you go. You'll need them for demo day.",
      "Practise the demo once together before you record it.",
    ],
  },
};

const HOW_TO_SUBMIT = [
  "Open your task and read what it asks for.",
  "Do the work in the tool you'd normally use, such as Figma, GitHub or Google Docs. Make sure anyone with the link can open it.",
  "Stuck? Unlock a hint, or ask your squad. After the third hint you can chat with the mentor.",
  "Add your link or files, and write 2 to 4 sentences on what you did.",
  "Check it before you send it. You can submit each task once. Your score and feedback appear on the task, and you can appeal a grade once.",
];

const TEAMWORK = [
  "Check in every day you work. It takes one tap and counts toward your grade.",
  "Ask questions in Squad chat. AI teammates answer too. Use @ to pick one.",
  "Write decisions in meeting notes. AI teammates follow what you agree there.",
  "Some tasks start only when a teammate finishes theirs. An AI teammate takes about a day per task, like a real person.",
  "Going to be late? Tell the PM early. If you're silent for 3 days, an AI teammate takes your seat.",
];

export function projectGuide(level: number) {
  const g = LEVEL_GUIDES[level] ?? LEVEL_GUIDES[1];
  const w = PROJECT_WEIGHTS;
  return {
    ...g,
    how_to_submit: HOW_TO_SUBMIT,
    teamwork: TEAMWORK,
    grading: [
      `Your own work: ${w.deliverables}%`,
      `How the whole team did: ${w.team}%`,
      `What your teammates say about you: ${w.peer}%`,
      `Being on time and checking in: ${w.reliability}%`,
    ],
    pass_mark: PROJECT_PASS_MARK,
    after: "When every task is done, review each teammate in the workspace. Your results come in after that (or 3 days after the deadline), and the next project starts.",
  };
}
