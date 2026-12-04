import {
  decodeCreationOptions,
  decodeRequestOptions,
  isPlatformAuthenticatorAvailable,
  isWebAuthnAvailable,
  serializeCredential,
} from "~/utils/webauthn";
import { apiRequest } from "~/utils/api";

type WebAuthnStatus = {
  supported: boolean;
  has_passkeys: boolean;
};

type LoginOptionsResponse = Record<string, unknown> & {
  session_token: string;
};

type AuthSessionResponse = {
  access_token: string;
  role?: string;
  user?: {
    id: number;
    name: string;
    email: string;
    role?: string;
  };
};

export const useWebAuthn = () => {
  const getStatus = () => apiRequest<WebAuthnStatus>("/webauthn/status");

  const registerPasskey = async (deviceName?: string) => {
    if (!isWebAuthnAvailable()) {
      throw new Error("WebAuthn wird in diesem Browser nicht unterstützt");
    }

    const options = await apiRequest<Record<string, unknown>>("/webauthn/register/options", {
      method: "POST",
      auth: true,
    });

    const credential = (await navigator.credentials.create({
      publicKey: decodeCreationOptions(options) as PublicKeyCredentialCreationOptions,
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error("Passkey-Erstellung abgebrochen");
    }

    return apiRequest<{ message?: string }>("/webauthn/register/verify", {
      method: "POST",
      auth: true,
      body: {
        credential: serializeCredential(credential),
        device_name: deviceName,
      },
    });
  };

  const loginWithPasskey = async () => {
    if (!isWebAuthnAvailable()) {
      throw new Error("WebAuthn wird in diesem Browser nicht unterstützt");
    }

    const options = await apiRequest<LoginOptionsResponse>("/webauthn/login/options", {
      method: "POST",
    });

    const { session_token: sessionToken, ...publicKeyOptions } = options;

    const credential = (await navigator.credentials.get({
      publicKey: decodeRequestOptions(publicKeyOptions) as PublicKeyCredentialRequestOptions,
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error("Anmeldung abgebrochen");
    }

    return apiRequest<AuthSessionResponse>("/webauthn/login/verify", {
      method: "POST",
      body: {
        session_token: sessionToken,
        credential: serializeCredential(credential),
      },
    });
  };

  const listCredentials = () =>
    apiRequest<{ credentials: Array<{ id: number; device_name?: string | null }> }>("/webauthn/credentials", {
      auth: true,
    });

  return {
    getStatus,
    registerPasskey,
    loginWithPasskey,
    listCredentials,
    isWebAuthnAvailable,
    isPlatformAuthenticatorAvailable,
  };
};
