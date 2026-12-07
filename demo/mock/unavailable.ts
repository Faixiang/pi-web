import { currentDemoLocale } from "./locale";

/** Message for actions that need a real Pi Web server. */
export function demoOnlyMessage(): string {
  return currentDemoLocale() === "zh"
    ? "这是静态演示，此操作需要真实的 Pi Web 服务。运行 the Windows 98 build of Pi Web 即可完整体验。"
    : "This is a static demo, so this action needs a real Pi Web server. Run the Windows 98 build of Pi Web to try it for real.";
}
