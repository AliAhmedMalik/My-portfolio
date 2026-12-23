import csv
import io
from datetime import date, datetime
from typing import Any
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.graphics.widgets.markers import makeMarker
from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .reports import BANDS_NOTE, Report

NAVY, BLUE, GREEN, INK, MUTED, RULE, TINT = (HexColor(c) for c in (
    "#12284c", "#2457d6", "#0c8f63", "#16202e", "#5a6678", "#d8dee8", "#f3f6fa"))
_EXCEL_FORMAT = {"score": "0.00", "money": "#,##0", "percent": '0.0"%"', "date": "dd mmm yyyy"}


def _safe(value: Any) -> Any:
    """Stop spreadsheet programs from running text that starts like a formula."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def _text(value: Any, kind: str) -> str:
    if value is None:
        return "No data"
    if isinstance(value, (date, datetime)):
        return value.strftime("%d %b %Y")
    if isinstance(value, (int, float)):
        return {"money": f"{value:,.0f}", "percent": f"{value:.1f}%", "score": f"{value:.1f}"}.get(kind, f"{value:g}")
    return str(value)


def to_csv(report: Report) -> bytes:
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow([label for _, label, _, _ in report.columns] + ["Record type"])
    for row in report.rows:
        writer.writerow([_safe(row.get(key)) for key, *_ in report.columns] + ["DEMO DATA" if row.get("is_demo") else "Live"])
    return out.getvalue().encode("utf-8-sig")


def to_xlsx(report: Report, meta: list[str]) -> bytes:
    book = Workbook()
    sheet = book.active
    sheet.title = "Report"
    sheet.append([report.title])
    sheet["A1"].font = Font(bold=True, size=15, color="12284C")
    for line in meta:
        sheet.append([line])
    for label, value in report.summary:
        sheet.append([label, _safe(value)])
    for note in report.notes:
        sheet.append([note])
        sheet.cell(sheet.max_row, 1).font = Font(italic=True, color="5A6678")
    sheet.append([])
    header = sheet.max_row + 1
    columns = [*report.columns, ("_type", "Record type", "text", 1.2)]
    for i, (_, label, _, _) in enumerate(columns, 1):
        cell = sheet.cell(header, i, label)
        cell.font, cell.fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="12284C")
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        sheet.column_dimensions[get_column_letter(i)].width = max(13, len(label) * 0.8, 34 if i == 1 else 0)
    for r, row in enumerate(report.rows, header + 1):
        for i, (key, _, kind, _) in enumerate(columns, 1):
            value = ("DEMO DATA" if row.get("is_demo") else "Live") if key == "_type" else row.get(key)
            cell = sheet.cell(r, i, value)
            if isinstance(value, str):
                cell.data_type = "s"  # text stays text, even when it starts with "="
            if kind in _EXCEL_FORMAT:
                cell.number_format = _EXCEL_FORMAT[kind]
    sheet.freeze_panes = sheet.cell(header + 1, 1)
    if report.rows:
        sheet.auto_filter.ref = f"A{header}:{get_column_letter(len(columns))}{header + len(report.rows)}"
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


# ---------------------------------------------------------------- PDF
def _style(name: str, **kw: Any) -> ParagraphStyle:
    return ParagraphStyle(name, **{"fontName": "Helvetica", "fontSize": 9, "leading": 12, "textColor": INK, **kw})


H1 = _style("h1", fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=NAVY)
H2 = _style("h2", fontName="Helvetica-Bold", fontSize=11.5, leading=15, textColor=NAVY, spaceBefore=10, spaceAfter=4)
P, SMALL = _style("p"), _style("small", fontSize=7.8, leading=10, textColor=MUTED)
CELL, CELL_R = _style("cell", fontSize=7.6, leading=9.6), _style("cellr", fontSize=7.6, leading=9.6, alignment=TA_RIGHT)
HEAD = _style("head", fontName="Helvetica-Bold", fontSize=7.4, leading=9.2, textColor=white)
HEAD_R = _style("headr", parent=HEAD, fontName="Helvetica-Bold", fontSize=7.4, leading=9.2, textColor=white, alignment=TA_RIGHT)


def _p(value: Any, style: ParagraphStyle = P) -> Paragraph:
    return Paragraph(escape(str(value)), style)


def _frame(demo: bool):
    def draw(canvas, doc):
        width, height = doc.pagesize
        canvas.saveState()
        canvas.setFillColor(NAVY)
        canvas.rect(0, height - 13 * mm, width, 13 * mm, stroke=0, fill=1)
        canvas.setFillColor(white)
        canvas.setFont("Helvetica-Bold", 10)
        canvas.drawString(15 * mm, height - 8.5 * mm, "Supplier360 Rwanda")
        if demo:
            canvas.drawRightString(width - 15 * mm, height - 8.5 * mm, "DEMO DATA - not real procurement records")
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 7.5)
        canvas.drawString(15 * mm, 8 * mm, "Intelligent Supplier Performance Evaluation System")
        canvas.drawRightString(width - 15 * mm, 8 * mm, f"Page {doc.page}")
        canvas.restoreState()
    return draw


def _document(buffer: io.BytesIO, size, title: str) -> SimpleDocTemplate:
    return SimpleDocTemplate(buffer, pagesize=size, title=title, author="Supplier360 Rwanda", leftMargin=15 * mm,
                             rightMargin=15 * mm, topMargin=20 * mm, bottomMargin=15 * mm)


def _table(columns, rows: list[dict[str, Any]], width: float) -> Table:
    total = sum(c[3] for c in columns)
    right = {"number", "score", "percent", "money"}
    data = [[_p(label, HEAD_R if kind in right else HEAD) for _, label, kind, _ in columns]]
    data += [[_p(_text(r.get(key), kind), CELL_R if kind in right else CELL) for key, _, kind, _ in columns] for r in rows]
    table = Table(data, colWidths=[width * c[3] / total for c in columns], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, RULE), ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, TINT]),
        ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
    return table


def to_pdf(report: Report, meta: list[str]) -> bytes:
    buffer = io.BytesIO()
    doc = _document(buffer, landscape(A4), report.title)
    story: list[Any] = [_p(report.title, H1), *[_p(m, SMALL) for m in meta], Spacer(1, 6)]
    if report.summary:
        story += [_p("   |   ".join(f"{k}: {_text(v, 'number')}" for k, v in report.summary)), Spacer(1, 6)]
    story.append(_table(report.columns, report.rows, doc.width) if report.rows
                 else _p("No records match these filters. Widen the dates or remove a filter."))
    story += [Spacer(1, 8), *[_p(n, SMALL) for n in report.notes]]
    draw = _frame(report.has_demo)
    doc.build(story, onFirstPage=draw, onLaterPages=draw)
    return buffer.getvalue()


def _bars(scores: dict[str, Any], width: float) -> Drawing:
    names = [("overall", "Overall"), ("delivery", "Delivery"), ("quality", "Quality"), ("compliance", "Compliance")]
    d, left = Drawing(width, 82), 70
    span = width - left - 40
    for i, (key, label) in enumerate(names):
        y = 62 - i * 20
        d.add(String(0, y + 2, label, fontName="Helvetica-Bold" if i == 0 else "Helvetica", fontSize=9, fillColor=INK))
        d.add(Rect(left, y, span, 10, fillColor=TINT, strokeColor=None))
        if scores[key] is not None:
            d.add(Rect(left, y, span * scores[key] / 100, 10, fillColor=NAVY if i == 0 else BLUE, strokeColor=None))
        d.add(String(left + span + 6, y + 2, _text(scores[key], "score"), fontName="Helvetica-Bold", fontSize=9, fillColor=INK))
    return d


def _trend(history: list[dict[str, Any]], width: float) -> Drawing:
    d, plot = Drawing(width, 135), LinePlot()
    plot.x, plot.y, plot.width, plot.height = 26, 22, width - 40, 100
    plot.data = [[(i, h["overall"]) for i, h in enumerate(history)]]
    plot.lines[0].strokeColor, plot.lines[0].strokeWidth = BLUE, 2
    plot.lines[0].symbol = makeMarker("FilledCircle", size=5, fillColor=BLUE, strokeColor=white)
    plot.yValueAxis.valueMin, plot.yValueAxis.valueMax, plot.yValueAxis.valueStep = 0, 100, 25
    plot.xValueAxis.valueMin, plot.xValueAxis.valueMax = -0.3, max(len(history) - 0.7, 1)
    plot.xValueAxis.valueSteps = list(range(len(history)))
    plot.xValueAxis.labelTextFormat = lambda v: history[round(v)]["period"].replace("FY", "") if 0 <= round(v) < len(history) else ""
    for axis in (plot.xValueAxis, plot.yValueAxis):
        axis.labels.fontSize, axis.labels.fillColor, axis.strokeColor = 7, MUTED, RULE
    for tick in (25, 50, 75, 100):
        y = plot.y + plot.height * tick / 100
        d.add(Line(plot.x, y, plot.x + plot.width, y, strokeColor=RULE, strokeWidth=0.4))
    d.add(plot)
    for i, h in enumerate(history):
        x = plot.x + plot.width * (i + 0.3) / (plot.xValueAxis.valueMax + 0.3)
        d.add(String(x, plot.y + plot.height * h["overall"] / 100 + 6, f"{h['overall']:.1f}", fontSize=7, fillColor=INK, textAnchor="middle"))
    return d


def scorecard_pdf(supplier: Any, card: dict[str, Any], meta: list[str]) -> bytes:
    buffer = io.BytesIO()
    doc = _document(buffer, A4, f"Supplier scorecard: {supplier.name}")
    risk = card["risk"]
    story: list[Any] = [
        _p(supplier.name, H1), _p(f"{supplier.supplier_no}, {supplier.category}, {supplier.district}, {supplier.province}"),
        *[_p(m, SMALL) for m in meta], _p("Performance", H2),
        _p(f"{card['classification'] or 'Not evaluated'}. Based on {card['results']} contract-period results from "
           f"{card['contracts_evaluated']} contracts."), Spacer(1, 6), _bars(card["scores"], doc.width),
        _p(card["summary"])]
    if len(card["trend"]) > 1:
        story.append(KeepTogether([_p("Overall score by period", H2), _trend(card["trend"], doc.width)]))

    def listing(title: str, items: list[str], empty: str) -> None:
        story.append(KeepTogether([_p(title, H2), *([_p(f"- {i}") for i in items] or [_p(empty)])]))

    listing("Strengths in the latest period", [f"{c['name']}: {c['rating']:g} of 5" for c in card["strengths"]], "No criterion rated 4 or above.")
    listing("Weaknesses in the latest period", [f"{c['name']}: {c['rating']:g} of 5" for c in card["weaknesses"]], "No criterion rated 3 or below.")
    story.append(KeepTogether([
        _p("Risk indicator", H2),
        _p(f"{risk['level'].replace('_', ' ').capitalize()}, {risk['score']:g} of 100 points over the last {risk['window_months']} months."),
        Spacer(1, 4), _table([("label", "Factor", "text", 3), ("value", "Recorded value", "number", 1.3), ("unit", "Unit", "text", 2.4),
                              ("points", "Points", "number", .8), ("max_points", "Maximum", "number", .9)], risk["factors"], doc.width)]))
    listing("Corrective actions", [f"{a['title']} (due {a['due_date']}, {'overdue' if a['overdue'] else a['status']})" for a in card["actions"][:8]],
            "No corrective actions recorded.")
    if card["evaluations"]:
        story += [_p("Evaluation history", H2), _table([
            ("contract", "Contract", "text", 2), ("period", "Period", "text", 1.4), ("delivery", "Delivery", "score", 1), ("quality", "Quality", "score", 1),
            ("compliance", "Compliance", "score", 1.2), ("overall", "Overall", "score", 1), ("classification", "Classification", "text", 1.6)],
            card["evaluations"][:40], doc.width)]
    story += [Spacer(1, 8), _p(BANDS_NOTE, SMALL),
              _p("The risk indicator supports human review. It does not decide eligibility, awards or sanctions.", SMALL)]
    draw = _frame(supplier.is_demo)
    doc.build(story, onFirstPage=draw, onLaterPages=draw)
    return buffer.getvalue()
