import { API_HEALTH } from '@/consts/urls';
import { jsonResponse } from '@/utils/fetch-route';
import axios from 'axios';

export const dynamic = 'force-dynamic';

const BASE_URL = process.env.BASE_URL;
const HEALTH_TIMEOUT = 5000;

export async function GET() {
  try {
    const response = await axios.get(`${BASE_URL}${API_HEALTH}`, {
      timeout: HEALTH_TIMEOUT,
    });
    if (response.status === 200) {
      return jsonResponse({ status: 'ok' }, 200);
    }
  } catch (error) {
    console.error(`backend health check failed. ${error}`);
  }
  return jsonResponse({ status: 'unavailable' }, 503);
}
