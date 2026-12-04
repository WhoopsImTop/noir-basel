const padBase64 = (value: string) => value + "=".repeat((4 - (value.length % 4)) % 4);

export const base64UrlToBuffer = (value: string): ArrayBuffer => {
  const base64 = padBase64(value.replace(/-/g, "+").replace(/_/g, "/"));
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export const bufferToBase64Url = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

export const decodeCreationOptions = (options: Record<string, unknown>) => ({
  ...options,
  challenge: base64UrlToBuffer(String(options.challenge)),
  user: {
    ...(options.user as Record<string, unknown>),
    id: base64UrlToBuffer(String((options.user as Record<string, unknown>).id)),
  },
  excludeCredentials: Array.isArray(options.excludeCredentials)
    ? (options.excludeCredentials as Array<Record<string, unknown>>).map((item) => ({
        ...item,
        id: base64UrlToBuffer(String(item.id)),
      }))
    : [],
});

export const decodeRequestOptions = (options: Record<string, unknown>) => ({
  ...options,
  challenge: base64UrlToBuffer(String(options.challenge)),
  allowCredentials: Array.isArray(options.allowCredentials)
    ? (options.allowCredentials as Array<Record<string, unknown>>).map((item) => ({
        ...item,
        id: base64UrlToBuffer(String(item.id)),
      }))
    : [],
});

export const serializeCredential = (credential: PublicKeyCredential) => {
  const response = credential.response;

  if (response instanceof AuthenticatorAttestationResponse) {
    return {
      id: credential.id,
      rawId: bufferToBase64Url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: bufferToBase64Url(response.clientDataJSON),
        attestationObject: bufferToBase64Url(response.attestationObject),
        transports: typeof response.getTransports === "function" ? response.getTransports() : [],
      },
    };
  }

  if (response instanceof AuthenticatorAssertionResponse) {
    return {
      id: credential.id,
      rawId: bufferToBase64Url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: bufferToBase64Url(response.clientDataJSON),
        authenticatorData: bufferToBase64Url(response.authenticatorData),
        signature: bufferToBase64Url(response.signature),
        userHandle: response.userHandle ? bufferToBase64Url(response.userHandle) : null,
      },
    };
  }

  throw new Error("Unbekannter WebAuthn-Response-Typ");
};

export const isWebAuthnAvailable = () =>
  typeof window !== "undefined" &&
  typeof window.PublicKeyCredential !== "undefined" &&
  typeof navigator.credentials?.create === "function";

export const isPlatformAuthenticatorAvailable = async () => {
  if (!isWebAuthnAvailable()) return false;
  if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") {
    return true;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
};
