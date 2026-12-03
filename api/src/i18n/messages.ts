import type { Lang } from './lang';

/**
 * D-037: every message the server sends to a user, in Romanian and English. Code throws or
 * returns `msg(key, params)`; the global filter (i18n.filter.ts) or the controller writes it in
 * the request's language. A text with a number or a date is a function of its parameters.
 * Emails and the CSV exports stay Romanian (D-029) and are not here.
 */

const dateTime: Record<Lang, Intl.DateTimeFormat> = {
  ro: new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' }),
  en: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' }),
};
const shortDateTime: Record<Lang, Intl.DateTimeFormat> = {
  ro: new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
  en: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
};

type DeadlineName = 'submissionDeadline' | 'reviewDeadline' | 'disputeDeadline';
const DEADLINE: Record<Lang, Record<DeadlineName, string>> = {
  ro: { submissionDeadline: 'predare', reviewDeadline: 'evaluare', disputeDeadline: 'contestații' },
  en: { submissionDeadline: 'submission', reviewDeadline: 'review', disputeDeadline: 'dispute' },
};

/** Dates travel as ISO strings, so a message with parameters stays a plain string. */
type At = { at: string };
/** The assignment's title and a deadline, for a notification. */
type Notice = { title: string; at: string };

const messages = {
  // Sign-in, sign-up and the session (D-017, D-020, D-030, D-031, D-033).
  'auth.badCredentials': { ro: 'Email sau parolă greșite.', en: 'Wrong email or password.' },
  'auth.confirmEmailFirst': {
    ro: 'Confirmă-ți emailul înainte să intri. Linkul e în emailul de la înscriere.',
    en: 'Confirm your email before you sign in. The link is in the email we sent when you signed up.',
  },
  'auth.tooManyAttempts': {
    ro: ({ minutes }: { minutes: number }) =>
      `Prea multe încercări nereușite. Încearcă din nou peste ${minutes === 1 ? 'un minut' : `${minutes} minute`}.`,
    en: ({ minutes }: { minutes: number }) =>
      `Too many failed attempts. Try again in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`,
  },
  'auth.signIn': { ro: 'Autentifică-te pentru a continua.', en: 'Sign in to continue.' },
  'auth.noAccess': { ro: 'Nu ai acces la această pagină.', en: 'You do not have access to this page.' },
  'auth.tooManyRequests': {
    ro: 'Prea multe cereri. Așteaptă un minut și încearcă din nou.',
    en: 'Too many requests. Wait a minute and try again.',
  },
  'auth.weakPassword': {
    ro: 'Alege o parolă mai greu de ghicit: nu una des folosită și nu numele din adresa ta de email.',
    en: 'Choose a password that is harder to guess: not a common one and not the name in your email address.',
  },
  'auth.sentConfirmation': {
    ro: 'Ți-am trimis un email. Deschide linkul din el ca să-ți confirmi contul. Verifică și folderul Spam.',
    en: 'We have sent you an email. Open the link in it to confirm your account. Check your Spam folder too.',
  },
  'auth.sentReset': {
    ro: 'Dacă există un cont cu această adresă, ți-am trimis un link pentru o parolă nouă. Verifică și folderul Spam.',
    en: 'If an account exists for this address, we have sent you a link to set a new password. Check your Spam folder too.',
  },
  'auth.invalidLink': {
    ro: 'Linkul nu mai este valid. Cere unul nou din pagina de autentificare.',
    en: 'This link is no longer valid. Ask for a new one on the sign-in page.',
  },
  'auth.accountConfirmed': {
    ro: 'Contul este confirmat. Acum te poți autentifica.',
    en: 'Your account is confirmed. You can sign in now.',
  },
  'auth.passwordChanged': {
    ro: 'Parola a fost schimbată. Acum te poți autentifica.',
    en: 'Your password has been changed. You can sign in now.',
  },
  'auth.accountExists': { ro: 'Există deja un cont cu acest email.', en: 'An account with this email already exists.' },
  'auth.emailNotSent': {
    ro: 'Nu am putut trimite emailul acum. Încearcă din nou peste câteva minute.',
    en: 'We could not send the email right now. Try again in a few minutes.',
  },
  'auth.tooManyEmails': {
    ro: 'Prea multe emailuri cerute. Încearcă din nou peste 15 minute.',
    en: 'Too many emails requested. Try again in 15 minutes.',
  },
  'auth.unknownJoinLink': {
    ro: 'Linkul temei nu mai este valid. Cere-i profesorului linkul corect.',
    en: 'This assignment link is no longer valid. Ask your professor for the right link.',
  },
  'auth.universityEmail': {
    ro: 'Folosește adresa de email de la universitate (@ulbsibiu.ro).',
    en: 'Use your university email address (@ulbsibiu.ro).',
  },
  'auth.passwordMin': { ro: 'Parola are cel puțin 10 caractere.', en: 'The password must have at least 10 characters.' },
  'auth.passwordMax': { ro: 'Parola are cel mult 200 de caractere.', en: 'The password can have at most 200 characters.' },
  'auth.enterEmail': { ro: 'Introdu adresa de email.', en: 'Enter your email address.' },
  'auth.validEmail': { ro: 'Introdu o adresă de email validă.', en: 'Enter a valid email address.' },
  'auth.enterPassword': { ro: 'Introdu parola.', en: 'Enter your password.' },

  // Admin (D-034, D-035).
  'admin.enterFullName': { ro: 'Introdu numele complet.', en: 'Enter the full name.' },
  'admin.fullNameMax': { ro: 'Numele are cel mult 100 de caractere.', en: 'The name can have at most 100 characters.' },
  'admin.professorNotFound': { ro: 'Nu am găsit profesorul.', en: 'Professor not found.' },
  'admin.professorInUse': {
    ro: 'Profesorul are clase sau grile trimise unei clase, așa că nu poate fi șters.',
    en: 'This professor has classes or rubrics sent to a class, so they cannot be deleted.',
  },

  // Rubrics (D-011, D-013).
  'rubrics.notFound': { ro: 'Nu am găsit grila.', en: 'Rubric not found.' },
  'rubrics.activeNotFound': { ro: 'Nu am găsit grila activă.', en: 'Active rubric not found.' },
  'rubrics.locked': {
    ro: 'Grila a fost trimisă și nu se mai modifică. Fă o copie.',
    en: 'This rubric has been sent and can no longer be changed. Make a copy.',
  },
  'rubrics.sentCannotDelete': {
    ro: 'Grila a fost trimisă și nu se poate șterge.',
    en: 'This rubric has been sent and cannot be deleted.',
  },
  'rubrics.archiveOnlySent': {
    ro: 'Doar o grilă trimisă se arhivează. O schiță se șterge.',
    en: 'Only a sent rubric can be archived. A draft is deleted instead.',
  },
  'rubrics.archiveAfter': {
    ro: ({ at }: At) => `Grila poate fi arhivată după ${dateTime.ro.format(new Date(at))}.`,
    en: ({ at }: At) => `The rubric can be archived after ${dateTime.en.format(new Date(at))}.`,
  },
  'rubrics.archived': {
    ro: 'Grila este arhivată și nu mai poate fi trimisă.',
    en: 'This rubric is archived and can no longer be sent.',
  },
  'rubrics.noCriteria': { ro: 'Grila trebuie să aibă cel puțin un criteriu.', en: 'The rubric needs at least one criterion.' },
  'rubrics.chooseTeam': { ro: 'Alege cel puțin o echipă.', en: 'Choose at least one team.' },
  'rubrics.teamsOfClass': {
    ro: 'Alege doar echipe din clasa căreia îi trimiți grila.',
    en: 'Choose only teams from the class you are sending the rubric to.',
  },
  'rubrics.enterTitle': { ro: 'Introdu titlul grilei.', en: 'Enter the rubric title.' },
  'rubrics.titleMax': {
    ro: 'Titlul grilei are cel mult 200 de caractere.',
    en: 'The rubric title can have at most 200 characters.',
  },
  'rubrics.criteriaMissing': { ro: 'Criteriile lipsesc.', en: 'The criteria are missing.' },
  'rubrics.criteriaMax': {
    ro: ({ max }: { max: number }) => `O grilă are cel mult ${max} de criterii.`,
    en: ({ max }: { max: number }) => `A rubric has at most ${max} criteria.`,
  },
  'rubrics.criterionTitle': {
    ro: ({ n }: { n: number }) => `Criteriul ${n}: introdu denumirea (cel mult 200 de caractere).`,
    en: ({ n }: { n: number }) => `Criterion ${n}: enter its name (at most 200 characters).`,
  },
  'rubrics.criterionWeight': {
    ro: ({ n }: { n: number }) => `Criteriul ${n}: ponderea este un număr întreg între 1 și 100.`,
    en: ({ n }: { n: number }) => `Criterion ${n}: the weight is a whole number from 1 to 100.`,
  },
  'rubrics.levelsMin': {
    ro: ({ n }: { n: number }) => `Fiecare criteriu are cel puțin 2 niveluri. Verifică criteriul ${n}.`,
    en: ({ n }: { n: number }) => `Each criterion has at least 2 levels. Check criterion ${n}.`,
  },
  'rubrics.levelsMax': {
    ro: ({ n, max }: { n: number; max: number }) => `Un criteriu are cel mult ${max} niveluri. Verifică criteriul ${n}.`,
    en: ({ n, max }: { n: number; max: number }) => `A criterion has at most ${max} levels. Check criterion ${n}.`,
  },
  'rubrics.levelScore': {
    ro: ({ n }: { n: number }) => `Criteriul ${n}: nota unui nivel este un număr întreg între 0 și 100.`,
    en: ({ n }: { n: number }) => `Criterion ${n}: a level's score is a whole number from 0 to 100.`,
  },
  'rubrics.levelDescriptor': {
    ro: ({ n }: { n: number }) => `Criteriul ${n}: descrie fiecare nivel (cel mult 2000 de caractere).`,
    en: ({ n }: { n: number }) => `Criterion ${n}: describe every level (at most 2000 characters).`,
  },
  'rubrics.levelScoresDiffer': {
    ro: ({ n }: { n: number }) => `Nivelurile unui criteriu au note diferite. Verifică criteriul ${n}.`,
    en: ({ n }: { n: number }) => `The levels of a criterion have different scores. Check criterion ${n}.`,
  },
  'rubrics.chooseClass': { ro: 'Alege clasa.', en: 'Choose the class.' },
  'rubrics.k': {
    ro: 'Fiecare proiect primește cel puțin o evaluare (k ≥ 1).',
    en: 'Each project gets at least one review (k ≥ 1).',
  },
  'rubrics.chooseAppliesTo': { ro: 'Alege cui se aplică grila.', en: 'Choose who the rubric applies to.' },
  'rubrics.chooseTeams': { ro: 'Alege echipele.', en: 'Choose the teams.' },

  // Assignments and their deadlines.
  'assignments.notFound': { ro: 'Nu am găsit tema.', en: 'Assignment not found.' },
  'assignments.enterTitle': { ro: 'Introdu titlul temei.', en: 'Enter the assignment title.' },
  'assignments.titleMax': {
    ro: 'Titlul temei are cel mult 200 de caractere.',
    en: 'The assignment title can have at most 200 characters.',
  },
  'assignments.descriptionText': { ro: 'Descrierea este text.', en: 'The description must be text.' },
  'assignments.descriptionMax': {
    ro: 'Descrierea are cel mult 5000 de caractere.',
    en: 'The description can have at most 5000 characters.',
  },
  'assignments.enterSubmissionDeadline': { ro: 'Introdu termenul de predare.', en: 'Enter the submission deadline.' },
  'assignments.enterReviewDeadline': { ro: 'Introdu termenul de evaluare.', en: 'Enter the review deadline.' },
  'assignments.enterDisputeDeadline': { ro: 'Introdu termenul de contestații.', en: 'Enter the dispute deadline.' },
  'assignments.deadlinesInFuture': { ro: 'Termenele trebuie să fie în viitor.', en: 'The deadlines must be in the future.' },
  'assignments.deadlinesOrder': {
    ro: 'Termenele sunt în ordinea: predare, evaluare, contestații.',
    en: 'The deadlines go in this order: submission, review, disputes.',
  },
  'assignments.deadlinePassed': {
    ro: ({ deadline }: { deadline: DeadlineName }) =>
      `Termenul de ${DEADLINE.ro[deadline]} a trecut și nu se mai poate schimba.`,
    en: ({ deadline }: { deadline: DeadlineName }) =>
      `The ${DEADLINE.en[deadline]} deadline has passed and can no longer be changed.`,
  },

  // Classes, teams and join codes (D-010, D-012).
  'classes.notFound': { ro: 'Nu am găsit clasa.', en: 'Class not found.' },
  'classes.enterName': { ro: 'Introdu numele clasei.', en: 'Enter the class name.' },
  'classes.nameMax': {
    ro: 'Numele clasei are cel mult 200 de caractere.',
    en: 'The class name can have at most 200 characters.',
  },
  'classes.enterTeamName': { ro: 'Introdu numele echipei.', en: 'Enter the team name.' },
  'classes.teamNameMax': {
    ro: 'Numele echipei are cel mult 200 de caractere.',
    en: 'The team name can have at most 200 characters.',
  },
  'classes.membersText': { ro: 'Membrii se scriu ca text.', en: 'The members are written as text.' },
  'classes.membersMax': {
    ro: 'Lista de membri are cel mult 1000 de caractere.',
    en: 'The member list can have at most 1000 characters.',
  },
  'classes.enterCode': { ro: 'Introdu codul echipei.', en: "Enter the team's join code." },
  'classes.unknownCode': {
    ro: 'Codul nu există. Verifică-l sau cere-i profesorului unul nou.',
    en: 'This join code does not exist. Check it or ask your professor for a new one.',
  },
  'classes.rubricSent': {
    ro: 'Clasei i-ai trimis deja o grilă, așa că nu se poate șterge.',
    en: 'You have already sent a rubric to this class, so it cannot be deleted.',
  },
  'classes.duplicateTeam': {
    ro: 'Există deja o echipă cu acest nume în clasă.',
    en: 'A team with this name already exists in the class.',
  },
  'classes.teamHasSubmission': {
    ro: 'Echipa are deja o predare și nu se poate șterge.',
    en: 'This team already has a submission and cannot be deleted.',
  },
  'classes.alreadyInTeam': {
    ro: 'Ești deja într-o echipă din această clasă.',
    en: 'You are already in a team in this class.',
  },
  'classes.teamNotFound': { ro: 'Nu am găsit echipa.', en: 'Team not found.' },

  // Submissions and their files (D-016, D-032).
  'submissions.teamNotEvaluated': {
    ro: 'Echipa ta nu este evaluată la această temă.',
    en: 'Your team is not reviewed in this assignment.',
  },
  'submissions.deadlinePassed': { ro: 'Termenul de predare a trecut.', en: 'The submission deadline has passed.' },
  'submissions.linkOrFile': {
    ro: 'Pune linkul proiectului, fișierul sau amândouă.',
    en: 'Add the project link, the file or both.',
  },
  'submissions.fileNotFound': { ro: 'Nu am găsit fișierul.', en: 'File not found.' },
  'submissions.fileTooLarge': { ro: 'Fișierul are cel mult 10 MB.', en: 'The file can be at most 10 MB.' },
  'submissions.uploadTooLarge': {
    ro: 'Arhiva ZIP are cel mult 20 MB, celelalte fișiere cel mult 10 MB.',
    en: 'A ZIP archive can be at most 20 MB, any other file at most 10 MB.',
  },
  'submissions.fileType': {
    ro: 'Fișierul trebuie să fie PDF, DOCX, PPTX, ODT, ODP sau ZIP.',
    en: 'The file must be a PDF, DOCX, PPTX, ODT, ODP or ZIP.',
  },
  'submissions.zipTooLarge': {
    ro: 'Arhiva ZIP e prea mare după dezarhivare (cel mult 100 MB și 20.000 de fișiere).',
    en: 'The ZIP archive is too large once unpacked (at most 100 MB and 20,000 files).',
  },
  'submissions.uploadInProgress': {
    ro: 'Ai deja un fișier în curs de încărcare. Așteaptă să se termine.',
    en: 'You already have a file uploading. Wait for it to finish.',
  },
  'submissions.serverBusy': {
    ro: 'Serverul primește alte fișiere acum. Încearcă din nou peste un minut.',
    en: 'The server is receiving other files right now. Try again in a minute.',
  },
  'submissions.unreadable': {
    ro: 'Fișierul nu poate fi citit. Salvează-l din nou și reîncearcă.',
    en: 'The file cannot be read. Save it again and retry.',
  },
  'submissions.linkFormat': {
    ro: 'Linkul începe cu http:// sau https://.',
    en: 'The link starts with http:// or https://.',
  },
  'submissions.linkMax': { ro: 'Linkul are cel mult 2000 de caractere.', en: 'The link can have at most 2000 characters.' },
  'submissions.descriptionMax': {
    ro: 'Descrierea are cel mult 2000 de caractere.',
    en: 'The description can have at most 2000 characters.',
  },

  // Reviews and allocation (D-021 to D-023).
  'reviews.invalid': {
    ro: 'Alege un nivel și scrie cel puțin 20 de caractere la fiecare criteriu.',
    en: 'Choose a level and write at least 20 characters for every criterion.',
  },
  'reviews.notFound': { ro: 'Nu am găsit evaluarea.', en: 'Review not found.' },
  'reviews.alreadySent': {
    ro: 'Ai trimis deja această evaluare; nu se mai poate schimba.',
    en: 'You have already sent this review; it can no longer be changed.',
  },
  'reviews.deadlinePassed': { ro: 'Termenul de evaluare a trecut.', en: 'The review deadline has passed.' },
  'allocation.cannotWithdraw': {
    ro: 'Termenul de evaluare a trecut, deci nu te mai poți retrage.',
    en: 'The review deadline has passed, so you can no longer withdraw.',
  },
  'allocation.reviewedTeam': {
    ro: 'Ai evaluat deja proiectul acestei echipe, deci nu te poți alătura ei.',
    en: "You have already reviewed this team's project, so you cannot join it.",
  },

  // Calibration, grades, results, disputes and ratings (D-025 to D-029).
  'grades.submissionNotFound': { ro: 'Nu am găsit predarea.', en: 'Submission not found.' },
  'grades.calibrationAfterAllocation': {
    ro: 'Calibrarea începe după alocarea evaluatorilor.',
    en: 'Calibration starts once the reviewers are allocated.',
  },
  'grades.exportAfterAllocation': {
    ro: 'Exportul e disponibil după alocarea evaluatorilor.',
    en: 'The export is available once the reviewers are allocated.',
  },
  'results.notFound': { ro: 'Nu am găsit rezultatele.', en: 'Results not found.' },
  'results.afterReviewDeadline': {
    ro: 'Rezultatele apar după termenul de evaluare.',
    en: 'The results appear after the review deadline.',
  },
  'results.afterAllocation': {
    ro: 'Rezultatele apar după alocarea evaluatorilor.',
    en: 'The results appear once the reviewers are allocated.',
  },
  'results.disputeWindow': {
    ro: 'Contestațiile se pot trimite între termenul de evaluare și termenul de contestații.',
    en: 'Disputes can be sent between the review deadline and the dispute deadline.',
  },
  'results.reviewOrCriterionNotFound': { ro: 'Nu am găsit evaluarea sau criteriul.', en: 'Review or criterion not found.' },
  'results.alreadyDisputed': {
    ro: 'Ai contestat deja acest criteriu al acestei evaluări.',
    en: 'You have already disputed this criterion of this review.',
  },
  'results.shortArgument': {
    ro: 'Scrie un argument de cel puțin 20 de caractere.',
    en: 'Write an argument of at least 20 characters.',
  },
  'results.ratingWindow': {
    ro: 'Calitatea feedback-ului se notează între alocare și termenul de contestații.',
    en: 'Feedback quality is rated between allocation and the dispute deadline.',
  },
  'results.chooseRating': { ro: 'Alege o notă de la 1 la 5.', en: 'Choose a rating from 1 to 5.' },
  'results.calibrationNotRated': {
    ro: 'Evaluarea ta de calibrare nu se notează.',
    en: 'Your calibration review is not rated.',
  },
  'results.shortReason': {
    ro: 'Scrie un motiv de cel puțin 20 de caractere.',
    en: 'Write a reason of at least 20 characters.',
  },
  'results.overrideGrade': {
    ro: 'Alege o notă între 1 și 10, cu cel mult 2 zecimale.',
    en: 'Choose a grade from 1 to 10, with at most 2 decimals.',
  },
  'results.overrideWindow': {
    ro: 'Nota se poate suprascrie după termenul de evaluare.',
    en: 'The grade can be overridden after the review deadline.',
  },
  'results.nothingToCancel': {
    ro: 'Nota nu este suprascrisă, deci nu e nimic de anulat.',
    en: 'The grade is not overridden, so there is nothing to cancel.',
  },
  'results.notExcludable': {
    ro: 'Doar o evaluare trimisă de un student se poate exclude, nu calibrarea ta.',
    en: 'Only a review sent by a student can be excluded, not your calibration.',
  },
  'results.alreadyExcluded': { ro: 'Evaluarea a fost deja exclusă.', en: 'This review has already been excluded.' },
  'results.excludedNoDispute': {
    ro: 'Evaluarea a fost exclusă de profesor și nu se mai poate contesta.',
    en: 'The professor excluded this review, so it can no longer be disputed.',
  },
  'results.excludedNoRating': {
    ro: 'Evaluarea a fost exclusă de profesor și nu i se mai notează feedback-ul.',
    en: 'The professor excluded this review, so its feedback is no longer rated.',
  },
  'assignments.reviewerWeight': {
    ro: 'Procentul notei de evaluator e un număr întreg între 0 și 50.',
    en: 'The reviewer grade weight is a whole number from 0 to 50.',
  },
  'disputes.notFound': { ro: 'Nu am găsit contestația.', en: 'Dispute not found.' },
  'disputes.wrongLevel': {
    ro: 'Alege nivelul corect pentru acest criteriu.',
    en: 'Choose the correct level for this criterion.',
  },
  'disputes.alreadyDecided': { ro: 'Contestația a fost deja hotărâtă.', en: 'This dispute has already been decided.' },
  'disputes.shortDecision': {
    ro: 'Scrie o decizie de cel puțin 20 de caractere.',
    en: 'Write a decision of at least 20 characters.',
  },
  'disputes.chooseReview': { ro: 'Alege evaluarea contestată.', en: 'Choose the disputed review.' },
  'disputes.chooseCriterion': { ro: 'Alege criteriul contestat.', en: 'Choose the disputed criterion.' },
  'disputes.chooseUpheld': {
    ro: 'Alege dacă admiți sau respingi contestația.',
    en: 'Choose whether to uphold or reject the dispute.',
  },

  // In-app notifications (D-024, D-027); the job's emails use 'ro'. Never a team or a name (D-014).
  'notifications.reviewsAllocated.title': { ro: 'Ai proiecte de evaluat', en: 'You have projects to review' },
  'notifications.reviewsAllocated.text': {
    ro: ({ title, at, count }: Notice & { count: number }) =>
      `La „${title}” ai primit ${count === 1 ? '1 proiect' : `${count} proiecte`} de evaluat, până pe ${shortDateTime.ro.format(new Date(at))}.`,
    en: ({ title, at, count }: Notice & { count: number }) =>
      `In “${title}” you have ${count === 1 ? '1 project' : `${count} projects`} to review, by ${shortDateTime.en.format(new Date(at))}.`,
  },
  'notifications.reviewReminder.title': { ro: 'Mai ai evaluări de trimis', en: 'You still have reviews to send' },
  'notifications.reviewReminder.text': {
    ro: ({ title, at, count }: Notice & { count: number }) =>
      `Termenul de evaluare la „${title}” e pe ${shortDateTime.ro.format(new Date(at))}. Mai ai ${
        count === 1 ? '1 evaluare netrimisă' : `${count} evaluări netrimise`
      }.`,
    en: ({ title, at, count }: Notice & { count: number }) =>
      `The review deadline for “${title}” is ${shortDateTime.en.format(new Date(at))}. You still have ${
        count === 1 ? '1 unsent review' : `${count} unsent reviews`
      }.`,
  },
  'notifications.submissionReminder.title': { ro: 'Predarea se închide mâine', en: 'Submission closes tomorrow' },
  'notifications.submissionReminder.text': {
    ro: ({ title, at }: Notice) =>
      `Echipa ta nu a predat încă la „${title}”. Termenul de predare e pe ${shortDateTime.ro.format(new Date(at))}.`,
    en: ({ title, at }: Notice) =>
      `Your team has not submitted to “${title}” yet. The submission deadline is ${shortDateTime.en.format(new Date(at))}.`,
  },
  'notifications.disputeDecided.title': { ro: 'Contestația a primit răspuns', en: 'Your dispute has been answered' },
  'notifications.disputeDecided.text': {
    ro: ({ title, criterion, upheld }: { title: string; criterion: string; upheld: boolean }) =>
      `La „${title}”, contestația echipei tale pentru criteriul „${criterion}” a fost ${
        upheld ? 'admisă; nota a fost recalculată' : 'respinsă'
      }. Vezi decizia pe pagina de rezultate.`,
    en: ({ title, criterion, upheld }: { title: string; criterion: string; upheld: boolean }) =>
      `In “${title}”, your team's dispute on the criterion “${criterion}” was ${
        upheld ? 'upheld; the grade has been recalculated' : 'rejected'
      }. See the decision on the results page.`,
  },
} satisfies Record<string, { ro: string; en: string } | { ro: (params: never) => string; en: (params: never) => string }>;

type Messages = typeof messages;
export type MessageKey = keyof Messages;
type PlainKey = { [K in MessageKey]: Messages[K]['ro'] extends string ? K : never }[MessageKey];
type ParamKey = Exclude<MessageKey, PlainKey>;
type ParamsOf<K extends ParamKey> = Messages[K]['ro'] extends (params: infer P) => string ? P : never;

/**
 * A message to send: the key, followed by its parameters as JSON when it has any. It stays a
 * string so it works in exceptions, in class-validator's `message` and in success bodies.
 */
export function msg(key: PlainKey): string;
export function msg<K extends ParamKey>(key: K, params: ParamsOf<K>): string;
export function msg(key: MessageKey, params?: unknown): string {
  return params === undefined ? key : `${key}${JSON.stringify(params)}`;
}

const CARRIER = /^([a-zA-Z]+(?:\.[a-zA-Z]+)+)(\{.*\})?$/s;

/** The text of a message in a language. Anything that is not a catalog key passes through unchanged. */
export function translate(message: string, lang: Lang): string {
  const match = CARRIER.exec(message);
  if (!match || !Object.hasOwn(messages, match[1])) {
    return message;
  }
  const text = messages[match[1] as MessageKey][lang];
  if (typeof text === 'string') {
    return match[2] ? message : text;
  }
  if (!match[2]) {
    return message;
  }
  try {
    return (text as (params: unknown) => string)(JSON.parse(match[2]));
  } catch {
    return message;
  }
}
