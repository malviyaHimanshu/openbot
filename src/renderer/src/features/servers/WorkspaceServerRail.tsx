import { ServerRail } from "@openbot/ui/features/servers/ServerRail";
import { numberedItem, numberShortcutIndex } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { onSettled, Show } from "solid-js";
import { playActionSound } from "../../action-sounds";
import { shortcutEnvironment } from "../../keyboard-shortcut-preference";
import { useLayout } from "../../layout";
import { usePlatform } from "../../platform";
import { useServerActions } from "./server-actions";

export function WorkspaceServerRail() {
  const platform = usePlatform();
  const layout = useLayout();
  const {
    orderedServers,
    reorder,
    select,
    add,
    addMenuCreateLocal,
    addMenuInstallServer,
    addCreatesServer,
    hiddenServers,
    callbacks,
  } = useServerActions();

  onSettled(() => {
    const handleServerShortcut = (event: KeyboardEvent) => {
      if (platform.landingPreview || !platform.appInfo() || event.defaultPrevented || event.repeat) return;
      const index = numberShortcutIndex(event, "switchServer", shortcutEnvironment());
      if (index === null) return;
      const server = numberedItem(orderedServers(), index);
      if (!server) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (server.active) return;
      playActionSound("navigate");
      select(server.id);
    };
    window.addEventListener("keydown", handleServerShortcut);
    return () => window.removeEventListener("keydown", handleServerShortcut);
  });

  return (
    <Show when={layout.serverRailVisible()}>
      <ServerRail
        servers={orderedServers()}
        onSelect={select}
        onReorder={reorder}
        onAdd={add}
        onCreateLocal={addMenuCreateLocal()}
        onInstallServer={addMenuInstallServer()}
        addCreatesServer={addCreatesServer()}
        hiddenServers={hiddenServers()}
        {...callbacks}
      />
    </Show>
  );
}
