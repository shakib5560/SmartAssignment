# Technical Changelog — SmartAvatar B.V. Zero-Trust Architecture Deck & Guide

**Scope:** Audit refinement, technical corrections (Issues 1–9), Swiss visual redesign, and synchronized briefing guide update across [index.html](file:///home/dev_shakib/Projects/smartavater%20/index.html), [styles.css](file:///home/dev_shakib/Projects/smartavater%20/styles.css), [app.js](file:///home/dev_shakib/Projects/smartavater%20/app.js), and [guide.html](file:///home/dev_shakib/Projects/smartavater%20/guide.html).

---

## 1. Summary of Mandatory Technical Corrections (Issues 1–9)

| Issue | Target Slides / Files | Defect Corrected | Engineering Resolution Implemented |
|---|---|---|---|
| **1. Offline AuthZ & Split OPA Rego** | Slides 7, 10, `guide.html` | Single Rego rule required WAN connectivity, contradicting 24-hour autonomous offline promises. | Separated `import rego.v1` central online rule (`input.context.wan == "online"`, MFA, site scope) from bounded local offline rule (`wan == "offline"`, `local_only`, `clock_trusted`, `(time.now_ns()/1000000000) < data.system.bundle.metadata.not_after`, `not input.device.id in data.local_denylist`, `assurance != "low"`). Added explicit 7-operation Online vs. 24h Offline decision matrix on Slide 10. Clarified `.signatures.json` authenticity vs. 48h bundle freshness and NTP/CRL reconciliation on reconnect. |
| **2. Mosquitto Instant Kill vs. TLS CRL Reload** | Slides 4, 10, `guide.html` | Claimed SIGHUP / CRL updates immediately sever compromised active client sessions and cleanly reload CRLs in all cases. | Documented verified separation: `dynsec disableClient <CN>` (with `use_identity_as_username true`) immediately disconnects active sockets and blocks reconnects; TLS `crlfile` applies only to new handshakes and uses a verified broker restart fallback rather than blindly relying on `SIGHUP` (referencing Mosquitto CRL issues `#524` / `#2916` as a Week 7 PoC test). Added 6-step local containment → central reconciliation timeline on Slide 10. |
| **3. Audit Log Integrity Limits** | Slide 11, `guide.html` | Presented SHA-256 hash chaining alone as tamper-proof log protection. | Scoped local SHA-256 hash chaining accurately as **tamper-evident only** (a root attacker can rewrite un-replicated local entries). Added periodic TPM-signed tip checkpoints, monotonic sequence numbers, off-site replication over WireGuard + SPIRE mTLS into OpenSearch/Wazuh, central gap/signature verification, and a 5-stage audit integrity diagram (`1. Events → 2. Hash Chain → 3. Checkpoints → 4. Off-Site → 5. Verify`). |
| **4. End-to-End MQTT Telemetry Pipeline** | Slide 9, `guide.html` | High-level illustration omitted intermediate subscriber/buffer/ack/dedupe stages and encryption limits of raw broker persistence. | Replaced vague bridging with explicit 8-stage pipeline (`1. Sensors/PLCs → 2. Edge Gateway → 3. Mosquitto :8883 → 4. Dedicated Edge Forwarder → 5. SQLCipher AES-256 WAL → 6. WireGuard + SVID mTLS → 7. Cloud Ingest → 8. Twin Core`). Documented QoS 1 app-level batch ACK before `acked`, `(device_id, msg_uuid)` dedupe, `seq_no` ordering, priority drain (safety/audit > telemetry `backfill=true`), and why `mosquitto.db` bridge alone is insufficient. |
| **5. OpenBao–Step-CA Hierarchy & Key Custody** | Slides 3, 5, 12, 14, `guide.html` | Ambiguous CA ownership between Step-CA and OpenBao; understated integration unverified risk. | Defined clear PKI custody: `Offline Root CA → OpenBao Intermediate CAs (pki_int, pki_spire with KMS auto-unseal) → Step-CA (vaultcas RA frontend, no local CA private key)`. Marked `vaultcas ↔ OpenBao v2.7.x` API/CRL routing explicitly as a **PoC Dependency** (`PoC DEP` badge on Slides 3, 5, 12, 14) scheduled for Week 3 verification. |
| **6. SPIRE Offline SVID Lifecycle & Config** | Slides 5, 10, `guide.html` | Assumed SPIRE defaults survive 24h outage and conflated Agent caching with AuthZ. | Rejected 24h `ca_ttl` / 1h `SVID` defaults for edge; specified explicit config (`ca_ttl >= 168h`, `x509_svid_ttl = 72h` or `48h + availability_target = 24h`, `KeyManager "disk"`). Clarified X.509-SVID-only scope under OpenBao `UpstreamAuthority` (no `PublishJWTKey`), SPIRE Agent memory-only workload SVID cache loss on offline reboot, and the strict principle `Issuance ≠ Caching ≠ Validity ≠ Authorization`. |
| **7. Threat Model & Hardware Life-Safety Boundary** | Slide 11, `guide.html` | Needed full 10-threat industrial matrix with all required attributes and explicit OT hardware safety separation. | Expanded Slide 11 into a 10-row matrix (`T1`–`T10`) mapping **Threat (Actor + Prereq), Asset & Impact, Preventive Control, Detective & Recovery, and Residual Risk**, alongside an Attack-Surface Boundary map (`Zones A/B/C` + `Hardware Safety Boundary`) stating hardwired PLC E-stops operate independently of software/OPA. |
| **8. Phased Rollout & Measurable PoC Tests** | Slide 13, `guide.html` | Validation plan needed quantified test definitions and explicit distinction from measured lab data. | Delivered 6-phase 12-week rollout (`Wks 1–12`), Minimal Delft ↔ Gazipur PoC rig, 4 concrete engineering artifact sets (`Rego + CI`, `Svc Configs`, `IaC Code`, `Tests & SOPs`), and an 11-row PoC Validation Suite table (Inputs, Expected Behavior, Measurement & Pass/Fail Target, Evidence) explicitly watermarked **PROPOSED PASS TARGETS · NOT MEASURED RESULTS**. |
| **9. Primary License & Release Verification** | Slide 12, `guide.html` | Previous table had generic `"No (Commercial OK)"` obligation claims and wrong license metadata (e.g., Consul). | Verified 2026 release trains and upstream `LICENSE`/`COPYING` files for all 12 core tools and alternatives (`BSL-1.1` / `SSPL` avoided). Replaced `"obligation-free"` language with exact commercial duties (`Apache-2.0`, `MPL-2.0`, `GPL-2.0`, `AGPL-3.0`, `EPL-2.0 / EDL-1.0`, `Public Domain + BSD-3-style`), corrected Consul to `BSL-1.1`, clarified Wazuh GPL-2.0 core + `src/engine` AGPL-3.0 + OpenSearch Apache-2.0 split, and added CI SBOM enforcement for `libmodbus` (`LGPL-2.1+`). |

---

## 2. File-by-File Modifications

### A. [index.html](file:///home/dev_shakib/Projects/smartavater%20/index.html) (2,303 lines)
- **Slides updated:** 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 (Slide 2 artwork preserved intact; speaker notes synchronized on all updated slides).
- **Key diagram & UI fixes during visual QA pass:**
  - Replaced invalid HTML `<strong>` tags inside Slide 10's inline comparison `<svg>` with `<tspan font-weight="700">` so the SVG DOM parses properly into two clean side-by-side panels (`CONNECTED (ONLINE)` vs. `24H WAN OFFLINE (BOUNDED)`).
  - Shifted Slide 3's Layer 02 → Layer 03 black vertical connector from `x=380` to `x=505` so it no longer crosses the `LAYER 03` section heading text.
  - Replaced `justify-content: space-between` on dense multi-item cards on Slides 4, 5, 7, and 9 with `justify-content: flex-start` + `margin-top: auto` on bottom footer chips, eliminating empty vertical gaps above lists/code blocks.
  - Shortened Slide 8 box 1 wrapping label (`"Delft Twin or Gazipur API via"`) and middle tunnel endpoints (`DELFT HQ (NL)` ↔ `GAZIPUR EDGE (BD)`) so arrowheads have clean whitespace.

### B. [styles.css](file:///home/dev_shakib/Projects/smartavater%20/styles.css) (1,126 lines)
- Preserved `#F8F8F5` / `#547A96` / `#FDCB6E` / `#20252B` SmartAvatar visual system and `1280×720` fixed slide viewport.
- Added semantic badge, banner, table, and compact code helpers: `.chip-dark`, `.badge-poc`, `.badge-local`, `.badge-central`, `.split-card-head`, `.data-table.compact`, `.callout-banner`, `.callout-banner-dark`, `.callout-banner-warn`, and `.rego-code.compact`.

### C. [app.js](file:///home/dev_shakib/Projects/smartavater%20/app.js) (407 lines)
- Updated `buildOverview()` SVG `<defs>` ID prefix remapping so cloned overview slide thumbnails rewrite `url(#...)` references across `marker-start`, `marker-end`, `clip-path`, `fill`, and `stroke` attributes without colliding with main slide DOM IDs.

### D. [guide.html](file:///home/dev_shakib/Projects/smartavater%20/guide.html) (1,720 lines)
- Regenerated the entire 15-slide `const SLIDES` dataset (`2,998` English spoken words across `1,500` seconds / exact `25:00` cumulative duration) with synchronized slide titles, bilingual objectives, English spoken scripts, Bengali translations, phonetic pronunciations, and updated panel Q&As.
- Eliminated conversational filler words (`"you know"`, `"to be honest"`, `"actually"`, `"honestly"` → `0` hits verified across both `index.html` and `guide.html`).
- Added an expandable `<details>` **Verified Primary Source & License Reference Matrix (2026 Audit)** containing 21 clickable upstream doc and `LICENSE`/`COPYING` URLs.

### E. [reports/](file:///home/dev_shakib/Projects/smartavater%20/reports) & ZIP Packaging
- Generated the four formal audit & QA reports in both the conversation artifact workspace and `reports/` inside the workspace, then built and verified the standalone portable `.zip` deliverable.
