import { NO_TOKEN_MESSAGE } from '@/consts';
import axios from 'axios';
import { FieldValues, Path, UseFormSetError } from 'react-hook-form';

export function isConflictError(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 409;
}

export function isForbiddenError(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 403;
}

export function isSignedOutError(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return false;
  }
  const { status, data } = error.response ?? {};
  return (
    status === 401 ||
    status === 403 ||
    (status === 400 && data?.message === NO_TOKEN_MESSAGE)
  );
}

export function getServerError(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return null;
  }
  const body = error.response?.data;
  if (!body || typeof body !== 'object') {
    return null;
  }
  if (typeof body.errors === 'string') {
    return { field: 'errors', message: body.errors };
  }
  for (const [field, messages] of Object.entries(body)) {
    if (Array.isArray(messages) && typeof messages[0] === 'string') {
      return { field, message: messages[0] };
    }
  }
  return null;
}

export function showServerError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  formFields: Record<string, Path<T>>
) {
  const { field = '', message = 'An error occurred' } =
    getServerError(error) ?? {};
  setError(formFields[field] ?? 'root', { type: 'server', message });
}
