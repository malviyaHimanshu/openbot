import { ArrowDown, ArrowUp, Combobox, CornerDownLeft, Dialog, Input, Kbd, Search } from "@openbot/ui";
import type { AgentProfile } from "@openbot/ui/data";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import type { ThreadStatus } from "@openbot/ui/features/conversation/threads/thread-types";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, onCleanup, onSettled, Show } from "solid-js";
import { ThreadStatusMark } from "../features/conversation/threads/ThreadStatusMark";
import { createScrollFades } from "./createScrollFades";
import { playDialogExit, trackResultHighlight, trackResultsHeight } from "./global-search-motion";
import { MatchedName, nameRank } from "./name-match";

const RESULT_LIMIT = 100;

export interface ThreadSwitcherItem {
  key: string;
  agent: AgentProfile;
  threadId: string;
  title: string;
  detail: string;
  time: string;
  status: ThreadStatus;
  unread?: number | undefined;
}

export interface ThreadSwitcherProps {
  open: boolean;
  items: readonly ThreadSwitcherItem[];
  onOpenChange: (open: boolean) => void;
  onSelect: (item: ThreadSwitcherItem) => void;
}

/** Best rank of the query in the title or the detail; the item order breaks ties. */
export function matchThreads<T extends { title: string; detail: string }>(items: readonly T[], query: string): T[] {
  if (!query.trim()) return [...items];
  return items
    .flatMap((item) => {
      const ranks = [nameRank(item.title, query), nameRank(item.detail, query)].filter(
        (rank): rank is number => rank !== undefined,
      );
      return ranks.length > 0 ? [{ item, rank: Math.min(...ranks) }] : [];
    })
    .sort((left, right) => left.rank - right.rank)
    .map((row) => row.item);
}

export function ThreadSwitcher(props: ThreadSwitcherProps) {
  const { t } = useText();
  const [query, setQuery] = createSignal("");
  const matches = createMemo(() => matchThreads(props.items, query()).slice(0, RESULT_LIMIT));
  const firstKey = () => matches()[0]?.key;
  const fades = createScrollFades();
  let dialog: HTMLElement | undefined;
  let input: HTMLInputElement | undefined;
  let results: HTMLElement | undefined;
  let body: HTMLDivElement | undefined;
  let highlight: HTMLDivElement | undefined;
  const stops: (() => void)[] = [];
  onSettled(() => {
    if (!results || !body || !highlight) return;
    stops.push(trackResultsHeight(results, body, fades.measure));
    stops.push(
      trackResultHighlight(results, highlight, (row) => {
        row?.scrollIntoView({ block: "nearest" });
      }),
    );
  });
  onCleanup(() => {
    for (const stop of stops) stop();
    fades.stop();
    if (dialog) playDialogExit(dialog);
  });
  const choose = (item: ThreadSwitcherItem | null | undefined) => {
    if (!item) return;
    props.onOpenChange(false);
    props.onSelect(item);
  };

  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay class="global-search-overlay" />
        <Dialog.Content
          ref={(element) => (dialog = element)}
          class="global-search-dialog"
          aria-describedby={undefined}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.isComposing) props.onOpenChange(false);
          }}
        >
          <Dialog.Title class="sr-only">{t("conversation.threadSwitcher.title")}</Dialog.Title>
          <Combobox.Root<ThreadSwitcherItem>
            options={matches()}
            open={true}
            modal={false}
            triggerMode="input"
            closeOnSelection={false}
            shouldFocusWrap={true}
            allowsEmptyCollection={true}
            noResetInputOnBlur={true}
            onInputChange={(value) => {
              setQuery(value);
              if (results) results.scrollTop = 0;
            }}
            defaultFilter={() => true}
            optionValue={(item) => item.key}
            optionTextValue={(item) => `${item.title} ${item.detail}`}
            optionLabel={(item) => item.title}
            onChange={choose}
            itemComponent={(row) => (
              <Combobox.Item
                item={row.item}
                class="global-search-result"
                data-first={row.item.key === firstKey() ? "" : undefined}
              >
                <AgentAvatar agent={row.item.rawValue.agent} motion="hover" class="global-search-avatar" />
                <Combobox.ItemLabel class="global-search-result-title" dir="auto">
                  <MatchedName name={row.item.rawValue.title} query={query()} />
                </Combobox.ItemLabel>
                <span class="global-search-result-detail" dir="auto">
                  <MatchedName name={row.item.rawValue.detail} query={query()} />
                </span>
                <ThreadStatusMark status={row.item.rawValue.status} unread={row.item.rawValue.unread} />
                <span class="global-search-result-time">{row.item.rawValue.time}</span>
                <Kbd class="global-search-result-enter" aria-hidden="true">
                  <CornerDownLeft />
                </Kbd>
              </Combobox.Item>
            )}
          >
            <Combobox.Control class="global-search-control">
              <Search aria-hidden="true" />
              <Combobox.Input
                as={Input}
                ref={(element) => (input = element)}
                class="global-search-input"
                aria-label={t("conversation.threadSwitcher.title")}
                placeholder={t("conversation.threadSwitcher.placeholder")}
                autocomplete="off"
                autocapitalize="none"
                spellcheck={false}
                onKeyDown={(event: KeyboardEvent) => {
                  if (event.key !== "Enter" || event.isComposing) return;
                  if (input?.getAttribute("aria-activedescendant")) return;
                  event.preventDefault();
                  choose(matches()[0]);
                }}
              />
            </Combobox.Control>
            <Combobox.Content
              ref={(element) => {
                results = element;
                fades.bind(element);
              }}
              class={["global-search-results", fades.classes()]}
              onScroll={fades.measure}
              onPointerDownOutside={(event) => {
                const target = event.detail.originalEvent.target;
                if (event.detail.isContextMenu || !(target instanceof Element)) return;
                if (dialog?.contains(target) || target.closest("[data-kb-top-layer]")) return;
                props.onOpenChange(false);
              }}
            >
              <div ref={highlight} class="global-search-highlight" aria-hidden="true" hidden />
              <div ref={body} class="global-search-results-body">
                <Combobox.Listbox aria-label={t("conversation.threadSwitcher.title")} data-list={query()} />
                <Show when={matches().length === 0}>
                  <div class="global-search-empty">{t("conversation.globalSearch.empty")}</div>
                </Show>
              </div>
            </Combobox.Content>
          </Combobox.Root>
          <div class="global-search-footer" aria-hidden="true">
            <span class="global-search-hint">
              <Kbd>
                <ArrowUp />
              </Kbd>
              <Kbd>
                <ArrowDown />
              </Kbd>
              {t("conversation.globalSearch.hint.navigate")}
            </span>
            <span class="global-search-hint">
              <Kbd>
                <CornerDownLeft />
              </Kbd>
              {t("conversation.globalSearch.hint.open")}
            </span>
            <span class="global-search-hint">
              <Kbd>{t("conversation.globalSearch.hint.escapeKey")}</Kbd>
              {t("conversation.globalSearch.hint.close")}
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
