# BioNotifier Webhook & Command Reference

## Signed Punch Batch (`punch.created`)

Headers:
- `X-BioNotifier-Batch-Id: 4944cf12-9a39-4d02-a097-47a19b37f48e`
- `X-BioNotifier-Timestamp: 1766203860`
- `X-BioNotifier-Signature: <lowercase hex hmac-sha256 of timestamp + "." + rawBody>`

Body:
```json
{
  "event": "punch.created",
  "batch_id": "4944cf12-9a39-4d02-a097-47a19b37f48e",
  "punches": [
    {
      "id": "0b9f5a1bcd411ca7ff7bfdfca2f9be7fc99803173d0720ee2fc7eedc540d4f74",
      "device_id": "12",
      "serial": "AEXY182960104",
      "pin": "01042",
      "at": "2026-12-20T04:11:00Z",
      "status": 0,
      "verify": 15,
      "work_code": null
    }
  ]
}
```

Required Acknowledgement (`HTTP 200`):
```json
{
  "accepted": true,
  "batch_id": "4944cf12-9a39-4d02-a097-47a19b37f48e"
}
```

## ADMS Direction Decoding (Frappe/eSSL Default)
- `0, 3, 4` → `IN`
- `1, 2, 5` → `OUT`

## ADMS Verify Codes
- `0` automatic, `1` fingerprint, `2` user ID, `3` password, `4` card, `15` face, `21` finger vein, `25` palm, `200` other.
