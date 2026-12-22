"use client";

import { useState, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import {
  AlertIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  SpinnerIcon,
} from "./auth-icons";

interface FieldWrapperProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

function FieldWrapper({ id, label, hint, error, children }: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-sm font-medium text-[#111111]"
        >
          {label}
        </label>
        {hint ? (
          <span className="font-mono text-[11px] text-[#787774]">{hint}</span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs text-[#9F2F2D]"
        >
          <AlertIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}

export function TextField({
  id,
  label,
  hint,
  error,
  className = "",
  ...rest
}: TextFieldProps) {
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-[6px] border bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#787774]/70 transition-colors focus:outline-none ${
          error
            ? "border-[#9F2F2D]/60 bg-[#FDEBEC]/25 focus:border-[#9F2F2D]"
            : "border-[#EAEAEA] hover:border-[#CFCFCF] focus:border-[#111111]"
        } ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
}

interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}

export function PasswordField({
  id,
  label,
  hint,
  error,
  className = "",
  ...rest
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-[6px] border bg-[#FFFFFF] py-2.5 pl-3.5 pr-11 text-sm text-[#111111] placeholder:text-[#787774]/70 transition-colors focus:outline-none ${
            error
              ? "border-[#9F2F2D]/60 bg-[#FDEBEC]/25 focus:border-[#9F2F2D]"
              : "border-[#EAEAEA] hover:border-[#CFCFCF] focus:border-[#111111]"
          } ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-[#787774] transition-colors hover:text-[#111111] focus:outline-none"
        >
          {visible ? (
            <EyeOffIcon className="h-4 w-4" />
          ) : (
            <EyeIcon className="h-4 w-4" />
          )}
        </button>
      </div>
    </FieldWrapper>
  );
}

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export function SelectField({
  id,
  label,
  hint,
  error,
  options,
  placeholder,
  className = "",
  ...rest
}: SelectFieldProps) {
  return (
    <FieldWrapper id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          className={`w-full appearance-none rounded-[6px] border bg-[#FFFFFF] py-2.5 pl-3.5 pr-10 text-sm text-[#111111] transition-colors focus:outline-none ${
            error
              ? "border-[#9F2F2D]/60 bg-[#FDEBEC]/25 focus:border-[#9F2F2D]"
              : "border-[#EAEAEA] hover:border-[#CFCFCF] focus:border-[#111111]"
          } ${className}`}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787774]" />
      </div>
    </FieldWrapper>
  );
}

interface SubmitButtonProps {
  label: string;
  loadingLabel: string;
  isLoading: boolean;
}

export function SubmitButton({
  label,
  loadingLabel,
  isLoading,
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={isLoading}
      className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
    >
      {isLoading ? (
        <>
          <SpinnerIcon className="h-4 w-4 animate-spin" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <span>{label}</span>
      )}
    </button>
  );
}

interface FormAlertProps {
  variant: "error" | "success" | "info";
  title: string;
  message: string;
}

export function FormAlert({ variant, title, message }: FormAlertProps) {
  const styles =
    variant === "error"
      ? "bg-[#FDEBEC] text-[#9F2F2D] border-[#9F2F2D]/15"
      : variant === "success"
        ? "bg-[#EDF3EC] text-[#346538] border-[#346538]/15"
        : "bg-[#E1F3FE] text-[#1F6C9F] border-[#1F6C9F]/15";

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-[8px] border px-3.5 py-3 text-xs leading-relaxed ${styles}`}
    >
      {variant === "success" ? (
        <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="break-words font-semibold [overflow-wrap:anywhere]">{title}</p>
        <p className="break-words opacity-90 [overflow-wrap:anywhere]">{message}</p>
      </div>
    </div>
  );
}
