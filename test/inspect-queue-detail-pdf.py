"""Render synthetic queue PDF QA and verify text/bounds, not live clinic files."""
from pathlib import Path
import re
import pymupdf

folder = Path(__file__).resolve().parent.parent / "out" / "queue-patient-workflows-qa"
for name in ("synthetic-queue-details", "synthetic-queue-details-long"):
    doc = pymupdf.open(folder / (name + ".pdf"))
    text = " ".join(" ".join(page.get_text().split()) for page in doc)
    for value in ("Queue Details", "A-013", "Buntis Package", "Cancelled", "Oct 24, 2026", "09:05 AM", "Queue", "Destination", "2nd Floor"):
        assert value in text, (name, value)
    assert "Return to Waiting" not in text and "No actions are available" not in text
    assert "Export PDF" not in text and "Cancel Queue" not in text
    assert len(re.findall(r"\bPage \d+ of \d+\b", text)) == len(doc)
    if name == "synthetic-queue-details":
        assert len(doc) == 1, "A normal queue detail should fit one page"
        assert "Synthetic Patient" in text and "Room 01" in text
    else:
        assert text.count("Synthetic long name") == 15
        assert text.count("Long destination room") == 15
        assert text.count("Next supported service") == 12
    for index, page in enumerate(doc):
        assert page.rect.height > page.rect.width, "Portrait A4"
        for word in page.get_text("words"):
            x0, y0, x1, y1 = word[:4]
            assert x0 >= 25 and x1 <= page.rect.width - 25, (name, index, "horizontal clipping", word)
            assert y0 >= 20 and y1 <= page.rect.height - 12, (name, index, "vertical clipping", word)
        page.get_pixmap(dpi=110).save(folder / f"{name}-page-{index + 1}.png")
    print(f"PASS: {name}: {len(doc)} portrait pages, expected text, no UI actions, long values preserved, no clipping; PNGs rendered.")
