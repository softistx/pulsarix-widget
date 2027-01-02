/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** One field's answer: the value member of the field's kind, none for a predefined field. */
export type FormAnswerInput = {
  /** `YYYY-MM-DD`, or an ISO 8601 date-time. */
  date?: string | null | undefined;
  fieldId: string | number;
  /** Supplied by the host page. Left out: true for a hidden field, else false. */
  fromHost?: boolean | null | undefined;
  number?: number | null | undefined;
  optionIds?: Array<string | number> | null | undefined;
  text?: string | null | undefined;
};

export type MetadataEntryInput = {
  key: string;
  value: string;
};

/** What a block shows. */
export type PublicBlockKind =
  | 'callout'
  | 'heading'
  | 'separator'
  | 'text';

/** How a `callout` block stands out. */
export type PublicCalloutTone =
  | 'important'
  | 'info'
  | 'warning';

export type PublicCaptchaSolution = {
  nonce: string;
  token: string;
};

/** Whether every rule of a condition must hold, or one of them. */
export type PublicConditionMatch =
  | 'all'
  | 'any';

export type PublicConditionOperator =
  | 'empty'
  | 'filled'
  | 'greaterThan'
  | 'in'
  | 'lessThan'
  | 'notIn';

/** What a `custom` field takes. */
export type PublicFieldKind =
  | 'date'
  | 'multiChoice'
  | 'number'
  | 'singleChoice'
  | 'text';

/** The share of a row a single-line field takes; `auto` pairs short ones. */
export type PublicFieldWidth =
  | 'auto'
  | 'full'
  | 'half'
  | 'third'
  | 'twoThirds';

/** Where a field's answer goes: a property of the request, or a project field. */
export type PublicFormSource =
  | 'attachments'
  | 'custom'
  | 'description'
  | 'email'
  | 'impact'
  | 'title'
  | 'type';

/** What a reporter sees of a request: the status's name never leaves. */
export type PublicState =
  | 'declined'
  | 'inProgress'
  | 'received'
  | 'resolved';

/** A file the report will carry: its bytes follow by PUT, one ticket each. */
export type ReportFileInput = {
  name: string;
  role: ReportFileRole;
  /** Bytes, at most 5 MB each and 12 MB together. */
  size: number;
  /** png, jpeg or webp; a PDF for a file, never for a screenshot. */
  type: string;
};

export type ReportFileRole =
  | 'file'
  | 'screenshot';

/** How much the problem blocks the reporter. */
export type ReportImpact =
  | 'annoying'
  | 'blocking'
  | 'minor';

export type ReportType =
  | 'bug'
  | 'question'
  | 'suggestion';

export type RequestEventKind =
  /** The request was accepted, or its handler changed. */
  | 'HANDLED'
  /** Its state changed. */
  | 'STATE';

export type RequestEventState =
  | 'CLOSED'
  /** With the reason, when the team made it public. */
  | 'DECLINED'
  | 'IN_PROGRESS'
  | 'REOPENED'
  | 'RESOLVED';

export type RequestFilter =
  | 'ALL'
  | 'DECLINED'
  | 'OPEN'
  | 'RESOLVED';

export type RequestReplyInput = {
  body: string;
  /** At most 3 files, as a report's. */
  files?: Array<ReportFileInput> | null | undefined;
};

/**
 * A text holds 200 characters, a long text 2000, all of them together 8000.
 * The signature is a PNG of at most 64 KB and 2000 by 1000 pixels, in base64.
 */
export type SignDocumentInput = {
  consent: boolean;
  signature: string;
  values: Array<SigningValueInput>;
};

/** Where the document stands; a cancelled link answers as an unknown one. */
export type SigningState =
  | 'declined'
  | 'expired'
  | 'opened'
  | 'signed';

export type SigningValueInput = {
  fieldId: string;
  /** A date as YYYY-MM-DD, a box as true or false; blank for no value. */
  value: string;
};

export type SubmitClientReportInput = {
  /** At most 30: the form's fields. */
  answers?: Array<FormAnswerInput> | null | undefined;
  /** Optional: left out or blank, it is stored empty. */
  description?: string | null | undefined;
  email?: string | null | undefined;
  /** At most 1 screenshot and 3 files. */
  files?: Array<ReportFileInput> | null | undefined;
  /** How long the form was open before it was sent, in milliseconds. */
  filledInMs: number;
  /** The `formVersionId` of the form the reporter answered; `answers` needs it. */
  formVersionId?: string | number | null | undefined;
  impact?: ReportImpact | null | undefined;
  locale?: string | null | undefined;
  metadata?: Array<MetadataEntryInput> | null | undefined;
  pageUrl?: string | null | undefined;
  title: string;
  type?: ReportType | null | undefined;
  /** Honeypot: a real form leaves it empty. */
  website?: string | null | undefined;
};

export type ClientReportStatusQueryVariables = Exact<{
  token?: string | null | undefined;
}>;


export type ClientReportStatusQuery = { clientReportStatus: { state: string, publicState: PublicState, declineReason: string | null, title: string, createdAt: string, id: string, description: string, impact: string | null, type: string | null, canReply: boolean, canReopen: boolean, resolvedAt: string | null, emailsOn: boolean, organisation: { name: string, iconName: string | null, hasLogo: boolean }, replies: Array<{ at: string, body: string }>, files: Array<{ id: string, role: string, name: string, thumbnailUrl: string | null }>, thread: Array<{ id: string, from: string, body: string, at: string, files: Array<{ id: string, name: string, thumbnailUrl: string | null }> }>, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean }, timeline: Array<
      | { __typename: 'RequestEvent', id: string, kind: RequestEventKind, at: string, state: RequestEventState | null, reason: string | null, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } | null }
      | { __typename: 'RequestMessage', id: string, from: string, body: string, at: string, files: Array<{ id: string, name: string, thumbnailUrl: string | null }> }
    > } };

export type DeclineSigningDocumentMutationVariables = Exact<{
  token: string;
  reason?: string | null | undefined;
}>;


export type DeclineSigningDocumentMutation = { declineSigningDocument: boolean };

export type EraseMyDataMutationVariables = Exact<{
  publicKey: string;
}>;


export type EraseMyDataMutation = { eraseMyData: { requests: number } };

export type MarkRequestReadMutationVariables = Exact<{
  publicKey: string;
  id: string | number;
}>;


export type MarkRequestReadMutation = { markRequestRead: { count: number } };

export type MyRequestsQueryVariables = Exact<{
  publicKey: string;
  filter?: RequestFilter | null | undefined;
  first?: number | null | undefined;
  after?: string | number | null | undefined;
}>;


export type MyRequestsQuery = { myRequests: { unread: number, emailsOn: boolean, endCursor: string | null, hasNextPage: boolean, nodes: Array<{ id: string, title: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, excerpt: string | null, unread: number, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } }>, counts: { open: number, resolved: number, declined: number, all: number } } };

export type PublicFormChallengeQueryVariables = Exact<{
  key: string;
}>;


export type PublicFormChallengeQuery = { publicFormChallenge: { token: string, salt: string, difficulty: number, expiresAt: string } };

export type PublicFormLinkQueryVariables = Exact<{
  key: string;
}>;


export type PublicFormLinkQuery = { publicFormLink: { organisationName: string, projectName: string, open: boolean, organisation: { name: string, iconName: string | null, hasLogo: boolean }, form: { formVersionId: string, title: string, intro: string | null, thanks: string | null, groups: Array<{ id: string, title: string | null, help: string | null, columns: number | null, order: Array<string>, types: Array<ReportType>, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, fields: Array<{ id: string, source: PublicFormSource, kind: PublicFieldKind | null, required: boolean, hidden: boolean, multiline: boolean, width: PublicFieldWidth, span: number | null, newLine: boolean, code: string, types: Array<ReportType>, hostKey: string | null, label: string, help: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, choices: Array<{ id: string, code: string, label: string, colour: string | null }> }>, blocks: Array<{ id: string, kind: PublicBlockKind, tone: PublicCalloutTone | null, text: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null }> }> } | null } };

export type ReopenRequestMutationVariables = Exact<{
  publicKey: string;
  id: string | number;
}>;


export type ReopenRequestMutation = { reopenRequest: { id: string, title: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, unread: number, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } } };

export type ReplyToRequestMutationVariables = Exact<{
  publicKey: string;
  id: string | number;
  input: RequestReplyInput;
}>;


export type ReplyToRequestMutation = { replyToRequest: { messageId: string, files: Array<{ slot: string, role: ReportFileRole, ticket: string, expiresAt: string }> } };

export type RequestQueryVariables = Exact<{
  publicKey: string;
  id: string | number;
}>;


export type RequestQuery = { request: { id: string, title: string, description: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, unread: number, canReply: boolean, canReopen: boolean, resolvedAt: string | null, emailsOn: boolean, thread: Array<{ id: string, from: string, body: string, at: string, files: Array<{ id: string, name: string, thumbnailUrl: string | null }> }>, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean }, timeline: Array<
      | { __typename: 'RequestEvent', id: string, kind: RequestEventKind, at: string, state: RequestEventState | null, reason: string | null, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } | null }
      | { __typename: 'RequestMessage', id: string, from: string, body: string, at: string, files: Array<{ id: string, name: string, thumbnailUrl: string | null }> }
    >, files: Array<{ id: string, name: string, thumbnailUrl: string | null }> } };

export type RequestAnswersQueryVariables = Exact<{
  publicKey: string;
  id: string | number;
}>;


export type RequestAnswersQuery = { requestAnswers: Array<{ fieldId: string, source: PublicFormSource, group: string | null, label: string, kind: PublicFieldKind | null, text: string | null, number: number | null, date: string | null, options: Array<string> }> };

export type ResolveRequestMutationVariables = Exact<{
  publicKey: string;
  id: string | number;
}>;


export type ResolveRequestMutation = { resolveRequest: { id: string, title: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, unread: number, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } } };

export type SetRequestEmailsMutationVariables = Exact<{
  publicKey: string;
  on: boolean;
}>;


export type SetRequestEmailsMutation = { setRequestEmails: boolean };

export type SignDocumentMutationVariables = Exact<{
  token: string;
  input: SignDocumentInput;
}>;


export type SignDocumentMutation = { signDocument: boolean };

export type SigningDocumentQueryVariables = Exact<{
  token: string;
}>;


export type SigningDocumentQuery = { signingDocument: { state: SigningState, organisationName: string, documentName: string, signerName: string, signerLanguage: string, sentAt: string, expiresAt: string, declinedAt: string | null, signedAt: string | null, consentText: string, pageCount: number | null, organisation: { name: string, iconName: string | null, hasLogo: boolean }, fields: Array<{ id: string, kind: string, label: string, required: boolean, options: Array<string>, page: number, x: number, y: number, width: number, height: number }> } };

export type SubmitClientReportMutationVariables = Exact<{
  publicKey: string;
  input: SubmitClientReportInput;
}>;


export type SubmitClientReportMutation = { submitClientReport: { reportId: string, tracking: boolean, files: Array<{ slot: string, role: ReportFileRole, ticket: string, expiresAt: string }> } };

export type SubmitPublicFormMutationVariables = Exact<{
  key: string;
  input: SubmitClientReportInput;
  captcha: PublicCaptchaSolution;
}>;


export type SubmitPublicFormMutation = { submitPublicForm: { reportId: string, tracking: boolean, files: Array<{ slot: string, role: ReportFileRole, ticket: string, expiresAt: string }> } };

export type TrackingAnswersQueryVariables = Exact<{
  token?: string | null | undefined;
}>;


export type TrackingAnswersQuery = { trackingAnswers: Array<{ fieldId: string, source: PublicFormSource, group: string | null, label: string, kind: PublicFieldKind | null, text: string | null, number: number | null, date: string | null, options: Array<string> }> };

export type TrackingEmailsMutationVariables = Exact<{
  on: boolean;
}>;


export type TrackingEmailsMutation = { trackingEmails: boolean };

export type TrackingEraseMutationVariables = Exact<{ [key: string]: never; }>;


export type TrackingEraseMutation = { trackingErase: { requests: number } };

export type TrackingReopenMutationVariables = Exact<{ [key: string]: never; }>;


export type TrackingReopenMutation = { trackingReopen: { id: string, title: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, unread: number, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } } };

export type TrackingReplyMutationVariables = Exact<{
  input: RequestReplyInput;
}>;


export type TrackingReplyMutation = { trackingReply: { messageId: string, files: Array<{ slot: string, role: ReportFileRole, ticket: string, expiresAt: string }> } };

export type TrackingResolveMutationVariables = Exact<{ [key: string]: never; }>;


export type TrackingResolveMutation = { trackingResolve: { id: string, title: string, publicState: PublicState, impact: string | null, type: string | null, createdAt: string, declineReason: string | null, unread: number, handler: { name: string, avatarUrl: string | null, isOrganisation: boolean } } };

export type WidgetConfigQueryVariables = Exact<{
  publicKey: string;
}>;


export type WidgetConfigQuery = { widgetConfig: { projectName: string | null, locale: string, enabled: boolean, attachments: boolean } };

export type WidgetFormQueryVariables = Exact<{
  publicKey: string;
}>;


export type WidgetFormQuery = { widgetForm: { projectName: string | null, locale: string, enabled: boolean, attachments: boolean, form: { formVersionId: string, title: string, intro: string | null, thanks: string | null, groups: Array<{ id: string, title: string | null, help: string | null, columns: number | null, order: Array<string>, types: Array<ReportType>, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, fields: Array<{ id: string, source: PublicFormSource, kind: PublicFieldKind | null, required: boolean, hidden: boolean, multiline: boolean, width: PublicFieldWidth, span: number | null, newLine: boolean, code: string, types: Array<ReportType>, hostKey: string | null, label: string, help: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, choices: Array<{ id: string, code: string, label: string, colour: string | null }> }>, blocks: Array<{ id: string, kind: PublicBlockKind, tone: PublicCalloutTone | null, text: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null }> }> } | null } };

export type WidgetFormsQueryVariables = Exact<{
  publicKey: string;
}>;


export type WidgetFormsQuery = { widgetForm: { projectName: string | null, locale: string, enabled: boolean, attachments: boolean, forms: Array<{ id: string, formVersionId: string, title: string, intro: string | null, thanks: string | null, groups: Array<{ id: string, title: string | null, help: string | null, columns: number | null, order: Array<string>, types: Array<ReportType>, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, fields: Array<{ id: string, source: PublicFormSource, kind: PublicFieldKind | null, required: boolean, hidden: boolean, multiline: boolean, width: PublicFieldWidth, span: number | null, newLine: boolean, code: string, types: Array<ReportType>, hostKey: string | null, label: string, help: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null, choices: Array<{ id: string, code: string, label: string, colour: string | null }> }>, blocks: Array<{ id: string, kind: PublicBlockKind, tone: PublicCalloutTone | null, text: string | null, condition: { match: PublicConditionMatch, rules: Array<{ question: string, operator: PublicConditionOperator, values: Array<string> }> } | null }> }> }> } };

export type WidgetTextsQueryVariables = Exact<{
  publicKey: string;
  language: string;
}>;


export type WidgetTextsQuery = { widgetTexts: { language: string, version: string, entries: Record<string, unknown> } };

/** The persisted operations the API serves on `/public/graphql`, by id. */
export type PersistedId =
  | "clientReportStatus"
  | "declineSigningDocument"
  | "eraseMyData"
  | "markRequestRead"
  | "myRequests"
  | "publicFormChallenge"
  | "publicFormLink"
  | "reopenRequest"
  | "replyToRequest"
  | "request"
  | "requestAnswers"
  | "resolveRequest"
  | "setRequestEmails"
  | "signDocument"
  | "signingDocument"
  | "submitClientReport"
  | "submitPublicForm"
  | "trackingAnswers"
  | "trackingEmails"
  | "trackingErase"
  | "trackingReopen"
  | "trackingReply"
  | "trackingResolve"
  | "widgetConfig"
  | "widgetForm"
  | "widgetForms"
  | "widgetTexts";

/** Each persisted operation's variables and the data `publicCall` answers, by id (types only). */
export interface PersistedOperations {
  clientReportStatus: { variables: ClientReportStatusQueryVariables; result: ClientReportStatusQuery["clientReportStatus"] };
  declineSigningDocument: { variables: DeclineSigningDocumentMutationVariables; result: DeclineSigningDocumentMutation["declineSigningDocument"] };
  eraseMyData: { variables: EraseMyDataMutationVariables; result: EraseMyDataMutation["eraseMyData"] };
  markRequestRead: { variables: MarkRequestReadMutationVariables; result: MarkRequestReadMutation["markRequestRead"] };
  myRequests: { variables: MyRequestsQueryVariables; result: MyRequestsQuery["myRequests"] };
  publicFormChallenge: { variables: PublicFormChallengeQueryVariables; result: PublicFormChallengeQuery["publicFormChallenge"] };
  publicFormLink: { variables: PublicFormLinkQueryVariables; result: PublicFormLinkQuery["publicFormLink"] };
  reopenRequest: { variables: ReopenRequestMutationVariables; result: ReopenRequestMutation["reopenRequest"] };
  replyToRequest: { variables: ReplyToRequestMutationVariables; result: ReplyToRequestMutation["replyToRequest"] };
  request: { variables: RequestQueryVariables; result: RequestQuery["request"] };
  requestAnswers: { variables: RequestAnswersQueryVariables; result: RequestAnswersQuery["requestAnswers"] };
  resolveRequest: { variables: ResolveRequestMutationVariables; result: ResolveRequestMutation["resolveRequest"] };
  setRequestEmails: { variables: SetRequestEmailsMutationVariables; result: SetRequestEmailsMutation["setRequestEmails"] };
  signDocument: { variables: SignDocumentMutationVariables; result: SignDocumentMutation["signDocument"] };
  signingDocument: { variables: SigningDocumentQueryVariables; result: SigningDocumentQuery["signingDocument"] };
  submitClientReport: { variables: SubmitClientReportMutationVariables; result: SubmitClientReportMutation["submitClientReport"] };
  submitPublicForm: { variables: SubmitPublicFormMutationVariables; result: SubmitPublicFormMutation["submitPublicForm"] };
  trackingAnswers: { variables: TrackingAnswersQueryVariables; result: TrackingAnswersQuery["trackingAnswers"] };
  trackingEmails: { variables: TrackingEmailsMutationVariables; result: TrackingEmailsMutation["trackingEmails"] };
  trackingErase: { variables: TrackingEraseMutationVariables; result: TrackingEraseMutation["trackingErase"] };
  trackingReopen: { variables: TrackingReopenMutationVariables; result: TrackingReopenMutation["trackingReopen"] };
  trackingReply: { variables: TrackingReplyMutationVariables; result: TrackingReplyMutation["trackingReply"] };
  trackingResolve: { variables: TrackingResolveMutationVariables; result: TrackingResolveMutation["trackingResolve"] };
  widgetConfig: { variables: WidgetConfigQueryVariables; result: WidgetConfigQuery["widgetConfig"] };
  widgetForm: { variables: WidgetFormQueryVariables; result: WidgetFormQuery["widgetForm"] };
  widgetForms: { variables: WidgetFormsQueryVariables; result: WidgetFormsQuery["widgetForm"] };
  widgetTexts: { variables: WidgetTextsQueryVariables; result: WidgetTextsQuery["widgetTexts"] };
}
