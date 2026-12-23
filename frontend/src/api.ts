import type {
  AdminUser,
  Address,
  AddressPublicationStatus,
  ActiveClientRegistryItem,
  AddressChat,
  AddressChatMessage,
  AddressDocument,
  AddressPhotoAdmin,
  AddressServiceAdmin,
  Application,
  ApplicationActionResult,
  ApplicationDocument,
  ApplicationDocumentModeration,
  ApplicationDocumentUploadResult,
  BootstrapState,
  ClientApplication,
  CurrentUser,
  DadataLookup,
  DemoSeedResult,
  EmailVerificationRequestResult,
  EmailVerificationResult,
  Invitation,
  InvitationCreateResult,
  LeaseCalendarItem,
  NotificationInbox,
  OwnerAddressStats,
  OwnerTask,
  OwnerTaskTemplate,
  AppNotification,
  OwnerDashboard,
  PaymentDocument,
  Provider,
  PublicClientApplicationCreate,
  PublicClientApplicationResult,
  OwnerConnectionRequestStatus,
  ProviderRating,
  ProviderConnectionRequest,
  ProviderConnectionRequestApprove,
  ProviderConnectionRequestApproveResult,
  GeoRegion,
  Payment,
  PaymentAttachment,
  PaymentAttachmentKind,
  ProviderConnectionRequestCreate,
  ProviderConnectionRequestStatusUpdate,
  PublicAddress,
  AdminPayout,
  OwnerPayout,
  ProviderPayoutSettings,
  IfnsReceiptData,
  IfnsReceiptUploadResult,
  RegistrationConfirmResult,
  RegistrationLookup,
  PublicReview,
  MyReview,
  ModerationReview,
  UserSessionInfo
} from "./types";

// All API calls go through the versioned prefix. Override with VITE_API_BASE if hosting
// the API on a different origin (e.g. https://api.example.com/v1).
const API_BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Paths that must NOT trigger an auto-refresh attempt on 401 (would loop or be meaningless).
const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/bootstrap-state",
  "/auth/bootstrap-admin"
]);

let refreshInFlight: Promise<boolean> | null = null;

async function attemptRefresh(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const r = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include"
      });
      return r.ok;
    } catch {
      return false;
    } finally {
      // Reset on next microtask so concurrent callers share this run, future callers get a fresh attempt.
      setTimeout(() => {
        refreshInFlight = null;
      }, 0);
    }
  })();
  return refreshInFlight;
}

/**
 * Защита от CSRF: сервер кладёт случайный токен в не-httponly куку, мы
 * дублируем его в заголовке. Чужой сайт куку прочитать не может, поэтому
 * заголовок подделать не в состоянии — а без него запрос отвергается.
 */
const CSRF_COOKIE_NAME = "uradres_csrf";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

function readCsrfToken(): string | null {
  // Без регулярки намеренно: в шаблонной строке «\s» пришлось бы экранировать
  // дважды, и одна потерянная косая черта тихо ломает всю защиту.
  for (const part of document.cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === CSRF_COOKIE_NAME) return decodeURIComponent(rest.join("="));
  }
  return null;
}

async function doFetch(path: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();
  const csrfToken = SAFE_METHODS.has(method) ? null : readCsrfToken();

  return fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(csrfToken ? { [CSRF_HEADER_NAME]: csrfToken } : {}),
      ...(init?.headers || {})
    }
  });
}

/**
 * Сессия окончательно протухла (refresh не помог). Слушает App: сбрасывает
 * пользователя и уводит на вход. Через событие, а не колбэк, — иначе пришлось бы
 * ловить 401 в каждом из полусотни .catch по экранам, и половина из них
 * оставляла бы «зомби-кабинет» с бесконечной ошибкой.
 */
export const SESSION_EXPIRED_EVENT = "uradres:session-expired";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response = await doFetch(path, init);

  if (response.status === 401 && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await attemptRefresh();
    if (refreshed) {
      response = await doFetch(path, init);
    } else if (path !== "/auth/me") {
      // /auth/me — штатная проверка «есть ли сессия» при загрузке, её 401
      // означает «гость», а не «выбросило».
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    // Versioned API uses { error: { code, message, details } }; tolerate legacy { detail }.
    const errorObj = body?.error;
    const detail = body?.detail;
    // Ошибка валидации полей: показываем, какое поле и что не так («ИНН:
    // контрольная сумма не сошлась»), а не общее «Запрос не прошёл валидацию».
    const fieldErrors: string[] =
      errorObj?.code === "validation_error" && Array.isArray(errorObj.details)
        ? errorObj.details
            .map((item: { msg?: unknown }) => (typeof item?.msg === "string" ? item.msg.replace(/^Value error, /, "") : ""))
            .filter(Boolean)
        : [];
    const message = fieldErrors.length
      ? fieldErrors.join("; ")
      : typeof errorObj?.message === "string"
        ? errorObj.message
        : typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail.map((item) => item.msg || JSON.stringify(item)).join("; ")
            : `HTTP ${response.status}`;
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  me: () => request<CurrentUser>("/auth/me"),
  bootstrapState: () => request<BootstrapState>("/auth/bootstrap-state"),
  bootstrapAdmin: (payload: unknown) =>
    request<{ user: CurrentUser }>("/auth/bootstrap-admin", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: unknown) =>
    request<{ user: CurrentUser }>("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  logoutAll: () => request<void>("/auth/logout-all", { method: "POST" }),
  listSessions: () => request<UserSessionInfo[]>("/auth/sessions"),
  refreshSession: () => request<{ user: CurrentUser }>("/auth/refresh", { method: "POST" }),
  adminUsers: () => request<AdminUser[]>("/auth/users"),
  adminSetUserActive: (userId: string, isActive: boolean) =>
    request<AdminUser>(`/auth/users/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: isActive })
    }),
  requestEmailVerification: () =>
    request<EmailVerificationRequestResult>("/auth/email/verify/request", { method: "POST" }),
  confirmEmailVerification: (token: string) =>
    request<EmailVerificationResult>("/auth/email/verify/confirm", {
      method: "POST",
      body: JSON.stringify({ token })
    }),
  invitations: () => request<Invitation[]>("/auth/invitations"),
  createInvitation: (payload: unknown) =>
    request<InvitationCreateResult>("/auth/invitations", { method: "POST", body: JSON.stringify(payload) }),
  acceptInvitation: (token: string, payload: unknown) =>
    request<{ user: CurrentUser }>(`/auth/invitations/${encodeURIComponent(token)}/accept`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  seedDemoData: (payload?: { password?: string }) =>
    request<DemoSeedResult>("/demo/seed", {
      method: "POST",
      body: JSON.stringify(payload || {})
    }),
  notifications: (filters?: { limit?: number; unread_only?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.limit) params.set("limit", String(filters.limit));
    if (filters?.unread_only) params.set("unread_only", "true");
    const query = params.toString();
    return request<NotificationInbox>(`/notifications${query ? `?${query}` : ""}`);
  },
  markNotificationRead: (
    notificationId: string,
    source: "application_event" | "user_notification" = "application_event"
  ) =>
    request<AppNotification>(
      `/notifications/${notificationId}/read?source=${source}`,
      { method: "POST" }
    ),

  publicFnsOptions: () =>
    request<{ fns_number: number; fns_city: string | null; count: number }[]>(
      "/marketplace/fns-options"
    ),

  // Дерево Регион → Город → ИФНС для каскадного фильтра.
  publicGeoTree: () => request<GeoRegion[]>("/marketplace/geo"),

  // --- Отзывы об адресах ---
  listAddressReviews: (addressId: string) =>
    request<PublicReview[]>(`/marketplace/addresses/${addressId}/reviews`),

  createAddressReview: (addressId: string, payload: { rating: number; body: string }) =>
    request<PublicReview>(`/marketplace/addresses/${addressId}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getMyReview: (addressId: string) =>
    request<MyReview | null>(`/marketplace/addresses/${addressId}/reviews/mine`),

  updateMyReview: (reviewId: string, payload: { rating: number; body: string }) =>
    request<MyReview>(`/marketplace/reviews/${reviewId}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),

  deleteMyReview: (reviewId: string) =>
    request<void>(`/marketplace/reviews/${reviewId}`, { method: "DELETE" }),

  ownerReplyToReview: (reviewId: string, body: string) =>
    request<PublicReview>(`/marketplace/reviews/${reviewId}/owner-reply`, {
      method: "POST",
      body: JSON.stringify({ body })
    }),

  adminListReviews: (status: "pending" | "published" | "rejected" = "pending") =>
    request<ModerationReview[]>(`/admin/reviews?status=${status}`),

  adminModerateReview: (
    reviewId: string,
    action: "publish" | "reject",
    note?: string
  ) =>
    request<ModerationReview>(`/admin/reviews/${reviewId}/moderate`, {
      method: "POST",
      body: JSON.stringify({ action, note: note ?? null })
    }),

  /**
   * Серверный FTS-поиск по каталогу с пагинацией.
   * См. бэк: app/routers/marketplace.py::public_addresses_search.
   */
  publicSearchAddresses: (params: {
    q?: string;
    city?: string;
    fns_number?: number | "";
    region?: string;
    geo_city?: string;
    fns_office_id?: string;
    correspondence?: boolean;
    price_lt?: number;
    price_gte?: number;
    sort?: "relevance" | "default" | "price_asc" | "price_desc" | "newest";
    page?: number;
    page_size?: number;
    term_months?: 6 | 11;
  }) => {
    const p = new URLSearchParams();
    if (params.q?.trim()) p.set("q", params.q.trim());
    if (params.city) p.set("city", params.city);
    if (params.fns_number) p.set("fns_number", String(params.fns_number));
    if (params.region) p.set("region", params.region);
    if (params.geo_city) p.set("geo_city", params.geo_city);
    if (params.fns_office_id) p.set("fns_office_id", params.fns_office_id);
    if (params.correspondence) p.set("correspondence", "true");
    if (params.price_lt != null) p.set("price_lt", String(params.price_lt));
    if (params.price_gte != null) p.set("price_gte", String(params.price_gte));
    if (params.sort) p.set("sort", params.sort);
    if (params.page) p.set("page", String(params.page));
    if (params.page_size) p.set("page_size", String(params.page_size));
    if (params.term_months) p.set("term_months", String(params.term_months));
    return request<{
      items: PublicAddress[];
      total: number;
      page: number;
      page_size: number;
    }>(`/marketplace/addresses/search?${p.toString()}`);
  },

  /** Одна карточка каталога по id — для прямой ссылки /address/<id>. */
  publicAddress: (addressId: string, termMonths?: 6 | 11) =>
    request<PublicAddress>(
      `/marketplace/addresses/${encodeURIComponent(addressId)}${
        termMonths ? `?term_months=${termMonths}` : ""
      }`
    ),

  publicAddresses: (filters?: {
    city?: string;
    fns_number?: number | "";
    term_months?: 6 | 11;
    correspondence?: boolean;
  }) => {
    const params = new URLSearchParams();
    if (filters?.city) params.set("city", filters.city);
    if (filters?.fns_number) params.set("fns_number", String(filters.fns_number));
    if (filters?.term_months) params.set("term_months", String(filters.term_months));
    if (filters?.correspondence) params.set("correspondence", "true");
    const query = params.toString();
    return request<PublicAddress[]>(`/marketplace/addresses${query ? `?${query}` : ""}`);
  },
  createProviderConnectionRequest: (payload: ProviderConnectionRequestCreate) =>
    request<ProviderConnectionRequest>("/marketplace/provider-requests", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  requestRegistrationSms: (phone: string) =>
    request<{ challenge: string }>("/marketplace/registration-sms", {
      method: "POST", body: JSON.stringify({ phone })
    }),
  createPublicApplication: (payload: PublicClientApplicationCreate) =>
    request<PublicClientApplicationResult>("/marketplace/applications", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  clientApplications: () => request<ClientApplication[]>("/client/applications"),
  ownerDashboard: () => request<OwnerDashboard>("/owner/dashboard"),
  runApplicationAction: (applicationId: string, action: string) =>
    request<ApplicationActionResult>(
      `/workflow/applications/${applicationId}/actions/${encodeURIComponent(action)}`,
      { method: "POST" }
    ),
  applicationDocuments: (applicationId: string) =>
    request<ApplicationDocument[]>(`/workflow/applications/${applicationId}/documents`),
  applicationModeration: (applicationId: string) =>
    request<ApplicationDocumentModeration>(`/workflow/applications/${applicationId}/moderation`),
  uploadApplicationDocument: (applicationId: string, form: FormData) =>
    request<ApplicationDocumentUploadResult>(`/workflow/applications/${applicationId}/documents`, {
      method: "POST",
      body: form
    }),

  providers: () => request<Provider[]>("/providers"),
  createProvider: (payload: unknown) =>
    request<Provider>("/providers", { method: "POST", body: JSON.stringify(payload) }),

  initiatePayment: (applicationId: string) =>
    request<Payment>("/payments/initiate", {
      method: "POST",
      body: JSON.stringify({ application_id: applicationId, payer_type: "individual" })
    }),
  getPayment: (paymentId: string) => request<Payment>(`/payments/${paymentId}`),
  getPaymentByApplication: (applicationId: string) =>
    request<Payment | null>(`/payments/by-application/${applicationId}`),

  // --- Документы платежа (счёт / платёжка) ---
  generateInvoice: (paymentId: string) =>
    request<PaymentAttachment>(`/payments/${paymentId}/invoice`, { method: "POST" }),
  listPaymentAttachments: (paymentId: string) =>
    request<PaymentAttachment[]>(`/payments/${paymentId}/attachments`),
  uploadPaymentAttachment: (
    paymentId: string,
    kind: PaymentAttachmentKind,
    file: File
  ) => {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    return request<PaymentAttachment>(`/payments/${paymentId}/attachments`, {
      method: "POST",
      body: form
    });
  },
  confirmPaymentReceipt: (paymentId: string, comment?: string) =>
    request<Payment>(`/payments/${paymentId}/confirm-receipt`, {
      method: "POST",
      body: JSON.stringify({ comment: comment ?? null })
    }),
  cancelPayment: (paymentId: string) =>
    request<Payment>(`/payments/${paymentId}/cancel`, { method: "POST" }),
  refundPayment: (paymentId: string, valueRefundKopeks: number | null, reason: string) =>
    request<Payment>(`/payments/${paymentId}/refund`, {
      method: "POST",
      body: JSON.stringify({ value_refund_kopeks: valueRefundKopeks, reason })
    }),
  // --- Выплаты собственникам ---
  adminPayouts: () => request<AdminPayout[]>("/payouts"),
  myPayouts: () => request<OwnerPayout[]>("/payouts/mine"),
  /** Сверка с ЕГРЮЛ: смена адреса — без параметров (ИНН из заявки); первичная —
   *  по названию (`name`) или проверка выбранного кандидата (`inn`). */
  checkRegistration: (applicationId: string, query: { inn?: string; name?: string }) =>
    request<RegistrationLookup>(`/payouts/applications/${applicationId}/registration/check`, {
      method: "POST",
      body: JSON.stringify(query)
    }),
  confirmRegistration: (applicationId: string, inn: string | null, acceptMismatch: boolean) =>
    request<RegistrationConfirmResult>(`/payouts/applications/${applicationId}/registration/confirm`, {
      method: "POST",
      body: JSON.stringify({ inn, accept_address_mismatch: acceptMismatch })
    }),
  /** Клиент: что найдено в PDF расписки — до сохранения. */
  previewIfnsReceipt: (applicationId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<IfnsReceiptData>(`/workflow/applications/${applicationId}/ifns-receipt/preview`, {
      method: "POST",
      body: form
    });
  },
  uploadIfnsReceipt: (applicationId: string, file: File, expectedRegistrationOn: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("expected_registration_on", expectedRegistrationOn);
    return request<IfnsReceiptUploadResult>(`/workflow/applications/${applicationId}/ifns-receipt`, {
      method: "POST",
      body: form
    });
  },
  markPayoutPaid: (
    payoutId: string,
    body: { paid_on: string; bank_reference: string; comment?: string | null }
  ) => request<AdminPayout>(`/payouts/${payoutId}/mark-paid`, { method: "POST", body: JSON.stringify(body) }),
  cancelPayout: (payoutId: string, reason: string) =>
    request<AdminPayout>(`/payouts/${payoutId}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),
  setProviderPayoutSettings: (
    providerId: string,
    body: Partial<Omit<ProviderPayoutSettings, "provider_id" | "effective_percent" | "closed_payment_links">>
  ) =>
    request<ProviderPayoutSettings>(`/providers/${providerId}/payout-settings`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),

  /** Только админ: отправить закрывающий чек ещё раз или отметить найденный в ЛК Т-Бизнеса. */
  closingReceiptAction: (paymentId: string, action: "send" | "mark_sent") =>
    request<Payment>(`/payments/${paymentId}/closing-receipt`, {
      method: "POST",
      body: JSON.stringify({ action })
    }),
  adminMarkPaymentPaid: (paymentId: string, comment?: string) =>
    request<Payment>(`/payments/${paymentId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify({ comment: comment ?? null })
    }),
  adminRejectPayment: (paymentId: string, reason: string) =>
    request<Payment>(`/payments/${paymentId}/reject-payment`, {
      method: "POST",
      body: JSON.stringify({ reason })
    }),

  adminListProviderRequests: (status?: OwnerConnectionRequestStatus) => {
    const query = status ? `?status=${status}` : "";
    return request<ProviderConnectionRequest[]>(`/admin/provider-requests${query}`);
  },
  adminUpdateProviderRequestStatus: (
    requestId: string,
    payload: ProviderConnectionRequestStatusUpdate
  ) =>
    request<ProviderConnectionRequest>(`/admin/provider-requests/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
  adminApproveProviderRequest: (
    requestId: string,
    payload: ProviderConnectionRequestApprove
  ) =>
    request<ProviderConnectionRequestApproveResult>(
      `/admin/provider-requests/${requestId}/approve`,
      { method: "POST", body: JSON.stringify(payload) }
    ),

  addresses: (providerId?: string) => {
    const query = providerId ? `?provider_id=${providerId}` : "";
    return request<Address[]>(`/addresses${query}`);
  },
  createAddress: (payload: unknown) =>
    request<Address>("/addresses", { method: "POST", body: JSON.stringify(payload) }),

  submitAddressForModeration: (addressId: string) =>
    request<Address>(`/addresses/${addressId}/submit`, { method: "POST" }),
  archiveAddress: (addressId: string) =>
    request<Address>(`/addresses/${addressId}/archive`, { method: "POST" }),
  adminListAddressesForModeration: (status?: AddressPublicationStatus) => {
    const query = status ? `?status=${status}` : "";
    return request<Address[]>(`/admin/addresses${query}`);
  },
  adminPublishAddress: (addressId: string) =>
    request<Address>(`/admin/addresses/${addressId}/publish`, { method: "POST" }),
  adminRejectAddress: (addressId: string, moderationComment: string) =>
    request<Address>(`/admin/addresses/${addressId}/reject`, {
      method: "POST",
      body: JSON.stringify({ moderation_comment: moderationComment })
    }),
  adminListAddressServices: (addressId: string) =>
    request<AddressServiceAdmin[]>(`/admin/addresses/${addressId}/services`),
  adminUpsertAddressService: (
    addressId: string,
    kind: string,
    payload: { price: string | number; is_active: boolean }
  ) =>
    request<AddressServiceAdmin>(
      `/admin/addresses/${addressId}/services/${kind}`,
      { method: "PUT", body: JSON.stringify(payload) }
    ),
  adminDeleteAddressService: (addressId: string, kind: string) =>
    request<void>(`/admin/addresses/${addressId}/services/${kind}`, {
      method: "DELETE"
    }),

  // ===== Переписка по адресу =====
  openChatForAddress: (addressId: string) =>
    request<AddressChat>(`/chats/addresses/${addressId}`, { method: "POST" }),
  /** Ветка по заявке — доступна всем троим: клиенту, собственнику и площадке. */
  openChatForApplication: (applicationId: string) =>
    request<AddressChat>(`/chats/applications/${applicationId}`, { method: "POST" }),
  listMyChats: () => request<AddressChat[]>(`/chats`),
  getChatMessages: (chatId: string, beforeId?: string) =>
    request<AddressChatMessage[]>(`/chats/${chatId}/messages${beforeId ? "?before_id=" + beforeId : ""}`),
  postChatMessage: (chatId: string, body: string) =>
    request<AddressChatMessage>(`/chats/${chatId}/messages`, {
      method: "POST",
      body: JSON.stringify({ body })
    }),
  postChatMessageWithFiles: (chatId: string, form: FormData) =>
    request<AddressChatMessage>(`/chats/${chatId}/messages/upload`, {
      method: "POST",
      body: form
    }),
  markChatRead: (chatId: string, throughId: string) =>
    request<void>(`/chats/${chatId}/read?through_id=${throughId}`, { method: "POST" }),

  // ===== Owner address description =====
  ownerUpdateAddressDescription: (addressId: string, description: string | null) =>
    request<{ id: string; description: string | null }>(
      `/owner/addresses/${addressId}/description`,
      { method: "PATCH", body: JSON.stringify({ description }) }
    ),
  ownerUpdateAddressAmenities: (addressId: string, amenities: string[]) =>
    request<{ id: string; amenities: string[] }>(
      `/owner/addresses/${addressId}/amenities`,
      { method: "PATCH", body: JSON.stringify({ amenities }) }
    ),
  ownerListAddressServices: (addressId: string) =>
    request<AddressServiceAdmin[]>(`/owner/addresses/${addressId}/services`),
  ownerUpsertAddressService: (
    addressId: string,
    kind: string,
    payload: { price: string | number; is_active: boolean }
  ) =>
    request<AddressServiceAdmin>(
      `/owner/addresses/${addressId}/services/${kind}`,
      { method: "PUT", body: JSON.stringify(payload) }
    ),
  ownerDeleteAddressService: (addressId: string, kind: string) =>
    request<void>(`/owner/addresses/${addressId}/services/${kind}`, {
      method: "DELETE"
    }),

  // ===== Web Push =====
  pushPublicKey: () =>
    request<{ public_key: string; enabled: boolean }>(`/push/public-key`),
  pushSubscribe: (payload: { endpoint: string; p256dh: string; auth: string }) =>
    request<{ ok: boolean }>(`/push/subscribe`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  pushUnsubscribe: (endpoint: string) =>
    request<void>(`/push/subscribe?endpoint=${encodeURIComponent(endpoint)}`, {
      method: "DELETE"
    }),

  clientLeaseCalendar: () => request<LeaseCalendarItem[]>("/client/lease-calendar"),
  ownerLeaseCalendar: () => request<LeaseCalendarItem[]>("/owner/lease-calendar"),
  ownerAddressStats: () => request<OwnerAddressStats[]>("/owner/address-stats"),
  ownerTasks: () => request<OwnerTask[]>("/owner/tasks"),
  completeOwnerTask: (taskId: string) =>
    request<OwnerTask>(`/owner/tasks/${taskId}/complete`, { method: "POST" }),
  staffOwnerTasks: (providerId?: string) =>
    request<OwnerTask[]>(`/admin/owner-tasks${providerId ? `?provider_id=${providerId}` : ""}`),
  ownerTaskTemplates: () => request<OwnerTaskTemplate[]>("/admin/owner-tasks/templates"),
  providerRatings: () => request<ProviderRating[]>("/admin/provider-ratings"),
  createOwnerTask: (payload: unknown) =>
    request<OwnerTask>("/admin/owner-tasks", { method: "POST", body: JSON.stringify(payload) }),
  cancelOwnerTask: (taskId: string) =>
    request<OwnerTask>(`/admin/owner-tasks/${taskId}/cancel`, { method: "POST" }),
  addressDocuments: (addressId: string) =>
    request<AddressDocument[]>(`/owner/addresses/${addressId}/documents`),
  uploadAddressDocument: (addressId: string, form: FormData) =>
    request<AddressDocument>(`/owner/addresses/${addressId}/documents`, {
      method: "POST",
      body: form
    }),
  deleteAddressDocument: (addressId: string, documentId: string) =>
    request<void>(`/owner/addresses/${addressId}/documents/${documentId}`, {
      method: "DELETE"
    }),

  applications: () => request<Application[]>("/applications"),
  createApplication: (payload: unknown) =>
    request<Application>("/applications", { method: "POST", body: JSON.stringify(payload) }),
  promoteToContract: (applicationId: string, payload: unknown) =>
    request<Application>(`/applications/${applicationId}/promote-to-contract`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  lookupInn: (inn: string) =>
    request<DadataLookup>(`/clients/lookup-by-inn?inn=${encodeURIComponent(inn)}`),

  uploadEgrn: (addressId: string, form: FormData) =>
    request(`/addresses/${addressId}/egrn-extracts`, { method: "POST", body: form }),

  activeClients: (dueWithinDays?: number) => {
    const query = typeof dueWithinDays === "number" ? `?due_within_days=${dueWithinDays}` : "";
    return request<ActiveClientRegistryItem[]>(`/registry/active-clients${query}`);
  },

  paymentDocuments: (clientId: string) => request<PaymentDocument[]>(`/clients/${clientId}/payment-documents`),
  uploadPaymentDocument: (clientId: string, form: FormData) =>
    request<PaymentDocument>(`/clients/${clientId}/payment-documents`, { method: "POST", body: form }),

  // Address photos — owner
  ownerListAddressPhotos: (addressId: string) =>
    request<AddressPhotoAdmin[]>(`/owner/addresses/${addressId}/photos`),
  ownerUploadAddressPhoto: (addressId: string, form: FormData) =>
    request<AddressPhotoAdmin>(`/owner/addresses/${addressId}/photos`, { method: "POST", body: form }),
  ownerDeletePhoto: (photoId: string) =>
    request<void>(`/owner/photos/${photoId}`, { method: "DELETE" }),
  ownerSetMainPhoto: (photoId: string) =>
    request<AddressPhotoAdmin>(`/owner/photos/${photoId}/main`, { method: "POST" }),

  // Address photos — admin moderation
  adminPendingPhotos: () =>
    request<AddressPhotoAdmin[]>("/admin/address-photos/pending"),
  adminApprovePhoto: (photoId: string) =>
    request<AddressPhotoAdmin>(`/admin/address-photos/${photoId}/approve`, { method: "POST" }),
  adminRejectPhoto: (photoId: string, comment: string) =>
    request<AddressPhotoAdmin>(`/admin/address-photos/${photoId}/reject`, {
      method: "POST",
      body: JSON.stringify({ comment })
    })
};


/**
 * Путь download_url, который отдаёт бэк, — относительный от версии API
 * («/workflow/...»), без префикса. В проде nginx проксирует на бэкенд только
 * /api/, поэтому ссылка без префикса попадала в SPA-fallback и «скачивался»
 * index.html вместо документа.
 */
export function apiDownloadUrl(path: string): string {
  return `${API_BASE}${path}`;
}
