export class ConflictError extends Error {
  readonly statusCode = 409;
  readonly code = "CONFLICT";

  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}
