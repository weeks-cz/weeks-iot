// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as Blockly from "blockly";
// Stejný kodér, jakým Next posílá argumenty serverové akce.
// @ts-expect-error – Next k přibalenému klientovi Reactu typy nedodává.
import { encodeReply } from "next/dist/compiled/react-server-dom-webpack/client.edge";
import { BLOCK_DEFINITIONS } from "../definitions";
import { workspaceState } from "../serialize";
import { ALL_LESSONS } from "@/features/lessons/content";

Blockly.defineBlocksWithJsonArray(BLOCK_DEFINITIONS as never);

/** Co by odešlo do serverové akce (Next používá dočasné reference). */
async function reply(value: unknown): Promise<string> {
  const body = await encodeReply(value as never, { temporaryReferences: new Map() } as never);
  return typeof body === "string" ? body : JSON.stringify([...(body as FormData).entries()]);
}

describe("stav bloků pro serverovou akci", () => {
  it("Blockly sám vrací objekty bez prototypu – React z nich udělá $T", async () => {
    const ws = new Blockly.Workspace();
    Blockly.serialization.workspaces.load(ALL_LESSONS[0]!.blocks.solution as never, ws);
    expect(await reply({ blocks: Blockly.serialization.workspaces.save(ws) })).toContain('"$T"');
    ws.dispose();
  });

  it.each(ALL_LESSONS.map((l) => [l.slug, l] as const))(
    "%s: řešení z bloků projde do akce celé",
    async (_slug, lesson) => {
      const ws = new Blockly.Workspace();
      Blockly.serialization.workspaces.load(lesson.blocks.solution as never, ws);
      const state = workspaceState(Blockly, ws);
      const body = await reply({ blocks: state });
      expect(body).not.toContain('"$T"');
      /* Zpětně se tělo neporovnává: kodér escapuje řetězce začínající
         na „$“ a náhodná id bloků ho obsahují. */
      expect(body).toContain('"arduino_program"');
      ws.dispose();
    },
  );
});
