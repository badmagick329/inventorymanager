import { NO_TOKEN_MESSAGE, TOKEN_KEY } from '@/consts';
import axios, { AxiosError } from 'axios';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export function createErrorResponse(
  error: unknown,
  errorMessage?: string,
  headers?: Record<string, string>
) {
  let responseHeaders = {};
  let data = {};

  let axiosError = null;
  if (axios.isAxiosError(error)) {
    axiosError = error as AxiosError;
    if (axiosError?.response?.data) {
      data = axiosError.response.data;
    }
  }
  responseHeaders = {
    status: axiosError?.response?.status ?? 500,
  };

  if (headers) {
    responseHeaders = {
      ...responseHeaders,
      ...headers,
    };
  }

  const response = data ? data : { message: errorMessage ?? 'error' };

  return new NextResponse(JSON.stringify(response), responseHeaders);
}

export async function createAuthHeader(): Promise<{
  Authorization?: string;
  ErrorResponse?: NextResponse;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(TOKEN_KEY);
  if (!token) {
    return {
      ErrorResponse: new NextResponse(JSON.stringify({ message: NO_TOKEN_MESSAGE }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    };
  }

  return {
    Authorization: `Token ${JSON.parse(token.value)}`,
  };
}
