const DEFAULT_BASE_URL = "https://handshake.sieralabs.com";
export class HandshakeApiError extends Error {
    status;
    code;
    detail;
    body;
    constructor(status, message, body, code, detail) {
        super(message);
        this.name = "HandshakeApiError";
        this.status = status;
        this.code = code;
        this.detail = detail;
        this.body = body;
    }
}
export class HandshakeClient {
    baseUrl;
    apiKey;
    fetchImpl;
    constructor(options = {}) {
        this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
        this.apiKey = options.apiKey;
        const customFetch = options.fetch;
        this.fetchImpl = customFetch
            ? (input, init) => customFetch(input, init)
            : (input, init) => fetch(input, init);
    }
    async health() {
        return this.request("/api/health", { sendApiKey: false });
    }
    async signal(mint) {
        return this.request(`/api/signal/${encodeURIComponent(mint)}`, { sendApiKey: true });
    }
    async request(path, options) {
        const headers = new Headers();
        headers.set("accept", "application/json");
        if (this.apiKey && options.sendApiKey) {
            headers.set("x-api-key", this.apiKey);
        }
        const response = await this.fetchImpl(new URL(path.replace(/^\/+/, ""), `${this.baseUrl}/`), { headers });
        const text = await response.text();
        const body = parseJson(text);
        if (!response.ok) {
            throw apiError(response.status, body, text);
        }
        return body;
    }
}
function parseJson(text) {
    if (!text) {
        return undefined;
    }
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
function apiError(status, body, text) {
    if (typeof body === "object" && body !== null) {
        const errorBody = body;
        const code = errorBody.error?.code;
        const detail = errorBody.error?.message;
        const message = detail ? `Handshake API error ${status}: ${detail}` : `Handshake API error ${status}`;
        return new HandshakeApiError(status, message, body, code, detail);
    }
    const detail = text || undefined;
    return new HandshakeApiError(status, `Handshake API error ${status}${detail ? `: ${detail}` : ""}`, body, undefined, detail);
}
