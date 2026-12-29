import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "@/features/lessons/content";
import { chipLabel } from "../chips";
import { analogRead, analogWrite, mapRange, paletteFor, toneValue } from "../program";

describe("popisky bloků na telefonu", () => {
  it("pole mají hodnotu z palety, okénka jsou …", () => {
    expect(chipLabel(analogWrite(9, mapRange(analogRead("A0"), 0, 1023, 0, 255)))).toBe("jas pinu 9 na …");
    expect(chipLabel({ type: "map_range", fields: { FROM_LOW: 0, FROM_HIGH: 1023, TO_LOW: 200, TO_HIGH: 2000 } })).toBe(
      "přepočítej … z 0 až 1023 na 200 až 2000",
    );
    expect(chipLabel(toneValue(8, mapRange(analogRead("A0"), 0, 1023, 200, 2000)))).toBe("tón na pinu 8 s výškou … Hz");
    expect(chipLabel({ type: "analog_read", fields: { PIN: "A1" } })).toBe("přečti analogový pin A1");
    expect(chipLabel({ type: "if_else" })).toBe("když … udělej jinak");
  });

  it("každý blok z palety každé lekce má čitelný popisek", () => {
    for (const lesson of ALL_LESSONS) {
      for (const block of paletteFor(lesson.blocks.solution)) {
        const label = chipLabel(block);
        expect(label, `${lesson.slug}: ${block.type}`).not.toBe(block.type);
        expect(label.length, `${lesson.slug}: ${block.type}`).toBeGreaterThan(0);
      }
    }
  });
});
