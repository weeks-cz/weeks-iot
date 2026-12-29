import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeToolButton } from "../components/SafeToolButton";

/**
 * Lišta „Smazat součástku“ se vykreslí už při dotyku na pin (výběr vzniká
 * na `pointerdown`). Na telefonu pak `click` téhož klepnutí dostalo
 * tlačítko, které se právě objevilo pod prstem – a Arduino zmizelo.
 */
describe("SafeToolButton", () => {
  afterEach(cleanup);

  it("klik bez stisku na tlačítku (klepnutí začalo jinde) nic neudělá", () => {
    const onClick = vi.fn();
    render(<SafeToolButton onClick={onClick}>Smazat</SafeToolButton>);
    fireEvent.click(screen.getByRole("button"), { detail: 1 });
    expect(onClick).not.toHaveBeenCalled();
  });

  it("klepnutí, které na tlačítku začalo, projde", () => {
    const onClick = vi.fn();
    render(<SafeToolButton onClick={onClick}>Smazat</SafeToolButton>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button);
    fireEvent.click(button, { detail: 1 });
    expect(onClick).toHaveBeenCalledTimes(1);
    /* Další cizí klik zase ne. */
    fireEvent.click(button, { detail: 1 });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("klávesnice (Enter, mezerník) projde vždycky", () => {
    const onClick = vi.fn();
    render(<SafeToolButton onClick={onClick}>Smazat</SafeToolButton>);
    fireEvent.click(screen.getByRole("button"), { detail: 0 });
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
