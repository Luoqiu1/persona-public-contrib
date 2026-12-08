// Where Hand to Agent's New agent starts (#26246): the item's own Agents' folder first, then what New agent would pick
// (#21299), and a few recent folders to choose from. Data made up.
import { describe, expect, it } from "vitest";
import type { TodoAgent } from "../../../lib/todos";
import type { Session } from "../../../lib/types";
import { folderLabels, handoverFolders } from "./handover-folder";

const agent = (machine_id: string, cwd: string, linked_at: string, released_at?: string): TodoAgent =>
  ({ machine_id, session_id: `${machine_id}-${cwd}`, cwd, linked_at, released_at }) as TodoAgent;
const session = (machine_id: string, cwd: string, updated_at: string): Session =>
  ({ machine_id, session_id: `${machine_id}-${cwd}`, cwd, updated_at, status: "idle" }) as Session;
const base = { machineId: "mac", sessions: [] as Session[], home: "/Users/me" };

describe("handoverFolders", () => {
  it("starts where the item's own work ran on this computer, its newest link first, a worktree and another computer aside", () => {
    const r = handoverFolders({
      ...base,
      agents: [
        agent("mac", "/Users/me/code/app", "2026-12-01T08:00:00Z"),
        agent("mac", "/Users/me/code/app/.worktrees/fix-login", "2026-12-03T08:00:00Z"),
        agent("pc", "/home/me/api", "2026-12-04T08:00:00Z"),
        agent("mac", "/Users/me/code/site", "2026-12-02T08:00:00Z", "2026-12-02T09:00:00Z"),
      ],
      saved: "/Users/me/code/notes",
    });
    expect(r.folder).toBe("/Users/me/code/site");
    expect(r.choices).toEqual(["/Users/me/code/site", "/Users/me/code/app", "/Users/me/code/notes"]);
  });

  it("then New agent's remembered folder, the newest session folder, the computer's recent folders and its home, in that order", () => {
    const sessions = [session("mac", "/Users/me/code/old", "2026-11-01T08:00:00Z"), session("mac", "/Users/me/code/new", "2026-12-01T08:00:00Z")];
    const recent = [{ path: "/Users/me/code/recent", name: "recent" }];
    expect(handoverFolders({ ...base, saved: "/Users/me/code/saved", sessions, recent }).folder).toBe("/Users/me/code/saved");
    expect(handoverFolders({ ...base, sessions, recent }).folder).toBe("/Users/me/code/new");
    expect(handoverFolders({ ...base, recent }).folder).toBe("/Users/me/code/recent");
    expect(handoverFolders(base).folder).toBe("/Users/me");
    // nothing known, not even home: an empty field, as before
    expect(handoverFolders({ machineId: "mac", sessions: [] })).toEqual({ folder: "", choices: [] });
  });

  it("offers at most four distinct project folders, primary folders ahead of worktrees, never home or a relative path", () => {
    const recent = [
      { path: "/Users/me/code/a/.worktrees/x", name: "x" },
      { path: "/Users/me/code/a", name: "a" },
      { path: "/Users/me/code/b/", name: "b" },
      { path: "relative/c", name: "c" },
      { path: "/Users/me/code/d", name: "d" },
      { path: "/Users/me/code/e", name: "e" },
    ];
    const r = handoverFolders({ ...base, saved: "/Users/me/code/a", recent });
    expect(r.folder).toBe("/Users/me/code/a");
    expect(r.choices).toEqual(["/Users/me/code/a", "/Users/me/code/b/", "/Users/me/code/d", "/Users/me/code/e"]);
  });
});

describe("folderLabels", () => {
  it("names a choice by its folder, with the parent where two share a name", () => {
    expect(folderLabels(["/Users/me/code/app", "/Users/me/work/web", "/Users/me/code/web/", "C:\\code\\api"]))
      .toEqual(["app", "work/web", "code/web", "api"]);
  });
});
