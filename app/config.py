from __future__ import annotations

from decimal import Decimal
from typing import Literal, Optional

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.contacts import OptionalEmail


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # APP_ENV определяет «строгий режим» проверок безопасности.
    # production → запрещаем выкатывать кабинет с дефолтными значениями
    # (cookie без secure, дефолтный VAPID_SUBJECT, открытый webhook без secret и т.п.).
    # staging → те же проверки, но менее строгие (предупреждения через лог).
    # development (default) → без проверок, всё разрешено локально.
    app_env: Literal["development", "staging", "production"] = "development"

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/legal_address"

    # SQLAlchemy / asyncpg connection pool.
    # pool_size: persistent connections kept open.
    # max_overflow: extra short-lived connections allowed under burst (released after use).
    # pool_timeout: seconds to wait for a free connection before raising TimeoutError.
    # pool_recycle: drop & reopen connections older than N seconds (avoids stale server-side conns).
    # pool_pre_ping: lightweight SELECT 1 before checkout — detects dropped connections.
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_timeout: int = 30
    db_pool_recycle: int = 1800
    db_pool_pre_ping: bool = True
    db_echo: bool = False

    dadata_token: str = ""
    dadata_secret: str = ""
    dadata_circuit_failure_threshold: int = 3
    dadata_circuit_recovery_seconds: float = 30.0

    registration_sms_enabled: bool = False
    registration_sms_daily_limit: int = Field(default=100, gt=0)
    sms_ru_api_id: str = ""
    sms_ru_sender: str = ""

    # SMTP для исходящих писем (уведомления о модерации, чат и т.п.).
    # Пустой SMTP_HOST → письма пишутся в лог (стаб), реально не отправляются.
    # smtp_use_ssl=true → неявный SSL (порт 465); иначе STARTTLS (порт 587).
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    # Адрес отправителя, напр. "Uradres <noreply@uradres.net>".
    # Пустой → берётся smtp_username.
    smtp_from: str = ""
    smtp_use_tls: bool = True       # STARTTLS (порт 587)
    smtp_use_ssl: bool = False      # неявный SSL (порт 465)
    smtp_timeout: float = 15.0
    admin_notification_backup_email: OptionalEmail = None

    # HMAC-SHA256 secret shared with the payment provider for inbound webhook verification.
    # Empty disables the endpoint (returns 503 — not configured).
    payment_webhook_secret: str = ""

    s3_endpoint: str = ""
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_bucket: str = "legal-address"
    s3_region: str = "ru-central1"
    storage_backend: str = "local"

    session_cookie_name: str = "legal_address_session"
    refresh_cookie_name: str = "legal_address_refresh"
    refresh_cookie_path: str = "/auth/refresh"
    # access token lifetime
    web_session_ttl_hours: int = 24
    mobile_session_ttl_hours: int = 24 * 7
    # refresh token lifetime
    web_refresh_ttl_hours: int = 24 * 30
    mobile_refresh_ttl_hours: int = 24 * 90

    session_cookie_secure: bool = False
    session_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    session_cookie_domain: Optional[str] = None

    invitation_ttl_hours: int = 24 * 7

    #: Внешний адрес сайта — из него строятся ссылки в письмах. Без него
    #: ссылка подтверждения указывала бы на localhost.
    public_base_url: str = "https://uradres.net"

    egrn_extract_validity_days: int = 30
    initial_application_validity_days: int = 30

    # CDEK Pay (SBP for individuals). Empty CDEK_LOGIN / CDEK_SECRET_KEY ⇒
    # the integration is disabled; calls to it return 503.
    cdek_login: str = ""
    cdek_secret_key: str = ""
    cdek_base_url: str = "https://secure.cdekfin.ru"
    cdek_currency: Literal["TST", "RUR"] = "TST"
    cdek_qr_life_time_minutes: int = 10
    cdek_return_success_url: str = ""
    cdek_return_fail_url: str = ""
    cdek_request_timeout_seconds: float = 15.0
    cdek_circuit_failure_threshold: int = 3
    cdek_circuit_recovery_seconds: float = 30.0

    # Кто принимает оплату физлиц в POST /payments/initiate. CDEK Pay так и не
    # включался; боевой провайдер — Т-Банк (PAYMENT_PROVIDER=tbank).
    payment_provider: Literal["cdek_pay", "tbank"] = "cdek_pay"

    # Интернет-эквайринг Т-Банка. Пустые ключ/пароль ⇒ интеграция выключена
    # (initiate и приём уведомлений отвечают 503). Разбор API и грабли —
    # docs/tbank-acquiring.md. API живёт на tinkoff.ru и для боевого, и для
    # DEMO-терминала; rest-api-test требует белого списка IP и нам не нужен.
    tbank_terminal_key: str = ""
    tbank_password: str = ""
    tbank_base_url: str = "https://securepay.tinkoff.ru/v2"
    # Пусто → {public_base_url}/api/v1/webhooks/tbank/notification. Тот же адрес
    # обязан стоять в настройках терминала в ЛК: уведомления о фискализации
    # банк шлёт только туда, игнорируя переданный в Init.
    tbank_notification_url: str = ""
    # Куда банк вернёт покупателя после оплаты. Пусто → страница сайта
    # /payment/{success|fail}?application=<id> (ведёт в карточку заявки).
    tbank_success_url: str = ""
    tbank_fail_url: str = ""
    # Срок жизни ссылки на оплату (RedirectDueDate). Документация: от 1 минуты до 90 дней.
    tbank_link_ttl_minutes: int = 24 * 60
    # 10 с, а не 15: в отмене и возврате запрос идёт под блокировкой строки платежа.
    tbank_request_timeout_seconds: float = 10.0
    tbank_circuit_failure_threshold: int = 3
    tbank_circuit_recovery_seconds: float = 30.0
    # DEMO-терминал на проде: платить им могут только эти адреса (через запятую)
    # и админы. Иначе настоящий клиент «оплатил» бы заявку ненастоящими деньгами.
    tbank_test_payer_emails: str = ""

    # Чеки 54-ФЗ через облачную кассу, привязанную к терминалу в ЛК Т-Бизнеса
    # (выбрана OFD Ferma). Два чека: «предоплата 100%» при оплате (Receipt в
    # Init) и «полный расчёт» при выдаче документов (/cashbox/SendClosingReceipt).
    # Включать ТОЛЬКО вместе с подключением кассы в ЛК: при подключённой кассе
    # Receipt в Init обязателен, без кассы чек некому пробить. Разбор — §7 и §10
    # docs/tbank-acquiring.md.
    tbank_receipts_enabled: bool = False
    tbank_cashbox_url: str = "https://securepay.tinkoff.ru/cashbox"
    # Тег 1055. ООО на общей системе налогообложения.
    tbank_receipt_taxation: Literal[
        "osn", "usn_income", "usn_income_outcome", "esn", "patent"
    ] = "osn"
    # Ставка НДС полного расчёта. В чеке предоплаты — расчётная (22/122 и т.п.),
    # она выводится из этой автоматически (письмо ФНС № АБ-4-20/11248@).
    tbank_receipt_vat: Literal["none", "vat0", "vat5", "vat7", "vat10", "vat22"] = "vat22"
    # Тег 2108 (обязателен в ФФД 1.2). «шт» — по описанию спецификации для
    # предметов расчёта, реализуемых единицами; вопрос к бухгалтеру — §10 дока.
    tbank_receipt_measurement_unit: str = "шт"
    # Тег 1030, до 128 символов. Формулировка — предмет договора из оферты.
    tbank_receipt_item_name: str = "Услуги по подбору юридического адреса и подготовке документов"
    # Агентская схема (решение владельца 18.10.2026): ООО принимает деньги за
    # собственника и удерживает комиссию из его доли. Позиция чека — услуга
    # собственника: признак агента (тег 1222), данные поставщика (тег 1224:
    # ИНН, наименование, телефон собственника) и НДС собственника. Пусто —
    # прежняя схема: вся сумма — собственная услуга ООО (tbank_receipt_item_name).
    # Только признаки, которым не нужны телефоны платёжного агента и оператора:
    # attorney — поверенный, commission_agent — комиссионер, another — иной
    # агент (агентский договор). Какой из них — по договору с собственниками,
    # подтверждает бухгалтер.
    tbank_receipt_agent_sign: Literal["", "attorney", "commission_agent", "another"] = "another"
    # Тег 1030 агентской позиции — услуга собственника, до 128 символов.
    tbank_receipt_agent_item_name: str = "Предоставление юридического адреса"
    # Версия ФФД в Receipt. В OpenAPI v1.32 поля нет (версию берут из ЛК), но
    # прежняя документация требовала FfdVersion=1.2 для касс на ФФД 1.2 и
    # считала умолчанием 1.05. «1.2» корректно в обоих прочтениях, если касса
    # и ЛК на 1.2 (так и настраиваем). Пусто — не передавать.
    tbank_receipt_ffd_version: str = "1.2"
    # Сколько раз фоновая сверка повторяет закрывающий чек после явного отказа
    # банка, прежде чем оставить это админу.
    tbank_closing_receipt_max_attempts: int = 5

    # --- Выплаты собственникам (app/services/owner_payouts.py) ---
    # Комиссия площадки, % — для собственников, у которых свой процент не задан.
    # 19% — решение владельца 12.10.2026; у отдельного собственника можно задать
    # свой (PATCH /providers/{id}/payout-settings).
    owner_commission_default_percent: Optional[Decimal] = Field(
        default=Decimal("19"), ge=0, lt=100, decimal_places=2
    )

    # Web Push (VAPID). Если ключи пустые — push выключен (subscribe возвращает
    # 503, существующие подписки игнорируются при попытке отправки).
    # Сгенерировать новые: см. scripts/gen_vapid_keys.py.
    vapid_public_key: str = ""
    vapid_private_pem: str = ""
    vapid_subject: str = "mailto:noreply@uradres.example"

    @model_validator(mode="after")
    def _validate_cookie_security(self) -> "Settings":
        if self.session_cookie_samesite == "none" and not self.session_cookie_secure:
            raise ValueError(
                "SESSION_COOKIE_SAMESITE=none requires SESSION_COOKIE_SECURE=true"
            )
        return self

    @model_validator(mode="after")
    def _enforce_production_hardening(self) -> "Settings":
        """В app_env=production не даём стартовать с небезопасными дефолтами.

        Список проверок и причина каждой — в docs/security-checklist.md.
        Чтобы временно ослабить — выставляй APP_ENV=staging (warning) или
        APP_ENV=development (без проверок).
        """
        if self.app_env != "production":
            return self

        problems: list[str] = []

        # 1) Куки сессии: production = только secure + lax/strict (никаких 'none').
        if not self.session_cookie_secure:
            problems.append("SESSION_COOKIE_SECURE=true обязателен в production")
        if self.session_cookie_samesite == "none" and not self.session_cookie_secure:
            problems.append("SESSION_COOKIE_SAMESITE=none без SECURE=true запрещён")

        # 2) Webhook от платёжки — без секрета любой может слать события.
        if not self.payment_webhook_secret:
            problems.append("PAYMENT_WEBHOOK_SECRET пустой — webhook не подписан")

        # 3) DaData креды — без них регистрация контрагента не отработает,
        #    но в production это явный показатель забытого .env.
        if not (self.dadata_token and self.dadata_secret):
            problems.append("DADATA_TOKEN / DADATA_SECRET пустые в production")

        # 4) Storage backend: local небезопасно расшариваем за NGINX'ом — обычно
        #    нужен S3 в проде.
        if self.storage_backend == "local":
            problems.append(
                "STORAGE_BACKEND=local в production: лучше s3 (см. checklist)"
            )

        # 5) VAPID-subject должен указывать на реальный почтовый ящик.
        if self.vapid_subject.endswith("@uradres.example"):
            problems.append("VAPID_SUBJECT остался дефолтным mailto: example")

        # 6) Сессия БД не должна писать SQL в stdout.
        if self.db_echo:
            problems.append("DB_ECHO=true в production — утечёт SQL в логи")

        if problems:
            raise ValueError(
                "Production hardening failed:\n  - " + "\n  - ".join(problems)
            )
        return self


settings = Settings()
