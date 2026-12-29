import * as v from "valibot";
import { decode, type FormDataInfo } from "decode-formdata";

export type FormIssues = {
  error?: string;
  errors?: Record<string, string>;
  success: false;
};

export const parseFormValidationError = (issues: v.BaseIssue<unknown>[]): FormIssues => {
  return {
    errors: Object.fromEntries(
      issues.map((issue) => [
        issue.path?.map((item) => item.key).join(".") ?? "global",
        issue.message,
      ]),
    ),
    success: false,
  };
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;

    if (typeof message === "string") {
      return message;
    }
  }

  return String(error);
};

export const parseFormException = (error: unknown): FormIssues => {
  return { error: getErrorMessage(error), success: false };
};

type AuthError = {
  message?: string;
  status?: number;
  statusText?: string;
};

export const parseAuthException = (error: AuthError): FormIssues => {
  const message =
    error.message || [error.status, error.statusText].filter(Boolean).join(" ") || "Request failed";

  return parseFormException({ message });
};

type GetInvalidStateProps = {
  errorMessageId: string;
  isInvalid: boolean;
};

export const getInvalidStateProps = ({ errorMessageId, isInvalid }: GetInvalidStateProps) => {
  if (!isInvalid) {
    return {};
  }

  return {
    "aria-describedby": errorMessageId,
    "aria-invalid": "true" as const,
  };
};

export const transformFormData = <T extends v.ObjectSchema<any, any>>(
  schema: T,
  info: FormDataInfo = {},
) => {
  return v.pipe(
    v.any(),
    v.transform((input) => decode(input, info)),
    schema,
  );
};
