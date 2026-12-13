import { Document, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { PolicyView } from "@arca/contracts";

import {
  WORDMARK_FILLS,
  WORDMARK_LINECAP,
  WORDMARK_LINEJOIN,
  WORDMARK_STROKES,
  WORDMARK_VIEWBOX,
} from "@/components/brand/ArcaWordmark";
import { limitLabel } from "@/components/assessment/UnderwritingOutcome";
import { day, planText, usd } from "@/components/checkout/PolicySummary";

// THIS IS A POLICY DECLARATION, NOT THE POLICY WORDING. A declarations page lists the terms of the contract: who is insured, the
// number, the limit, the premium and the period. Every value here is the API's (GET /orgs/:id/policies). It carries no clauses, no
// conditions and no exclusions on purpose: the full policy wording arrives once there is a carrier, and nothing contractual is
// written here in the meantime.

/** The brand tokens the PDF draws with, read from the page's CSS variables (globals.css) when the file is made. */
export type DeclarationPalette = { marino: string; bruma: string; oroOscuro: string };

/** The two families of the site (Space Grotesk, Mulish), registered under these names by the generator. */
export const DECLARATION_FONTS = { heading: "Space Grotesk", body: "Mulish" } as const;

/** The rows of the declaration, in order: only what the API holds for this policy. */
export function declarationRows(policy: PolicyView): Array<[string, string]> {
  return [
    ["Named insured", policy.insured.name],
    ["Coverage", "AI Professional Malpractice"],
    ["Limit of liability", `${limitLabel(policy.limitAmount)} per claim`],
    ["Annual premium", usd(policy.annualPremium)],
    ["Payment plan", planText(policy)],
    ["Policy period", policy.effectiveFrom && policy.effectiveTo ? `From ${day(policy.effectiveFrom)} to ${day(policy.effectiveTo)}` : "—"],
  ];
}

export default function PolicyDeclaration({ policy, palette }: { policy: PolicyView; palette: DeclarationPalette }) {
  const styles = StyleSheet.create({
    page: { padding: 56, fontFamily: DECLARATION_FONTS.body, fontSize: 10.5, color: palette.marino },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    eyebrow: { fontSize: 8.5, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: palette.oroOscuro },
    title: { marginTop: 40, fontFamily: DECLARATION_FONTS.heading, fontWeight: 600, fontSize: 24 },
    numberBox: { marginTop: 24, padding: 16, borderRadius: 12, backgroundColor: palette.bruma },
    label: { fontSize: 8.5, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.65 },
    number: { marginTop: 4, fontFamily: DECLARATION_FONTS.heading, fontWeight: 600, fontSize: 18 },
    table: { marginTop: 28, borderTopWidth: 1, borderTopColor: palette.marino, borderTopStyle: "solid" },
    row: { flexDirection: "row", paddingVertical: 11, borderBottomWidth: 0.5, borderBottomColor: palette.marino,
      borderBottomStyle: "solid" },
    term: { width: "38%", opacity: 0.7 },
    value: { width: "62%", fontWeight: 700 },
  });
  return (
    <Document title={`Policy declaration ${policy.policyNumber ?? ""}`.trim()} author="ARCA" creator="ARCA" producer="ARCA">
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <Svg viewBox={WORDMARK_VIEWBOX} style={{ width: 96, height: 30.5 }}>
            {WORDMARK_FILLS.map(d => (
              <Path key={d} d={d} fill={palette.marino} />
            ))}
            {WORDMARK_STROKES.map(({ d, width }) => (
              <Path key={d} d={d} fill="none" stroke={palette.marino} strokeWidth={width}
                strokeLinecap={WORDMARK_LINECAP} strokeLinejoin={WORDMARK_LINEJOIN} />
            ))}
          </Svg>
          <Text style={styles.eyebrow}>Policy declaration</Text>
        </View>
        <Text style={styles.title}>AI Professional Malpractice</Text>
        <View style={styles.numberBox}>
          <Text style={styles.label}>Policy number</Text>
          <Text style={styles.number}>{policy.policyNumber}</Text>
        </View>
        <View style={styles.table}>
          {declarationRows(policy).map(([term, value]) => (
            <View key={term} style={styles.row} wrap={false}>
              <Text style={styles.term}>{term}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}
