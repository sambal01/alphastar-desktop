"""Verify actual synthetic month/all-month exports; never load live clinic data."""
from pathlib import Path
from zipfile import ZipFile
import json
import re
import xml.etree.ElementTree as ET
import pymupdf

folder = Path(__file__).resolve().parent.parent / "tmp/pdfs/monthly-record-exports-qa"
manifest = json.loads((folder / "manifest.json").read_text())
namespace = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
for sample in manifest:
    stem = sample["kind"] + "-" + sample["scope"]
    patients = sample["kind"] == "patients"
    expected = sorted(sample["ids"])
    known_ids = {record for entry in manifest if entry["kind"] == sample["kind"] for record in entry["ids"]}
    with ZipFile(folder / (stem + ".xlsx")) as archive:
        root = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
        rows = [row for row in root.findall("s:sheetData/s:row", namespace) if int(row.attrib["r"]) >= 8]
        id_column = "A" if patients else "C"
        ids = ["".join(next(cell for cell in row if cell.attrib["r"].startswith(id_column)).itertext()) for row in rows]
        assert sorted(ids) == expected, (stem, "XLSX exact rows", ids, expected)
        assert all(len(list(row)) == (6 if patients else 9) for row in rows)
        assert root.find("s:autoFilter", namespace).attrib["ref"] == f"A7:{'F' if patients else 'I'}{7 + len(expected)}"
        assert not root.findall(".//s:f", namespace), "Directory exports must contain no formulas"
        xml_text = " ".join(root.itertext())
        assert "All months" in xml_text if patients and sample["scope"] == "all" else True
        assert "All review months" in xml_text if not patients and sample["scope"] == "all" else True
        if sample["scope"] != "all":
            assert ("November 2026" if sample["scope"] == "2026-11" else "December 2026") in xml_text if patients else sample["scope"] in xml_text
    with pymupdf.open(folder / (stem + ".pdf")) as document:
        text = " ".join(page.get_text() for page in document)
        for record in known_ids:
            # PDFs may wrap long IDs; MAPE is also a substring of SMAPE, not a second record.
            pattern = r"(?<![A-Za-z0-9-])" + r"\s*".join(re.escape(char) for char in record) + r"(?![A-Za-z0-9-])"
            assert len(re.findall(pattern, text)) == (1 if record in expected else 0), (stem, "PDF scope mismatch", record)
        assert "Never Export Pending" not in text and "PAT-PENDING-ONLY" not in text
        if sample["scope"] == "all":
            assert ("All months" if patients else "All review months") in text
        else:
            assert ("November 2026" if sample["scope"] == "2026-11" else "December 2026") in text if patients else sample["scope"] in text
        for index, page in enumerate(document):
            assert page.rect.width > page.rect.height
            for word in page.get_text("words"):
                x0, y0, x1, y1 = word[:4]
                assert 25 <= x0 <= x1 <= page.rect.width - 25, (stem, "horizontal clipping", word)
                assert 20 <= y0 <= y1 <= page.rect.height - 12, (stem, "vertical clipping", word)
            page.get_pixmap(dpi=110).save(folder / f"{stem}-page-{index + 1}.png")
print("PASS: Six PDF/XLSX pairs contain exact selected-month/all-month IDs, accurate scope labels, no pending-only accounts, no formulas or clipped PDF text.")
