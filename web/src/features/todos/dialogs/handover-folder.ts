// Where the Hand to Agent dialog's New agent starts (#26246): the folder New agent would pick (lib/new-agent-start.ts,
// #21299), with the item's own Agents first, and a few recent folders to pick from in one tap.
import { isWorktreePath, orderRecentFolders, type RecentFolder } from "../../../lib/folder-picker";
import { recentDirFolder, recentSessionFolder, usableProjectFolder, validAbsoluteFolder } from "../../../lib/new-agent-start";
import type { TodoAgent } from "../../../lib/todos";
import type { Session } from "../../../lib/types";

/** How many recent folders the dialog offers under the field. */
export const HANDOVER_FOLDER_CHOICES = 4;

export type HandoverFolderInput = {
  machineId: string;
  /** The item's own Agents, released ones included: where its work has run. */
  agents?: readonly TodoAgent[];
  /** New agent's remembered folder for this computer (`new.cwd.<id>`). */
  saved?: string;
  sessions: readonly Session[];
  /** The computer's recent folders (`GET /machines/{id}/dirs`), once read. */
  recent?: readonly RecentFolder[];
  home?: string;
};

/** The item's own Agents' folders on this computer, the newest link first; a worktree is one Agent's own, never the item's. */
function itemFolders(agents: readonly TodoAgent[] | undefined, machineId: string): string[] {
  return [...(agents ?? [])]
    .filter((a) => a.machine_id === machineId && usableProjectFolder(a.cwd) && !isWorktreePath(a.cwd!.trim()))
    .sort((a, b) => (Date.parse(b.linked_at) || 0) - (Date.parse(a.linked_at) || 0))
    .map((a) => a.cwd!.trim());
}

/**
 * The folder the New agent tab starts in, in order: the item's own Agents' on this computer, New agent's remembered one,
 * the newest project folder of the computer's sessions, the computer's recent folders, its home. `choices` are the
 * distinct project folders among them (primary folders ahead of worktrees), at most {@link HANDOVER_FOLDER_CHOICES}.
 */
export function handoverFolders(input: HandoverFolderInput): { folder: string; choices: string[] } {
  const own = itemFolders(input.agents, input.machineId);
  const saved = usableProjectFolder(input.saved);
  const fromSessions = recentSessionFolder(input.sessions, input.machineId);
  const fromNode = recentDirFolder(input.recent);
  const folder = own[0] || saved || fromSessions || fromNode || validAbsoluteFolder(input.home);
  const candidates: RecentFolder[] = [...own, saved, fromSessions, ...(input.recent ?? []).map((r) => r.path)]
    .map((path) => usableProjectFolder(path))
    .filter(Boolean)
    .map((path) => ({ path, name: "" }));
  const choices = orderRecentFolders(candidates).map((r) => r.path).slice(0, HANDOVER_FOLDER_CHOICES);
  return { folder, choices };
}

/** A choice's short name: the folder's own name, with its parent's when two choices share it. */
export function folderLabels(paths: readonly string[]): string[] {
  const parts = paths.map((p) => p.replace(/[\\/]+$/, "").split(/[\\/]/).filter(Boolean));
  const last = parts.map((segs, i) => segs[segs.length - 1] ?? paths[i]);
  return parts.map((segs, i) => {
    const twice = last.filter((name) => name === last[i]).length > 1;
    return twice && segs.length > 1 ? `${segs[segs.length - 2]}/${last[i]}` : last[i];
  });
}
