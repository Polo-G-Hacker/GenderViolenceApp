/**
 * Options shared by every Stack (src/app/_layout.tsx and each group's _layout.tsx).
 *  - headerShown: false  -> our screens draw their own header (PageHeader, AuthHeader).
 *  - gestureEnabled: false -> swiping from the screen's edge does NOT go back (on iPhone it would).
 *    Going back is done with the back button on the screen, or Android's own Back.
 */
export const STACK_OPTIONS = { headerShown: false, gestureEnabled: false } as const;
