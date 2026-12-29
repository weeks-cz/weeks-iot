import type * as BlocklyModule from "blockly";
import type { WorkspaceState } from "./program";

/**
 * Stav plochy Blockly jako obyčejný JSON.
 *
 * `serialization.workspaces.save` skládá stav z objektů bez prototypu
 * (`Object.create(null)`). React takový objekt do serverové akce nepošle:
 * místo něj odejde značka „$T“, schéma výtvor odmítne a přihlášenému dítěti
 * se výtvor z bloků neuložil. Kopie přes JSON dá objekty s běžným
 * prototypem a nic neztratí – stav je JSON už z definice.
 */
export function workspaceState(
  blockly: Pick<typeof BlocklyModule, "serialization">,
  ws: BlocklyModule.Workspace,
): WorkspaceState {
  return JSON.parse(JSON.stringify(blockly.serialization.workspaces.save(ws))) as WorkspaceState;
}
