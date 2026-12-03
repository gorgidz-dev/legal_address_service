"""PDF-счёт собственника с банковскими реквизитами в QR."""
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from num2words import num2words
from reportlab.lib import colors
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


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
    tax = Decimal(0)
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
    body = ParagraphStyle("body", fontName="Invoice", fontSize=9, leading=12)
    heading = ParagraphStyle("heading", parent=body, fontSize=15, leading=20)
    small = ParagraphStyle("small", parent=body, fontSize=8, leading=10)

    def para(value, style=body):
        return Paragraph(escape(str(value)), style)

    def money(value):
        return f"{value:,.2f}".replace(",", " ").replace(".", ",")

    qr = Drawing(106, 106)
    qr.add(QrCodeWidget(payload, barWidth=106, barHeight=106))
    qr.hAlign = "RIGHT"
    bank = Table([
        [para(provider.bank_name), "", "БИК", provider.bik],
        ["Банк получателя", "", "Сч. №", provider.corr_account],
        [para(f"ИНН   {provider.inn}"), para(f"КПП   {provider.kpp or '—'}"), "Сч. №", provider.settlement_account],
        [para(provider.full_name), "", "", ""],
        ["Получатель", "", "", ""],
    ], colWidths=[157, 155, 43, 175], style=TableStyle([
        ("FONT", (0, 0), (-1, -1), "Invoice", 9),
        ("SPAN", (0, 0), (1, 0)), ("SPAN", (0, 1), (1, 1)),
        ("SPAN", (0, 3), (1, 3)), ("SPAN", (0, 4), (1, 4)),
        ("SPAN", (2, 2), (2, 4)), ("SPAN", (3, 2), (3, 4)),
        ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.black),
        ("LINEBEFORE", (2, 0), (2, -1), 0.6, colors.black),
        ("LINEBEFORE", (3, 0), (3, -1), 0.6, colors.black),
        ("LINEBEFORE", (1, 2), (1, 2), 0.6, colors.black),
        ("LINEABOVE", (0, 2), (-1, 2), 0.6, colors.black),
        ("LINEABOVE", (0, 3), (1, 3), 0.6, colors.black),
    ]))
    parties = Table([
        [para("Исполнитель"), para(", ".join(filter(None, [provider.full_name, provider.legal_address])))],
        [para("Заказчик"), para(", ".join(filter(None, [client.full_name, "ИНН " + client.inn, client.legal_address])))],
        [para("Комментарий"), para(purpose)],
    ], colWidths=[85, 445], style=[("VALIGN", (0, 0), (-1, -1), "TOP")])
    service = f"Предоставление юридического адреса на {application.term_months} мес. — {address.full_address}"
    if application.has_correspondence_service:
        service += ". Обслуживание корреспонденции включено."
    goods = Table([
        ["№", "Название услуги", "Кол-во", "Ед. изм.", "НДС", "Цена", "Сумма"],
        ["1", para(service), "1", "услуга", "Без НДС" if provider.receipt_vat == "none" else f"{rate}%",
         money(amount), money(amount)],
    ], colWidths=[20, 196, 40, 47, 60, 80, 87], style=[
        ("FONT", (0, 0), (-1, -1), "Invoice", 9), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ALIGN", (5, 0), (-1, -1), "RIGHT"), ("LINEABOVE", (0, 0), (-1, 0), 0.6, colors.black),
        ("LINEBELOW", (0, 0), (-1, -1), 0.6, colors.black),
    ])
    words = num2words(amount, to="currency", currency="RUB", lang="ru", cents=False).capitalize()
    totals = Table([
        ["", "Итого", money(amount)],
        [para(f"Всего наименований 1 на сумму {money(amount)} руб."), "Сумма НДС", money(tax)],
        [para(words), "Всего к оплате", money(amount)],
    ], colWidths=[330, 100, 100], style=[("FONT", (0, 0), (-1, -1), "Invoice", 9),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT")])
    signatures = Table([[para(label, small) for label in ("Должность", "Подпись", "Расшифровка подписи")]],
                       colWidths=[130, 100, 160], hAlign="LEFT",
                       style=[("LINEABOVE", (0, 0), (-1, 0), 0.4, colors.grey)])
    content = [qr, Spacer(1, 18), bank, Spacer(1, 14),
               para(f"Счёт на оплату № {number} от {issued_on:%d.%m.%Y}", heading),
               Spacer(1, 8), parties, Spacer(1, 20), goods, Spacer(1, 14), totals,
               Spacer(1, 48), signatures]
    buffer = BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4, title=f"Счёт {number}", leftMargin=25,
                      rightMargin=25, topMargin=22, bottomMargin=28).build(content)
    return buffer.getvalue()
