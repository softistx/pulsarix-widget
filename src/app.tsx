import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  I18nProvider,
  PortalContainerProvider,
} from "@softistx/material/embed";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { AppProps } from "./app-props";
import { bundledLanguage } from "./config";
import { IconSheets } from "./core/icon-sheets";
import { messagesWith } from "./core/messages/catalogue";
import { TextsContext, useTexts } from "./core/messages/texts";
import { Launcher } from "./core/shell/launcher";
import { themeNameFor } from "./core/theme/theme";
import type { WidgetProject } from "./modules/report/api";
import { ReportFlow } from "./modules/report/components/report-flow";
import type { ReportValues } from "./modules/report/model/validation";
import { useUnread } from "./modules/requests/hooks/use-unread";

// "My requests" is its own chunk: a reporter with no identity never downloads it.
const loadRequests = () => import("./modules/requests/components/panel");
const RequestsPanel = lazy(loadRequests);

const DOCK_ID = "pulsarix-dock";

export type { AppProps } from "./app-props";

/**
 * The widget's tree. Its root element carries the theme scope and the dark class,
 * and is also the portal container: a dialog rendered into the shadow root itself
 * would sit outside the scope and lose the tokens.
 */
export function App({
  themeName = themeNameFor(null),
  hostTokens,
  messages: bundled,
  locale,
  projectKey,
  apiBase,
  dark,
  open,
  launcher,
  launcherVisible = true,
  placement,
  maskText = false,
  attachments = true,
  prefill,
  metadata,
  fields,
  privacyUrl,
  pageUrl,
  identity = null,
  onOpenChange,
  onSubmitted,
  onReply,
  onUnreadChange,
  onErase,
  onError,
  minFillMs,
  retryDelayMs,
}: AppProps) {
  // While the screenshot editor is open the dialog widens: the editor needs more than a form.
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState(false);
  // The key's config survives a change of view (the form remounts), not a close.
  const [project, setProject] = useState<WidgetProject | null>(null);
  // Another language's texts, from the API, over the English ones; English until they arrive.
  const texts = useTexts(locale, apiBase, projectKey);
  const messages = useMemo(
    () => (texts ? messagesWith(bundled, texts, locale) : bundled),
    [bundled, texts, locale],
  );
  // Material words its own labels in English and French only.
  const language = bundledLanguage(locale) ?? "en";
  const identified = !!identity && !!projectKey && !!apiBase;
  // "My requests" is its own view, with its own title; a dialog opens on the report.
  const [view, setView] = useState<"report" | "requests">("report");
  const showing = identified ? view : "report";
  const [unread, setUnread] = useUnread({
    apiBase,
    projectKey,
    identity,
    locale,
    open,
  });
  const announced = useRef(0);
  useEffect(() => {
    if (unread === announced.current) return;
    announced.current = unread;
    onUnreadChange?.({ count: unread });
  }, [unread, onUnreadChange]);
  // The list's chunk is fetched as soon as an identified reporter opens the dialog.
  useEffect(() => {
    if (open && identified) void loadRequests();
  }, [open, identified]);
  // A dialog opens on the form.
  useEffect(() => {
    if (!open) {
      setView("report");
      setProject(null);
    }
  }, [open]);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  // Radix remembers `document.activeElement`, which a shadow host retargets to the host
  // itself: it cannot hand focus back to the launcher, so the FAB is kept here.
  const fab = useRef<HTMLButtonElement | null>(null);
  // The typed text outlives the dialog (its content unmounts on close): a close by accident,
  // a click outside or Escape, keeps it for the next opening. A sent report clears it.
  const draft = useRef<ReportValues | null>(null);
  const drafts = useRef(new Map<string, { current: ReportValues | null }>());
  const body = (
    <>
      {showing === "requests" && identity ? (
        <Suspense
          fallback={
            <>
              <DialogHeader>
                <DialogTitle>{messages.myRequests}</DialogTitle>
              </DialogHeader>
              <DialogBody>{null}</DialogBody>
            </>
          }
        >
          <RequestsPanel
            messages={messages}
            locale={locale}
            apiBase={apiBase}
            projectKey={projectKey}
            identity={identity}
            privateUploads={pageUrl !== undefined}
            onUnread={setUnread}
            onReply={onReply}
            onError={onError}
            onErase={onErase}
            onNewRequest={() => {
              setEditing(false);
              setView("report");
            }}
          />
        </Suspense>
      ) : (
        <ReportFlow
          messages={messages}
          locale={locale}
          projectKey={projectKey}
          apiBase={apiBase}
          onSubmitted={onSubmitted}
          onError={onError}
          minFillMs={minFillMs}
          retryDelayMs={retryDelayMs}
          maskText={maskText}
          onEditing={setEditing}
          onDone={setDone}
          onRequests={identified ? () => setView("requests") : undefined}
          attachments={attachments}
          prefill={prefill}
          metadata={metadata}
          fields={fields}
          privacyUrl={privacyUrl}
          pageUrl={pageUrl}
          draft={draft}
          drafts={drafts.current}
          identity={identity}
          project={project}
          onProject={setProject}
          onClose={() => onOpenChange(false)}
        />
      )}
    </>
  );
  return (
    <div
      ref={setRoot}
      className={dark ? "pulsarix-root dark" : "pulsarix-root"}
      data-nxgt-theme={themeName}
      style={hostTokens}
      lang={locale}
    >
      <TextsContext value={texts}>
        {root ? (
          // `/embed` carries its own i18n context (the `AttachmentList` labels); `initialLanguage`
          // keeps it from reading the host page's `localStorage`.
          <IconSheets apiBase={apiBase}>
            <I18nProvider
              initialLanguage={language}
              supportedLanguages={["en", "fr"]}
              defaultLanguage={language}
            >
              <PortalContainerProvider container={root}>
                {launcher ? (
                  <Launcher
                    messages={messages}
                    placement={placement}
                    dockId={DOCK_ID}
                    visible={launcherVisible}
                    open={open}
                    unread={unread}
                    identified={identified}
                    fabRef={fab}
                    onReport={() => {
                      setEditing(false);
                      setView("report");
                      onOpenChange(true);
                    }}
                    onRequests={() => {
                      setEditing(false);
                      setView("requests");
                      onOpenChange(true);
                    }}
                  />
                ) : null}
                {/* Temporary, until material#5672 (an anchored panel for widgets, no scrim, a sheet on
                  a phone): the task views open in a centred Dialog meanwhile. */}
                <Dialog open={open} onOpenChange={onOpenChange}>
                  <DialogContent
                    id={DOCK_ID}
                    layout="stack"
                    // The report is "lg" from the lg breakpoint (a two-column grid: title beside e-mail, the type,
                    // impact and description on full rows, so it shows without scrolling), the requests views "md", the
                    // confirmation "sm". The editor needs room (px, not rem: the host owns
                    // the root font size). On a phone every task view (report, requests, thread, editor)
                    // takes the whole screen (owner, 2026-12-04); only the short confirmation stays a
                    // bottom sheet.
                    size={
                      editing
                        ? "xl"
                        : done
                          ? "sm"
                          : showing === "report"
                            ? "lg"
                            : "md"
                    }
                    // Temporary, until @softistx/material#6671 (a grab handle on the bottom-sheet presentation): the sheet
                    // has the close X of its header and no handle.
                    mobilePresentation={
                      done && !editing ? "bottom-sheet" : "fullscreen"
                    }
                    className="outline-none"
                    onCloseAutoFocus={(event) => {
                      // A hidden or missing opener (launcher off or hidden) cannot take focus:
                      // let Radix's default run.
                      const target = fab.current;
                      if (!target?.isConnected || target.closest("[hidden]"))
                        return;
                      event.preventDefault();
                      target.focus();
                    }}
                  >
                    {body}
                  </DialogContent>
                </Dialog>
              </PortalContainerProvider>
            </I18nProvider>
          </IconSheets>
        ) : null}
      </TextsContext>
    </div>
  );
}
