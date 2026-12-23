"""Интеграция с PostgreSQL. SMS_TEST_DATABASE_URL указывает на отдельную БД с миграциями."""
import asyncio
import os
from datetime import timedelta
from unittest.mock import patch
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import delete, update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.auth import utcnow
from app.config import settings
from app.models.registration_sms import RegistrationSms
from app.services import registration_sms as sms


@pytest.mark.asyncio
async def test_missing_sms_blocks_registration():
    with pytest.raises(HTTPException) as error:
        await sms.consume(None, None, None, None)
    assert error.value.status_code == 422


@pytest.mark.skipif(not os.getenv("SMS_TEST_DATABASE_URL"), reason="Требуется тестовый PostgreSQL")
@pytest.mark.asyncio
async def test_registration_sms_lifecycle(monkeypatch):
    engine = create_async_engine(os.environ["SMS_TEST_DATABASE_URL"])
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(settings, "registration_sms_enabled", True)
    monkeypatch.setattr(settings, "sms_ru_api_id", "test-only")
    codes = []
    accepted = True

    def provider(request):
        fields = parse_qs(request.content.decode())
        number = fields["to"][0]
        codes.append(fields["msg"][0].split()[-1])
        return httpx.Response(200, json={"status": "OK", "sms": {
            number: {"status": "OK" if accepted else "ERROR"}
        }})

    client = httpx.AsyncClient
    transport = httpx.MockTransport(provider)
    phone = "+79990000001"

    async def redeem(challenge, code):
        async with sessions() as db:
            await sms.consume(db, challenge, phone, code)
            await db.commit()

    try:
        with patch.object(sms.httpx, "AsyncClient", lambda **kw: client(transport=transport, **kw)):
            async with sessions() as db:
                challenge = await sms.issue(db, phone, "test")
                with pytest.raises(HTTPException) as limited:
                    await sms.issue(db, phone, "test")
                assert limited.value.status_code == 429
                await db.rollback()
            results = await asyncio.gather(
                redeem(challenge, codes[0]), redeem(challenge, codes[0]), return_exceptions=True
            )
            assert results.count(None) == 1
            assert sum(isinstance(result, HTTPException) for result in results) == 1
            async with sessions() as db:
                row = await db.get(RegistrationSms, challenge)
                assert row.digest is None
                row.created_at -= timedelta(minutes=2)
                await db.commit()
                second = await sms.issue(db, phone, "test")
            for _ in range(5):
                with pytest.raises(HTTPException, match="Неверный код"):
                    await redeem(second, "000000" if codes[-1] != "000000" else "111111")
            with pytest.raises(HTTPException, match="Запросите новый"):
                await redeem(second, codes[-1])
            async with sessions() as db:
                row = await db.get(RegistrationSms, second)
                row.created_at = utcnow() - timedelta(minutes=6)
                row.failures = 0
                await db.commit()
            with pytest.raises(HTTPException, match="Запросите новый"):
                await redeem(second, codes[-1])
            async with sessions() as db:
                third = await sms.issue(db, phone, "test")
                third_code = codes[-1]
                await db.execute(update(RegistrationSms).where(RegistrationSms.id == third)
                                 .values(created_at=utcnow() - timedelta(minutes=2)))
                await db.commit()
            async with sessions() as db:
                fourth = await sms.issue(db, phone, "test")
                fourth_code = codes[-1]
                await db.execute(update(RegistrationSms).where(RegistrationSms.id == fourth)
                                 .values(created_at=utcnow() - timedelta(seconds=70)))
                await db.commit()
            with pytest.raises(HTTPException, match="Запросите новый"):
                await redeem(third, third_code)
            accepted = False
            async with sessions() as db:
                with pytest.raises(HTTPException) as refused:
                    await sms.issue(db, phone, "test")
                assert refused.value.status_code == 503
                # Отказ провайдера учитывается в лимитах, но старый код жив.
                with pytest.raises(HTTPException) as limited:
                    await sms.issue(db, phone, "test")
                assert limited.value.status_code == 429
                await db.rollback()
            await redeem(fourth, fourth_code)
    finally:
        async with sessions() as db:
            await db.execute(delete(RegistrationSms).where(RegistrationSms.phone == phone, RegistrationSms.ip == "test"))
            await db.commit()
        await engine.dispose()
