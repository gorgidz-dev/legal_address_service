"""Подтверждение телефона при создании кабинета через публичную заявку."""
import hmac
import re
import secrets
from datetime import timedelta
from uuid import UUID, uuid4

import httpx
from fastapi import HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import utcnow
from app.config import settings
from app.models.registration_sms import RegistrationSms as Sms


def _digest(challenge: UUID, code: str) -> str:
    return hmac.digest(settings.sms_ru_api_id.encode(), f"{challenge}:{code}".encode(), "sha256").hex()


async def issue(db: AsyncSession, phone: str, ip: str) -> UUID:
    if not settings.registration_sms_enabled or not settings.sms_ru_api_id:
        raise HTTPException(503, "Отправка СМС временно недоступна")
    if not re.fullmatch(r"\+79[0-9]{9}", phone):
        raise HTTPException(422, "Введите российский мобильный номер")
    # Сериализуем резервирование платных отправок, отпускаем блокировку до HTTP.
    await db.execute(select(func.pg_advisory_xact_lock(9040040)))
    now = utcnow()
    await db.execute(delete(Sms).where(Sms.created_at <= now - timedelta(days=1)))
    counts = (await db.execute(select(
        func.count(),
        func.count().filter(Sms.ip == ip, Sms.created_at > now - timedelta(hours=1)),
        func.count().filter(Sms.phone == phone),
        func.count().filter(Sms.phone == phone, Sms.created_at > now - timedelta(minutes=1)),
    ).select_from(Sms))).one()
    daily, hourly_ip, daily_phone, recent = counts
    if recent:
        raise HTTPException(429, "Повторный код можно запросить через минуту")
    if daily >= settings.registration_sms_daily_limit or hourly_ip >= 10 or daily_phone >= 5:
        raise HTTPException(429, "Достигнут лимит СМС. Попробуйте позже")
    await db.execute(update(Sms).where(Sms.phone == phone).values(digest=None))
    challenge = uuid4()
    code = f"{secrets.randbelow(1000000):06d}"
    db.add(Sms(id=challenge, phone=phone, ip=ip, created_at=now, digest=_digest(challenge, code)))
    await db.commit()
    number = phone[1:]
    data = {"api_id": settings.sms_ru_api_id, "to": number, "msg": f"uradres.net: код {code}", "json": "1"}
    if settings.sms_ru_sender:
        data["from"] = settings.sms_ru_sender
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.post("https://sms.ru/sms/send", data=data)
            response.raise_for_status()
            result = response.json()
            accepted = result["status"] == "OK" and result["sms"][number]["status"] == "OK"
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        accepted = False
    if not accepted:
        await db.execute(update(Sms).where(Sms.id == challenge).values(digest=None))
        await db.commit()
        raise HTTPException(503, "Не удалось отправить СМС. Повторите позже")
    return challenge


async def consume(db: AsyncSession, challenge: UUID | None, phone: str | None, code: str | None) -> None:
    if not (challenge and phone and code):
        raise HTTPException(422, "Подтвердите телефон кодом из СМС")
    row = await db.scalar(select(Sms).where(Sms.id == challenge).with_for_update())
    if (not row or not row.digest or row.phone != phone or row.failures >= 5
            or row.created_at <= utcnow() - timedelta(minutes=5)):
        raise HTTPException(422, "Запросите новый код для этого телефона")
    if not hmac.compare_digest(row.digest, _digest(challenge, code)):
        row.failures += 1
        await db.commit()
        raise HTTPException(422, "Неверный код из СМС")
    # Погашение фиксируется в одной транзакции с созданием пользователя.
    row.digest = None
