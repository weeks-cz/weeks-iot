import { cleanup, createEvent, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlacedComponent } from "../components/PlacedComponent";

/**
 * Dvě tlačítka, dva prsty (telefon, tablet).
 *
 * Puštění se poslouchá na okně, takže k tlačítku dorazí zvednutí KAŽDÉHO
 * prstu. Dřív proto jeden zvednutý prst pustil obě tlačítka.
 */
function pointer(target: Element | Window, type: "pointerDown" | "pointerUp" | "pointerCancel", id: number) {
  const event = createEvent[type](target as Element, { bubbles: true });
  // jsdom číslo ukazatele z parametrů nemusí převzít.
  Object.defineProperty(event, "pointerId", { value: id });
  fireEvent(target as Element, event);
}

function twoButtons() {
  const onPress = vi.fn();
  const { container } = render(
    <>
      {["prvni", "druhe"].map((id, i) => (
        <PlacedComponent
          key={id}
          comp={{ id, type: "pushbutton", x: i * 160, y: 0, rotation: 0 }}
          selected={false}
          dispatch={vi.fn()}
          wireFrom={null}
          onPinAction={vi.fn()}
          onPress={onPress}
          readOnly
          zoom={1}
          zIndex={6}
        />
      ))}
    </>,
  );
  const [first, second] = [...container.querySelectorAll("[data-hit-area]")];
  return { onPress, first: first!, second: second! };
}

describe("tlačítka držená dvěma prsty", () => {
  afterEach(cleanup);

  it("zvednutý prst pustí jen svoje tlačítko", () => {
    const { onPress, first, second } = twoButtons();
    pointer(first, "pointerDown", 1);
    pointer(second, "pointerDown", 2);
    onPress.mockClear();

    pointer(window, "pointerUp", 1);
    expect(onPress.mock.calls).toEqual([["prvni", false]]);

    pointer(window, "pointerUp", 2);
    expect(onPress.mock.calls).toEqual([["prvni", false], ["druhe", false]]);
  });

  it("zrušený dotyk (prohlížeč si ho vzal na rolování) pustí taky jen svoje", () => {
    const { onPress, first, second } = twoButtons();
    pointer(first, "pointerDown", 1);
    pointer(second, "pointerDown", 2);
    onPress.mockClear();

    pointer(window, "pointerCancel", 2);
    expect(onPress.mock.calls).toEqual([["druhe", false]]);
  });
});
