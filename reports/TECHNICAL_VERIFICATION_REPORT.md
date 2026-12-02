# Technical Verification Report — Primary Upstream Sources & Claim Classification

This report separates **Verified Upstream Behavior** (checked directly against upstream docs, source issues, and repository `LICENSE`/`COPYING` files) from **Proposed Architecture**, **Assumptions (Weeks 1–2 Discovery)**, and **Unvalidated PoC Dependencies (Weeks 3–10)**.

---

## 1. Epistemic Classification Standard

| Classification | Definition | Presentation Treatment |
|---|---|---|
| **Verified Upstream Behavior** | Documented feature, CLI behavior, bug report, default configuration, or SPDX license text directly verified against primary vendor/OSS documentation or repo license files. | Stated as factual software behavior with explicit version/repo reference. |
| **Proposed Architecture** | SmartAvatar B.V. design choices combining verified OSS tools into a site-to-cloud system (e.g., 72h SVID TTL, 48h `not_after`, SQLCipher WAL Forwarder, 12-week schedule). | Explicitly framed as proposed target architecture and quantified pass criteria. |
| **Assumption** | Environmental, organizational, or hardware condition not yet audited on live sites (e.g., Delft & Gazipur hosts, NATO/firewall UDP `:51820`, existing PLC protocol mix, TPM 2.0 availability). | Listed on Slide 14 for Weeks 1–2 Discovery confirmation before production build. |
| **PoC Dependency** | Cross-component interaction whose exact version-to-version runtime compatibility has not yet been tested in an integrated lab. | Highlighted with `PoC DEP` badges on Slides 3, 5, 12, 14 and scheduled for Weeks 3–7 PoC verification. |

---

## 2. Claim-by-Claim Verification Matrix (Issues 1–9)

### Issue 1 — Open Policy Agent (`v1.23.x`) Offline Bundles & Split Rules
- **Verified Upstream Behavior** ([openpolicyagent.org/docs/latest/management-bundles](https://www.openpolicyagent.org/docs/latest/management-bundles/)):
  - Bundle signing (`.signatures.json`) validates file payload integrity and JWT issuance metadata (`iat`), but **does not enforce an automatic expiration TTL** on cached bundles by itself.
  - Enabling `persist: true` stores the latest verified bundle on disk across restarts (`persistence_directory`), keeping evaluation local when control planes are offline.
  - Rego v1 (`import rego.v1`) exposes bundle manifest metadata via `data.system.bundle.metadata` and epoch nanosecond timestamps via `time.now_ns()`.
- **Proposed Architecture:**
  - Separate online central Rego rule (`input.context.wan == "online"`, MFA, site membership) from bounded offline local rule (`wan == "offline"`, `local_only == true`, `clock_trusted == true`, `(time.now_ns()/1000000000) < data.system.bundle.metadata.not_after`, `not input.device.id in data.local_denylist`, `assurance != "low"`).
  - Embed 48-hour `metadata.not_after` during CI bundle builds with hourly online sync (guaranteeing `>=44h` offline runway) plus authenticated NTP on reconnect before opening central rules.
- **Assumption:** Edge hardware provides a monotonic/battery-backed RTC with bounded drift so `clock_trusted` tamper detection holds offline.

### Issue 2 — Eclipse Mosquitto (`v2.1.x`) Live Kill vs. TLS CRL Reload
- **Verified Upstream Behavior** ([mosquitto.org/man/mosquitto-conf-5.html](https://mosquitto.org/man/mosquitto-conf-5.html)):
  - Dynamic Security plugin (`dynsec`) command `disableClient <username>` terminates active connected client sessions immediately and rejects subsequent connections; `use_identity_as_username true` binds the X.509 certificate CN to the `dynsec` username.
  - TLS `crlfile` checks occur during TLS handshakes, not retroactively on already-established TCP sockets; upstream issues (`eclipse-mosquitto/mosquitto` `#524`, `#2916`) document OpenSSL CRL reload caveats on `SIGHUP` across certain versions/setups without daemon restart.
  - Raw Mosquitto persistence (`mosquitto.db`) is an unencrypted binary file on disk.
- **Proposed Architecture:** Treat `dynsec disableClient <CN>` as immediate live socket containment during incident response, append the compromised serial to local denylist + `crlfile`, and trigger a controlled Mosquitto restart fallback rather than relying unverified on `SIGHUP`.
- **PoC Dependency (Week 7):** Validate `crlfile` live reload vs. controlled restart latency and client reconnect storm behavior on target `Mosquitto 2.1.x` build.

### Issue 3 — Audit Log Integrity (`SHA-256` Hash Chain + TPM Checkpoints)
- **Verified Upstream Behavior:** Purely local cryptographic hash chaining detects uncoordinated appends/edits but cannot stop a privileged `root` attacker on the host from rewriting the tail and recomputing local chain hashes before external synchronization.
- **Proposed Architecture:** Combine monotonic sequence numbers (`seq_no`) and local SHA-256 chains with periodic TPM 2.0-signed tip checkpoints replicated inside SQLCipher WAL over WireGuard + SPIRE mTLS into Delft OpenSearch/Wazuh, where central verification flags signature mismatches and missing sequence ranges.

### Issue 4 — Telemetry Path (`Mosquitto` → `Edge Forwarder` → `SQLCipher` → `Twin Core`)
- **Verified Upstream Behavior:** `SQLCipher 4.21.x` provides AES-256 transparent page encryption over SQLite WAL databases; raw Mosquitto bridging lacks AES-256 disk encryption and semantic alert-over-sensor priority shedding.
- **Proposed Architecture:** Explicit 8-stage pipeline (`Sensors/PLCs → Edge Gateway → Mosquitto :8883 → Dedicated Edge Forwarder → SQLCipher AES-256 WAL → WireGuard + SVID mTLS → Cloud Ingest → Twin Core`). WAL marks rows `acked` strictly after application-level Cloud Ingestion batch acknowledgment; retries use `(device_id, msg_uuid)` deduplication and `seq_no` ordering with safety/audit drained before `backfill=true` telemetry.

### Issue 5 — PKI Custody (`OpenBao 2.7.x` × `Step-CA 0.30.x`)
- **Verified Upstream Behavior:** `Step-CA` ([smallstep.com/docs/step-ca](https://smallstep.com/docs/step-ca/)) supports `authority.type = "vaultcas"` to operate as a Registration Authority forwarding CSR signing requests to a HashiCorp Vault / OpenBao PKI mount without holding intermediate CA private keys locally; complete `ca_chain` up to Root CA is required for TLS validation.
- **Proposed Architecture:** `Offline Root CA (sec-admin) → OpenBao 2.7.x KMS-unsealed Int. CAs (pki_int, pki_spire) → Step-CA vaultcas RA (7d device certs, ACME/JWK/TPM)`.
- **PoC Dependency (Week 3):** End-to-end API compatibility, `ca_chain` formatting, and `/1.0/crl` vs. `/v1/pki_int/crl` synchronization between **Step-CA `v0.30.x`** and **OpenBao `v2.7.x`** MUST be validated in Week 3 PoC before production buildout.

### Issue 6 — SPIRE (`v1.16.x`) Offline SVID Lifecycle & Vault UpstreamAuthority Scope
- **Verified Upstream Behavior** ([spiffe.io/docs/latest/spire-about](https://spiffe.io/docs/latest/spire-about/)):
  - Default `ca_ttl` (`24h`) and `default_x509_svid_ttl` (`1h`) rotate X.509-SVIDs at 50% TTL and fail during 24h WAN outages.
  - Using `availability_target` (minimum `24h`) requires `SVID TTL - availability_target >= 12h`.
  - SPIRE Agent persists node identity keys via `KeyManager "disk"` across reboots, whereas distributed workload SVID caches live in Agent **memory** (cleared if the Agent restarts while disconnected from SPIRE Server).
  - The OpenBao/Vault `UpstreamAuthority` plugin delegates intermediate X.509 signing but lacks `PublishJWTKey` support for federated JWT-SVID rotation across separate clusters.
- **Proposed Architecture:** Configure edge server/agents explicitly (`ca_ttl >= 168h`, `x509_svid_ttl = 72h` or `48h` with `availability_target = 24h`, `KeyManager "disk"`), mandate X.509-SVID-only workload auth (no offline JWT-SVID reliance), and document offline Agent reboot as a bounded availability risk.

---

## 3. Verified 2026 Release Trains, Licenses & Upstream URLs

| Component | Verified Version / Release | Verified SPDX License (`LICENSE`/`COPYING`) | Commercial Duty & Upstream Source |
|---|---|---|---|
| **Keycloak** | `26.8.x` (`26.8.2`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE.txt](https://github.com/keycloak/keycloak/blob/main/LICENSE.txt) · [Docs](https://www.keycloak.org/documentation)) |
| **SPIRE** | `1.16.x` (`1.16.0`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE](https://github.com/spiffe/spire/blob/main/LICENSE) · [Docs](https://spiffe.io/docs/latest/spire-about/)) |
| **OpenBao** | `2.7.x` (`2.7.3`) | `MPL-2.0` | Permitted; file-level copyleft only for modified OpenBao files ([LICENSE](https://github.com/openbao/openbao/blob/main/LICENSE) · [Docs](https://openbao.org/docs/)) |
| **Step-CA** | `0.30.x` (`0.30.2`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE](https://github.com/smallstep/certificates/blob/main/LICENSE) · [Docs](https://smallstep.com/docs/step-ca/)) |
| **Envoy Proxy** | `1.40.x` (`1.40.2`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE](https://github.com/envoyproxy/envoy/blob/main/LICENSE) · [Docs](https://www.envoyproxy.io/docs/envoy/latest/)) |
| **WireGuard** | Linux `5.6+` / `wireguard-go` | `GPL-2.0` (kernel/tools) · `MIT` (Go) | Permitted; source disclosure if modified kernel/tools binaries are redistributed ([COPYING](https://git.zx2c4.com/wireguard-linux/tree/COPYING) · [Site](https://www.wireguard.com/)) |
| **OPA** | `1.23.x` (`1.23.0`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE](https://github.com/open-policy-agent/opa/blob/main/LICENSE) · [Docs](https://www.openpolicyagent.org/docs/latest/management-bundles/)) |
| **Eclipse Mosquitto** | `2.1.x` (`2.1.0`) | Dual `EPL-2.0 OR EDL-1.0` (BSD-3 equiv.) | Permitted; elect `EDL-1.0` and preserve BSD-3 notices ([LICENSE.txt](https://github.com/eclipse-mosquitto/mosquitto/blob/master/LICENSE.txt) · [Conf Man](https://mosquitto.org/man/mosquitto-conf-5.html)) |
| **Prometheus** | `3.16.x` (`3.16.0`) | `Apache-2.0` | Permitted; retain copyright & NOTICE ([LICENSE](https://github.com/prometheus/prometheus/blob/main/LICENSE)) |
| **Grafana OSS** | `13.3.x` (`13.3.2`) | `AGPL-3.0` | Permitted; Sec. 13 network source disclosure if modified & network-exposed; kept unmodified internal staff UI ([LICENSE](https://github.com/grafana/grafana/blob/main/LICENSE)) |
| **Wazuh + OpenSearch** | `4.14.x` (`4.14.11`) + `3.10.x` (`3.10.1`) | `GPL-2.0` core + `AGPL-3.0-or-later` (`src/engine/`) + `Apache-2.0` (OpenSearch) | Avoids Elastic SSPL; comply with GPL-2/AGPL-3 redistribution & Sec. 13 obligations ([Wazuh LICENSE](https://github.com/wazuh/wazuh/blob/main/LICENSE) · [OpenSearch LICENSE.txt](https://github.com/opensearch-project/OpenSearch/blob/main/LICENSE.txt)) |
| **SQLite + SQLCipher** | `4.21.x` (`4.21.0`) | `Public Domain` + `BSD-3-style` | Permitted; retain Zetetic copyright & disclaimer notices ([LICENSE.txt](https://github.com/sqlcipher/sqlcipher/blob/main/LICENSE.txt)) |
| **Consul / Vault / EMQX (Rejected Alts)** | Evaluated Alts | `BSL-1.1` (and Elastic `SSPL` for ELK) | Rejected to eliminate commercial-scale source-available restrictions (`consul`, `vault`, `emqx 5.9+` 1-node free cap). |
| **libmodbus (OT Adapter Dependency)** | Adapter library | `LGPL-2.1+` | Enforced dynamic linking / relinking object gate via CI CycloneDX/SPDX SBOM scan before gateway firmware release. |
