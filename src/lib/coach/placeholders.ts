/** Apart from `hide.ts`, so that the server can check what it gets without loading the lists of names. */

/** Both begin where the run of letters begins, so that a long one is looked through once and not once for each letter. */
const EMAIL = String.raw`(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]*[\p{L}\p{N}]|(?<![\p{L}\p{N}])@[\p{L}\p{N}_.]{3,}`;
const SPOKEN = String.raw`(?<![\p{L}\p{N}._-])[\p{L}\p{N}._-]+ at [\p{L}\p{N}-]+ dot (?:com|in|co|net|org)(?!\p{L})`;
const PATH = String.raw`\/\S*[^\s.,;:!?)\]"'”’]`;
/** Without "https", a link shows by its ending, or by what comes after the slash: "bit.ly/3xY". */
const LINK = String.raw`(?:https?:\/\/|www\.)\S*[^\s.,;:!?)\]"'”’]|(?<![\p{L}\p{N}])[\p{L}\p{N}-]{2,}(?:\.[\p{L}\p{N}-]{2,})*\.(?:(?:com|net|org|co|co\.in|com\.sg|io|ai|app|dev|tech|in|sg|ae)(?![\p{L}\p{N}])(?:${PATH})?|[a-z]{2,}${PATH})`;
/** Eight to fifteen digits with little between them, but not "2025-2026" and not "6.30, 7.30". */
const PHONE = String.raw`(?<![\d,.])(?!(?:19|20)\d\d[\s-]{1,3}(?:19|20)\d\d(?!\d))(?=[\d\s().+-]*\d{3})\+?\(?\d(?:[\s().-]{0,2}\d){7,14}(?![\d,]\d)`;

/** Emails, links, handles and phone numbers. */
export const CONTACT = new RegExp(`${EMAIL}|${SPOKEN}|${LINK}|${PHONE}`, "iu");

/** What stands for something hidden, the way the app writes it. */
export const OWN_PLACEHOLDER = /\[(?:(?:Person|Name) \d+|contact|amount|number)\]/gu;

/** The same in an answer, where the brackets are sometimes missing. */
export const PLACEHOLDER = /\[(?:(?:person|name) \d+|contact|amount|number)\]|(?<![\p{L}\p{N}])(?:person|name) \d+(?![\p{L}\p{N}])/iu;
