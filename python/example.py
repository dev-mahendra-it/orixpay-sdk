"""
ORIXPAY Python SDK Example
Run: ORIXPAY_SECRET_KEY=oxsk_test_... ORIXPAY_URL=https://pay.yourdomain.com python3 python/example.py
"""
import os
import time
from orixpay import OrixPay


def main():
    secret_key = os.environ.get("ORIXPAY_SECRET_KEY", "oxsk_test_YOUR_SECRET_KEY")
    base_url = os.environ.get("ORIXPAY_URL", "https://pay.yourdomain.com")

    client = OrixPay(secret_key=secret_key, base_url=base_url)

    # 1. Create a UPI payment link with 5-minute QR expiry
    payment = client.create_payment(
        amount=499,
        order_id=f"ORD_{int(time.time())}",
        description="Order #101",
        customer_email="customer@example.com",
        expiry_minutes=5,
    )
    print("Checkout Response:", payment)

    # 2. Fetch payment details & wallet balance
    if payment.get("id"):
        print("Payment Status:", client.get_payment(payment["id"]))
    print("Wallet Balance:", client.get_wallet_balance())

    # 3. Verify webhook signature
    is_valid = OrixPay.verify_webhook_signature(
        raw_body='{"event":"payment.success"}',
        signature_header="sha256=replace_with_X-ORIXPAY-Signature_header",
        timestamp_header="replace_with_X-ORIXPAY-Timestamp_header",
        webhook_secret=os.environ.get("ORIXPAY_WEBHOOK_SECRET", "whsec_YOUR_WEBHOOK_SECRET"),
    )
    print("Webhook Valid:", is_valid)


if __name__ == "__main__":
    main()
