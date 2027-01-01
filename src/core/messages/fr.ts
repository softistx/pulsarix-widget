import type { Messages } from "./types";

/** The French words of the widget. */
export const FR: Messages = {
  launcher: "Nouvelle demande",
  launcherMenu: "Retours et demandes",
  launcherUnread: (n) =>
    `${n} ${n === 1 ? "demande non lue" : "demandes non lues"}`,
  launcherHint: "Glisser pour déplacer",
  launcherKeyHint: "Alt+↑/↓ pour déplacer",
  launcherKeyHintSpoken: "Alt plus flèche haut ou bas pour déplacer",
  launcherMoved: (percent) => `Position : ${percent} %`,
  title: "Nouvelle demande",
  intro: "Dites-nous ce dont vous avez besoin, nous allons regarder.",
  introFor: (project) =>
    `Dites-nous ce dont vous avez besoin dans ${project}, nous allons regarder.`,
  close: "Fermer",
  myRequests: "Mes demandes",
  cancel: "Annuler",
  back: "Retour",
  chooseForm: "Choisissez l'objet de votre demande.",
  screenshot: {
    attach: "Joindre",
    add: "Capturer la page",
    upload: "Téléverser un fichier",
    maskText: "Masquer le texte de la page",
    maskTextHint:
      "Couvre chaque caractère de la page de rectangles noirs avant la capture.",
    capturing: "Capture en cours...",
    noticeTitle: "Capture impossible",
    editorLabel: "Annoter la capture",
    edit: "Modifier",
    editCapture: (n) => `Modifier la capture ${n}`,
    capturedOn: (url) => `Capturée sur ${url}`,
    save: "Joindre",
    loadingEditor: "Ouverture de l'éditeur...",
    errors: {
      denied:
        "La capture a été refusée. Vous pouvez téléverser une image à la place.",
      unavailable:
        "Ce navigateur ne peut pas capturer l'écran. Vous pouvez téléverser une image.",
      maskUnavailable:
        "Le masquage exige que cet onglet soit celui partagé. Partagez cet onglet, ou désactivez le masquage.",
      failed: "La capture a échoué. Réessayez, ou téléversez une image.",
    },
  },
  files: {
    label: "Pièces jointes",
    hint: "3 fichiers au plus : PNG, JPEG, WebP ou PDF, 5 Mo chacun.",
    dropTitle: "Déposez les fichiers à joindre",
    screenshot: "Capture d'écran",
    count: "Une demande accepte 3 fichiers au plus.",
    total: "Ce fichier ferait dépasser 12 Mo à la demande.",
    totalBlocked:
      "La capture et les fichiers dépassent 12 Mo ensemble. Retirez-en un pour envoyer la demande.",
    reasons: {
      type: "Refusé : utilisez un PNG, JPEG, WebP ou PDF.",
      size: "Trop volumineux : 5 Mo au plus.",
      unreadable: "Vide ou endommagé.",
      expired: "L'envoi a pris trop de temps.",
      busy: "Le service était occupé.",
      network: "La connexion a été coupée.",
      unknown: "Il n'a pas pu être envoyé.",
    },
  },
  fields: {
    title: "Résumé",
    titleHint: "Un bref résumé",
    description: {
      none: {
        label: "Description",
        hint: "Décrivez ce dont vous avez besoin",
      },
      bug: {
        label: "Description",
        hint: "Ce que vous avez fait et vu",
      },
      question: {
        label: "Description",
        hint: "Ce que vous aimeriez savoir",
      },
      suggestion: {
        label: "Description",
        hint: "Ce que cela changerait pour vous",
      },
    },
    email: "Votre e-mail (facultatif)",
    emailHint: "Ajoutez-le pour recevoir un lien de suivi",
    type: "Type de demande (facultatif)",
    impact: "Gravité pour vous (facultatif)",
  },
  choices: {
    type: {
      bug: "Problème",
      question: "Question",
      suggestion: "Suggestion",
    },
    impact: { blocking: "Bloquant", annoying: "Gênant", minor: "Mineur" },
  },
  choiceLong: {
    type: {
      bug: "Signaler un problème",
      question: "Poser une question",
      suggestion: "Faire une suggestion",
    },
  },
  choiceHints: {
    type: {
      bug: "Quelque chose ne marche pas",
      question: "J'ai besoin d'aide ou d'une réponse",
      suggestion: "Une idée pour l'améliorer",
    },
    impact: {
      blocking: "Je ne peux pas continuer",
      annoying: "Cela me gêne",
      minor: "Un petit défaut",
    },
  },
  tones: { info: "Information", warning: "Attention", important: "Important" },
  privacy:
    "Votre e-mail, s'il est donné, l'adresse de cette page et votre navigateur sont envoyés avec la demande.",
  privacyNoAddress:
    "Votre e-mail, s'il est donné, et votre navigateur sont envoyés avec la demande.",
  privacyLink: "Politique de confidentialité",
  submit: "Envoyer",
  errors: {
    titleRequired: "Saisissez un résumé.",
    titleTooLong: "Le résumé est trop long (200 caractères au plus).",
    descriptionTooLong:
      "La description est trop longue (10 000 caractères au plus).",
    emailInvalid: "Saisissez une adresse e-mail valide, ou laissez vide.",
    required: "Ce champ est obligatoire.",
    textTooLong: "Cette réponse est trop longue (2 000 caractères au plus).",
    notNumber: "Saisissez un nombre.",
    badDate: "Saisissez une date valide.",
    hostRefused: "Une information envoyée par ce site a été refusée.",
    filesRequired: "Joignez un fichier pour envoyer la demande.",
  },
  failure: {
    summary: "Votre demande n'a pas été envoyée",
    config: "Ce formulaire est mal configuré. Prévenez le responsable du site.",
    unavailable: "Le service est occupé. Réessayez dans un instant.",
    rateLimited: (minutes) =>
      `Trop de demandes depuis ici. Réessayez dans ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    network:
      "Le serveur est injoignable. Vérifiez votre connexion, ou demandez au responsable du site si les demandes y sont activées.",
    unknown: "Une erreur est survenue. Réessayez dans un instant.",
  },
  done: {
    title: "Merci",
    body: "Votre demande a été envoyée.",
    tracking: "Nous vous avons envoyé un lien pour le suivre.",
    noTracking: "Sans e-mail, il n'y a pas de lien de suivi.",
    attached: (count) =>
      count === 1
        ? "Votre fichier est joint."
        : `Vos ${count} fichiers sont joints.`,
    partialTitle: "Certains fichiers n'ont pas été joints",
    partial: (failed, total) =>
      `${failed} fichier${failed === 1 ? "" : "s"} sur ${total} n'${failed === 1 ? "a" : "ont"} pas été joint${failed === 1 ? "" : "s"}.`,
  },
};
