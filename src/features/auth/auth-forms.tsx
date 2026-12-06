'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { challengeSchema, phoneSchema, normalizePhone } from '@/shared/contracts';
import { useResource } from '@/features/common/use-resource';
import { post, ApiError } from '@/shared/lib/http';
import { safeReturn } from '@/shared/lib/navigation';
import { Button, Field, Notice, TextLink, Icon, Loading } from '@/components/ui/ui';
import { Heading } from '@/components/layout/app-shell';
import { ACCESS_CODE_VALIDITY_SECONDS } from '@/shared/domain/access-policy';
const verifiedSchema = z.object({ verified: z.boolean() });
export function AccessForm({ next }: { next: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = phoneSchema.safeParse(phone).success;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError('');
    try {
      await post('auth/challenges', challengeSchema, { phone });
      router.push(`/verificar?next=${encodeURIComponent(safeReturn(next))}`);
    } catch (error) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No pudimos solicitar el código. Intenta de nuevo.',
      );
      setBusy(false);
    }
  }
  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <span className="auth-hero">
        <Icon name="drop" size={35} />
      </span>
      <Heading
        title="Tu cuenta, a mano"
        description="Consulta tus facturas y entiende tu consumo de agua."
      />
      <Notice title="Acceso de demostración">
        WhatsApp todavía no está integrado. Usa un celular de evaluación y el código{' '}
        <strong>246816</strong>. No se enviará un mensaje real.
      </Notice>
      <Field
        label="Número de celular"
        prefix="+591"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="Ej. 7000 0000"
        value={phone}
        disabled={busy}
        onChange={(e) => {
          setPhone(normalizePhone(e.target.value));
          setError('');
        }}
        onBlur={() => setTouched(true)}
        help="Cuenta de ejemplo: 70000000. También puedes usar 70000001 (al día) o 70000002 (sin facturas)."
        error={
          touched && !valid ? 'Completa los 8 dígitos del celular, empezando por 6 o 7.' : undefined
        }
      />
      {error && (
        <Notice tone="error" focus>
          {error}
        </Notice>
      )}
      <div className="actions">
        <Button type="submit" disabled={!valid} busy={busy}>
          {busy ? 'Preparando código…' : 'Solicitar código de demostración'}
        </Button>
        <p className="step-label">Paso 1 de 2 · Acceso a la cuenta</p>
      </div>
    </form>
  );
}
export function VerifyForm({ next }: { next: string }) {
  const resource = useResource('auth/challenge', challengeSchema);
  if (resource.state.status === 'loading') return <Loading label="Recuperando verificación…" />;
  if (resource.state.status === 'error')
    return (
      <div className="stack">
        <Heading title="Solicita un código" />
        <Notice tone="error">{resource.state.error.message}</Notice>
        <TextLink href={`/acceso?next=${encodeURIComponent(next)}`}>Volver al acceso</TextLink>
      </div>
    );
  return <VerifyFields initial={resource.state.data} next={next} />;
}
function VerifyFields({
  initial,
  next,
}: {
  initial: z.infer<typeof challengeSchema>;
  next: string;
}) {
  const router = useRouter();
  const [challenge, setChallenge] = useState(initial);
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const [codeError, setCodeError] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000));
  const resendSeconds = Math.max(0, Math.ceil((Date.parse(challenge.resendAt) - now) / 1000));
  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (code.length !== 6 || !seconds) return;
    setBusy('verify');
    setError('');
    setCodeError(undefined);
    try {
      await post('auth/verify', verifiedSchema, { code, remember });
      router.replace(safeReturn(next));
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) setCodeError(error.fields?.code?.[0]);
      setError(
        error instanceof ApiError ? error.message : 'No pudimos verificar. Intenta de nuevo.',
      );
      setBusy(null);
    }
  }
  async function resend() {
    setBusy('resend');
    setError('');
    try {
      const data = await post('auth/challenges', challengeSchema, { phone: challenge.phone });
      setChallenge(data);
      setCode('');
      setCodeError(undefined);
      setTouched(false);
      setResent(true);
      setNow(Date.now());
    } catch (error) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No pudimos preparar otro código. Intenta de nuevo.',
      );
    } finally {
      setBusy(null);
    }
  }
  return (
    <form className="auth-form" onSubmit={verify} noValidate>
      <Heading
        title="Verifica tu código"
        description={`Ingresa el código de demostración para +591 ${challenge.phone}.`}
        back={`/acceso?next=${encodeURIComponent(next)}`}
        backLabel="Cambiar número"
      />
      <Notice title="Modo de demostración">
        El código de prueba es <strong>246816</strong>. No se envió un WhatsApp.
      </Notice>
      <Field
        label="Código de verificación"
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="Código de 6 dígitos"
        maxLength={6}
        value={code}
        disabled={busy !== null}
        onChange={(e) => {
          setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
          setError('');
          setCodeError(undefined);
        }}
        onBlur={() => setTouched(true)}
        error={
          codeError ??
          (touched && code.length !== 6 ? 'Completa los 6 dígitos del código.' : undefined)
        }
        help={`Tienes ${ACCESS_CODE_VALIDITY_SECONDS / 60} minutos. Puedes pegar el código completo. Si vence, solicita otro sin volver a escribir tu celular.`}
      />
      <label className="check-row">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          disabled={busy !== null}
        />
        Recordar este dispositivo durante 30 días
      </label>
      <div className="stack">
        <Button
          type="button"
          variant="ghost"
          onClick={resend}
          disabled={resendSeconds > 0 || busy !== null}
        >
          {busy === 'resend'
            ? 'Preparando otro código…'
            : resendSeconds > 0
              ? `Solicitar otro código en ${resendSeconds} s`
              : 'Solicitar otro código'}
        </Button>
        <p className="small muted" role="timer">
          {seconds > 0
            ? `Válido por ${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
            : 'El código venció. Solicita otro para continuar.'}
        </p>
      </div>
      {resent && (
        <Notice>
          Se preparó otro código. Tienes {ACCESS_CODE_VALIDITY_SECONDS / 60} minutos para
          ingresarlo.
        </Notice>
      )}
      {error && (
        <Notice tone="error" focus>
          {error}
        </Notice>
      )}
      <div className="actions">
        <Button
          type="submit"
          disabled={code.length !== 6 || !seconds || busy === 'resend'}
          busy={busy === 'verify'}
        >
          {busy === 'verify' ? 'Verificando código…' : 'Verificar código'}
        </Button>
        <p className="step-label">Paso 2 de 2 · Verificación</p>
      </div>
    </form>
  );
}
