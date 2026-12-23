import csv
import io

import pytest
from openpyxl import load_workbook

from app import exporters
from app.reports import REPORTS, Report


@pytest.mark.parametrize("key", REPORTS)
def test_every_report_in_every_format(demo_world, key):
    a = demo_world["admin"]
    query = "?supplier_id=1" if key == "supplier" else "?"
    data = a.get(f"/reports/{key}{query}")
    assert data["rows"] and all(set(c["key"] for c in data["columns"]) <= set(r) for r in data["rows"])
    pdf = a.get(f"/reports/{key}{query}&format=pdf")
    assert pdf.content.startswith(b"%PDF") and "DEMO-" in pdf.headers["content-disposition"]
    sheet = load_workbook(io.BytesIO(a.get(f"/reports/{key}{query}&format=xlsx").content)).active
    assert sheet.max_row > len(data["rows"])
    rows = list(csv.DictReader(io.StringIO(a.get(f"/reports/{key}{query}&format=csv").content.decode("utf-8-sig"))))
    assert len(rows) == len(data["rows"]) and {r["Record type"] for r in rows} == {"DEMO DATA"}


def test_empty_reports_still_export(demo_world):
    a = demo_world["admin"]
    for key in REPORTS:
        for f in ("pdf", "xlsx", "csv"):
            a.get(f"/reports/{key}?supplier_id=15&date_from=2001-01-01&date_to=2001-02-01&format={f}")
    a.get("/reports/supplier", 422)
    a.get("/reports/unknown", 404)
    assert "report_generated" in a.get("/audit")["actions"]


def test_exports_neutralise_formulas():
    r = Report("Test", [("name", "Name", "text", 1), ("n", "N", "number", 1)], [{"name": "=HYPERLINK(1)", "n": -5}, {"name": "<b>&", "n": 1}])
    assert "'=HYPERLINK(1)" in exporters.to_csv(r).decode("utf-8-sig") and ",-5," in exporters.to_csv(r).decode("utf-8-sig")
    cell = next(c for row in load_workbook(io.BytesIO(exporters.to_xlsx(r, []))).active.iter_rows() for c in row if c.value == "=HYPERLINK(1)")
    assert cell.data_type == "s"
    assert exporters.to_pdf(r, []).startswith(b"%PDF")
