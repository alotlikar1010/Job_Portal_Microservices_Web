"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { authPath, roles, type Role, type AuthMode } from "./auth-roles";

const fields = {
  name: { label: "Full Name", type: "text", icon: UserRound, hint: "Your full name" },
  email: { label: "Email", type: "email", icon: Mail, hint: "you@example.com" },
  tel: { label: "Mobile Number", type: "tel", icon: Phone, hint: "+91 98765 43210" },
  password: { label: "Password", type: "password", icon: LockKeyhole, hint: "Enter your password" },
};
type Field = keyof typeof fields;
const fieldOrder: Record<AuthMode, Field[]> = {
  login: ["email", "password"],
  register: ["name", "email", "tel", "password"],
};

function validate(input: HTMLInputElement) {
  const value = input.value.trim();
  if (!value) return "This field is required.";
  if (input.name === "email" && (input.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
    return "Enter a valid email address, such as you@example.com.";
  }
  if (input.name === "tel" && !/^\+?\d{7,15}$/.test(value.replace(/[\s()-]/g, ""))) {
    return "Enter 7 to 15 digits, optionally starting with +.";
  }
  return "";
}

function AuthField({ field, registration, company, error, onCheck }: {
  field: Field;
  registration: boolean;
  company: boolean;
  error?: string;
  onCheck: (input: HTMLInputElement) => void;
}) {
  const [visible, setVisible] = useState(false);
  const { icon: Icon, label, type, hint } = fields[field];
  const password = field === "password";
  const workEmail = company && registration && field === "email";
  const id = "auth-" + field;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {workEmail ? "Company Email" : label}
      </label>
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-slate-500 dark:text-slate-400" />
        <input
          id={id}
          name={field}
          type={password && visible ? "text" : type}
          placeholder={workEmail ? "you@company.com" : hint}
          required
          autoComplete={password ? (registration ? "new-password" : "current-password") : field}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
          onBlur={event => onCheck(event.currentTarget)}
          onChange={event => { if (error) onCheck(event.currentTarget); }}
          className="h-12 w-full rounded-xl border border-slate-300 bg-transparent pl-11 pr-12 text-base outline-none placeholder:text-slate-500 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 dark:border-slate-700 dark:placeholder:text-slate-400 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/15"
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-controls={id}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-slate-500 hover:text-blue-600 dark:text-slate-400"
          >
            {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
          </button>
        )}
      </div>
      {error && <p role="alert" id={id + "-error"} className="mt-1.5 text-sm text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.56c2.08-1.92 3.28-4.74 3.28-8.1Z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.56-2.77c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23Z"/>
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.16a11 11 0 0 0 0 9.88Z"/>
      <path fill="#EA4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"/>
    </svg>
  );
}

export default function AuthForm({ role, mode }: { role: Role; mode: AuthMode }) {
  const registration = mode === "register";
  const { label, icon: Icon, gmail } = roles[role];
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState("");

  function checkField(input: HTMLInputElement) {
    const message = validate(input);
    setErrors(previous => ({ ...previous, [input.name]: message }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inputs = Array.from(event.currentTarget.querySelectorAll("input"));
    const messages = Object.fromEntries(inputs.map(input => [input.name, validate(input)]));
    setErrors(messages);
    const firstInvalid = inputs.find(input => messages[input.name]);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    // TODO: Map role and new FormData(event.currentTarget) to the API for mode.
    setNotice(registration ? "Preview only. No account was created." : "Preview only. Login is not connected yet.");
  }

  function handleGmail() {
    // TODO: Start Google OAuth for the job seeker flow.
    setNotice("Gmail sign-in is not connected yet.");
  }

  return (
    <main className="grid min-h-[calc(100svh-4rem)] place-items-center bg-slate-50 bg-radial-[at_50%_0%] from-blue-100/70 to-transparent to-70% px-4 py-6 font-[system-ui] text-slate-950 sm:py-10 dark:bg-slate-950 dark:from-blue-950/70 dark:text-slate-50">
      <section aria-labelledby="auth-title" className="w-full max-w-[460px] rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-blue-950/5 sm:p-9 dark:border-slate-800 dark:bg-slate-900">
        <header className="mb-6 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
            <Icon size={16} aria-hidden />{label}
          </div>
          <h1 id="auth-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            {registration ? "Create your account" : "Welcome back"}
          </h1>
        </header>
        <form noValidate method="post" onSubmit={handleSubmit} onChange={() => setNotice("")} className="space-y-4">
          {fieldOrder[mode].map(field => (
            <AuthField key={field} field={field} registration={registration}
              company={role === "hiring-manager"} error={errors[field]} onCheck={checkField} />
          ))}
          <button type="submit" className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
            {registration ? "Register" : "Login"} <ArrowRight size={18} aria-hidden />
          </button>
        </form>
        {gmail && (
          <>
            <div className="my-4 flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400 before:flex-1 before:border-t after:flex-1 after:border-t">or</div>
            <button type="button" onClick={handleGmail} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <GoogleMark />{registration ? "Sign up with Gmail" : "Continue with Gmail"}
            </button>
          </>
        )}
        <p role="status" className="mt-4 text-center text-sm empty:mt-0">{notice}</p>
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
          {registration ? "Already have an account?" : "Don't have an account?"}{" "}
          <Link className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
            href={authPath(registration ? "login" : "register", role)}>
            {registration ? "Login" : "Register"}
          </Link>
        </p>
      </section>
    </main>
  );
}
