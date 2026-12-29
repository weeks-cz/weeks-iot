import { lessonBySlug } from "@/features/lessons/content";
import { heroCopy, nextCourseButton, nextCourseLine } from "../copy";
import { heroState } from "../model";
import type { LobbyData } from "../queries";
import { LobbyHeroDraft } from "./LobbyHeroDraft";

/**
 * Hero lobby přihlášeného dítěte.
 *
 * Server zná jen hotové lekce, takže vykreslí stav bez konceptu
 * (`heroState(path, () => null)`) — začni / další / hotovo. Rozdělanou
 * práci doplní `LobbyHeroDraft` po připojení.
 */
export function LobbyHero({
  data,
  childId,
  nick,
  avatar,
}: {
  data: LobbyData;
  childId: string;
  nick: string;
  avatar: string;
}) {
  const state = heroState(data.path, () => null);
  const lesson = state.kind === "done" ? null : lessonBySlug(state.lesson.slug);
  const labels = heroCopy(state, lesson);

  /* Hotový kurz s navazujícím: hlavní akce je další kurz, certifikát
     zůstává na kartě a vede k němu vedlejší odkaz (amber je jen jedno). */
  const next = state.kind === "done" ? data.nextCourse : null;

  return (
    <LobbyHeroDraft
      profileId={childId}
      state={state}
      labels={next ? { ...labels, line: nextCourseLine(next) } : labels}
      course={data.course}
      path={data.path}
      nick={nick}
      avatar={avatar}
      stats={data.stats}
      certificate={data.certificate?.data ?? null}
      doneAction={
        next
          ? { href: `/kurz/${next.slug}/${next.lesson.slug}`, label: nextCourseButton(next) }
          : undefined
      }
      doneSecondary={next ? { href: "/ucim-se/sbirka", label: "Prohlédnout certifikát" } : undefined}
    />
  );
}
