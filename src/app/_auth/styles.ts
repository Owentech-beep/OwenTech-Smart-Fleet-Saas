// Classes for the sign-in style pages (blueprint §12), shared by their server and client parts.
import { focusRing } from '../_components/styles';

/** A text link: container blue, underlined. */
export const authLink = `text-primary rounded-xs underline underline-offset-4 ${focusRing}`;

/** A link that stands alone (not inside a sentence): 44 px tall on touch screens. */
export const standaloneLink = `${authLink} inline-flex w-fit items-center pointer-coarse:min-h-11`;

/** Fine print under a form: 14 px (text-small), never smaller than the 13 px floor. */
export const finePrint = 'text-small text-muted';

/**
 * A secondary action shown as a link-like button (sign out, sign in as someone else). `w-fit!`
 * because AuthFrame stretches every submit button to full width.
 */
export const quietButton = `text-small text-primary min-h-9 w-fit! cursor-pointer rounded-xs underline underline-offset-4 pointer-coarse:min-h-11 ${focusRing}`;
