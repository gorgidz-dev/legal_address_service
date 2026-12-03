"""PDF-счёт собственника с банковскими реквизитами в QR."""
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def build_invoice(provider, client, application, address, payment, issued_on):
    fields = {
        "Name": provider.full_name, "PersonalAcc": provider.settlement_account,
        "BankName": provider.bank_name, "BIC": provider.bik,
        "CorrespAcc": provider.corr_account, "PayeeINN": provider.inn,
    }
    if not all(fields.values()) or not provider.receipt_vat:
        raise ValueError("Для счёта заполните наименование, ИНН, банк, БИК, счета и ставку НДС собственника.")
    if provider.kpp:
        fields["KPP"] = provider.kpp
    if any("|" in value or not value.isprintable() for value in fields.values()):
        raise ValueError("Проверьте реквизиты: в них есть недопустимый символ.")
    amount = Decimal(payment.amount_kopeks) / 100
    number = payment.id.hex[:16].upper()
    vat = "Без НДС"
    if provider.receipt_vat != "none":
        rate = int(provider.receipt_vat.removeprefix("vat"))
        tax = (amount * rate / (100 + rate)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        vat = f"В том числе НДС {rate}% — {tax:.2f} руб."
    purpose = f"Оплата по счёту {number} от {issued_on:%d.%m.%Y}. {vat}"
    fields.update(Sum=str(payment.amount_kopeks), Purpose=purpose)
    payload = "ST00012|" + "|".join(f"{key}={value}" for key, value in fields.items())
    if len(payload.encode()) > 998:
        raise ValueError("Реквизиты слишком длинные для банковского QR-кода.")
    if "Invoice" not in pdfmetrics.getRegisteredFontNames():
        fonts = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                 "/System/Library/Fonts/Supplemental/Arial.ttf", "C:/Windows/Fonts/arial.ttf"]
        pdfmetrics.registerFont(TTFont("Invoice", next(path for path in fonts if Path(path).is_file())))
    text = ParagraphStyle("body", fontName="Invoice", fontSize=11, leading=16, spaceAfter=5)
    title = ParagraphStyle("heading", parent=text, fontSize=18, leading=24, spaceAfter=16)
    rows = [
        f"Получатель: {provider.full_name}", f"ИНН {provider.inn}" + (f"   КПП {provider.kpp}" if provider.kpp else ""),
        f"Банк: {provider.bank_name}", f"БИК {provider.bik}   К/с {provider.corr_account}",
        f"Расчётный счёт: {provider.settlement_account}", f"Заказчик: {client.full_name}, ИНН {client.inn}",
        f"Предоставление юридического адреса на {application.term_months} мес.: {address.full_address}",
    ]
    if application.has_correspondence_service:
        rows.append("Включено обслуживание корреспонденции.")
    rows.extend([f"Итого к оплате: {amount:.2f} руб.", purpose])
    qr = Drawing(175, 175)
    qr.add(QrCodeWidget(payload, barWidth=175, barHeight=175))
    content = [Paragraph(f"Счёт № {number} от {issued_on:%d.%m.%Y}", title)]
    content.extend(Paragraph(escape(row), text) for row in rows)
    content.extend([Spacer(1, 10), qr])
    buffer = BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4, title=f"Счёт {number}").build(content)
    return buffer.getvalue()
