"""ORM-модели. Импорт всех моделей здесь нужен Alembic-у для автогенерации."""

from app.models.address import Address
from app.models.address_document import AddressDocument
from app.models.owner_task import OwnerTask
from app.models.owner_payout import OwnerPayout
from app.models.address_chat import (
    AddressChat,
    AddressChatMessage,
    ChatMessageAttachment,
    ChatRead,
)
from app.models.address_photo import AddressPhoto
from app.models.address_review import AddressReview
from app.models.address_service import AddressService
from app.models.application import Application
from app.models.application_event import ApplicationEvent
from app.models.auth_attempt import AuthAttempt
from app.models.base import Base
from app.models.client import Client
from app.models.contract import Contract
from app.models.egrn_extract import EgrnExtract
from app.models.fns_office import FnsOffice
from app.models.incoming_webhook import IncomingWebhook
from app.models.invitation import Invitation
from app.models.payment import Payment
from app.models.payment_attachment import PaymentAttachment
from app.models.payment_document import PaymentDocument
from app.models.provider import Provider
from app.models.provider_connection_request import ProviderConnectionRequest
from app.models.push_subscription import PushSubscription
from app.models.stored_file import StoredFile
from app.models.registration_sms import RegistrationSms
from app.models.user import User
from app.models.user_notification import UserNotification
from app.models.user_session import UserSession
from app.models.webhook_delivery import WebhookDelivery
from app.models.webhook_subscription import WebhookSubscription

__all__ = [
    "Address",
    "AddressChat",
    "AddressDocument",
    "OwnerTask",
    "OwnerPayout",
    "AddressChatMessage",
    "AddressPhoto",
    "AddressReview",
    "AddressService",
    "Application",
    "ApplicationEvent",
    "AuthAttempt",
    "Base",
    "ChatMessageAttachment",
    "ChatRead",
    "Client",
    "Contract",
    "EgrnExtract",
    "FnsOffice",
    "IncomingWebhook",
    "Invitation",
    "Payment",
    "PaymentAttachment",
    "PaymentDocument",
    "Provider",
    "ProviderConnectionRequest",
    "PushSubscription",
    "RegistrationSms",
    "StoredFile",
    "User",
    "UserNotification",
    "UserSession",
    "WebhookDelivery",
    "WebhookSubscription",
]
