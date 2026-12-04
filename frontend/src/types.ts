export type ApplicationType = "initial_registration" | "address_change";
export type ApplicationStatus =
  | "draft"
  | "guarantee_issued"
  | "awaiting_contract"
  | "contract_signed"
  | "active"
  | "expired"
  | "terminated"
  | "awaiting_payment"
  | "paid"
  | "admin_review"
  | "needs_client_fix"
  | "assigned_to_owner"
  | "accepted_by_owner"
  | "rejected_by_owner"
  | "documents_preparing"
  | "documents_uploaded"
  | "documents_review"
  | "documents_revision"
  | "ready_for_client"
  | "completed"
  | "cancelled"
  | "dispute"
  | "refund_pending"
  | "refunded";
export type NoticePeriod = "1d" | "7d" | "1m";
export type UserRole = "manager" | "lawyer" | "admin" | "client" | "owner";
export type DocumentFileKind =
  | "client_requisites"
  | "company_details"
  | "ownership_proof"
  | "guarantee_letter"
  | "contract"
  | "act"
  | "owner_consent"
  | "postal_service"
  | "admin_review_file"
  | "ifns_receipt";

export interface CurrentUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  provider_id: string | null;
  /** Подтверждён ли адрес. Пока false — в кабинете висит напоминание. */
  email_verified: boolean;
}

export interface BootstrapState {
  can_bootstrap: boolean;
}

export interface UserSessionInfo {
  id: string;
  created_at: string;
  expires_at: string;
  refresh_expires_at: string | null;
  last_refreshed_at: string | null;
  last_seen_at: string | null;
  session_type: string | null;
  device_name: string | null;
  user_agent: string | null;
  ip_address: string | null;
  is_current: boolean;
}

export interface EmailVerificationResult {
  verified: boolean;
  already_verified: boolean;
  message: string;
}

export interface EmailVerificationRequestResult {
  sent: boolean;
  message: string;
}

export interface Invitation {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  created_by: string | null;
}

/** Учётная запись в админском разделе «Доступ». */
export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  provider_id: string | null;
  created_at: string;
}

export interface InvitationCreateResult {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  expires_at: string;
  accepted_at: string | null;
  invitation_token: string;
  invitation_path: string;
}

export interface DemoSeedCounts {
  users: number;
  providers: number;
  clients: number;
  addresses: number;
  applications: number;
  documents: number;
  events: number;
}

export interface DemoCredential {
  email: string;
  full_name: string;
  role: UserRole;
  password: string;
}

export interface DemoSeedResult {
  created: DemoSeedCounts;
  updated: DemoSeedCounts;
  credentials: DemoCredential[];
}

export interface Provider {
  id: string;
  code: string;
  full_name: string;
  short_name: string;
  inn: string | null;
  kpp: string | null;
  ogrn: string | null;
  legal_address: string | null;
  signatory_name: string | null;
  signatory_position: string | null;
  signatory_initials: string | null;
  phone: string | null;
  bank_name: string | null;
  settlement_account: string | null;
  corr_account: string | null;
  bik: string | null;
  /** Комиссия площадки, % (строка-Decimal); null — общий процент из настроек. */
  commission_percent: string | null;
  /** Ставка НДС собственника в агентском чеке; null — не указана, оплату не примем. */
  receipt_vat: ReceiptVat | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PaymentStatus =
  | "pending"
  | "awaiting_user"
  | "succeeded"
  | "failed"
  | "expired"
  | "cancelled"
  | "refund_requested"
  | "refunded";

export type PaymentProvider = "cdek_pay" | "manual_invoice" | "tbank";
export type PaymentPayerType = "individual" | "juridical";

export interface Payment {
  id: string;
  application_id: string;
  provider: PaymentProvider;
  payer_type: PaymentPayerType;
  status: PaymentStatus;
  amount_kopeks: number;
  currency: string;
  pay_for: string;
  qr_link: string | null;
  qr_image_base64: string | null;
  /** Ссылка на платёжную форму Т-Банка; null, если её видеть нельзя (DEMO-терминал). */
  payment_url: string | null;
  provider_payment_id: string | null;
  provider_status: string | null;
  refunded_kopeks: number;
  /** Закрывающий чек «полный расчёт» (54-ФЗ): null | due | sending | sent | failed | unknown. */
  closing_receipt_status: string | null;
  closing_receipt_at: string | null;
  closing_receipt_error: string | null;
  cdek_access_key: string | null;
  cdek_order_id: number | null;
  cdek_payment_id: number | null;
  expires_at: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AddressPublicationStatus =
  | "draft"
  | "moderation"
  | "published"
  | "rejected"
  | "archived";

export interface Address {
  id: string;
  provider_id: string;
  full_address: string;
  cadastral_number: string;
  ownership_doc: string;
  ownership_doc_short: string;
  ownership_doc_pages: number;
  price_6m: string;
  price_11m: string;
  correspondence_price: string | null;
  fns_number: number | null;
  fns_city: string | null;
  is_available: boolean;
  publication_status: AddressPublicationStatus;
  published_at: string | null;
  moderation_comment: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Application extends RegistrationTrackerFields {
  id: string;
  type: ApplicationType;
  status: ApplicationStatus;
  provider_id: string;
  address_id: string;
  client_id: string | null;
  planned_client_name: string | null;
  company_name: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  term_months: number | null;
  notice_period: NoticePeriod | null;
  has_correspondence_service: boolean;
  contract_city: string | null;
  fns_number: number | null;
  fns_city: string | null;
  expires_at: string | null;
  parent_application_id: string | null;
  available_actions: string[];
  /** Внутренний срок этапа. У ClientApplication этого поля нет намеренно. */
  sla_due_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DadataLookup {
  inn: string;
  kpp: string | null;
  ogrn: string | null;
  full_name: string;
  short_name: string;
  legal_address: string | null;
  signatory_name: string | null;
  signatory_position: string | null;
  egrul_status: string;
  blockers: {
    liquidating_or_liquidated: boolean;
    bankrupt: boolean;
    signatory_disqualified: boolean;
    is_branch: boolean;
  };
}

export interface ActiveClientRegistryItem {
  application_id: string;
  contract_id: string;
  client_id: string;
  company_name: string;
  client_inn: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  provider_name: string;
  address_full: string;
  contract_number: string;
  contract_date: string;
  start_date: string;
  end_date: string;
  renewal_date: string;
  term_months: number;
  days_until_renewal: number;
  price_total: string;
  renewal_status: "overdue" | "due_soon" | "active";
}

export interface PaymentDocument {
  id: string;
  client_id: string;
  file_id: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  payment_date: string | null;
  amount: string | null;
  comment: string | null;
  created_at: string;
  uploaded_by: string | null;
  download_url: string;
}

export type AddressPhotoModerationStatus = "pending" | "approved" | "rejected";

export interface AddressPhoto {
  id: string;
  address_id: string;
  url: string;
  content_type: string;
  width: number;
  height: number;
  is_main: boolean;
  sort_order: number;
}

export interface AddressPhotoAdmin {
  id: string;
  address_id: string;
  url: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  width: number;
  height: number;
  moderation_status: AddressPhotoModerationStatus;
  moderation_comment: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  is_main: boolean;
  sort_order: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export type PublicAddressServiceKind =
  | "guarantee_letter"
  | "lease_agreement"
  | "owner_confirmation"
  | "door_sign"
  | "mail_reception"
  | "fns_visit_photo"
  | "phone_answering"
  | "visitor_reception";

export interface AddressServiceAdmin {
  id: string;
  kind: PublicAddressServiceKind | string;
  price: string;
  is_active: boolean;
}

export interface PublicAddressService {
  id: string;
  kind: PublicAddressServiceKind | string;
  price: string;
  is_active: boolean;
}

export interface PublicAddress {
  registration_sms_required?: boolean;
  id: string;
  provider_id: string;
  provider_name: string;
  full_address: string;
  room_number: string | null;
  description: string | null;
  price_6m: string;
  price_11m: string;
  selected_price: string;
  correspondence_price: string | null;
  fns_number: number | null;
  fns_city: string | null;
  latitude: number | null;
  longitude: number | null;
  is_available: boolean;
  publication_status: string;
  created_at: string;
  updated_at: string;
  photos: AddressPhoto[];
  main_photo_url: string | null;
  services: PublicAddressService[];
  amenities?: AddressAmenity[];
  rating_avg: number | null;
  rating_count: number;
}

/** Характеристики помещения со слов собственника (app/enums.py AddressAmenity). */
export type AddressAmenity =
  | "metro"
  | "parking"
  | "security"
  | "concierge"
  | "elevator";

export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  author_name: string;
  created_at: string;
  owner_reply: string | null;
  owner_reply_at: string | null;
}

export interface MyReview {
  id: string;
  address_id: string;
  rating: number;
  body: string;
  status: string;
  moderation_note: string | null;
  owner_reply: string | null;
  created_at: string;
}

export interface ModerationReview {
  id: string;
  address_id: string;
  address_full: string;
  client_email: string;
  rating: number;
  body: string;
  status: string;
  moderation_note: string | null;
  moderated_at: string | null;
  owner_reply: string | null;
  created_at: string;
}

export interface GeoOffice {
  id: string;
  short_number: number | null;
  name: string;
  count: number;
}

export interface GeoCity {
  city: string;
  count: number;
  offices: GeoOffice[];
}

export interface GeoRegion {
  region: string;
  count: number;
  cities: GeoCity[];
}

export type PaymentAttachmentKind = "invoice" | "payment_order";

export interface PaymentAttachment {
  id: string;
  payment_id: string;
  kind: PaymentAttachmentKind;
  original_filename: string;
  size_bytes: number;
  uploaded_by: string | null;
  created_at: string;
  download_url: string;
}

export interface AddressChat {
  id: string;
  address_id: string;
  address_full: string;
  provider_name: string;
  client_user_id: string;
  client_email: string;
  client_name: string;
  last_message_at: string | null;
  created_at: string;
  /** Чужих сообщений после последнего прочтения этой ветки. */
  unread_count: number;
}

/** Чья реплика: клиент, собственник или площадка. */
export type ChatAuthorSide = "client" | "owner" | "staff";

export interface ChatAttachment {
  id: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  download_url: string;
}

export interface AddressChatMessage {
  id: string;
  chat_id: string;
  author_user_id: string;
  author_side: ChatAuthorSide;
  author_name: string;
  body: string;
  created_at: string;
  attachments: ChatAttachment[];
}

export interface ProviderConnectionRequestCreate {
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string | null;
  city?: string | null;
  address_count?: number | null;
  comment?: string | null;
}

export type OwnerConnectionRequestStatus = "new" | "reviewing" | "invited" | "rejected";

export interface ProviderConnectionRequest {
  id: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  city: string | null;
  address_count: number | null;
  comment: string | null;
  status: OwnerConnectionRequestStatus;
  admin_comment: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  invitation_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProviderConnectionRequestStatusUpdate {
  status: "reviewing" | "rejected";
  admin_comment?: string | null;
}

export interface ProviderConnectionRequestApprove {
  code: string;
  short_name: string;
  full_name: string;
  admin_comment?: string | null;
}

export interface ProviderConnectionRequestApproveResult {
  request: ProviderConnectionRequest;
  provider_id: string;
  invitation_id: string;
  invitation_token: string;
  invitation_path: string;
  invitation_expires_at: string;
}

type ApplicationSms = { sms_code?: string; sms_challenge?: string };

export type PublicClientApplicationCreate = ApplicationSms & (
  | {
      type: "initial_registration";
      address_id: string;
      planned_client_name: string;
      contact_name: string;
      contact_email: string;
      contact_phone?: string | null;
      password: string;
      term_months: 6 | 11;
      has_correspondence_service: boolean;
      contract_city?: string | null;
    }
  | {
      type: "address_change";
      address_id: string;
      client_inn: string;
      contact_name: string;
      contact_email: string;
      contact_phone?: string | null;
      password: string;
      term_months: 6 | 11;
      notice_period: NoticePeriod;
      has_correspondence_service: boolean;
      contract_city?: string | null;
      payer_type?: PaymentPayerType;
    });

export interface PublicClientApplicationResult {
  user: CurrentUser;
  application: Application;
}

export interface ApplicationActionResult {
  application_id: string;
  status: ApplicationStatus;
  available_actions: string[];
}

export interface ApplicationDocument {
  id: string;
  application_id: string;
  kind: DocumentFileKind;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
  uploaded_by: string | null;
  download_url: string;
}

export interface ApplicationDocumentUploadResult {
  application_id: string;
  application_status: ApplicationStatus;
  document: ApplicationDocument;
}

export interface ApplicationDocumentModeration {
  application_id: string;
  status: ApplicationStatus;
  requires_manual_review: boolean;
  available_actions: string[];
  documents: ApplicationDocument[];
}

export interface ClientApplicationEvent {
  id: string;
  application_id: string;
  kind:
    | "created"
    | "status_changed"
    | "comment_added"
    | "document_uploaded"
    | "document_approved"
    | "correction_requested"
    | "dispute_opened"
    | "cancelled";
  audience: "client" | "owner" | "admin";
  title: string;
  message: string;
  payload: Record<string, unknown>;
  is_read: boolean;
  created_by: string | null;
  created_at: string;
  read_at: string | null;
}

export type NotificationLinkType = "application" | "chat";
export type NotificationSource = "application_event" | "user_notification";

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
  link_type: NotificationLinkType | null;
  link_id: string | null;
  application_id: string | null;
  application_status: ApplicationStatus | null;
  application_title: string | null;
  source: NotificationSource;
}

export interface NotificationInbox {
  unread_count: number;
  items: AppNotification[];
}

/** Значение метрики оценки. `score` = null — данных нет, в итог не входит. */
export interface RatingMetric {
  value: number | null;
  score: number | null;
  sample: number;
}

/** Внутренняя оценка собственника. Клиенту не показывается. */
export interface ProviderRating {
  provider_id: string;
  provider_name: string;
  response: RatingMetric;
  cards: RatingMetric;
  documents: RatingMetric;
  score: number | null;
}

export type OwnerTaskStatus = "open" | "done" | "cancelled";

/** Поручение собственнику от оператора. */
export interface OwnerTask {
  id: string;
  provider_id: string;
  address_id: string | null;
  address_label: string | null;
  title: string;
  description: string | null;
  status: OwnerTaskStatus;
  due_on: string | null;
  /** Отрицательное — срок вышел. null у закрытых и бессрочных. */
  days_until_due: number | null;
  created_at: string;
  completed_at: string | null;
}

export interface OwnerTaskTemplate {
  title: string;
  description: string;
}

export type AddressDocumentKind =
  | "ownership_certificate"
  | "lease_agreement"
  | "power_of_attorney"
  | "other";

/** `none` — документ бессрочный, а не «срок неизвестен». */
export type DocumentExpiryState = "none" | "expired" | "soon" | "valid";

export interface AddressDocument {
  id: string;
  address_id: string;
  kind: AddressDocumentKind;
  kind_label: string;
  title: string;
  original_filename: string;
  size_bytes: number;
  download_url: string;
  issued_on: string | null;
  expires_at: string | null;
  expiry_state: DocumentExpiryState;
  days_until_expiry: number | null;
  notes: string | null;
  created_at: string;
}

/** Отдача по адресу в кабинете собственника. */
export interface OwnerAddressStats {
  address_id: string;
  applications_total: number;
  deals_paid: number;
  revenue: string;
  last_paid_at: string | null;
}

export type RenewalStatus = "overdue" | "due_soon" | "active";

/** Строка календаря аренды. Одна схема на оба кабинета — см. app/schemas/lease_calendar.py. */
export interface LeaseCalendarItem {
  application_id: string;
  contract_id: string;
  contract_number: string;
  address_full: string;
  room_number: string | null;
  /** Для клиента — собственник, для собственника — компания клиента. */
  counterparty: string;
  start_date: string;
  end_date: string;
  days_until_renewal: number;
  renewal_status: RenewalStatus;
  price_total: string;
}

export interface PriceLine {
  kind: string;
  label: string;
  amount: string;
}

export interface ClientApplication extends RegistrationTrackerFields {
  id: string;
  type: ApplicationType;
  status: ApplicationStatus;
  provider_id: string;
  address_id: string;
  provider_name: string;
  full_address: string;
  room_number: string | null;
  client_id: string | null;
  planned_client_name: string | null;
  company_name: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  term_months: number | null;
  notice_period: NoticePeriod | null;
  has_correspondence_service: boolean;
  contract_city: string | null;
  fns_number: number | null;
  fns_city: string | null;
  expires_at: string | null;
  parent_application_id: string | null;
  selected_price: string;
  correspondence_price: string | null;
  /** Разбивка «за что» и итог. Считаются на бэкенде тем же кодом, что и счёт. */
  price_lines: PriceLine[];
  price_total: string;
  events: ClientApplicationEvent[];
  created_at: string;
  updated_at: string;
}

export interface OwnerAddress {
  id: string;
  provider_id: string;
  full_address: string;
  room_number: string | null;
  cadastral_number: string;
  description?: string | null;
  price_6m: string;
  price_11m: string;
  correspondence_price: string | null;
  fns_number: number | null;
  fns_city: string | null;
  is_available: boolean;
  publication_status: "draft" | "moderation" | "published" | "rejected" | "archived";
  amenities?: AddressAmenity[];
  created_at: string;
  updated_at: string;
}

export interface OwnerApplication extends RegistrationTrackerFields {
  id: string;
  type: ApplicationType;
  status: ApplicationStatus;
  provider_id: string;
  address_id: string;
  full_address: string;
  room_number: string | null;
  client_id: string | null;
  planned_client_name: string | null;
  company_name: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  term_months: number | null;
  notice_period: NoticePeriod | null;
  has_correspondence_service: boolean;
  contract_city: string | null;
  fns_number: number | null;
  fns_city: string | null;
  expires_at: string | null;
  parent_application_id: string | null;
  selected_price: string;
  correspondence_price: string | null;
  available_actions: string[];
  events: ClientApplicationEvent[];
  /** Внутренний срок этапа. У ClientApplication этого поля нет намеренно. */
  sla_due_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OwnerDashboard {
  provider: Provider;
  addresses: OwnerAddress[];
  applications: OwnerApplication[];
}

// --- Выплаты собственникам (app/routers/owner_payouts.py) ---

export type PayoutStatus = "awaiting_registration" | "due" | "paid" | "cancelled";

export interface OwnerPayout {
  id: string;
  status: PayoutStatus;
  application_id: string;
  application_label: string;
  address: string | null;
  gross_kopeks: number;
  commission_percent: string | null;
  commission_kopeks: number | null;
  payout_kopeks: number | null;
  due_at: string | null;
  paid_on: string | null;
  bank_reference: string | null;
  cancel_reason: string | null;
  created_at: string;
}

export interface PayoutPayee {
  full_name: string | null;
  inn: string | null;
  kpp: string | null;
  bank_name: string | null;
  settlement_account: string | null;
  corr_account: string | null;
  bik: string | null;
}

export interface RegistrationCheck {
  inn: string;
  found: boolean;
  full_name: string | null;
  ogrn: string | null;
  registration_date: string | null;
  egrul_status: string | null;
  legal_address: string | null;
  our_address: string | null;
  /** null — сравнить не с чем (в ЕГРЮЛ нет адреса). */
  address_matches: boolean | null;
  /** Первичная регистрация: название, с которым сверяем, и совпало ли оно. */
  expected_name: string | null;
  predates_application: boolean;
  name_matches: boolean | null;
  warnings: string[];
}

export interface AdminPayout extends OwnerPayout {
  application_type: ApplicationType;
  application_status: ApplicationStatus;
  provider_id: string;
  provider_name: string;
  payment_id: string;
  payment_status: string;
  paid_at: string | null;
  comment: string | null;
  cancelled_at: string | null;
  payee: PayoutPayee;
  registration_inn: string | null;
  registration_confirmed_at: string | null;
  /** Дата регистрации из расписки ИФНС. */
  registration_expected_on: string | null;
  registration_check: (RegistrationCheck & { checked_at?: string; accepted_address_mismatch?: boolean }) | null;
  suggested_inn: string | null;
  blockers: string[];
}

export type ReceiptVat = "none" | "vat0" | "vat5" | "vat7" | "vat10" | "vat22";

export interface ProviderPayoutSettings {
  provider_id: string;
  commission_percent: string | null;
  effective_percent: string | null;
  bank_name: string | null;
  settlement_account: string | null;
  corr_account: string | null;
  bik: string | null;
  /** Наименование, ИНН, телефон и НДС — ещё и данные поставщика в агентском чеке. */
  full_name: string;
  inn: string | null;
  kpp: string | null;
  phone: string | null;
  receipt_vat: ReceiptVat | null;
  /** Сколько выданных ссылок на оплату закрыто: чек в них был со старыми данными. */
  unresolved_payment_ids: string[];
  closed_payment_links: number;
}


// --- Статус-трекер (этап 6): расписка ИФНС ---

/** Что найдено в PDF расписки ИФНС (app/services/ifns_receipt.py). */
export interface IfnsReceiptData {
  has_text?: boolean;
  looks_like_receipt?: boolean;
  expected_on: string | null;
  submitted_on: string | null;
  company_name: string | null;
  inn: string | null;
  ogrn: string | null;
  number: string | null;
  form: string | null;
  ifns: string | null;
}

/** Поля трекера после выдачи документов — общие для кабинетов. */
export interface RegistrationTrackerFields {
  registration_inn?: string | null;
  registration_expected_on?: string | null;
  ifns_receipt_uploaded_at?: string | null;
  ifns_receipt?: IfnsReceiptData | null;
  registration_confirmed_at?: string | null;
}

export interface IfnsReceiptUploadResult {
  application_id: string;
  registration_expected_on: string;
  ifns_receipt_uploaded_at: string;
  receipt: IfnsReceiptData;
}

export interface RegistrationLookup {
  /** inn — смена адреса (ИНН из заявки) или проверка кандидата; name — поиск по названию. */
  mode: "inn" | "name";
  query: string | null;
  candidates: RegistrationCheck[];
  expected_inn: string | null;
  expected_name: string | null;
}

export interface RegistrationConfirmResult {
  application_id: string;
  registration_confirmed_at: string;
  /** null — выплаты по заявке нет (деньги получал собственник). */
  payout: AdminPayout | null;
  /** Почему выплата не перешла «к перечислению» (отменена, возврат клиенту). */
  payout_held: string | null;
}
