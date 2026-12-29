import { BLOCK_DEFINITIONS } from "./definitions";
import type { BlockState } from "./program";

/**
 * Popisek bloku jako obyčejný text – pro nabídku bloků na telefonu.
 *
 * Na úzkém displeji nabídka Blockly nefunguje: svislá zabrala skoro celou
 * šířku a blok „přepočítej“ byl širší než editor, vodorovná se na dotyku
 * nedala posouvat (tah po bloku ji nerolují). Na telefonu jsou proto bloky
 * tlačítka nad programem, která se zalamují a jsou vidět všechna.
 *
 * Text je stejná věta jako na bloku: pole dostanou svou hodnotu z palety,
 * okénko pro jiný blok je „…“.
 */
type Arg = {
  type: string;
  name?: string;
  value?: number;
  options?: ReadonlyArray<readonly [string, string]>;
};

export function chipLabel(block: BlockState): string {
  const def = BLOCK_DEFINITIONS.find((d) => d.type === block.type) as
    | (Record<string, unknown> & { type: string })
    | undefined;
  if (!def) return block.type;
  /* Samotné „0“ nebo „LOW“ by na tlačítku nikdo nepoznal jako blok. */
  if (block.type === "number") return `číslo ${block.fields?.NUM ?? 0}`;

  const parts: string[] = [];
  for (let i = 0; ; i++) {
    const message = def[`message${i}`];
    if (typeof message !== "string") break;
    const args = (def[`args${i}`] as Arg[] | undefined) ?? [];
    const text = message.replace(/%(\d+)/g, (_, n: string) => argText(args[Number(n) - 1], block));
    if (text.trim()) parts.push(text.trim());
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function argText(arg: Arg | undefined, block: BlockState): string {
  if (!arg) return "";
  const value = arg.name ? block.fields?.[arg.name] : undefined;
  switch (arg.type) {
    case "field_number":
      return String(value ?? arg.value ?? 0);
    case "field_dropdown": {
      const options = arg.options ?? [];
      return (options.find((o) => o[1] === value) ?? options[0])?.[0] ?? "";
    }
    case "input_value":
      return "…";
    default:
      return "";
  }
}
