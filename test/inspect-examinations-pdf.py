"""Inspect synthetic SMAPE/MAPE outputs; no real patient records."""
from pathlib import Path
import pymupdf

folder = Path(__file__).resolve().parents[2] / "alphastar-mobile" / "tmp" / "pdfs" / "smape-mape"
for platform in ("desktop", "mobile"):
    for kind in ("smape", "mape"):
        name = platform + "-" + kind
        document = pymupdf.open(folder / (name + ".pdf"))
        content = " ".join(" ".join(page.get_text().split()) for page in document)
        for value in ("Synthetic", "Patient", "166", "60", "120/80", "72", "18", "36.5", "Synthetic note for layout verification only.", "Synthetic assessment remarks."):
            assert value in content, (name, "missing value", value)
        own = ("Synthetic Company", "Synthetic Contact") if kind == "mape" else ("Synthetic School", "Synthetic Guardian")
        other = ("Synthetic School", "Synthetic Guardian") if kind == "mape" else ("Synthetic Company", "Synthetic Contact")
        for value in own:
            assert value in content, (name, "missing own field", value)
        for value in other:
            assert value not in content, (name, "wrong form fields", value)
        assert len(document) == 1, (name, "one flexible form only", len(document))
        for extra in ("Confidential", "Record ID:", "Revision:", "Reviewed by:", "Page 1", "See notes", "Notes & Continuation"):
            assert extra not in content, (name, "unexpected export comment", extra)
        for index, page in enumerate(document):
            for word in page.get_text("words"):
                x0, y0, x1, y1 = word[:4]
                assert x0 >= 0 and y0 >= 0 and x1 <= page.rect.width + 0.5 and y1 <= page.rect.height + 0.5, (name, index + 1, "clipping", word)
            page.get_pixmap(dpi=110).save(folder / (name + "-page-" + str(index + 1) + ".png"))
        print(name + ": form-only answers and inline remarks present, correct fields, bounds valid, rendered for review.")
