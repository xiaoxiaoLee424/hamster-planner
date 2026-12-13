import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { invoke } from "@tauri-apps/api/core";

declare global {
  interface Window {
    /** 由桌面版注入：唤出独立的小组件窗口 */
    __openWidget?: () => Promise<void>;
    /** 由桌面版注入：把 JSON 备份写进 ~/Downloads */
    __saveBackup?: (payload: string, fileName: string) => Promise<string>;
    /** index.html 内联脚本里的轻提示 */
    showToast?: (message: string) => void;
  }
}

const inTauri = isTauri();

if (inTauri) {
  document.body.dataset.tauri = "true";

  window.__openWidget = async () => {
    const widget = await WebviewWindow.getByLabel("widget");
    if (!widget) return;
    await widget.show();
    await widget.setFocus();
  };

  window.__saveBackup = (payload, fileName) =>
    invoke<string>("save_backup", { contents: payload, fileName });

  // 关闭主窗口时收进小组件，而不是让整个 App 退出
  const win = getCurrentWindow();
  win
    .onCloseRequested((event) => {
      event.preventDefault();
      void win.hide();
      window.showToast?.("工作台已收进桌面小组件，点小组件里的「工作台」可重新展开");
    })
    .catch(() => {
      /* 非桌面环境忽略 */
    });
}
