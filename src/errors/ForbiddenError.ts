export class ForbiddenError extends Error {
  readonly statusCode = 403;
  readonly code = "FORBIDDEN";

  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}
