import jwt, { SignOptions } from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { JWTPayload, AuthTokens } from "../types";
import { ENV } from "../config/env";

export class AuthUtils {
  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  static async comparePassword(
    password: string,
    hashedPassword: string
  ): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  static generateAccessToken(payload: JWTPayload): string {
    const options: SignOptions = {
      expiresIn: ENV.JWT_ACCESS_EXPIRES_IN as any,
    };
    return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, options);
  }

  static generateRefreshToken(payload: JWTPayload): string {
    const options: SignOptions = {
      expiresIn: ENV.JWT_REFRESH_EXPIRES_IN as any,
    };
    return jwt.sign(payload, ENV.JWT_REFRESH_SECRET, options);
  }

  static generateTokens(payload: JWTPayload): AuthTokens {
    return {
      accessToken: this.generateAccessToken(payload),
      refreshToken: this.generateRefreshToken(payload),
    };
  }

  static verifyAccessToken(token: string): JWTPayload {
    return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as JWTPayload;
  }

  static verifyRefreshToken(token: string): JWTPayload {
    return jwt.verify(token, ENV.JWT_REFRESH_SECRET) as JWTPayload;
  }
}
