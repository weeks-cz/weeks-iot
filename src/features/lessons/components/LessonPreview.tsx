"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Surface";
import { lessonBySlug } from "../content";
import { LessonWorkbench } from "./LessonWorkbench";

/**
 * Lekce v náhledu: tentýž workbench, jaký vidí dítě, ale bez `LessonRunner`.
 *
 * `LessonRunner` zapisuje postup, ukládá výtvor do sbírky a posílá události
 * měření (lesson_start, lesson_complete) – v náhledu by šly do produkční
 * databáze. Workbench bez profilu (`profileId` null, `childEditorMode`
 * undefined) drží koncept i režim editoru jen v prohlížeči.
 *
 * Bere slug, ne lekci: lekce obsahuje funkce (`verify`) a ty přes hranici
 * server → klient neprojdou. Stejně to dělá `LessonRunner`.
 */
export function LessonPreview({ lessonSlug }: { lessonSlug: string }) {
  const [solved, setSolved] = useState(false);
  const lesson = lessonBySlug(lessonSlug);

  if (!lesson) {
    return <Alert tone="danger">Lekce „{lessonSlug}“ v kódu není.</Alert>;
  }

  return (
    <div className="space-y-4">
      <LessonWorkbench
        lesson={lesson}
        childEditorMode={undefined}
        profileId={null}
        onSolved={() => setSolved(true)}
        onContinue={() => setSolved(true)}
      />
      {solved && (
        <Alert tone="success">
          Lekce je vyřešená. V ostré verzi by teď přišla oslava a zápis postupu – náhled nic
          nezapisuje.
        </Alert>
      )}
    </div>
  );
}
