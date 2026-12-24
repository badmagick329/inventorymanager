import { TOKEN_COOKIE_OPTIONS, TOKEN_KEY } from '@/consts';
import { API_LOGIN } from '@/consts/urls';
import { handleRouteError } from '@/utils/fetch-route';
import axios, { AxiosResponse } from 'axios';
import { serialize } from 'cookie';
import { NextResponse } from 'next/server';

const BASE_URL = process.env.BASE_URL;

export async function POST(req: Request) {
  const url = `${BASE_URL}${API_LOGIN}`;
  const body = await req.json();
  const { username, password } = body;
  const forwardedFor = req.headers.get('x-forwarded-for');
  const headers = forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {};
  try {
    const response = await axios.post(url, { username, password }, { headers });
    return createLoginResponse(response);
  } catch (error) {
    return handleRouteError(error);
  }
}

function createLoginResponse(response: AxiosResponse<any, any>) {
  const { expiry, token } = response.data;
  const now = new Date();
  const expiryDate = new Date(expiry);
  const maxAge = Math.floor((expiryDate.getTime() - now.getTime()) / 1000);
  const authCookieSerialized = serialize(TOKEN_KEY, JSON.stringify(token), {
    ...TOKEN_COOKIE_OPTIONS,
    maxAge,
  });
  return new NextResponse(JSON.stringify({}), {
    status: 200,
    headers: {
      'Set-Cookie': authCookieSerialized,
      'Content-Type': 'application/json',
    },
  });
}
