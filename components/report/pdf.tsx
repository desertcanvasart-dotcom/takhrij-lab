import { Document, Page, Text, Font, View, pdf } from "@react-pdf/renderer";
import type { Publication } from "@/lib/report";
const teal = "#1f5f5b",
  ink = "#1d2327",
  muted = "#5f6670";
const type = {
  fontFamily: ["NaskhAR", "NaskhLatin"],
  lineHeight: 1.65,
  direction: "rtl" as const,
  textAlign: "right" as const,
};
const head = {
  ...type,
  fontSize: 20,
  color: teal,
  marginTop: 12,
  marginBottom: 5,
};
const paper = {
  paddingTop: 55,
  paddingBottom: 54,
  paddingHorizontal: 48,
  fontSize: 13,
  color: ink,
};
export function reportPDF(pub: Publication, folder = "/report-fonts") {
  Font.register({ family: "NaskhAR", src: folder + "/arabic.ttf" });
  Font.register({ family: "NaskhLatin", src: folder + "/latin.ttf" });
  Font.registerHyphenationCallback((word) => [word]);
  const running = (
    <>
      <Text
        fixed
        style={{
          ...type,
          position: "absolute",
          top: 16,
          left: 48,
          right: 48,
          fontSize: 11,
          color: teal,
          borderBottom: "1 solid #e7e3da",
        }}
      >
        مختبر التخريج
      </Text>
      <Text
        fixed
        style={{
          position: "absolute",
          bottom: 20,
          left: 48,
          right: 48,
          textAlign: "center",
          direction: "ltr",
          fontFamily: "Helvetica",
          fontSize: 10,
          color: muted,
        }}
        render={({ pageNumber, totalPages }) => pageNumber + " / " + totalPages}
      />
    </>
  );
  return (
    <Document
      title={pub.title}
      author={pub.author || "مختبر التخريج"}
      language="ar"
    >
      <Page size="A4" style={paper}>
        {running}
        <View
          style={{
            borderRight: "4 solid #1f5f5b",
            paddingRight: 14,
            marginTop: 24,
            marginBottom: 28,
          }}
        >
          <Text style={{ ...type, color: teal, fontSize: 14 }}>
            تقرير علمي في تخريج الحديث
          </Text>
          <Text style={{ ...type, fontSize: 25 }}>{pub.title}</Text>
          {pub.author && <Text style={type}>إعداد · {pub.author}</Text>}
        </View>
        <Text style={head}>فهرس الموضوعات</Text>
        {pub.sections.map((s, i) => (
          <Text key={s.id} style={{ ...type, marginBottom: 3 }}>
            {i + 1} · {s.title}
          </Text>
        ))}
        {!!pub.references.length && <Text style={type}>الحواشي والمراجع</Text>}
      </Page>
      <Page size="A4" style={paper}>
        {running}
        {pub.sections.flatMap((s, i) => [
          <Text key={s.id} style={head} minPresenceAhead={55}>
            {i + 1} · {s.title}
          </Text>,
          ...s.blocks.flatMap((b, k) => [
            <Text
              key={s.id + k + "l"}
              style={{ ...type, color: teal, fontSize: 13 }}
              minPresenceAhead={21}
            >
              {b.label}
            </Text>,
            <Text key={s.id + k + "b"} style={{ ...type, marginBottom: 8 }}>
              {b.body}
              {b.citations ? "  " + b.citations : ""}
            </Text>,
          ]),
        ])}
      </Page>
      {!!pub.references.length && (
        <Page size="A4" style={paper}>
          {running}
          <Text style={head}>الحواشي والمراجع</Text>
          {pub.references.map((r, i) => (
            <View
              key={i}
              wrap={r.length > 360}
              style={{ flexDirection: "row-reverse", marginBottom: 6 }}
            >
              <Text
                style={{
                  width: 40,
                  textAlign: "right",
                  fontFamily: "Helvetica",
                  fontSize: 10,
                  color: teal,
                  paddingTop: 4,
                }}
              >
                {"[" + (i + 1) + "]"}
              </Text>
              <Text style={{ ...type, flex: 1, fontSize: 12 }}>{r}</Text>
            </View>
          ))}
        </Page>
      )}
    </Document>
  );
}
export function exportPDF(pub: Publication) {
  return pdf(reportPDF(pub)).toBlob();
}
