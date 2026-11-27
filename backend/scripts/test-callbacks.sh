#!/usr/bin/env bash
# Sends fake Applink messages to our receivers and checks each answer.
# The fake messages are copied from the Applink plugin's own test script
# (applink plugin: scripts/test-callbacks.sh), adjusted for our secret-word addresses.
#
# Usage:
#   bash scripts/test-callbacks.sh <base address including the secret word>
# Examples:
#   bash scripts/test-callbacks.sh http://127.0.0.1:3000/api/applink/localtest-secret
#   bash scripts/test-callbacks.sh https://20-205-33-144.sslip.io/api/applink/<secret>
#
# Every real Applink message must get HTTP 200 with {"statusCode":"S1000",...},
# even broken ones. A wrong secret word must get 404 "Not found".
set -uo pipefail

BASE="${1:?Give the base address including the secret word, e.g. http://127.0.0.1:3000/api/applink/<secret>}"
ORIGIN=$(printf '%s' "$BASE" | sed -E 's#^(https?://[^/]+).*#\1#')
WRONG_BASE=$(printf '%s' "$BASE" | sed -E 's#/[^/]+$#/wrong-secret-word#')
APP_ID="APP_000029"
PASS=0; FAIL=0

# Sends one fake message and checks that the answer is HTTP 200 with S1000.
expect_s1000() {
  local name="$1" path="$2" body="$3" out status response
  printf '  %-44s' "$name"
  out=$(curl -sS --max-time 15 -w '\n%{http_code}' -X POST "$BASE$path" \
    -H 'Content-Type: application/json;charset=utf-8' --data-binary "$body" 2>&1)
  status=$(printf '%s' "$out" | tail -1)
  response=$(printf '%s' "$out" | sed '$d')
  if [ "$status" = "200" ] && printf '%s' "$response" | grep -q '"S1000"'; then
    echo "OK   (200 S1000)"; PASS=$((PASS+1))
  else
    echo "FAIL (HTTP $status: $response)"; FAIL=$((FAIL+1))
  fi
}

# Requests an address and checks that the answer has the expected HTTP status code.
expect_status() {
  local name="$1" method="$2" url="$3" want="$4" status
  printf '  %-44s' "$name"
  status=$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' -X "$method" "$url" \
    -H 'Content-Type: application/json' --data-binary '{}' 2>&1)
  if [ "$status" = "$want" ]; then
    echo "OK   ($status)"; PASS=$((PASS+1))
  else
    echo "FAIL (got $status, wanted $want)"; FAIL=$((FAIL+1))
  fi
}

echo
echo "Testing Applink receivers at: ${BASE%/*}/<secret>"
echo
echo "Real Applink messages:"
expect_s1000 "Patient SMS (MO)" /sms/receive \
  "{\"version\":\"1.0\",\"applicationId\":\"$APP_ID\",\"sourceAddress\":\"tel:8801959979376\",\"message\":\"SERIAL STOP\",\"requestId\":\"22607072011552911\",\"encoding\":\"0\"}"
expect_s1000 "Delivery report (DELIVERED)" /sms/report \
  '{"destinationAddress":"tel:8801959979376","timeStamp":"20120113082110","requestId":"MSG_000111","deliveryStatus":"DELIVERED"}'
expect_s1000 "Delivery report (short spelling DELIVRD)" /sms/report \
  '{"destinationAddress":"tel:8801959979376","timeStamp":"1201130821","requestId":"MSG_000112","deliveryStatus":"DELIVRD"}'
expect_s1000 "Delivery report sent to SMS address" /sms/receive \
  '{"destinationAddress":"tel:8801959979376","timeStamp":"20120113082110","requestId":"MSG_000113","deliveryStatus":"DELIVERED"}'
expect_s1000 "Subscription: joined" /subscription/notify \
  "{\"timeStamp\":\"20120113082110\",\"version\":\"1.0\",\"applicationId\":\"$APP_ID\",\"password\":\"TEST-PASSWORD-MUST-BE-HIDDEN\",\"subscriberId\":\"tel:8801973579363\",\"frequency\":\"monthly\",\"status\":\"REGISTERED\"}"
expect_s1000 "Subscription: left" /subscription/notify \
  "{\"timeStamp\":\"20120113082111\",\"version\":\"1.0\",\"applicationId\":\"$APP_ID\",\"password\":\"TEST-PASSWORD-MUST-BE-HIDDEN\",\"subscriberId\":\"tel:8801973579363\",\"frequency\":\"monthly\",\"status\":\"UNREGISTERED\"}"
expect_s1000 "Payment finished (paid in full)" /caas/charging-notification \
  '{"timeStamp":"15-Nov-2023 11:55","TotalAmount":"5.00","externalTrxId":"256091234","balanceDue":"0","statusDetail":"Request was Successfully processed, Due amount fully paid.","currency":"BDT","version":"1.0","internalTrxId":"9111511550014764","paidAmount":"5.00","referenceId":"8801422222550170004932307900016","statusCode":"S1000"}'
expect_s1000 "Payment finished (partly paid)" /caas/charging-notification \
  '{"timeStamp":"15-Nov-2023 11:57","TotalAmount":"5.00","externalTrxId":"256091235","balanceDue":"2.00","statusDetail":"Partially paid.","currency":"BDT","version":"1.0","internalTrxId":"9111511570014765","paidAmount":"3.00","referenceId":"8801422222550170004932307900017","statusCode":"P1003"}'

echo
echo "Broken messages (must still get 200 S1000):"
expect_s1000 "Not valid JSON" /sms/receive '{not valid json'
expect_s1000 "Empty message" /sms/receive ''
expect_s1000 "Wrong app ID" /sms/receive \
  '{"version":"1.0","applicationId":"APP_999999","sourceAddress":"tel:8801959979376","message":"x","requestId":"r1","encoding":"0"}'
expect_s1000 "Long message (5,000 letters)" /sms/receive \
  "{\"version\":\"1.0\",\"applicationId\":\"$APP_ID\",\"sourceAddress\":\"tel:8801959979376\",\"message\":\"$(printf 'A%.0s' $(seq 1 5000))\",\"requestId\":\"r2\",\"encoding\":\"0\"}"
expect_s1000 "Huge message (over the 100 KB limit)" /sms/receive \
  "{\"message\":\"$(head -c 150000 /dev/zero | tr '\0' 'B')\"}"

echo
echo "Outsiders (must be turned away):"
expect_status "Wrong secret word" POST "$WRONG_BASE/sms/receive" 404
expect_status "Unknown address" POST "$BASE/does-not-exist" 404
expect_status "Status page" GET "$ORIGIN/" 200

echo
echo "Passed: $PASS   Failed: $FAIL"
[ "$FAIL" -eq 0 ]
