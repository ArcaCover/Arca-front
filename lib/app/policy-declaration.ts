import type { PolicyView } from "@arca/contracts";

import type { DeclarationPalette } from "@/components/app/PolicyDeclaration";
import { saveFile } from "@/lib/api/download";

// The policy declaration is drawn in the browser with @react-pdf/renderer, from the policy the API listed. The library and the
// fonts load only when someone asks for the file, so the pages that never download one carry none of it.

/** The palette from the site's own tokens (globals.css), so the PDF never writes a colour of its own. */
export function tokenPalette(root: HTMLElement = document.documentElement): DeclarationPalette {
  const style = getComputedStyle(root);
  const token = (name: string) => {
    const value = style.getPropertyValue(`--color-${name}`).trim();
    if (!value) throw new Error(`The --color-${name} token is not on the page`);
    return value;
  };
  return { marino: token("marino"), bruma: token("bruma"), oroOscuro: token("oro-oscuro") };
}

export const declarationFilename = (policy: PolicyView) => `ARCA-policy-declaration-${policy.policyNumber ?? policy.policyId}.pdf`;

let fontsRegistered = false;

export async function downloadPolicyDeclaration(policy: PolicyView): Promise<void> {
  const [{ Font, pdf }, { default: PolicyDeclaration, DECLARATION_FONTS }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/app/PolicyDeclaration"),
  ]);
  if (!fontsRegistered) {
    const font = (file: string) => new URL(`/fonts/${file}`, window.location.origin).href;
    Font.register({ family: DECLARATION_FONTS.heading, src: font("space-grotesk-latin-600-normal.woff"), fontWeight: 600 });
    Font.register({ family: DECLARATION_FONTS.body, fonts: [
      { src: font("mulish-latin-400-normal.woff"), fontWeight: 400 },
      { src: font("mulish-latin-700-normal.woff"), fontWeight: 700 },
    ] });
    // Whole words only: a policy number is never split across lines.
    Font.registerHyphenationCallback(word => [word]);
    fontsRegistered = true;
  }
  // Called as a function, not mounted: it uses no hooks, and pdf() takes the <Document> element it returns.
  const blob = await pdf(PolicyDeclaration({ policy, palette: tokenPalette() })).toBlob();
  saveFile({ blob, filename: declarationFilename(policy) });
}
