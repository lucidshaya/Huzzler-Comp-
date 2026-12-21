import { Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink, Wrench } from "lucide-react";
import { roleName } from "@/lib/journey";
import { Card } from "./ui";

// Only what each role actually uses. The first entry is their main tool inside Huzzler.
const TOOLKIT: Record<string, { tool: string; links: Array<[string, string]> }> = {
  product_manager: {
    tool: "Map a flow",
    links: [
      ["New Google Doc", "https://docs.new"],
      ["New spreadsheet", "https://sheets.new"],
    ],
  },
  uiux_designer: {
    tool: "Get a design review",
    links: [
      ["Figma", "https://www.figma.com/files"],
      ["Colour contrast checker", "https://webaim.org/resources/contrastchecker/"],
    ],
  },
  software_engineer: {
    tool: "Open the code editor",
    links: [
      ["GitHub", "https://github.com"],
      ["MDN web docs", "https://developer.mozilla.org"],
    ],
  },
  qa_engineer: {
    tool: "Open the code editor",
    links: [
      ["New bug list", "https://sheets.new"],
      ["GitHub", "https://github.com"],
    ],
  },
  devops_engineer: {
    tool: "Open the code editor",
    links: [
      ["GitHub", "https://github.com"],
      ["GitHub Actions guide", "https://docs.github.com/actions"],
    ],
  },
  technical_writer: {
    tool: "Map how it works",
    links: [
      ["New Google Doc", "https://docs.new"],
      ["Writing style guide", "https://developers.google.com/style"],
    ],
  },
  data_analyst: {
    tool: "Write a query",
    links: [
      ["New spreadsheet", "https://sheets.new"],
      ["Looker Studio", "https://lookerstudio.google.com"],
    ],
  },
  growth_marketer: {
    tool: "Dig into the numbers",
    links: [
      ["Canva", "https://www.canva.com"],
      ["Tracking link builder", "https://ga-dev-tools.google/campaign-url-builder/"],
    ],
  },
};

export function RoleToolkit({ role }: { role: string }) {
  const kit = TOOLKIT[role];
  if (!kit) return null;
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <Wrench className="h-5 w-5 text-primary" /> {roleName(role)} tools
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        <Link
          to="/workspace"
          search={{ tab: "workstation" }}
          className="flex items-center justify-between rounded-xl bg-primary/15 px-4 py-3 text-base font-bold hover:bg-primary/25"
        >
          {kit.tool} <ArrowRight className="h-5 w-5" />
        </Link>
        {kit.links.map(([label, href]) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-border px-4 py-3 text-base font-semibold hover:border-primary"
          >
            {label} <ExternalLink className="h-4 w-4 text-muted-foreground" />
          </a>
        ))}
      </div>
    </Card>
  );
}
