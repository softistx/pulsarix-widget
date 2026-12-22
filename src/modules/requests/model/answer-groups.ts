/** A request's custom answers as they are read back: by group, each value in the widget's language. */
import type { Locale } from "../../../config";
import type { RequestAnswer } from "../api";

export interface AnswerLine {
  id: string;
  label: string;
  value: string;
}

export interface AnswerGroup {
  title: string | null;
  lines: AnswerLine[];
}

function answerText(answer: RequestAnswer, locale: Locale): string {
  if (answer.options.length) return answer.options.join(", ");
  if (answer.number !== null)
    return new Intl.NumberFormat(locale).format(answer.number);
  if (answer.date !== null) {
    const day = new Date(answer.date);
    // A day, not an instant: written in UTC so no time zone moves it.
    return Number.isNaN(day.getTime())
      ? answer.date
      : new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(day);
  }
  return answer.text ?? "";
}

/**
 * The answers to draw, in the form's order. The predefined fields (title, description…) are
 * already on screen as the request itself, so only the project's own fields are kept.
 */
export function answerGroups(
  answers: RequestAnswer[],
  locale: Locale,
): AnswerGroup[] {
  const groups: AnswerGroup[] = [];
  for (const answer of answers) {
    if (answer.source !== "custom") continue;
    const value = answerText(answer, locale);
    if (!value) continue;
    const line = { id: answer.fieldId, label: answer.label, value };
    const last = groups[groups.length - 1];
    if (last && last.title === answer.group) last.lines.push(line);
    else groups.push({ title: answer.group, lines: [line] });
  }
  return groups;
}
