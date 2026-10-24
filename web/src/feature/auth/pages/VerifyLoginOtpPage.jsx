import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCw } from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { InputField } from "../../../components/ui/InputField.jsx";
import { Button } from "../../../components/ui/Button.jsx";
import { maskEmail } from "../../../lib/maskEmail.js";
import { useAuth } from "../../../lib/useAuth.js";
import { AuthLayout } from "../AuthLayout.jsx";
import { LOGIN_OTP_EXPIRES_AT_KEY } from "../loginOtpExpiry.js";
import { useAuthFeedback } from "../useAuthFeedback.js";

function getStoredExpiry() {
  const expiresAt = Number(
    window.sessionStorage.getItem(LOGIN_OTP_EXPIRES_AT_KEY),
  );
  return Number.isFinite(expiresAt) ? expiresAt : 0;
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function VerifyLoginOtpPage() {
  const [searchParams] = useSearchParams();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [expiresAt, setExpiresAt] = useState(getStoredExpiry);
  const [secondsUntilExpiry, setSecondsUntilExpiry] = useState(() =>
    Math.max(0, Math.ceil((getStoredExpiry() - Date.now()) / 1000)),
  );
  const navigate = useNavigate();
  const location = useLocation();
  const completeLogin = useAuth((state) => state.completeLogin);
  const resendLoginOtp = useAuth((state) => state.resendLoginOtp);
  const email = searchParams.get("email") || "";
  const maskedEmail = maskEmail(email);
  const hasExpiry = Number.isFinite(expiresAt) && expiresAt > 0;
  useAuthFeedback({ error, success: notice });

  useEffect(() => {
    const updateCountdown = () => {
      setSecondsUntilExpiry(
        Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
      );
    };
    updateCountdown();
    if (expiresAt <= Date.now()) return undefined;

    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [expiresAt]);

  return (
    <AuthLayout>
      <div className="rounded-[1.75rem] border border-[#dfe8e0] bg-white p-6 shadow-[0_24px_60px_-38px_rgba(13,47,34,0.22)] sm:p-8">
        <div className="mb-7 text-center">
          <p className="text-accent text-[11px] font-bold uppercase tracking-[0.2em]">
            Secure sign in
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.04em] text-deep sm:text-[2.2rem]">
            Check your email.
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#66756b]">
            {maskedEmail ? (
              <>
                Enter the six-digit login code sent to{" "}
                <strong className="font-semibold text-deep">
                  {maskedEmail}
                </strong>
                .
              </>
            ) : (
              "Enter the six-digit login code sent to your email address."
            )}
          </p>
        </div>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            const otp = String(formData.get("otp") || "").trim();
            const challengeToken = window.sessionStorage.getItem(
              "schoolSmisLoginChallenge",
            );
            if (!challengeToken) {
              setError(
                "Your login challenge has expired. Sign in again to request a new code.",
              );
              return;
            }
            setError("");
            setIsPending(true);
            void completeLogin({ challengeToken, otp })
              .then((user) => {
                window.sessionStorage.removeItem("schoolSmisLoginChallenge");
                window.sessionStorage.removeItem(LOGIN_OTP_EXPIRES_AT_KEY);
                const destination =
                  user.role === "ADMIN" && !user.schoolId
                    ? "/onboarding"
                    : location.state?.from?.pathname || "/overview";
                navigate(destination, {
                  replace: true,
                  state: {
                    authFeedback: {
                      type: "success",
                      message: "You are signed in successfully.",
                    },
                  },
                });
              })
              .catch((verificationError) => setError(verificationError.message))
              .finally(() => setIsPending(false));
          }}
        >
          <InputField
            id="otp"
            label="Login code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Enter 6-digit code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
          />
          <Button
            type="submit"
            variant="auth"
            size="lg"
            fullWidth
            disabled={isPending}
          >
            {isPending ? "Verifying…" : "Verify and sign in"}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Button>
          {secondsUntilExpiry > 0 ? (
            <p className="text-center text-sm text-[#66756b]">
              Your code expires in{" "}
              <span className="font-semibold text-deep">
                {formatCountdown(secondsUntilExpiry)}
              </span>
              .
            </p>
          ) : hasExpiry ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              disabled={isResending || isPending}
              onClick={() => {
                const challengeToken = window.sessionStorage.getItem(
                  "schoolSmisLoginChallenge",
                );
                if (!challengeToken) {
                  setError(
                    "Your login challenge has expired. Sign in again to request a new code.",
                  );
                  return;
                }
                setError("");
                setNotice("");
                setIsResending(true);
                void resendLoginOtp(challengeToken)
                  .then((result) => {
                    window.sessionStorage.setItem(
                      "schoolSmisLoginChallenge",
                      result.challengeToken,
                    );
                    const nextExpiry = Date.parse(result.expiresAt);
                    if (!Number.isFinite(nextExpiry)) {
                      window.sessionStorage.removeItem(
                        LOGIN_OTP_EXPIRES_AT_KEY,
                      );
                      setExpiresAt(0);
                      throw new Error(
                        "The new code was sent, but its expiry time could not be determined. Please sign in again if it expires.",
                      );
                    }
                    window.sessionStorage.setItem(
                      LOGIN_OTP_EXPIRES_AT_KEY,
                      String(nextExpiry),
                    );
                    setExpiresAt(nextExpiry);
                    setSecondsUntilExpiry(
                      Math.max(0, Math.ceil((nextExpiry - Date.now()) / 1000)),
                    );
                    setNotice("A new login code has been sent to your email.");
                  })
                  .catch((resendError) => setError(resendError.message))
                  .finally(() => setIsResending(false));
              }}
            >
              <RotateCw
                aria-hidden="true"
                className={`size-4 ${isResending ? "animate-spin" : ""}`}
              />
              {isResending ? "Resending new code…" : "Resend code"}
            </Button>
          ) : (
            <p className="text-center text-sm text-[#66756b]">
              The code expiry time is unavailable. Return to sign in to request
              a new code.
            </p>
          )}
        </form>
      </div>
      <nav
        aria-label="Authentication navigation"
        className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
      >
        <Link
          to="/auth/login"
          className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md px-1 py-1 text-xs font-semibold text-accent transition hover:text-accent-dark hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
          Return to sign in
        </Link>
      </nav>
    </AuthLayout>
  );
}
