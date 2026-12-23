# Security Policy

IntekDesk is built with a zero-trust, end-to-end encrypted architecture (`Noise_XX_25519_ChaChaPoly_BLAKE2s` + `Ed25519` device identities).

## Reporting a Vulnerability
If you discover a security vulnerability in `core/`, `server/`, `host/`, `desktop/`, `android/`, or `website/`:
1. **Do not** open a public GitHub Issue for unpatched security flaws.
2. Report privately via [GitHub Security Advisories](https://github.com/Intekhab-Ansari/intekdesk/security/advisories/new).
3. Include steps to reproduce, affected version, and impact.

## Verifying Official Downloads
Every official release on [GitHub Releases](https://github.com/Intekhab-Ansari/intekdesk/releases) includes `SHA256SUMS` files generated directly by GitHub Actions CI.
