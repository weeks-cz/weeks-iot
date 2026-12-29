import type * as BlocklyCore from "blockly/core";

/**
 * Tah prstem svisle po nabídce bloků ji posune.
 *
 * Blockly 13 na směr tahu nehledí: jakmile prst leží na bloku, táhne blok.
 * Bloky ale zabírají skoro celou nabídku, takže se na tabletu nedala posunout
 * a poslední bloky alarmu zůstaly pod okrajem.
 *
 * Blockly se rozhoduje podle toho, co má fokus: blok táhne, plochu posouvá.
 * Těsně před rozhodnutím proto u svislého tahu přesuneme fokus z bloku na
 * plochu nabídky a zbytek udělá samo. Šikmý tah k programu dál táhne blok.
 */

/** Tah je svislý, když je aspoň dvakrát delší dolů než do strany. */
export function isVerticalDrag(dx: number, dy: number): boolean {
  return Math.abs(dy) > 2 * Math.abs(dx);
}

export function enableFlyoutTouchScroll(
  Blockly: typeof BlocklyCore,
  ws: BlocklyCore.WorkspaceSvg,
  host: HTMLElement,
): () => void {
  let start: { id: number; x: number; y: number } | null = null;

  const down = (e: PointerEvent) => {
    const inFlyout = (e.target as Element | null)?.closest?.(".blocklyFlyout");
    start =
      e.pointerType !== "mouse" && inFlyout && ws.getFlyout()?.isScrollable()
        ? { id: e.pointerId, x: e.clientX, y: e.clientY }
        : null;
  };
  const move = (e: PointerEvent) => {
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    /* Stejný práh jako Blockly: na téže události se rozhodne i ono. */
    if (Math.hypot(dx, dy) <= Blockly.config.flyoutDragRadius) return;
    start = null;
    const flyout = ws.getFlyout();
    if (flyout && isVerticalDrag(dx, dy)) {
      Blockly.getFocusManager().focusNode(flyout.getWorkspace());
    }
  };

  host.addEventListener("pointerdown", down, true);
  window.addEventListener("pointermove", move, true);
  return () => {
    host.removeEventListener("pointerdown", down, true);
    window.removeEventListener("pointermove", move, true);
  };
}
