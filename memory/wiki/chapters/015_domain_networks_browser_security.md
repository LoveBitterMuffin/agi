---
chapter_id: CH-015
version: 1.0.0
status: active
updated: 2026-12-01
---
# 015: Domain Transport Networking, Browser Security & OAuth 2.1 Architecture

## 1. QUIC / HTTP/3 & TLS 1.3 Transport Invariants (RFC 9000, RFC 9114, RFC 8446)
- **Eliminate Transport HoL Blocking with Independent QUIC Streams:** Unlike HTTP/2 over TCP where a single lost TCP segment stalls all multiplexed streams, HTTP/3 over QUIC runs over UDP with per-stream multiplexing so packet loss stalls only the affected stream(s).
- **Prefer Merged 1-RTT Setup & Guard 0-RTT Against Replay:** QUIC embeds TLS 1.3 handshake frames to establish encrypted transport in 1 RTT (vs. 2 RTT for TCP + TLS 1.3). Restrict 0-RTT early data strictly to safe, idempotent operations or single-use anti-replay tokens, as 0-RTT lacks TLS/QUIC replay protection.
- **Preserve Mobile Sessions via QUIC CID Migration:** QUIC identifies connections by variable-length Connection IDs (CIDs) rather than IP/port 4-tuples, validating path changes (`PATH_CHALLENGE`/`PATH_RESPONSE`) across Wi-Fi/cellular switches without connection teardown.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-006_networks_browser_security.md lines 12-23.

## 2. CSP Level 3 (`'strict-dynamic'`) & W3C Trusted Types
- **Replace Brittle Host Allowlists with Nonce-Based Strict CSP:** Issue per-response cryptographic nonces (`'nonce-<random>'`) paired with `'strict-dynamic'` (plus `object-src 'none'` and `base-uri 'none'`), trusting only nonced scripts and scripts dynamically loaded by them while ignoring legacy domain allowlists.
- **Lock Down DOM XSS Sinks with Trusted Types:** Enforce `Content-Security-Policy: require-trusted-types-for 'script'` and route all HTML/script/URL sink assignments (`innerHTML`, `eval()`, `script.src`) through explicit `trustedTypes.createPolicy(...)` factories yielding `TrustedHTML`, `TrustedScript`, or `TrustedScriptURL`.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-006_networks_browser_security.md lines 25-34.

## 3. OAuth 2.1 PKCE (`S256`) & Backend-for-Frontend (BFF)
- **Mandate PKCE with `S256` & Deprecate Implicit Flow:** Require a 43–128 character high-entropy `code_verifier` and `code_challenge = BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))` (`code_challenge_method=S256`; reject `plain` and Implicit `response_type=token`).
- **Isolate Tokens in a BFF Instead of `localStorage`:** Never persist OAuth access or refresh tokens in browser `localStorage`/`sessionStorage`; terminate token exchange in a same-origin Backend-for-Frontend (BFF) and issue the browser only an opaque `HttpOnly; Secure; SameSite` session cookie.
- **Lossless Derivation:** See memory/raw/vault/RAW-2026-006_networks_browser_security.md lines 36-45.
