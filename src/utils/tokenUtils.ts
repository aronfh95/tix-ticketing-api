import jwt from "jsonwebtoken";

const TOKEN_EXPIRATION = "1h";

export function generateAccessToken(userId: string): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("Missing required environment variable: JWT_SECRET");
  }

  return jwt.sign({}, secret, {
    subject: userId,
    expiresIn: TOKEN_EXPIRATION,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("Missing required environment variable: JWT_SECRET");
  }

  const decoded = jwt.verify(token, secret, {
    algorithms: ["HS256"],
  });

  if (typeof decoded === "string" || !decoded.sub) {
    throw new jwt.JsonWebTokenError("Invalid token payload");
  }

  return decoded.sub;
}
