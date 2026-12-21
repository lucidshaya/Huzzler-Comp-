import { describe, it, expect, beforeAll } from "vitest";

beforeAll(() => {
  process.env.SUPABASE_URL ??= "https://example.supabase.co";
  process.env.SUPABASE_ANON_KEY ??= "anon_key_for_tests_0000000000";
  process.env.SUPABASE_SERVICE_ROLE_KEY ??= "service_key_for_tests_000000000";
  process.env.PAYSTACK_SECRET_KEY ??= "sk_test_unit";
});

const task = { id: "t1", project_instance_id: "p1", role_id: "product_manager", title: "Write the one-page spec", description: "Write a spec.", depends_on: [], assignee_id: "u1" };

describe("task checklists without AI", () => {
  it("starts from upstream work and numbers steps uniquely", async () => {
    const { libraryChecklist } = await import("../src/services/checklists.js");
    const steps = libraryChecklist(task, [{ title: "Design the feature screen" }]);
    expect(steps[0].text).toContain("Design the feature screen");
    expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
  });

  it("ends with a hand-off naming who needs the work, then submit", async () => {
    const { closingSteps } = await import("../src/services/checklists.js");
    const names = new Map([["software_engineer", "Software Engineer"], ["uiux_designer", "UI/UX Designer"]]);
    const steps = closingSteps([{ title: "Build the feature", role_id: "software_engineer" }, { title: "Design the feature screen", role_id: "uiux_designer" }], names);
    expect(steps.map((s) => s.id)).toEqual(["share", "submit"]);
    expect(steps[0].text).toContain("Software Engineer, UI/UX Designer");
  });

  it("has written steps for every standard task, short enough to act on", async () => {
    const { TASK_STEPS } = await import("../src/content/taskSteps.js");
    const { buildProjectTemplates } = await import("../src/content/bank/projects.js");
    const { writtenSteps } = await import("../src/services/checklists.js");
    const tasks = buildProjectTemplates().flatMap((t) => t.role_tasks);
    for (const t of tasks) {
      const steps = writtenSteps({ template_task_key: t.key, title: t.title }, [])!;
      expect(steps.length, t.key).toBeGreaterThanOrEqual(4);
      for (const s of steps) {
        expect(s.text.length, `${t.key}: ${s.text}`).toBeLessThanOrEqual(70);
        expect(`${s.text}${s.detail}`).not.toMatch(/[{}]/);
      }
    }
    expect(Object.keys(TASK_STEPS).sort()).toEqual([...new Set(tasks.map((t) => t.key))].sort());
  });

  it("names the branch and switch after the squad's own task", async () => {
    const { writtenSteps } = await import("../src/services/checklists.js");
    const text = JSON.stringify(writtenSteps({ template_task_key: "swe_slice", title: "Build a referral programme for parents" }, [{ title: "Design a referral programme for parents" }]));
    expect(text).toContain("feat/referral-programme");
    expect(text).toContain("referral_programme_enabled");
    expect(text).toContain("Read \\\"Design a referral programme for parents");
  });
});
