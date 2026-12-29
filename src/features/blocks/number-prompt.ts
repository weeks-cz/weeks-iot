/**
 * Okno pro změnu čísla v bloku na telefonu.
 *
 * Blockly má vlastní, jenže reset stylů mu vzal vystředění (ležel v levém
 * horním rohu) a otevíral klávesnici s písmeny. Všechna pole našich bloků
 * jsou čísla. Vzhled je v `globals.css` pod `.number-prompt`.
 */
export function numberPrompt(
  _message: string,
  defaultValue: string,
  callback: (result: string | null) => void,
): void {
  const dialog = document.createElement("dialog");
  dialog.className = "number-prompt";

  const form = document.createElement("form");
  form.method = "dialog";

  const label = document.createElement("label");
  label.textContent = "Nové číslo";
  label.htmlFor = "number-prompt-input";

  const input = document.createElement("input");
  input.id = "number-prompt-input";
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.enterKeyHint = "done";
  input.value = defaultValue;

  const button = (text: string, value: string) => {
    const b = document.createElement("button");
    b.textContent = text;
    b.value = value;
    return b;
  };
  const row = document.createElement("div");
  /* Potvrzení první: Enter v poli použije první tlačítko formuláře. */
  row.append(button("Hotovo", "ok"), button("Zrušit", "cancel"));

  form.append(label, input, row);
  dialog.append(form);
  dialog.addEventListener("close", () => {
    dialog.remove();
    callback(dialog.returnValue === "ok" ? input.value : null);
  });
  /* Klepnutí na pole bloku okno otevře už při zvednutí prstu a prohlížeč
     vzápětí pošle ještě `click`, který dopadne na okno. Bez téhle pojistky
     se hned zavřelo. Počítá se jen klepnutí, které v okně i začalo;
     klávesnice má `detail` 0. */
  let armed = false;
  dialog.addEventListener("pointerdown", () => (armed = true), true);
  dialog.addEventListener(
    "click",
    (e) => {
      if (!armed && e.detail > 0) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      /* Klepnutí vedle okna = zrušit. Formulář vyplňuje celé okno, takže
         cílem je samotný dialog jen tehdy, když se klepne mimo. */
      if (e.target === dialog) dialog.close("cancel");
    },
    true,
  );

  document.body.append(dialog);
  dialog.showModal();
  input.focus();
  input.select();
}
