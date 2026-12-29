"use client";

import { useRef, type ButtonHTMLAttributes, type MouseEvent } from "react";

/**
 * Tlačítko lišty výběru, které nebere cizí klepnutí.
 *
 * Výběr součástky vzniká už při dotyku (`pointerdown`), takže lišta se
 * „Smazat součástku“ se vykreslí dřív, než prohlížeč pošle `click` téhož
 * klepnutí. Na telefonu leží lišta přes spodek plochy – a `click` pak
 * dostalo tlačítko, které se právě objevilo pod prstem. Dítě klepnulo na
 * pin 5V a Arduino zmizelo.
 *
 * Proto se počítá jen klepnutí, které na tlačítku i začalo. Klávesnice
 * (`detail === 0`) projde vždycky.
 */
export function SafeToolButton({
  onClick,
  onPointerDown,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">) {
  const pressedHere = useRef(false);

  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        pressedHere.current = true;
        onPointerDown?.(e);
      }}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        const fromKeyboard = e.detail === 0;
        const started = pressedHere.current;
        pressedHere.current = false;
        if (!fromKeyboard && !started) return;
        onClick?.(e);
      }}
    />
  );
}
