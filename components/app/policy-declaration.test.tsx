import path from "node:path";
import { describe, expect, it } from "vitest";
import { Font, renderToBuffer } from "@react-pdf/renderer";

import PolicyDeclaration, { DECLARATION_FONTS, declarationRows } from "@/components/app/PolicyDeclaration";
import { declarationFilename } from "@/lib/app/policy-declaration";
import { fixturePolicyView } from "@/lib/test-fixtures/assessment";

// The palette is read from globals.css at download time; here any colours do.
const PALETTE = { marino: "black", bruma: "white", oroOscuro: "gray" };
const font = (file: string) => path.join(process.cwd(), "public/fonts", file);

describe("the policy declaration", () => {
  const policy = fixturePolicyView({ insured: { name: "Smith Law LLP", domain: "smithlaw.com" }, effectiveFrom: "2026-12-03",
    effectiveTo: "2027-12-03" });

  it("lists only the API's terms of the policy: insured, coverage, limit, premium, plan and period", () => {
    expect(declarationRows(policy)).toEqual([
      ["Named insured", "Smith Law LLP"],
      ["Coverage", "AI Professional Malpractice"],
      ["Limit of liability", "$1M per claim"],
      ["Annual premium", "$12,707"],
      ["Payment plan", "Annual · $12,207 once a year"],
      ["Policy period", "From Dec 3, 2026 to Dec 3, 2027"],
    ]);
  });

  it("draws a one-page PDF with the site's fonts", async () => {
    Font.register({ family: DECLARATION_FONTS.heading, src: font("space-grotesk-latin-600-normal.woff"), fontWeight: 600 });
    Font.register({ family: DECLARATION_FONTS.body, fonts: [
      { src: font("mulish-latin-400-normal.woff"), fontWeight: 400 },
      { src: font("mulish-latin-700-normal.woff"), fontWeight: 700 },
    ] });
    const buffer = await renderToBuffer(PolicyDeclaration({ policy, palette: PALETTE }));
    const text = buffer.toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.match(/\/Type \/Page\b/g)).toHaveLength(1);
    expect(declarationFilename(policy)).toBe("ARCA-policy-declaration-ARCA-FL-2026-000123.pdf");
  }, 30_000);
});
