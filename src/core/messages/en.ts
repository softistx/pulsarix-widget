import type { Messages } from "./types";

/** The English words of the widget. */
export const EN: Messages = {
  launcher: "New request",
  launcherMenu: "Feedback and requests",
  launcherUnread: (n) => `${n} unread ${n === 1 ? "request" : "requests"}`,
  launcherHint: "Drag to move",
  launcherKeyHint: "Alt+↑/↓ to move",
  launcherKeyHintSpoken: "Alt plus Up or Down arrow to move",
  launcherMoved: (percent) => `Position: ${percent} %`,
  title: "New request",
  intro: "Tell us what you need and we will look into it.",
  introFor: (project) =>
    `Tell us what you need in ${project} and we will look into it.`,
  close: "Close",
  myRequests: "My requests",
  cancel: "Cancel",
  back: "Back",
  chooseForm: "Choose what your request is about.",
  screenshot: {
    attach: "Attach",
    add: "Capture this page",
    upload: "Upload a file",
    maskText: "Mask the text on the page",
    maskTextHint:
      "Covers every character of the page with black boxes before the picture is taken.",
    capturing: "Taking the screenshot...",
    noticeTitle: "Capture failed",
    editorLabel: "Annotate the screenshot",
    edit: "Edit",
    editCapture: (n) => `Edit capture ${n}`,
    capturedOn: (url) => `Captured on ${url}`,
    save: "Attach",
    loadingEditor: "Opening the editor...",
    errors: {
      denied: "The capture was refused. You can upload an image instead.",
      unavailable:
        "This browser cannot capture the screen. You can upload an image instead.",
      maskUnavailable:
        "Masking needs this tab to be the one shared. Share this tab, or turn masking off.",
      failed:
        "The screenshot could not be taken. Try again, or upload an image.",
    },
  },
  files: {
    label: "Attachments",
    hint: "Up to 3 files: PNG, JPEG, WebP or PDF, 5 MB each.",
    dropTitle: "Drop files to attach",
    screenshot: "Screenshot",
    count: "A request takes 3 files at most.",
    total: "This file would take the request past 12 MB.",
    totalBlocked:
      "The screenshot and the files together pass 12 MB. Remove one to send the request.",
    reasons: {
      type: "Not accepted: use a PNG, JPEG, WebP or PDF.",
      size: "Too large: 5 MB at most.",
      unreadable: "Empty or damaged.",
      expired: "Took too long to send.",
      busy: "The service was busy.",
      network: "The connection dropped.",
      unknown: "It could not be sent.",
    },
  },
  fields: {
    title: "Summary",
    titleHint: "A short summary",
    description: {
      none: { label: "Description", hint: "Describe what you need" },
      bug: { label: "Description", hint: "What you did and saw" },
      question: { label: "Description", hint: "What you would like to know" },
      suggestion: {
        label: "Description",
        hint: "What it would change for you",
      },
    },
    email: "Your e-mail (optional)",
    emailHint: "To get a link to your request",
    type: "Request type (optional)",
    impact: "Severity for you (optional)",
  },
  choices: {
    type: {
      bug: "Problem",
      question: "Question",
      suggestion: "Suggestion",
    },
    impact: { blocking: "Blocking", annoying: "Annoying", minor: "Minor" },
  },
  choiceLong: {
    type: {
      bug: "Report a problem",
      question: "Ask a question",
      suggestion: "Make a suggestion",
    },
  },
  choiceHints: {
    type: {
      bug: "Something does not work",
      question: "I need help or an answer",
      suggestion: "An idea to improve it",
    },
    impact: {
      blocking: "I cannot go on",
      annoying: "It gets in my way",
      minor: "A small blemish",
    },
  },
  tones: { info: "Information", warning: "Warning", important: "Important" },
  privacy:
    "Your e-mail, if given, the address of this page and your browser are sent with the request.",
  privacyNoAddress:
    "Your e-mail, if given, and your browser are sent with the request.",
  privacyLink: "Privacy policy",
  submit: "Send",
  errors: {
    titleRequired: "Enter a summary.",
    titleTooLong: "The summary is too long (200 characters at most).",
    descriptionTooLong:
      "The description is too long (10,000 characters at most).",
    emailInvalid: "Enter a valid e-mail address, or leave it empty.",
    required: "This field is required.",
    textTooLong: "This answer is too long (2,000 characters at most).",
    notNumber: "Enter a number.",
    badDate: "Enter a valid date.",
    filesRequired: "Attach a file to send the request.",
    hostRefused: "Information sent by this site was refused.",
  },
  failure: {
    summary: "Your request was not sent",
    config: "This form is not set up correctly. Tell the owner of this site.",
    unavailable: "The service is busy right now. Try again in a moment.",
    rateLimited: (minutes) =>
      `Too many requests from here. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    network:
      "Could not reach the server. Check your connection, or ask the site owner whether requests are enabled here.",
    unknown: "Something went wrong. Try again in a moment.",
  },
  done: {
    title: "Thank you",
    body: "Your request was sent.",
    tracking: "We e-mailed you a link to follow it.",
    noTracking: "You gave no e-mail, so there is no link to follow it.",
    attached: (count) =>
      count === 1
        ? "Your file is attached."
        : `Your ${count} files are attached.`,
    partialTitle: "Some files were not attached",
    partial: (failed, total) =>
      `${failed} of ${total} ${total === 1 ? "file" : "files"} ${failed === 1 ? "was" : "were"} not attached.`,
  },
};
