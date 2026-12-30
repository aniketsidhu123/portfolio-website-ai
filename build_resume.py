"""Generate the checked-in public résumé from profile.json. Requires ReportLab."""
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parent
data = json.loads((ROOT / "profile.json").read_text(encoding="utf-8"))
width, height = A4
margin = 39
span = width - 2 * margin
pdf = Canvas(str(ROOT / "assets/Aniket-Sidhu-Resume.pdf"), pagesize=A4, invariant=True)
pdf.setTitle("Aniket Sidhu | Software Engineering & AI/ML")
pdf.setAuthor(data["name"])
pdf.setSubject("Experience, projects, education and qualifications")
ink = HexColor("#171919")
accent = HexColor("#136255")
muted = HexColor("#435450")
y = 0


def text(x, top, content, size=10, bold=False, color=ink, align="left", url=None):
    font = "Helvetica-Bold" if bold else "Helvetica"
    pdf.setFont(font, size)
    pdf.setFillColor(color)
    length = pdf.stringWidth(content, font, size)
    left = x if align == "left" else x - length
    pdf.drawString(left, top, content)
    if url:
        pdf.linkURL(url, (left, top - 3, left + length, top + size), relative=0, thickness=0)


def rule(top):
    pdf.setStrokeColor(HexColor("#AABBB4"))
    pdf.setLineWidth(.6)
    pdf.line(margin, top, width - margin, top)


def page(n, title):
    global y
    text(margin, height-40, "ANIKET SIDHU", 10, True)
    text(width-margin, height-40, title.upper(), 9, True, accent, "right")
    rule(height-49)
    rule(46)
    text(margin, 30, data["email"], 9, False, muted, url="mailto:"+data["email"])
    text(width-margin, 30, f"0{n}  /  03", 9, True, ink, "right")
    y = height - 60


def section(label):
    global y
    y -= 20
    text(margin, y, label.upper(), 12, True, accent)
    y -= 9


def paragraph(content, bold="", size=10.7, leading=14.6, gap=6.4):
    global y
    prefix = "<b>" + escape(bold) + "</b> &nbsp;·&nbsp; " if bold else ""
    style = ParagraphStyle("body", fontName="Helvetica", fontSize=size, leading=leading, textColor=ink)
    p = Paragraph(prefix + escape(content), style)
    _, h = p.wrap(span, height)
    y -= h
    p.drawOn(pdf, margin, y)
    y -= gap


def finish():
    print("Last text position:", round(y))
    if y < 49:
        raise ValueError("Content would overlap the footer.")
    pdf.showPage()


page(1, "Software engineering & AI/ML")
text(margin, y-35, data["name"], 36, True)
text(margin, y-55, data["city"], 10.5)
text(margin+90, y-55, data["email"], 10.5, False, accent, url="mailto:"+data["email"])
text(width-margin-82, y-55, "GitHub", 10.5, True, accent, "right", data["github"])
text(width-margin, y-55, "LinkedIn", 10.5, True, accent, "right", data["linkedin"])
y -= 72
paragraph(data["summary"], size=11, leading=14.3)
for key in ("experience", "education"):
    section(key)
    for name, date, *body in data[key]:
        y -= 11
        text(margin, y, name, 11.5, True)
        text(width-margin, y, date, 9.4, False, muted, "right")
        y -= 6
        for sentence in body:
            paragraph(sentence)
        y -= 3
section("Technical skills")
for group, skills in data["skills"]:
    paragraph(skills, group)
finish()

page(2, "Projects")
for p in data["projects"][:-1]:
    y -= 16
    text(margin, y, p["title"], 15, True)
    text(width-margin, y, "GitHub repository", 9.5, True, accent, "right", p["url"])
    y -= 15
    text(margin, y, "  /  ".join(p["tags"]), 9.5, True, muted)
    y -= 6
    paragraph(p["description"] + " " + p["detail"], size=10, leading=12.8, gap=10)
code = data["projects"][-1]
y -= 12
text(margin, y, "CodeAlpha repositories", 11, True)
text(width-margin-106, y, "MedPredict AI", 10, True, accent, "right", code["url"])
text(width-margin, y, "Credit scoring", 10, True, accent, "right", code["credit"])
finish()

page(3, "Additional work & credentials")
for key, title in (("additional", "Additional projects"), ("achievements", "Achievements"),
                   ("participation", "Participation"), ("certifications", "Certifications and job simulations")):
    section(title)
    for name, info, *_ in data[key]:
        paragraph(info, name, size=10.2, leading=13.5, gap=7)
finish()
pdf.save()
