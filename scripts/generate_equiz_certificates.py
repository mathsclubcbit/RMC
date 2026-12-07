#!/usr/bin/env python3
"""Generate e-quiz certificates from the A4 landscape PDF template.

Input CSV columns:
  participant_name (required), organization (optional), score (optional),
  certificate_id (optional), email (optional)

Overlays the formatted appreciation paragraph (bolding participant name,
organization, event title, club name, and score) and a verification QR code
inside the lower-left bracket box.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import secrets
from collections import Counter
from datetime import date, datetime, timezone
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from pypdf import PdfReader, PdfWriter
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.lib.colors import Color, white
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


RMC_LOGO = Path(__file__).resolve().parents[1] / "public" / "full logo.png"
TEXT_COLOR = Color(0.10, 0.14, 0.21)


def register_font(font_name: str, candidates: list[Path], fallback: str) -> str:
    for path in candidates:
        if path.exists():
            pdfmetrics.registerFont(TTFont(font_name, str(path)))
            return font_name
    return fallback


NAME_FONT = register_font(
    "EquizRegular",
    [Path(r"C:\Windows\Fonts\georgia.ttf"), Path(r"C:\Windows\Fonts\times.ttf")],
    "Times-Roman",
)
NAME_BOLD_FONT = register_font(
    "EquizBold",
    [Path(r"C:\Windows\Fonts\georgiab.ttf"), Path(r"C:\Windows\Fonts\timesbd.ttf")],
    "Times-Bold",
)
registerFontFamily("EquizFamily", normal=NAME_FONT, bold=NAME_BOLD_FONT)


def safe_filename(value: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", value.strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    return cleaned or "Participant"


def make_certificate_id() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    suffix = "".join(secrets.choice(alphabet) for _ in range(4))
    return f"CERT-{date.today():%Y%m%d}-{suffix}"


def format_score(raw_score: str) -> str:
    value = (raw_score or "").strip()
    if not value:
        return ""
    return value if value.endswith("%") else f"{value}%"


def verification_url(cert_id: str, base_url: str) -> str:
    return f"{base_url.rstrip('/')}/verify/{cert_id}"


def build_body_markup(
    participant_name: str,
    organization: str,
    score: str,
    event_name: str,
    event_dates: str,
) -> str:
    parts = [f"This is to certify that <b>{escape(participant_name)}</b>"]
    if organization:
        parts.append(f", of <b>{escape(organization)}</b>")
    parts.append(
        f", has successfully qualified in the <b>{escape(event_name)}</b> competition in Mathematics "
        f"organized by <b>Ramanujan Maths Club</b> of CBIT, Department of Mathematics, Gandipet, "
        f"Hyderabad, held from {escape(event_dates)}"
    )
    if score:
        parts.append(f", with a score of <b>{escape(score)}</b>")
    parts.append(". We appreciate your efforts.")
    return "".join(parts)


def overlay_pdf(
    participant_name: str,
    organization: str,
    score: str,
    cert_id: str,
    base_url: str,
    mediabox: tuple[float, float, float, float],
    event_name: str,
    event_dates: str,
) -> PdfReader:
    x0, y0, x1, y1 = mediabox
    width = x1 - x0
    height = y1 - y0

    stream = BytesIO()
    c = canvas.Canvas(stream, pagesize=(x1, y1))

    markup = build_body_markup(
        participant_name=participant_name,
        organization=organization,
        score=score,
        event_name=event_name,
        event_dates=event_dates,
    )

    body_width = min(660.0, width - 160.0)
    body_x = x0 + (width - body_width) / 2.0
    body_top_y = y0 + height * 0.59

    font_size = 17.5
    leading = 25.5
    para = None
    ph = 0.0
    while font_size >= 13.0:
        style = ParagraphStyle(
            "CertBody",
            fontName=NAME_FONT,
            fontSize=font_size,
            leading=leading,
            alignment=TA_CENTER,
            textColor=TEXT_COLOR,
        )
        para = Paragraph(markup, style)
        _, ph = para.wrap(body_width, 220.0)
        if ph <= 155.0:
            break
        font_size -= 0.5
        leading -= 0.7

    assert para is not None
    para.drawOn(c, body_x, body_top_y - ph)

    # Lower-left QR code inside the corner bracket box
    qr_size = 76.0
    qr_x = x0 + 86.5
    qr_y = y0 + 111.0

    q = qr.QrCodeWidget(verification_url(cert_id, base_url), barLevel="H")
    q.barHeight = qr_size
    q.barWidth = qr_size
    q.barBorder = 1
    drawing = Drawing(qr_size, qr_size)
    drawing.add(q)
    drawing.drawOn(c, qr_x, qr_y)

    if RMC_LOGO.exists():
        logo_size = 11.5
        backing = logo_size + 5.0
        logo_x = qr_x + (qr_size - backing) / 2.0
        logo_y = qr_y + (qr_size - backing) / 2.0
        c.setFillColor(white)
        c.roundRect(logo_x, logo_y, backing, backing, 2.5, stroke=0, fill=1)
        c.drawImage(
            ImageReader(str(RMC_LOGO)),
            logo_x + 2.5,
            logo_y + 2.5,
            width=logo_size,
            height=logo_size,
            preserveAspectRatio=True,
            mask="auto",
        )

    c.save()
    stream.seek(0)
    return PdfReader(stream)


def generate_one(
    template: Path,
    output: Path,
    name: str,
    organization: str,
    score: str,
    cert_id: str,
    base_url: str,
    event_name: str,
    event_dates: str,
) -> None:
    background = PdfReader(str(template))
    if len(background.pages) != 1:
        raise ValueError("The e-quiz template must contain exactly one page")
    page = background.pages[0]
    mb = page.mediabox
    mediabox = (float(mb.left), float(mb.bottom), float(mb.right), float(mb.top))
    overlay = overlay_pdf(
        participant_name=name,
        organization=organization,
        score=score,
        cert_id=cert_id,
        base_url=base_url,
        mediabox=mediabox,
        event_name=event_name,
        event_dates=event_dates,
    )
    page.merge_page(overlay.pages[0])
    writer = PdfWriter()
    writer.add_page(page)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("wb") as handle:
        writer.write(handle)


def read_rows(input_csv: Path) -> list[dict[str, str]]:
    with input_csv.open(newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    if not rows:
        raise ValueError("The participant CSV is empty")
    normalized = [{(k or "").strip().lower(): (v or "").strip() for k, v in row.items()} for row in rows]
    if any(not row.get("participant_name") for row in normalized):
        raise ValueError("Every row must include participant_name")
    return normalized


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Participant CSV")
    parser.add_argument("--template", type=Path, default=Path("public/certificates/templates/equiz-certificate.pdf"))
    parser.add_argument("--output", type=Path, default=Path("output/pdf/equiz"))
    parser.add_argument("--base-url", default=os.getenv("NEXT_PUBLIC_SITE_URL", "https://rmccbit.in"))
    parser.add_argument("--event-name", default="National Level E-Quiz")
    parser.add_argument("--event-dates", default="30th October 2026 to 6th November 2026")
    parser.add_argument("--issued-by", default="Ramanujan Maths Club, CBIT")
    parser.add_argument("--skip-combined", action="store_true", help="Skip generating combined multi-page PDF")
    args = parser.parse_args()

    rows = read_rows(args.input)
    if not args.template.exists():
        raise FileNotFoundError(f"Template not found: {args.template}")

    individual = args.output / "individual"
    combined_writer = PdfWriter() if not args.skip_combined else None
    manifest: list[dict[str, str]] = []
    seen_ids: set[str] = set()
    name_counts = Counter(safe_filename(row["participant_name"]).lower() for row in rows)

    for row in rows:
        name = row["participant_name"]
        organization = row.get("organization", "")
        score = format_score(row.get("score", ""))
        cert_id = row.get("certificate_id") or make_certificate_id()
        if cert_id in seen_ids:
            raise ValueError(f"Duplicate certificate_id: {cert_id}")
        seen_ids.add(cert_id)

        base_name = safe_filename(name)
        if name_counts[base_name.lower()] > 1:
            filename = f"{base_name}_{cert_id}.pdf"
        else:
            filename = f"{base_name}.pdf"

        output_file = individual / filename
        generate_one(
            template=args.template,
            output=output_file,
            name=name,
            organization=organization,
            score=score,
            cert_id=cert_id,
            base_url=args.base_url,
            event_name=args.event_name,
            event_dates=args.event_dates,
        )
        if combined_writer is not None:
            combined_writer.append(str(output_file))

        manifest.append({
            "participant_name": name,
            "organization": organization,
            "score": score,
            "certificate_id": cert_id,
            "email": row.get("email", ""),
            "template_name": "equiz-certificate",
            "event_name": args.event_name,
            "event_dates": args.event_dates,
            "date_issued": datetime.now(timezone.utc).isoformat(),
            "status": "ACTIVE",
            "issued_by": args.issued_by,
            "verification_url": verification_url(cert_id, args.base_url),
            "filename": str(output_file),
        })

    combined_path = ""
    if combined_writer is not None:
        combined_dir = args.output / "combined"
        combined_dir.mkdir(parents=True, exist_ok=True)
        cpath = combined_dir / "RMC_EQuiz_Certificates.pdf"
        with cpath.open("wb") as handle:
            combined_writer.write(handle)
        combined_path = str(cpath)

    args.output.mkdir(parents=True, exist_ok=True)
    with (args.output / "manifest.json").open("w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2)
    print(json.dumps({"count": len(manifest), "output": str(args.output), "combined": combined_path}, indent=2))


if __name__ == "__main__":
    main()
