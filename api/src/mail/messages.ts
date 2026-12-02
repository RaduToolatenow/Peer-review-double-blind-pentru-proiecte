import type { Lang } from '../i18n/lang';
import { msg, translate } from '../i18n/messages';
import { Email } from './mailer';

const SIGNATURE = '\n\nPeer review · evaluare între colegi\nDacă nu tu ai cerut acest email, îl poți ignora.';

export function confirmEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Confirmă-ți contul Peer review',
    text: `Bună,\n\nCa să-ți activezi contul, deschide linkul de mai jos în cel mult 24 de ore:\n\n${link}${SIGNATURE}`,
  };
}

export function accountExistsEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Ai deja un cont Peer review',
    text: `Bună,\n\nAi deja un cont confirmat cu această adresă. Dacă nu-ți mai amintești parola, o poți schimba aici:\n\n${link}${SIGNATURE}`,
  };
}

export function resetPasswordEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Schimbă parola contului Peer review',
    text: `Bună,\n\nCa să-ți alegi o parolă nouă, deschide linkul de mai jos în cel mult o oră:\n\n${link}${SIGNATURE}`,
  };
}

/** D-034, D-035: the admin added this professor or admin; the link opens the new-password page. */
export function inviteEmail(to: string, link: string, role: 'profesor' | 'administrator'): Email {
  return {
    to,
    subject: `Contul tău de ${role} Peer review`,
    text: `Bună,\n\nAi primit un cont de ${role} Peer review. Ca să-ți alegi parola, deschide linkul de mai jos în cel mult 24 de ore:\n\n${link}\n\nDacă linkul a expirat, cere unul nou din „Am uitat parola”, pe pagina de autentificare.${SIGNATURE}`,
  };
}

/** What a notification needs to be told; counts are taken when it is shown (D-024). */
export interface NotificationContext {
  kind: 'REVIEWS_ALLOCATED' | 'REVIEW_REMINDER' | 'SUBMISSION_REMINDER' | 'DISPUTE_DECIDED';
  assignmentTitle: string;
  submissionDeadline: Date;
  reviewDeadline: Date;
  reviewCount: number;
  unsentCount: number;
  /** D-027: the decided dispute; never the reviewer. */
  dispute?: { criterionTitle: string; upheld: boolean };
}

/**
 * The title and text of a notification, the same in the app and in the email, in Romanian or
 * English (D-037; emails use Romanian). Never a team or a name (D-014).
 */
export function notificationMessage(n: NotificationContext, lang: Lang = 'ro'): { title: string; text: string } {
  const title = n.assignmentTitle;
  switch (n.kind) {
    case 'REVIEWS_ALLOCATED':
      return {
        title: translate(msg('notifications.reviewsAllocated.title'), lang),
        text: translate(
          msg('notifications.reviewsAllocated.text', { title, at: n.reviewDeadline.toISOString(), count: n.reviewCount }),
          lang,
        ),
      };
    case 'REVIEW_REMINDER':
      return {
        title: translate(msg('notifications.reviewReminder.title'), lang),
        text: translate(
          msg('notifications.reviewReminder.text', { title, at: n.reviewDeadline.toISOString(), count: n.unsentCount }),
          lang,
        ),
      };
    case 'SUBMISSION_REMINDER':
      return {
        title: translate(msg('notifications.submissionReminder.title'), lang),
        text: translate(msg('notifications.submissionReminder.text', { title, at: n.submissionDeadline.toISOString() }), lang),
      };
    case 'DISPUTE_DECIDED':
      return {
        title: translate(msg('notifications.disputeDecided.title'), lang),
        text: translate(
          msg('notifications.disputeDecided.text', {
            title,
            criterion: n.dispute?.criterionTitle ?? '',
            upheld: n.dispute?.upheld ?? false,
          }),
          lang,
        ),
      };
  }
}

export function notificationEmail(to: string, message: { title: string; text: string }, link: string): Email {
  return {
    to,
    subject: message.title,
    text: `Bună,\n\n${message.text}\n\nVezi tema: ${link}\n\nPeer review · evaluare între colegi\nPrimești acest email pentru că ești student la această temă.`,
  };
}
