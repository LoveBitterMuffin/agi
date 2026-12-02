# RAW-2026-006: QUIC & HTTP/3 (RFC 9000/9114), TLS 1.3 (RFC 8446), CSP Level 3 & Trusted Types, and OAuth 2.1 PKCE + BFF

- **Date:** 2026-12-01
- **Type:** Verified Transport Networking & Browser Security Reference (Stage 6 Research)
- **Sources:**
  - IETF RFC 9000 (2021): *QUIC: A UDP-Based Multiplexed and Secure Transport*
  - IETF RFC 9114 (2022): *HTTP/3*
  - IETF RFC 8446 (2018): *The Transport Layer Security (TLS) Protocol Version 1.3*
  - W3C Content Security Policy Level 3 (`'strict-dynamic'`, nonces) & W3C Trusted Types (`require-trusted-types-for 'script'`)
  - IETF OAuth 2.1 Draft (`draft-ietf-oauth-v2-1`), RFC 7636 (*PKCE*), & IETF OAuth 2.0 for Browser-Based Applications (BFF pattern)

## 1. HTTP/2 vs. HTTP/3 over QUIC & TLS 1.3 (RFC 9000, RFC 9114, RFC 8446)

1. **TCP Head-of-Line (HoL) Blocking vs. Independent QUIC Streams:**
   - **HTTP/2 over TCP:** Although HTTP/2 multiplexes concurrent streams at the application layer, TCP exposes a single ordered byte stream. Loss of any single TCP segment stalls delivery of all multiplexed HTTP/2 streams until retransmission completes (transport-layer Head-of-Line blocking).
   - **HTTP/3 over QUIC (RFC 9000 / RFC 9114):** Runs over UDP with transport-level stream multiplexing and per-stream flow control. Packet loss in one UDP datagram stalls only the stream(s) whose frames were inside that lost packet; independent streams continue delivering out-of-order relative to the lost stream.
2. **Handshake Latency (1-RTT Merged vs. 2-RTT TCP+TLS) & 0-RTT Replay Caveat:**
   - **TCP + TLS 1.3 (RFC 8446):** Requires 1 RTT for the TCP 3-way handshake (`SYN`/`SYN-ACK`/`ACK`) before TLS 1.3 begins its 1-RTT key exchange (2 RTT total before application data, or 1 RTT for TCP + 0-RTT TLS resumption).
   - **QUIC + Embedded TLS 1.3 (RFC 9000 / RFC 9001):** Integrates TLS 1.3 handshake messages inside QUIC `CRYPTO` frames during connection establishment, achieving authenticated, encrypted transport + HTTP/3 setup in **1 RTT** on initial connections.
   - **0-RTT Early Data Caveat (RFC 8446 §2.3 / RFC 9000):** Resumed sessions can send early data on the first flight (0 RTT), but 0-RTT data is **not replay-protected** by the TLS/QUIC layer. Servers MUST restrict 0-RTT early data strictly to safe, idempotent requests (e.g., `GET`/`HEAD` without side effects) or enforce single-use anti-replay tokens.
3. **Connection ID (CID) Migration Across Network Switches:**
   - TCP identifies connections by the 4-tuple `(src_ip, src_port, dst_ip, dst_port)`; switching from Wi-Fi to cellular changes `src_ip`, breaking the connection and forcing full teardown + re-handshake.
   - QUIC decouples connection identity from network 4-tuples using variable-length **Connection IDs (CIDs)** (`0`–`20` bytes in v1). When a client roams across Wi-Fi/cellular interfaces or NAT rebindings, QUIC validates path reachability (`PATH_CHALLENGE`/`PATH_RESPONSE`) and migrates the live encrypted session seamlessly without re-handshaking.

## 2. W3C Content Security Policy (CSP) Level 3 & Trusted Types

1. **Nonce-Based Strict CSP (`'strict-dynamic'`) vs. Brittle Host Allowlists:**
   - Legacy host-based `script-src` allowlists fail routinely against open redirects, JSONP endpoints, or hosted libraries on allowlisted CDNs.
   - **CSP Level 3 Strict Policy:** Uses per-response cryptographically random nonces (`'nonce-<random>'`) paired with `'strict-dynamic'` (with `object-src 'none'` and `base-uri 'none'`):
     - `'strict-dynamic'` disables host/domain allowlists and `'self'`/`'unsafe-inline'` for scripts, trusting only scripts carrying a valid per-request nonce/hash and propagating trust transitively to child scripts dynamically loaded by an already-trusted script.
2. **DOM XSS Sink Defense via W3C Trusted Types:**
   - Even with strict CSP blocking inline `<script>` tags, DOM XSS persists when untrusted strings reach injection sinks (`element.innerHTML`, `document.write()`, `eval()`, `script.src`, `Range.createContextualFragment`).
   - **Enforcement Header:** `Content-Security-Policy: require-trusted-types-for 'script'; trusted-types <policy-allowlist>;`
   - **Typed Sink Contract:** Browsers reject raw `string` assignments to covered DOM sinks (`TypeError`) unless wrapped in a `TrustedHTML`, `TrustedScript`, or `TrustedScriptURL` object produced by a named `trustedTypes.createPolicy(name, { createHTML, createScript, createScriptURL })` sanitizer/validator—centralizing XSS audit surface to explicit policy factories.

## 3. OAuth 2.1, PKCE (RFC 7636) & Backend-for-Frontend (BFF) Pattern

1. **Mandatory PKCE & `S256` Challenge (OAuth 2.1 / RFC 7636):**
   - OAuth 2.1 deprecates the Implicit grant (`response_type=token`) and mandates **Proof Key for Code Exchange (PKCE)** for public clients (and recommends it for confidential clients) to prevent authorization code interception/injection.
   - **Cryptographic Parameters (RFC 7636 §4.1–4.2):**
     - `code_verifier`: High-entropy cryptographic random string of **43–128 characters** from the unreserved set `[A-Z] / [a-z] / [0-9] / "-" / "." / "_" / "~"` (e.g., 32 random octets base64url-encoded = 43 chars).
     - `code_challenge`: `BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))` with `code_challenge_method=S256`. The `plain` method is **deprecated / forbidden** in OAuth 2.1.
2. **Backend-for-Frontend (BFF) Token Isolation vs. Browser `localStorage`:**
   - Storing OAuth access or refresh tokens in `localStorage`, `sessionStorage`, or JS-accessible memory exposes them to exfiltration by any XSS payload or compromised third-party dependency.
   - **BFF Architecture:** A confidential server-side proxy on the application origin executes the OAuth authorization code + PKCE + client-secret exchange, retains access/refresh tokens strictly server-side, and issues the browser only an opaque session cookie flagged `HttpOnly; Secure; SameSite=Lax` (or `Strict`, optionally with `__Host-` prefix), eliminating browser-side token theft via XSS while mitigating CSRF.
