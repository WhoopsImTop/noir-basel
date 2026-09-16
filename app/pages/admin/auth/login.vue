<template>
  <div class="login">
    <div class="login__card">
      <h1 class="login__title font-heading">Admin</h1>
      <p class="login__subtitle">Anmelden</p>

      <form class="login__form" @submit.prevent="login">
        <AppField
          v-model="email"
          label="E-Mail"
          type="email"
          autocomplete="email"
          placeholder="name@noir-basel.com"
          required
        />
        <AppField
          v-model="password"
          label="Passwort"
          type="password"
          autocomplete="current-password"
          placeholder="••••••••"
          required
        />

        <p v-if="errorMessage" class="login__error" role="alert">{{ errorMessage }}</p>

        <AppButton
          variant="primary"
          size="lg"
          type="submit"
          block
          :loading="loading"
          :disabled="!email || !password"
        >
          Anmelden
        </AppButton>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ApiError } from "~/utils/api";

defineI18nRoute(false);

definePageMeta({
  title: "Login",
  description: "Login to the admin area",
  layout: false,
});

const { login: apiLogin } = useBookingApi();
const router = useRouter();

const email = ref("");
const password = ref("");
const loading = ref(false);
const errorMessage = ref("");

const login = async () => {
  loading.value = true;
  errorMessage.value = "";

  try {
    const data = await apiLogin(email.value, password.value);
    const { setSession } = useAuth();
    setSession(data);
    await router.push("/admin");
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError && error.status === 401
        ? "Falsche E-Mail oder Passwort."
        : "Anmeldung fehlgeschlagen. Bitte später erneut versuchen.";
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.login {
  --tap-min: 44px;
  --admin-gold: #8f6c3f;
  --admin-gold-bright: #d4a574;
  --admin-border: rgba(192, 192, 192, 0.22);

  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100dvh;
  padding: 1.5rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px));
  background-color: #171717;
}

.login__card {
  width: 100%;
  max-width: 26rem;
  padding: 1.75rem 1.25rem;
  border: 1px solid rgba(192, 192, 192, 0.15);
  border-radius: 0.875rem;
  background-color: #1a1a1a;
}

.login__title {
  text-align: center;
  font-size: 1.5rem;
  letter-spacing: 0.08em;
  color: #fff;
}

.login__subtitle {
  margin-top: 0.25rem;
  text-align: center;
  font-size: 0.6875rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(192, 192, 192, 0.55);
}

.login__form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.75rem;
  padding-top: 1.5rem;
  border-top: 1px solid rgba(192, 192, 192, 0.15);
}

.login__error {
  text-align: center;
  font-size: 0.8125rem;
  color: #fca5a5;
}
</style>

<style>
#usercentrics-root {
  display: none;
}

/* Login läuft ohne Admin-Layout — die iOS-Zoom-Sperre muss hier separat greifen. */
input:not([type="checkbox"]):not([type="radio"]) {
  font-size: 16px;
}
</style>
