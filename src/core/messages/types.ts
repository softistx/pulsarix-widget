export interface Messages {
  launcher: string;
  /** The launcher's name and tooltip title for an identified reporter, whose tab opens a menu. */
  launcherMenu: string;
  /** The launcher's accessible name with its unread count: "New request, 2 unread requests". */
  launcherUnread: (count: number) => string;
  /** The tooltip's second line, and the launcher's description for assistive technology. */
  launcherHint: string;
  /** The keyboard way to move the launcher, shown in the tooltip on keyboard focus and read as a description. */
  launcherKeyHint: string;
  /** The same hint spelled out for assistive technology (no symbols): the launcher's second description. */
  launcherKeyHintSpoken: string;
  /** Announced after the reporter moves the launcher: "Position: 45 %". */
  launcherMoved: (percent: number) => string;
  title: string;
  intro: string;
  /** The intro once the project's name is known. */
  introFor: (project: string) => string;
  close: string;
  /** The title of the identified reporter's own view. */
  myRequests: string;
  /** The report dialog's Cancel. */
  cancel: string;
  back: string;
  chooseForm: string;
  screenshot: {
    /** The capture and upload actions. */
    /** The one attachments button; it opens the capture and upload choices. */
    attach: string;
    add: string;
    upload: string;
    maskText: string;
    maskTextHint: string;
    capturing: string;
    noticeTitle: string;
    editorLabel: string;
    /** The button that reopens an attachment in the editor. */
    edit: string;
    editCapture: (n: number) => string;
    /** The page a capture was taken on (origin and path). */
    capturedOn: (url: string) => string;
    save: string;
    loadingEditor: string;
    errors: {
      denied: string;
      unavailable: string;
      maskUnavailable: string;
      failed: string;
    };
  };
  files: {
    /** The attachments block's label (a field-style label above its button). */
    label: string;
    /** The helper line under the Attach button. */
    hint: string;
    dropTitle: string;
    screenshot: string;
    count: string;
    total: string;
    totalBlocked: string;
    /** Why one file did not reach the API. */
    reasons: {
      type: string;
      size: string;
      unreadable: string;
      expired: string;
      busy: string;
      network: string;
      unknown: string;
    };
  };
  fields: {
    title: string;
    titleHint: string;
    /** The description's label and hint follow the chosen type (`none` when no type is chosen). */
    description: Record<
      "none" | "bug" | "question" | "suggestion",
      { label: string; hint: string }
    >;
    email: string;
    emailHint: string;
    type: string;
    impact: string;
  };
  /** The optional chips of the form (`type`, `impact`). */
  choices: {
    type: { bug: string; question: string; suggestion: string };
    impact: { blocking: string; annoying: string; minor: string };
  };
  /** The long wording of each type, read with its chip (the chip's label is one word). */
  choiceLong: {
    type: { bug: string; question: string; suggestion: string };
  };
  /** The one-line description under each choice card. */
  choiceHints: {
    type: { bug: string; question: string; suggestion: string };
    impact: { blocking: string; annoying: string; minor: string };
  };
  /** The accessible names of a form's notes, by tone. */
  tones: { info: string; warning: string; important: string };
  /** What is sent with a report (shown to an anonymous reporter). */
  privacy: string;
  /** The same line when the host sends no page address. */
  privacyNoAddress: string;
  /** The link text to the integrator's privacy page. */
  privacyLink: string;
  submit: string;
  errors: {
    titleRequired: string;
    titleTooLong: string;
    descriptionTooLong: string;
    emailInvalid: string;
    /** A project form's demands. */
    required: string;
    textTooLong: string;
    notNumber: string;
    badDate: string;
    filesRequired: string;
    hostRefused: string;
  };
  failure: {
    summary: string;
    config: string;
    unavailable: string;
    rateLimited: (minutes: number) => string;
    network: string;
    unknown: string;
  };
  done: {
    title: string;
    body: string;
    tracking: string;
    noTracking: string;
    attached: (count: number) => string;
    partialTitle: string;
    partial: (failed: number, total: number) => string;
  };
}
