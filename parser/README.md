# B3D conversion worker

This small server-side command wraps the BAZIS reader from **dowel-craft** (MIT).
It converts B3D into OBJ for the browser viewer. It is deliberately isolated from
the Next.js process; uploaded files are treated as untrusted input.

The upstream project is early alpha. Validate dimensions and part completeness
against the original BAZIS project before production use.

Upstream: https://github.com/shoman4eg/dowelcraft
License: MIT; see the upstream LICENSE and preserve its notice.
