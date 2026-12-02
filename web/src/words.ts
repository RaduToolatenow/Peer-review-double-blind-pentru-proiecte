import { messages } from './i18n';

/** "1 criteriu", "6 criterii" or "1 criterion", "6 criteria": singular and plural in the interface's language. */
export function criteriaCount(n: number): string {
  return messages().common.criteriaCount(n);
}
