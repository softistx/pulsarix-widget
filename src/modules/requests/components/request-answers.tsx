import { FormSection } from "@softistx/material/embed";
import { useRequestAnswers } from "../hooks/use-request-answers";
import { useRequestsText } from "../hooks/use-requests-text";
import { answerGroups } from "../model/answer-groups";

/** The reporter's own answers, read-only, under the conversation. Nothing without one. */
export function RequestAnswers(props: Parameters<typeof useRequestAnswers>[0]) {
  const answers = useRequestAnswers(props);
  const { details } = useRequestsText(props.locale).thread;
  return answerGroups(answers, props.locale).map((group) => (
    <FormSection
      // Groups follow each other in the form's order, so a first field names its group.
      key={group.lines[0]?.id}
      title={group.title ?? details}
      titleAs="h3"
      variant="heading"
    >
      <dl className="m-0 flex min-w-0 flex-col gap-3">
        {group.lines.map((line) => (
          <div key={line.id} className="min-w-0">
            <dt className="text-muted-foreground text-sm">{line.label}</dt>
            <dd className="m-0 whitespace-pre-wrap break-words">
              {line.value}
            </dd>
          </div>
        ))}
      </dl>
    </FormSection>
  ));
}
