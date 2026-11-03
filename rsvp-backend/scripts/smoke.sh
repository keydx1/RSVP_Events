#!/usr/bin/env bash
# End-to-end smoke test of the Sanctum SPA cookie flow (§7.5) plus role gating.
# Usage: bash scripts/smoke.sh [base-url]
set -u

B="${1:-http://localhost:8000}"
# Sanctum only engages the session/CSRF middleware when the request looks like it
# came from a stateful SPA origin, so every call carries the frontend Origin.
ORIGIN="${2:-http://localhost:5173}"
JAR="$(mktemp)"
pass=0
fail=0

say()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok()   { pass=$((pass+1)); printf '  \033[32mPASS\033[0m %s\n' "$*"; }
bad()  { fail=$((fail+1)); printf '  \033[31mFAIL\033[0m %s\n' "$*"; }

# Fetch the CSRF cookie and echo the decoded XSRF token.
csrf() {
  curl -s -c "$JAR" -b "$JAR" -H 'Accept: application/json' \
    -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" "$B/sanctum/csrf-cookie" -o /dev/null
  # XSRF-TOKEN is URL-encoded in the jar; decode %3D -> = (and other escapes).
  grep -i 'XSRF-TOKEN' "$JAR" | awk '{print $NF}' | sed 's/%3D/=/g; s/%2F/\//g; s/%2B/+/g'
}

req() { # METHOD PATH [DATA]
  local method="$1" path="$2" data="${3:-}"
  local token; token="$(csrf)"
  local args=(-s -c "$JAR" -b "$JAR" -X "$method"
    -H 'Accept: application/json' -H 'X-Requested-With: XMLHttpRequest'
    -H "Origin: $ORIGIN" -H "Referer: $ORIGIN/" -H "X-XSRF-TOKEN: $token"
    -w '\n%{http_code}')
  [ -n "$data" ] && args+=(-H 'Content-Type: application/json' -d "$data")
  curl "${args[@]}" "$B$path"
}

reset_session() { : > "$JAR"; }

say "1) /api/health"
body="$(curl -s "$B/api/health")"
echo "$body" | grep -q '"connected":true' && ok "database connected" || bad "database not connected: $body"

say "2) CSRF cookie"
reset_session
tok="$(csrf)"
[ ${#tok} -gt 20 ] && ok "XSRF-TOKEN issued (${#tok} chars)" || bad "no XSRF token"

say "3) login as seeded admin (no role field)"
out="$(req POST /api/login '{"email":"carlalcantara22sh@gmail.com","password":"Carl@12345"}')"
echo "$out" | grep -q '"name":"admin"' && ok "admin role returned" || bad "admin login: $out"

say "4) authenticated /api/user"
out="$(req GET /api/user)"
echo "$out" | grep -q 'carlalcantara22sh@gmail.com' && ok "session cookie honoured" || bad "not authenticated: $out"

say "5) non-gmail is rejected with 422"
reset_session
out="$(req POST /api/login '{"email":"carl@yahoo.com","password":"Carl@12345"}')"
echo "$out" | grep -q 'must end with @gmail.com' && ok "gmail-only enforced" || bad "gmail rule: $out"

say "6) weak password is rejected on register"
reset_session
out="$(req POST /api/register '{"name":"Test User","email":"test@gmail.com","password":"weakpass","password_confirmation":"weakpass"}')"
echo "$out" | grep -q 'uppercase' && ok "strong password enforced" || bad "pw rule: $out"

say "7) organizer cannot reach the admin area"
reset_session
login="$(req POST /api/login '{"email":"banthings2@gmail.com","password":"Ayban@12345"}')"
echo "$login" | grep -q '"name":"organizer"' || bad "organizer login: $(echo "$login" | tail -1)"
out="$(req GET /api/admin/users)"
echo "$out" | grep -qE '403$' && ok "organizer blocked from /api/admin (403)" || bad "rbac: $(echo "$out" | tail -1)"

say "8) unauthenticated request is 401"
reset_session
out="$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: application/json' "$B/api/user")"
[ "$out" = "401" ] && ok "401 without a session" || bad "expected 401, got $out"

printf '\n\033[1m%d passed, %d failed\033[0m\n' "$pass" "$fail"
rm -f "$JAR"
[ "$fail" -eq 0 ]
