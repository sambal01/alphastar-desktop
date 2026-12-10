"""Inspect synthetic combined history exports, never live clinic records."""
from pathlib import Path
from zipfile import ZipFile
import re
import xml.etree.ElementTree as ET
import pymupdf

folder = Path(__file__).resolve().parent.parent / "tmp/pdfs/patient-forms-history-qa"
doc = pymupdf.open(folder / "combined-patient-forms-history.pdf")
text = " ".join(" ".join(page.get_text().split()) for page in doc)
assert "Patient History" in text and "Form Type" in text
assert "Completed review month: 2026-11" in text
for index in range(1, 46):
    kind = "MAPE" if index % 2 == 0 else "SMAPE"
    assert text.count(f"{kind}-QA-{index:03}") == 1, ("missing or duplicate form", index)
assert len(re.findall(r"\bPage \d+ of \d+\b", text)) == len(doc)
for index, page in enumerate(doc):
    assert page.rect.width > page.rect.height
    assert "Form Type" in page.get_text(), "Column headings repeat on every page"
    for word in page.get_text("words"):
        x0, y0, x1, y1 = word[:4]
        assert 25 <= x0 <= x1 <= page.rect.width - 25, ("horizontal clipping", index, word)
        assert 20 <= y0 <= y1 <= page.rect.height - 12, ("vertical clipping", index, word)
    page.get_pixmap(dpi=110).save(folder / f"combined-history-page-{index + 1}.png")
with ZipFile(folder / "combined-patient-forms-history.xlsx") as workbook:
    root = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
    ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    rows = root.findall("s:sheetData/s:row", ns)
    records = [row for row in rows if int(row.attrib["r"]) >= 8]
    assert len(records) == 45
    assert root.find("s:autoFilter", ns).attrib["ref"] == "A7:I52"
    for index, row in enumerate(records, 1):
        values = ["".join(cell.itertext()) for cell in row]
        assert values[3] == ("MAPE" if index % 2 == 0 else "SMAPE")
        assert len(values) == 9
print(f"PASS: All 45 SMAPE/MAPE records in PDF and XLSX; {len(doc)} landscape PDF pages rendered with repeated headers and no clipping.")
