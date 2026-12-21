import os
import hmac
import hashlib
import json
from urllib.parse import quote
import requests


class OrixPay:
    """Official ORIXPAY Python SDK v2.1.0"""

    def __init__(self, secret_key: str, base_url: str = None):
        if not secret_key or not str(secret_key).startswith("oxsk_"):
            raise ValueError("Invalid secret key. Must start with oxsk_")
        self.secret_key = secret_key
        host = (base_url or os.environ.get("ORIXPAY_URL") or "http://localhost:3000").rstrip("/")
        self.base_url = host if host.endswith("/api/v1") else f"{host}/api/v1"

    def create_payment(
        self,
        amount: float,
        order_id: str = None,
        description: str = None,
        customer_email: str = None,
        expiry_minutes: int = 5,
        customer_name: str = None,
    ):
        headers = {"Authorization": f"Bearer {self.secret_key}", "Content-Type": "application/json"}
        payload = {
            "amount": amount,
            "order_id": order_id,
            "description": description,
            "customer_email": customer_email,
            "customer_name": customer_name,
            "expires_in_minutes": int(expiry_minutes or 5),
        }
        return requests.post(
            f"{self.base_url}/payments",
            json={k: v for k, v in payload.items() if v is not None},
            headers=headers,
            timeout=15,
        ).json()

    def get_payment(self, payment_id):
        headers = {"Authorization": f"Bearer {self.secret_key}"}
        return requests.get(f"{self.base_url}/payments/{quote(str(payment_id), safe='')}", headers=headers, timeout=15).json()

    def list_payments(self, limit: int = 25):
        headers = {"Authorization": f"Bearer {self.secret_key}"}
        return requests.get(f"{self.base_url}/payments?limit={int(limit)}", headers=headers, timeout=15).json()

    def verify_by_utr(self, checkout_token: str, utr: str):
        headers = {"Authorization": f"Bearer {self.secret_key}", "Content-Type": "application/json"}
        return requests.post(
            f"{self.base_url}/payments/{quote(str(checkout_token), safe='')}/verify-utr",
            json={"utr": str(utr).strip()},
            headers=headers,
            timeout=15,
        ).json()

    def get_wallet_balance(self):
        headers = {"Authorization": f"Bearer {self.secret_key}"}
        return requests.get(f"{self.base_url}/wallet", headers=headers, timeout=15).json()

    @staticmethod
    def verify_webhook_signature(raw_body: str, signature_header: str, timestamp_header: str, webhook_secret: str) -> bool:
        if not signature_header or not timestamp_header or not webhook_secret:
            return False
        raw = raw_body.decode("utf-8") if isinstance(raw_body, (bytes, bytearray)) else str(raw_body or "")
        expected = "sha256=" + hmac.new(
            webhook_secret.encode("utf-8"),
            f"{timestamp_header}.{raw}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(str(signature_header), expected)

    @staticmethod
    def parse_webhook_event(raw_body: str, signature_header: str, timestamp_header: str, webhook_secret: str) -> dict:
        if not OrixPay.verify_webhook_signature(raw_body, signature_header, timestamp_header, webhook_secret):
            raise ValueError("Invalid ORIXPAY webhook signature")
        raw = raw_body.decode("utf-8") if isinstance(raw_body, (bytes, bytearray)) else str(raw_body or "{}")
        return json.loads(raw)
