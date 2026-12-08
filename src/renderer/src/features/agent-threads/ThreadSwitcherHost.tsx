import { ThreadSwitcher, type ThreadSwitcherItem } from "@openbot/ui/components/ThreadSwitcher";
import { agentTaskThreadStatus } from "@openbot/ui/features/conversation/threads/thread-items";
import { sidebarAgentOrder } from "@openbot/ui/features/sidebar/sidebar-agent-order";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";
import { formatMessageTime } from "../../app-message-projection";
import { matchesShortcut } from "../../keyboard-shortcut-preference";
import { useNavigation } from "../../navigation";
import { usePlatform } from "../../platform";
import { useTurns } from "../../turns";
import { useAgentTasks } from "../agent-tasks/agent-tasks-context";
import { threadWaitsOf } from "../agents/agent-thread-attention";
import { useAgents } from "../agents/agents-context";
import { useChannels } from "../channels/channels-context";
import { useDirectMessages } from "../conversation/direct-messages-context";
import { useServers } from "../servers/servers-context";
import { useSidebar } from "../sidebar/sidebar-context";
import { insideOverlay } from "../window/workspace-shortcuts";
import { useAgentThreads } from "./agent-threads-context";
import { taskWaitsFor } from "./conversation-threads";
import { threadSwitcherEntries, threadSwitcherKey, visitThread } from "./thread-switcher-entries";

/** ⌘P: jump to any open thread of any agent, most recently visited first. */
export function ThreadSwitcherHost() {
  const { t } = useText();
  const platform = usePlatform();
  const { activeServer } = useServers();
  const { agentList, activeAgentId, userHiddenAgentIds } = useAgents();
  const { sidebarLayout, pinnedSidebarItems, folderPinnedSidebarItems } = useSidebar();
  const { selectAgent } = useNavigation();
  const { pendingPrompts, approvals } = useTurns();
  const { activeDirectMember } = useDirectMessages();
  const channels = useChannels();
  const tasks = useAgentTasks();
  const threads = useAgentThreads();
  const [open, setOpen] = createSignal(false);
  const [recent, setRecent] = createSignal<string[]>([]);

  const currentKey = () => {
    const agentId = activeAgentId();
    if (!agentId || activeDirectMember() || channels.state.selectedId) return undefined;
    return threadSwitcherKey(agentId, threads.activeId(agentId));
  };
  createEffect(currentKey, (key) => {
    if (key) setRecent((list) => visitThread(list, key));
  });

  const reading = new Set<string>();
  createEffect(
    () => (open() && tasks.available() ? agentList().map((agent) => agent.id) : []),
    (ids) => {
      for (const id of ids) {
        if (tasks.snapshot(id) || reading.has(id)) continue;
        reading.add(id);
        void tasks.loadTasks(id).finally(() => reading.delete(id));
      }
    },
  );

  const items = createMemo((): ThreadSwitcherItem[] => {
    if (!open()) return [];
    const agents = sidebarAgentOrder(agentList(), {
      layout: sidebarLayout(),
      pinnedItems: pinnedSidebarItems(),
      folderPinnedItems: folderPinnedSidebarItems(),
      hiddenAgentIds: userHiddenAgentIds(),
    });
    const waits = threadWaitsOf(pendingPrompts(), approvals());
    return threadSwitcherEntries({
      agents,
      tasksOf: (agentId) => tasks.snapshot(agentId)?.tasks,
      hidden: threads.hidden(),
      recent: recent(),
      current: currentKey(),
    }).map(({ key, agent, threadId, task }) =>
      task
        ? {
            key,
            agent,
            threadId,
            title: task.title,
            detail: agent.name,
            time: formatMessageTime(task.updatedAt),
            status: agentTaskThreadStatus(task, taskWaitsFor(task, waits)),
            unread: tasks.unreadCount(task),
          }
        : {
            key,
            agent,
            threadId,
            title: agent.name,
            detail: t("agent.dock.mainChat"),
            time: agent.time,
            status: { kind: "idle" },
          },
    );
  });

  onSettled(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || !matchesShortcut(event, "switchThread")) return;
      if (
        !open() &&
        (platform.landingPreview || platform.secondaryWindow || !activeServer() || insideOverlay(event.target))
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(!open());
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <Show when={open()}>
      <ThreadSwitcher
        open={true}
        items={items()}
        onOpenChange={setOpen}
        onSelect={(item) => void selectAgent(item.agent.id, item.threadId)}
      />
    </Show>
  );
}
