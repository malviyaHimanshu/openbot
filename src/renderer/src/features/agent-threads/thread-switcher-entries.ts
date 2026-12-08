import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";

const RECENT_LIMIT = 50;

export interface ThreadSwitcherAgent {
  readonly id: string;
  readonly updatedAt?: string | null | undefined;
}

export interface ThreadSwitcherTask {
  readonly id: string;
  readonly state: string;
  readonly updatedAt: string;
}

export interface ThreadSwitcherEntry<Agent extends ThreadSwitcherAgent, Task extends ThreadSwitcherTask> {
  readonly key: string;
  readonly agent: Agent;
  readonly threadId: string;
  readonly task: Task | undefined;
  readonly updatedAt: string;
}

export interface ThreadSwitcherInput<Agent extends ThreadSwitcherAgent, Task extends ThreadSwitcherTask> {
  /** Agents in sidebar order. */
  readonly agents: readonly Agent[];
  readonly tasksOf: (agentId: string) => readonly Task[] | undefined;
  readonly hidden: ReadonlySet<string>;
  /** Thread keys, most recent first. */
  readonly recent: readonly string[];
  readonly current: string | undefined;
}

export function threadSwitcherKey(agentId: string, threadId: string): string {
  return `${agentId}\u0000${threadId}`;
}

/** Every open thread of every agent: recently visited first, then by latest activity. The current thread is left out. */
export function threadSwitcherEntries<Agent extends ThreadSwitcherAgent, Task extends ThreadSwitcherTask>(
  input: ThreadSwitcherInput<Agent, Task>,
): ThreadSwitcherEntry<Agent, Task>[] {
  const entries = new Map<string, ThreadSwitcherEntry<Agent, Task>>();
  for (const agent of input.agents) {
    const main = threadSwitcherKey(agent.id, MAIN_THREAD_ID);
    entries.set(main, {
      key: main,
      agent,
      threadId: MAIN_THREAD_ID,
      task: undefined,
      updatedAt: agent.updatedAt ?? "",
    });
    for (const task of input.tasksOf(agent.id) ?? []) {
      if (task.state === "closed" || input.hidden.has(task.id)) continue;
      const key = threadSwitcherKey(agent.id, task.id);
      entries.set(key, { key, agent, threadId: task.id, task, updatedAt: task.updatedAt });
    }
  }
  if (input.current) entries.delete(input.current);
  const recent = input.recent.flatMap((key) => entries.get(key) ?? []);
  const seen = new Set(recent.map((entry) => entry.key));
  const rest = [...entries.values()]
    .filter((entry) => !seen.has(entry.key))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  return [...recent, ...rest];
}

/** `recent` with `key` moved to the front. */
export function visitThread(recent: readonly string[], key: string): string[] {
  return [key, ...recent.filter((other) => other !== key)].slice(0, RECENT_LIMIT);
}
