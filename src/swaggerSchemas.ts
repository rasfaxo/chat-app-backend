// Central OpenAPI component schemas used by swagger-jsdoc setup
export = {
  ErrorResponse: {
    type: "object",
    properties: {
      status: { type: "string", example: "error" },
      message: { type: "string" },
      code: { type: "string", nullable: true },
      requestId: { type: "string" },
    },
  },
  RegisterRequest: {
    type: "object",
    required: ["name", "email", "password"],
    properties: {
      name: { type: "string" },
      email: { type: "string", format: "email" },
      password: { type: "string", minLength: 6 },
    },
  },
  LoginRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", format: "email" },
      password: { type: "string" },
    },
  },
  RefreshRequest: {
    type: "object",
    required: ["refreshToken"],
    properties: { refreshToken: { type: "string" } },
  },
  AuthBruteForceError: {
    type: "object",
    properties: {
      status: { type: "string", example: "error" },
      message: {
        type: "string",
        example: "Too many failed login attempts. Try later",
      },
      code: { type: "string", example: "BRUTE_FORCE_LOCK" },
      requestId: { type: "string" },
    },
  },
  Session: {
    type: "object",
    properties: {
      id: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      expiresAt: { type: "string", format: "date-time" },
      revokedAt: { type: "string", format: "date-time", nullable: true },
      revokedReason: { type: "string", nullable: true },
      active: { type: "boolean" },
      replacedByToken: { type: "boolean" },
    },
  },
  SessionsResponse: {
    type: "object",
    properties: {
      sessions: {
        type: "array",
        items: { $ref: "#/components/schemas/Session" },
      },
    },
  },
  LogoutRequest: {
    type: "object",
    required: ["refreshToken"],
    properties: { refreshToken: { type: "string" } },
  },
  TokenPair: {
    type: "object",
    properties: {
      accessToken: { type: "string" },
      refreshToken: { type: "string" },
      expiresIn: { type: "integer" },
    },
  },
  AuthResponse: {
    type: "object",
    properties: {
      user: { $ref: "#/components/schemas/User" },
      tokens: { $ref: "#/components/schemas/TokenPair" },
    },
  },
  TokenResponse: {
    type: "object",
    properties: { tokens: { $ref: "#/components/schemas/TokenPair" } },
  },
  User: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      email: { type: "string", format: "email" },
      avatarUrl: { type: "string", nullable: true },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  Participant: {
    type: "object",
    properties: {
      id: { type: "string" },
      userId: { type: "string" },
      role: { type: "string", enum: ["ADMIN", "MEMBER"] },
    },
  },
  Message: {
    type: "object",
    properties: {
      id: { type: "string" },
      conversationId: { type: "string" },
      senderId: { type: "string" },
      content: { type: "string" },
      messageType: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      deletedAt: { type: "string", format: "date-time", nullable: true },
    },
  },
  Conversation: {
    type: "object",
    properties: {
      id: { type: "string" },
      isGroup: { type: "boolean" },
      name: { type: "string", nullable: true },
      participants: {
        type: "array",
        items: { $ref: "#/components/schemas/Participant" },
      },
      lastMessage: { $ref: "#/components/schemas/Message" },
      unreadCount: { type: "integer" },
    },
  },
  Pagination: {
    type: "object",
    properties: {
      page: { type: "integer" },
      limit: { type: "integer" },
      total: { type: "integer" },
    },
  },
  CreateConversationRequest: {
    type: "object",
    required: ["participantsIds", "isGroup"],
    properties: {
      participantsIds: { type: "array", items: { type: "string" } },
      isGroup: { type: "boolean" },
      name: { type: "string" },
    },
  },
  AddParticipantRequest: {
    type: "object",
    required: ["userId"],
    properties: { userId: { type: "string" } },
  },
  SendMessageRequest: {
    type: "object",
    required: ["conversationId", "content", "messageType"],
    properties: {
      conversationId: { type: "string" },
      content: { type: "string" },
      messageType: { type: "string", enum: ["TEXT", "IMAGE", "SYSTEM"] },
    },
  },
};
