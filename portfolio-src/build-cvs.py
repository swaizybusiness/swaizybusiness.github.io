"""Build the two public, single-column CV PDFs from the bilingual website profile.

Run: node portfolio-src/professional-profile.mjs --cv-json | python portfolio-src/build-cvs.py
"""
import argparse
import json
import sys
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen import canvas
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable, PageBreak

rl_config.invariant = 1
parser = argparse.ArgumentParser()
parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parent.parent / "assets")
parser.add_argument("--font-dir", type=Path, default=Path("/usr/share/fonts/truetype/dejavu"))
args = parser.parse_args()
data = json.load(sys.stdin)
identity = data["identity"]
profiles = data["profiles"]
args.output_dir.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont("PortfolioSans", str(args.font_dir / "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("PortfolioSansBold", str(args.font_dir / "DejaVuSans-Bold.ttf")))
pdfmetrics.registerFontFamily("PortfolioSans", normal="PortfolioSans", bold="PortfolioSansBold")

INK = colors.HexColor("#20271f")
ACCENT = colors.HexColor("#304b3d")
MUTED = colors.HexColor("#56605a")
LINE = colors.HexColor("#aab9a2")
styles = {
    "name": ParagraphStyle("Name", fontName="PortfolioSansBold", fontSize=15.5, leading=18.5, textColor=INK, alignment=TA_CENTER, spaceAfter=4),
    "role": ParagraphStyle("Role", fontName="PortfolioSansBold", fontSize=10.0, leading=12.6, textColor=ACCENT, alignment=TA_CENTER, spaceAfter=3),
    "contact": ParagraphStyle("Contact", fontName="PortfolioSans", fontSize=9, leading=12, alignment=TA_CENTER, textColor=MUTED, spaceAfter=7),
    "section": ParagraphStyle("Section", fontName="PortfolioSansBold", fontSize=10.25, leading=13, textColor=ACCENT, spaceBefore=8, spaceAfter=2, keepWithNext=True),
    "body": ParagraphStyle("Body", fontName="PortfolioSans", fontSize=9.65, leading=12.3, textColor=INK, spaceAfter=4),
    "job": ParagraphStyle("Job", fontName="PortfolioSansBold", fontSize=10.5, leading=13.2, textColor=INK, spaceBefore=5.7, spaceAfter=1.5, keepWithNext=True),
    "meta": ParagraphStyle("Meta", fontName="PortfolioSans", fontSize=9.1, leading=11.7, textColor=MUTED, spaceAfter=3.7, keepWithNext=True),
    "bullet": ParagraphStyle("Bullet", fontName="PortfolioSans", fontSize=9.5, leading=12.1, leftIndent=11, firstLineIndent=0, bulletIndent=0, textColor=INK, spaceAfter=3.1),
    "skills": ParagraphStyle("Skills", fontName="PortfolioSans", fontSize=9.35, leading=11.8, textColor=INK, spaceAfter=3.5),
}
def text(value):
    return escape(str(value).replace("\u2013", "-").replace("\u2014", "-").replace("\u2011", "-"))

def paragraph(value, style="body"):
    return Paragraph(text(value), styles[style])

def named(label, value, bullet=False):
    markup = f"<b>{text(label)}:</b> {text(value)}"
    return Paragraph(markup, styles["bullet" if bullet else "body"], bulletText="\u2022" if bullet else None)

def hyperlink(url, label):
    return f'<link href={quoteattr(url)} color="#304b3d">{text(label)}</link>'

def section(story, title):
    story.extend([paragraph(title.upper(), "section"), HRFlowable(width="100%", thickness=.55, color=LINE, spaceBefore=0, spaceAfter=4)])

def add_job(story, job):
    name = job["role"]
    if job["key"] != "propertindo":
        name += " - " + job["site"]
    story.extend([
        paragraph(name, "job"),
        paragraph(f'{job["company"]} | {job["location"]} | {job["period"]}', "meta"),
    ])
    story.extend(named(title, body, True) for title, body in job["duties"])

def build(lang, filename):
    p = profiles[lang]
    labels = p["labels"]
    story = [
        paragraph(identity["fullName"].upper(), "name"),
        paragraph(f'{identity["title"]} | {identity["specialty"]}', "role"),
        Paragraph(
            " | ".join([
                text(identity["location"]),
                hyperlink("mailto:" + identity["email"], identity["email"]),
                hyperlink(identity["linkedIn"], "LinkedIn"),
                hyperlink(identity["origin"] + ("/en/" if lang == "en" else "/"), "Portfolio" if lang == "en" else "Portofolio"),
            ]), styles["contact"]
        ),
    ]
    section(story, labels["profile"])
    story.append(paragraph(p["summary"]))
    section(story, labels["core"])
    story.append(paragraph("; ".join(p["coreSkills"]), "skills"))
    section(story, labels["technical"])
    story.extend([named(labels["tools"], p["technical"]), named(labels["languages"], p["languages"])])
    section(story, labels["experience"])
    add_job(story, p["jobs"][0])
    # Keep the complete current assignment together; the other roles and initiatives follow.
    story.append(PageBreak())
    section(story, labels["systems"])
    for item in p["initiatives"]:
        body = item["detail"]
        if item["key"] != "payroll":
            body += " " + item["effect"]
        story.append(named(item["title"], body, True))
    section(story, labels["experience"])
    for job in p["jobs"][1:]:
        add_job(story, job)
    section(story, labels["education"])
    edu = p["education"]
    story.extend([
        paragraph(edu["degree"] + " - " + edu["school"], "job"),
        paragraph(f'{edu["period"]} | {edu["location"]} | {edu["gpa"]}', "meta"),
        named(labels["thesis"], edu["thesis"] + ". " + edu["research"]),
    ])
    path = args.output_dir / filename
    doc = SimpleDocTemplate(
        str(path), pagesize=A4, leftMargin=40, rightMargin=40,
        topMargin=35, bottomMargin=43, title=identity["fullName"] + " - CV",
        author=identity["fullName"], subject=identity["title"], pageCompression=1,
    )
    class FooterCanvas(canvas.Canvas):
        def showPage(self):
            self.saveState()
            self.setStrokeColor(LINE)
            self.setLineWidth(0.45)
            self.line(40, 32, A4[0] - 40, 32)
            self.setFont("PortfolioSans", 8)
            self.setFillColor(MUTED)
            self.drawString(40, 20, identity["fullName"])
            self.drawRightString(A4[0]-40, 20, f'{labels["page"]} {self.getPageNumber()}')
            self.restoreState()
            super().showPage()
    doc.build(story, canvasmaker=FooterCanvas)
    print(f"{filename}: {doc.page} page(s)")
    if doc.page != 2:
        raise RuntimeError("CV must fit two A4 pages")

for lang, name in (("id", "Indonesia"), ("en", "English")):
    build(lang, "CV-Pramudya-Duta-" + name + ".pdf")
