// Small, concrete steps for every role's project tasks, shown in the task's "What to do" box.
// Keyed by the template task key. The first step is always something to finish in about 15 minutes.
// They say what to do and in which order, never the answer: the work is still graded.
// {slug} and {slug_} become the task's subject, such as referral-programme and referral_programme.
// Hand-off and hand-in steps are added after these (services/checklists.ts).

type Step = [action: string, how: string];

/** "Build a referral programme for parents" -> "referral-programme" */
export function subjectSlug(title: string): string {
  const words = title.toLowerCase().replace(/^\w+\s+/, "").split(/\b(?:for|with|from|that|to|in|on|when|and)\b|[(:,]/)[0].match(/[a-z0-9]+/g) ?? [];
  return words.filter((w) => !["a", "an", "the"].includes(w)).slice(0, 3).join("-") || "new-feature";
}

export const TASK_STEPS: Record<string, Step[]> = {
  // ---- Product manager
  pm_spec: [
    ["Write the problem in two sentences", "Who has it, and what goes wrong for them today? Don't mention your solution yet."],
    ["Describe one user using it", "Finish this line: \"As a ..., I want to ..., so that ...\""],
    ["List 3 to 5 checks that prove it works", "Each one should have a clear yes or no answer. QA will test against these."],
    ["Write down two things you won't build", "This stops the project growing. Keep the whole plan to one page."],
  ],
  pm_prd: [
    ["Write what changed since version 1", "One short paragraph: what users liked and what this version adds."],
    ["List the screens and actions users need", "Mark each one \"must have\" or \"nice to have\"."],
    ["Make a hand-off table", "One row per role: what they need, who gives it to them, and the date."],
    ["Pick one number that shows success", "Then pick one number that must not get worse."],
    ["Decide what you'll cut if you run late", "Agree it now, while nobody is under pressure."],
  ],
  pm_launch: [
    ["Make a list of everything that must be ready", "Design, code, tests, docs, dashboard and launch message. Put a name next to each."],
    ["Ask each person: ready or not?", "Do it in Squad chat so everyone sees the answers."],
    ["Decide: launch or wait", "Write one sentence saying why."],
    ["Write the launch note", "Say what's new, who it's for, and thank people by name."],
  ],
  pm_audit: [
    ["Collect every known problem in one list", "Ask each role for their top three. Don't sort them yet."],
    ["Write how each problem hurts users", "One short line each. \"Users lose money\" matters more than \"the code is messy\"."],
    ["Mark each one high, medium or low", "Lost data and money problems go first."],
    ["Give the top problems an owner", "One name each, and what \"fixed\" means."],
  ],
  pm_handover: [
    ["List what the squad fixed", "Link to the proof for each one, such as a pull request or a report."],
    ["List what's still broken", "Be honest. Hiding a problem costs more marks than admitting it."],
    ["Write the three biggest risks", "For each one, say what someone should do if it happens."],
    ["Read it as a new person", "If you joined next month, what would you still need to ask? Add that."],
  ],
  pm_release_plan: [
    ["Write the release stages", "For example: the team first, then 10% of users, then everyone."],
    ["Write a go rule and a stop rule for each stage", "Use numbers, such as \"stop if more than 2 in 100 requests fail\"."],
    ["Choose two or three numbers to watch", "Say exactly how each is counted, and set a target before launch."],
    ["Name who watches on release day", "Write down who can press undo, and how to reach them."],
  ],
  pm_results: [
    ["Copy your targets from the release plan", "Put the real result next to each one."],
    ["Write what went better and what went worse", "One or two lines each. Use the analyst's numbers."],
    ["Write what you're not sure about", "Two things changing together doesn't prove one caused the other."],
    ["Finish with one clear recommendation", "Keep going, change something, or stop? Say why."],
  ],
  pm_discovery: [
    ["Write five questions to ask users", "Ask about the last time they had the problem, not whether they like your idea."],
    ["Talk to 3 people", "If you can't reach real users, role-play with a teammate and say so in your notes."],
    ["Write the problem in one sentence", "Use words your users actually said."],
    ["Choose the smallest version worth building", "List only what a user needs to finish one job from start to end."],
  ],
  pm_roadmap: [
    ["Write every task on its own line", "If a task takes more than two days, split it."],
    ["Put the riskiest tasks in the first sprint", "Risky means nobody is sure how to do it yet."],
    ["Give every task one owner", "Then draw an arrow from each task to whatever waits for it."],
    ["Share it and ask what's missing", "Change the plan in the open when something slips."],
  ],
  pm_demo: [
    ["Write one real user's story", "Three sentences: who they are, their problem, and what's better now."],
    ["Pick the three moments to show", "Show the live product, not slides."],
    ["Add one result and one lesson", "A number is best. An honest lesson works too."],
    ["Practise it out loud with a timer", "Keep it to 5 minutes. Cut whatever feels slow."],
  ],

  // ---- Designer
  ux_mock: [
    ["Sketch the main screen on paper", "Boxes and labels only. Make the one main button obvious."],
    ["Draw it properly at phone size", "Start at 360px wide, then check it on a laptop."],
    ["Add the empty, loading and error screens", "Most people forget these. Say what the user should do next on each one."],
    ["Check colours and button sizes", "Text should be easy to read, and buttons easy to tap with a thumb."],
    ["Write two or three lines on why", "Explain the choices you'd defend in a meeting."],
  ],
  ux_flow: [
    ["List every screen in order", "From the first tap to \"done\". Arrows between boxes are enough."],
    ["Design the screens users see most", "Reuse buttons and boxes that already exist."],
    ["Add every state", "Empty, loading, error and success for each screen."],
    ["Add notes for the engineer", "Spacing, colours, exact text, and what happens on each tap."],
    ["Walk the engineer through it", "Fix whatever they had to ask about."],
  ],
  ux_audit: [
    ["Use the app as a new user for 10 minutes", "Write down every time you stop, guess or feel lost."],
    ["Take a screenshot of each problem", "Add one line: what's wrong, and who it hurts."],
    ["Pick the worst five", "Think about how bad it is and how often it happens."],
    ["Suggest a fix for each", "Draw the fix for the worst one."],
  ],
  ux_slice: [
    ["Design what a first-time user sees", "Answer three things fast: what is this, why should I care, what do I tap?"],
    ["Design the rest of the screens", "Include empty, loading and error."],
    ["Mark what to track", "Put a small note on each tap that matters, with a clear name such as \"invite_sent\"."],
    ["Test it with two people", "Watch quietly. Fix the thing that confused both of them."],
  ],
  ux_capstone: [
    ["Pick your colours and text sizes", "One main colour, one for errors, and three text sizes are enough to start."],
    ["Make the parts you'll reuse", "Button, text box, card and message. Give each one its normal, pressed and disabled look."],
    ["Design the main job from start to end", "Use only the parts you just made. Phone size first."],
    ["Add empty, loading and error screens", "Then keep a short list of what you changed and why."],
  ],

  // ---- Software engineer
  swe_build: [
    ["Open a new branch", "For example \"feat/share-receipt\", so your work stays separate."],
    ["Find where the feature should go", "Read the code around that screen before you write anything new."],
    ["Write one test from the PM's checks", "It should fail for now. That's the point."],
    ["Build the smallest version that passes", "Then add the empty, loading and error states from the design."],
    ["Open a pull request", "Say what changed, how to try it, and what you left out."],
  ],
  swe_api: [
    ["Write down one request and one answer", "What goes in, what comes back? Share it with the writer and QA today."],
    ["Open a new branch and build the endpoint", "Make the normal case work first."],
    ["Check everything people send in", "Missing, too long, wrong type. Return a clear message for each."],
    ["Write tests", "One for the normal case, and one for each thing that can go wrong."],
  ],
  swe_ui: [
    ["Open a new branch and build one screen", "Use made-up data for now. Match the design."],
    ["Connect it to the API", "Swap the made-up data for the real answer."],
    ["Add loading, empty and error", "Turn your internet off to see the error one."],
    ["Try it on a small phone", "Check that nothing is cut off and every button can be tapped."],
  ],
  swe_fix: [
    ["Make the worst bug happen yourself", "Write the exact steps. If you can't repeat it, you can't fix it."],
    ["Write a test that fails because of it", "Now you'll know for sure when it's fixed."],
    ["Fix the cause", "Ask \"why?\" until you reach the real reason, not just the place it shows up."],
    ["Do the same for the next two bugs", "Use one small pull request for each, so they're easy to check."],
  ],
  swe_slice: [
    ["Open a new branch", "For example \"feat/{slug}\", so your work stays separate."],
    ["Add the on/off switch first", "Make a setting such as \"{slug_}_enabled\", turned off. Read it wherever the new screen would show."],
    ["Write one sentence in your pull request", "Say what the switch controls and who can turn it on."],
    ["Build one screen behind the switch", "Use the design if it's ready, or a simple placeholder if it isn't."],
    ["Add the tracking the designer marked", "Use the same names, and check that each one fires once."],
    ["Test it on and off", "With the switch off, the app should look exactly as it did before."],
  ],
  swe_core: [
    ["Agree the data with your squad", "What are the main things you store, and how do they connect? A quick sketch is enough."],
    ["Build one thin path from start to end", "One button, one request, one saved record. Ugly is fine."],
    ["Add the rest one piece at a time", "Small pull requests, each with a test."],
    ["Keep the main branch working", "If it breaks, fixing it comes before anything new."],
  ],

  // ---- QA
  qa_test: [
    ["Turn each of the PM's checks into a test", "Write the steps, and what should happen."],
    ["Add the unusual cases", "Empty, very long, wrong type, no internet, tapping twice."],
    ["Run them all and record the result", "Pass or fail, plus the phone or browser you used."],
    ["Report each bug clearly", "Steps, what you expected, what happened, and a screenshot."],
  ],
  qa_plan: [
    ["List what would hurt most if it broke", "Money, saved data and signing in usually come first."],
    ["Write the test plan", "What you'll test, what you won't, and who fixes what."],
    ["Automate the most important path", "One test that goes from start to end, like a real user."],
    ["Run it twice", "It should give the same result both times. Then track the bugs until they're closed."],
  ],
  qa_regress: [
    ["Pick the five things users do most", "Use the complaints list to help you choose."],
    ["Write one test for each", "Keep them short, so it's clear what broke."],
    ["Make sure they don't fail at random", "Run each one five times. Fix any that change their answer."],
    ["Make them run on every pull request", "Ask DevOps if you need help with this part."],
  ],
  qa_release: [
    ["Agree with the PM what \"good enough\" means", "Write it down before you start testing."],
    ["Test the new feature, switch on and off", "Also check the main things users already do."],
    ["Test undoing the release", "Do it for real once, and time how long it takes."],
    ["Write your decision", "Approve or stop, with your reasons and any bugs still open."],
  ],
  qa_capstone: [
    ["Read the plan and find what can't be tested", "Ask the PM to make those parts clearer."],
    ["Write a short test plan", "The main path, the risky parts, and who does what."],
    ["Automate one quick check of the whole app", "It should tell you in a minute if something big is broken."],
    ["Keep one list of bugs, most important first", "Go through it with the squad every few days."],
    ["Give the final yes or no", "Say what you tested and what's still open."],
  ],

  // ---- DevOps
  ops_ci: [
    ["Run the checks on your own computer", "Find the two commands: one for code style, one for tests."],
    ["Make them run on every pull request", "GitHub Actions is a good place to start. Get one check working first."],
    ["Break something on purpose", "Open a test pull request with a mistake, and make sure it goes red."],
    ["Make it faster", "Save downloaded packages between runs. Aim for under 5 minutes."],
  ],
  ops_preview: [
    ["Check what your hosting already offers", "Many hosts can do this with one setting."],
    ["Get one test link working", "Open a small pull request and visit its link."],
    ["Post the link on the pull request", "Design and QA should find it without asking."],
    ["Remove old links by themselves", "Close the pull request and check that its link goes away."],
  ],
  ops_stabilise: [
    ["Look at the last 10 failed builds", "Write down which step failed each time. Look for a pattern."],
    ["Fix the step that fails most", "Then run the build five times in a row to prove it."],
    ["Add one alert for errors", "It should go off when users are hurt, not for every small thing."],
    ["Write what to do when it goes off", "Half a page: where to look, what to try, who to call."],
  ],
  ops_rollout: [
    ["Practise undoing a release", "Do it before you release anything. Write the steps down."],
    ["Build a simple dashboard", "Errors, speed, and how many people use the feature."],
    ["Release to a small group", "Wait and watch the numbers before you go further."],
    ["Release to everyone", "Follow the PM's go and stop rules. Note the time of each stage."],
  ],
  ops_capstone: [
    ["Put a \"hello\" page online", "Do it on day one, so the squad always has somewhere to release to."],
    ["Set up a test copy and a live copy", "Keep passwords and keys out of the code."],
    ["Make checks and releases automatic", "Merging a pull request should be all anyone has to do."],
    ["Turn on error tracking", "Break something on purpose and check that you get told."],
  ],

  // ---- Technical writer
  tw_notes: [
    ["Use the feature yourself", "Write down every place you had to think."],
    ["Write the help text", "One idea in each sentence. Tell the user what to do next."],
    ["Write the release note", "Start with what users can do now, not how it was built."],
    ["Ask the PM to check the facts", "Then read it out loud and cut any words you don't need."],
  ],
  tw_docs: [
    ["List what users will try to do", "Each one becomes a heading, such as \"Share a receipt\"."],
    ["Write the user guide", "Numbered steps, with a picture where it helps."],
    ["Write the API guide", "For each request: what it does, what to send, what comes back, and what can go wrong."],
    ["Try every example yourself", "Then ask the engineer to check it."],
  ],
  tw_legacy: [
    ["Get the app running from scratch", "Write down every step, including the ones that failed."],
    ["Write the README from those notes", "What it is, how to start it, and how to run the tests."],
    ["Draw how the parts connect", "Boxes and arrows. Follow one piece of data from start to end."],
    ["List the known problems", "Ask the engineer who fixed the bugs what still worries them."],
  ],
  tw_slice: [
    ["Write 5 questions users will ask", "Think about the first day after launch."],
    ["Answer each one in a short article", "Steps first, and the explanation after."],
    ["Add pictures of the finished screens", "Check them again right before launch."],
    ["Write the release note", "Two or three lines, with a link to the articles."],
  ],
  tw_capstone: [
    ["Start a README with three headings", "What it is, how to run it, who made it. Fill in what you know today."],
    ["Write the user guide as screens are finished", "Don't leave it all for the last week."],
    ["Write the API guide with the engineer", "Every example should work if you copy and paste it."],
    ["Write the release notes", "Then ask someone outside the squad to follow your guide, and fix where they got stuck."],
  ],

  // ---- Data analyst
  da_metric: [
    ["Write the question in one sentence", "For example: \"Are people really using this?\""],
    ["Say exactly what you'll count", "Who counts, what counts, and over how many days."],
    ["Check that the data exists", "Look at a few rows before you write the full query."],
    ["Write the SQL and check the total", "Compare it with a number you already trust."],
  ],
  da_dash: [
    ["Write the 3 questions it must answer", "Each question becomes one chart."],
    ["Build the main chart first", "Show how the number changes over time, not just the total."],
    ["Add the \"is anything worse?\" numbers", "One or two are enough."],
    ["Ask a teammate what they see", "If they need you to explain it, make it simpler."],
  ],
  da_clean: [
    ["Look before you change anything", "Count the rows, the blanks and the duplicates in each table."],
    ["Find why the total is wrong", "Follow one wrong number back to the rows it came from."],
    ["Clean a copy, one change at a time", "Write down each change and how many rows it touched."],
    ["Compare with a source you trust", "Show the totals before and after, side by side."],
  ],
  da_measure: [
    ["Write down the numbers from before launch", "Without them you can't say what changed."],
    ["Get the same numbers after launch", "Count them the same way, over the same number of days."],
    ["Split them by type of user", "New and old users often behave differently."],
    ["Write the memo", "Put the answer in the first line. Then show the proof, and what you're not sure about."],
  ],
  da_capstone: [
    ["List the actions worth tracking", "Give each one a clear name. Keep it to ten or fewer."],
    ["Check each one with the engineer", "Agree when it's sent, and what information goes with it."],
    ["Build the dashboard", "One chart for each question the PM needs answered."],
    ["Share one finding every week", "One sentence, one chart, and one suggestion."],
  ],

  // ---- Growth marketer
  gm_copy: [
    ["Finish this line: \"Now you can ...\"", "That's what the user gets. Start both messages with it."],
    ["Write the message inside the app", "One or two lines, and one button."],
    ["Write the social media post", "Write it like a person, with one thing to tap at the end."],
    ["Check that every claim is true", "Ask the PM if you're not sure."],
  ],
  gm_launch: [
    ["Pick one place to reach your users", "Doing one well beats doing five badly. Say why you chose it."],
    ["Set a target number", "How many people should try it in the first week?"],
    ["Write the messages", "Before launch, launch day and a reminder."],
    ["Make a tracking link for each message", "Test every link before you share it."],
  ],
  gm_reposition: [
    ["Read what users complained about", "Copy their exact words. You'll need them."],
    ["Say sorry in one plain sentence", "Name the real problem. Don't make excuses."],
    ["Say what's fixed", "Only mention what's really done. Check with the engineer."],
    ["Give them a reason to come back", "One clear next step and one button."],
  ],
  gm_gtm: [
    ["Describe the first people you want", "Who are they, where do they spend time, and what do they need?"],
    ["Write two different messages", "Same feature, different reason to care."],
    ["Try both on a small group", "Use tracking links, and keep the one that works better."],
    ["Report what each place cost and brought in", "Then say where you'd put the money next."],
  ],
  gm_capstone: [
    ["Finish this sentence", "\"For ..., who need ..., our product ..., unlike ...\""],
    ["Write the landing page text", "A headline, three benefits, and one button."],
    ["Build the page", "Check that it opens fast and reads well on a phone."],
    ["Plan the first week", "Start with one small community. Write what you'll post, and when."],
  ],
};
