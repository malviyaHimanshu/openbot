import { matchThreads } from "@openbot/ui/components/ThreadSwitcher";
import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { describe, expect, it } from "vitest";
import { threadSwitcherEntries, threadSwitcherKey, visitThread } from "./thread-switcher-entries";

const task = (id: string, updatedAt: string, state = "idle") => ({ id, state, updatedAt });

const agents = [
  { id: "a", updatedAt: "2026-12-01T00:00:00Z" },
  { id: "b", updatedAt: null },
];
const tasks: Record<string, ReturnType<typeof task>[]> = {
  a: [task("a1", "2026-12-05T00:00:00Z"), task("a2", "2026-12-03T00:00:00Z", "closed")],
  b: [task("b1", "2026-12-04T00:00:00Z"), task("b2", "2026-12-06T00:00:00Z")],
};
const keys = (recent: string[], current?: string, hidden: string[] = []) =>
  threadSwitcherEntries({
    agents,
    tasksOf: (agentId) => tasks[agentId],
    hidden: new Set(hidden),
    recent,
    current,
  }).map((entry) => entry.key);
const key = threadSwitcherKey;

describe("threadSwitcherEntries", () => {
  it("lists main and open side threads by latest activity", () => {
    expect(keys([])).toEqual([
      key("b", "b2"),
      key("a", "a1"),
      key("b", "b1"),
      key("a", MAIN_THREAD_ID),
      key("b", MAIN_THREAD_ID),
    ]);
  });

  it("puts recent threads first and leaves out the current, closed and hidden threads", () => {
    const recent = [key("a", "a1"), key("b", MAIN_THREAD_ID), key("a", "a2"), key("gone", "x")];
    expect(keys(recent, key("a", "a1"), ["b2"])).toEqual([
      key("b", MAIN_THREAD_ID),
      key("b", "b1"),
      key("a", MAIN_THREAD_ID),
    ]);
  });
});

describe("visitThread", () => {
  it("moves the visited thread to the front once", () => {
    expect(visitThread(["x", "y", "z"], "z")).toEqual(["z", "x", "y"]);
    expect(visitThread(["x"], "y")).toEqual(["y", "x"]);
  });
});

describe("matchThreads", () => {
  const items = [
    { title: "Fix login bug", detail: "Coder" },
    { title: "Weekly report", detail: "Writer" },
    { title: "Main chat", detail: "Coder bot" },
  ];

  it("keeps the order when the query is empty", () => {
    expect(matchThreads(items, " ")).toEqual(items);
  });

  it("matches the title or the agent name, best match first", () => {
    expect(matchThreads(items, "cod").map((item) => item.title)).toEqual(["Fix login bug", "Main chat"]);
    expect(matchThreads(items, "report").map((item) => item.title)).toEqual(["Weekly report"]);
    expect(matchThreads(items, "zzz")).toEqual([]);
  });
});
