export class PaymentError extends Error {
  readonly statusCode = 402;
  readonly code = "PAYMENT_FAILED";

  constructor(message: string) {
    super(message);
    this.name = "PaymentError";
  }
}
