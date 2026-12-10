"""Validate and render synthetic report exports; never reads live clinic data."""
from pathlib import Path
from pypdf import PdfReader
import json
import re
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
renderer = Path(sys.argv[1]) if len(sys.argv) > 1 else shutil.which("pdftoppm")
if not renderer or not Path(renderer).is_file():
    raise RuntimeError("Pass the installed pdftoppm executable to inspect the report PDFs.")
output = root / "tmp/pdfs/clinic-reports"
output.mkdir(parents=True, exist_ok=True)
results = []
for kind in ("daily", "weekly", "monthly"):
    source = root / "out/clinic-reports-qa" / f"{kind}-report.pdf"
    reader = PdfReader(source)
    assert 2 <= len(reader.pages) <= 5, (kind, len(reader.pages))
    text = re.sub(r"\s+", " ", " ".join(page.extract_text() for page in reader.pages))
    for heading in ("Patient Records", "Medical Forms", "SMAPE", "MAPE", "Medicine Inventory", "Supply Inventory", "Daily Activity", "Medicine movements", "Supply movements"):
        assert heading in text, (kind, heading)
    assert not re.search(r"Appointment|Queue|SMPE|NEVER-EXPORT|patientName|medicalHistory", text), kind
    assert len(re.findall(r"\bTotal\b", text)) == 1, (kind, "Period totals must appear only once, after the last date.")
    for index, page in enumerate(reader.pages, 1):
        assert abs(float(page.mediabox.width) - 841.89) < 2
        assert abs(float(page.mediabox.height) - 595.28) < 2
        assert f"Page {index} of {len(reader.pages)}" in page.extract_text()
    subprocess.run([str(renderer), "-scale-to", "1400", "-png", str(source), str(output / kind)], check=True, capture_output=True)
    results.append({"period": kind, "pages": len(reader.pages), "aggregateOnly": True, "landscapeA4": True, "rendered": True})
(output / "verification.json").write_text(json.dumps(results, indent=2), encoding="utf8")
print(json.dumps(results, indent=2))
