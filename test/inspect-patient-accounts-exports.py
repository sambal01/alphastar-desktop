"""Inspect/render synthetic export QA only; never opens live clinic records."""
from pathlib import Path
from zipfile import ZipFile
import re
import xml.etree.ElementTree as ET
import pymupdf

folder = Path(__file__).resolve().parent.parent / "out" / "patient-accounts-export-qa"
doc = pymupdf.open(folder / "synthetic-patient-accounts.pdf")
text = " ".join(" ".join(page.get_text().split()) for page in doc)
assert "Patient Accounts" in text and "Last Mobile Activity" in text
assert "Action" not in text and "NEVER-EXPORT" not in text
assert "Oct 24, 2026" in text and "Not recorded" in text
for index in range(1, 46):
    assert text.count(f"PAT-QA-{index:03}") == 1, ("missing/duplicate account", index)
assert len(re.findall(r"\bPage \d+ of \d+\b", text)) == len(doc)
for index, page in enumerate(doc):
    assert page.rect.width > page.rect.height, "Landscape output"
    assert "Patient ID" in page.get_text(), "Column headers repeat"
    for word in page.get_text("words"):
        x0, y0, x1, y1 = word[:4]
        assert 25 <= x0 <= x1 <= page.rect.width - 25, ("horizontal clipping", index, word)
        assert 20 <= y0 <= y1 <= page.rect.height - 12, ("vertical clipping", index, word)
    page.get_pixmap(dpi=110).save(folder / f"patient-accounts-pdf-page-{index + 1}.png")

ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with ZipFile(folder / "synthetic-patient-accounts.xlsx") as workbook:
    sheet = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
    ET.fromstring(workbook.read("xl/workbook.xml"))
    ET.fromstring(workbook.read("xl/styles.xml"))
    headings = sheet.findall("s:sheetData/s:row[@r='7']/s:c/s:is/s:t", ns)
    assert [item.text for item in headings] == ["Patient ID", "Full Name", "Email", "Contact", "Last Mobile Activity", "Status"]
    assert sheet.find("s:autoFilter", ns).get("ref") == "A7:F52"
    assert sheet.find("s:sheetViews/s:sheetView/s:pane", ns).get("state") == "frozen"
    assert len(sheet.findall("s:sheetData/s:row", ns)) == 52
    assert sheet.find(".//s:c[@r='D8']/s:is/s:t", ns).text == "09000000001"
    assert sheet.find(".//s:c[@r='E8']/s:v", ns) is not None, "Activity is an Excel date"
    assert sheet.find(".//s:c[@r='E9']/s:is/s:t", ns).text == "Not recorded"
    assert not sheet.findall(".//s:f", ns), "No formula injection"
print(f"PASS: {len(doc)} landscape PDF pages, all 45 accounts once, repeated six-column headers, no Action, no clipping; XLSX XML/rows/dates/text/filters verified.")
