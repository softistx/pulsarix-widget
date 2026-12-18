import {
  Alert,
  Button,
  ChipGroupField,
  EmptyState,
  SkeletonText,
} from "@softistx/material/embed";
import type { Locale } from "../../../config";
import { ButtonIcon } from "../../../core/icon-sheets";
import type { Messages } from "../../../core/messages";
import type { RequestCounts, RequestFilter, RequestSummary } from "../api";
import type { useRequestList } from "../hooks/use-request-list";
import { errorText } from "../model/error-text";
import { REQUESTS_MESSAGES } from "../model/messages";
import { RequestList } from "./request-list";
import type { ThumbnailSource } from "./thread-files";

const FILTERS: RequestFilter[] = ["OPEN", "RESOLVED", "DECLINED", "ALL"];
const COUNT_KEY: Record<RequestFilter, keyof RequestCounts> = {
  OPEN: "open",
  RESOLVED: "resolved",
  DECLINED: "declined",
  ALL: "all",
};

/**
 * The panel's body: the filter chips with their counts, the load and error states, the list
 * and "more". The panel owns the list's state and passes it in.
 */
export function RequestsListBody({
  messages,
  locale,
  list,
  source,
  onOpen,
  onNewRequest,
}: {
  messages: Messages;
  locale: Locale;
  list: ReturnType<typeof useRequestList>;
  /** Where the handlers' pictures come from; none, no avatar. */
  source?: ThumbnailSource;
  onOpen: (request: RequestSummary) => void;
  onNewRequest: () => void;
}) {
  const text = REQUESTS_MESSAGES[locale];
  const { filter, counts, nodes, load } = list;
  const total = counts?.all ?? null;
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 pb-1">
      {(total === 0 && load.status === "ready") ||
      load.status === "error" ? null : (
        <ChipGroupField
          label={text.filterLabel}
          hideLabel
          overflow="wrap"
          value={filter}
          onValueChange={(value) =>
            value && list.setFilter(value as RequestFilter)
          }
          options={FILTERS.map((value) => ({
            value,
            label: text.filters[value],
            ...(counts ? { count: counts[COUNT_KEY[value]] } : {}),
          }))}
        />
      )}
      {load.status === "error" ? (
        <Alert
          variant="error"
          title={text.errors.title}
          description={errorText(text, load.error)}
          // No dead end: retry, and the way back to the report form (its draft is kept).
          actions={
            <>
              <Button
                type="button"
                variant="filled"
                size="sm"
                onClick={list.reload}
              >
                <ButtonIcon name="arrows-rotate" />
                {text.retry}
              </Button>
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={onNewRequest}
              >
                <ButtonIcon name="plus" />
                {messages.launcher}
              </Button>
            </>
          }
        />
      ) : null}
      {list.erased !== null ? (
        <Alert
          variant="success"
          description={text.privacy.erased(list.erased)}
        />
      ) : null}
      {load.status === "loading" ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{text.loading}</span>
          <SkeletonText lines={4} labelled={false} />
        </div>
      ) : null}
      {load.status === "ready" && nodes.length === 0 ? (
        total === 0 ? (
          <EmptyState
            size="compact"
            headingLevel={3}
            title={text.none.title}
            description={text.none.body}
            action={
              <Button type="button" onClick={onNewRequest}>
                <ButtonIcon name="plus" />
                {text.none.action}
              </Button>
            }
          />
        ) : (
          <EmptyState
            kind="search"
            size="compact"
            title={filter === "ALL" ? text.none.title : text.empty[filter]}
          />
        )
      ) : null}
      {nodes.length > 0 ? (
        <RequestList
          messages={messages}
          locale={locale}
          label={text.filters[filter]}
          nodes={nodes}
          source={source}
          onOpen={onOpen}
        />
      ) : null}
      {list.hasMore && load.status === "ready" ? (
        <Button
          type="button"
          variant="tonal"
          loading={list.paging}
          className="justify-self-center"
          onClick={list.more}
        >
          <ButtonIcon name="chevron-down" />
          {text.more}
        </Button>
      ) : null}
    </div>
  );
}
