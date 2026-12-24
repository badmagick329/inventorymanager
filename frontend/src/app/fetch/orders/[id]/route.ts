import { API_ORDERS } from '@/consts/urls';
import { isOrderPost, isOrderResponseArray } from '@/predicates';
import {
  getAuthHeaders,
  handleRouteError,
  jsonResponse,
  rejectInvalidId,
} from '@/utils/fetch-route';
import axios from 'axios';

const BASE_URL = process.env.BASE_URL;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const invalidId = rejectInvalidId(id);
  if (invalidId) {
    return invalidId;
  }
  const url = `${BASE_URL}${API_ORDERS}/${id}`;
  const { headers, errorResponse } = await getAuthHeaders();
  if (errorResponse) {
    return errorResponse;
  }
  try {
    const response = await axios.get(url, { headers });
    const data = response.data;
    if (!isOrderResponseArray(data)) {
      const message = 'There was an error with the server response';
      return handleRouteError(new Error(message), message);
    }
    return jsonResponse(data, 200);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const invalidId = rejectInvalidId(id);
  if (invalidId) {
    return invalidId;
  }
  const { headers, errorResponse } = await getAuthHeaders();
  if (errorResponse) {
    return errorResponse;
  }
  const url = `${BASE_URL}${API_ORDERS}/${id}`;
  try {
    const body = await req.json();
    if (!isOrderPost(body)) {
      const message = 'Invalid request body';
      return handleRouteError(new Error(message), message);
    }
    const response = await axios.post(url, body, { headers });
    return jsonResponse(response.data, 200);
  } catch (error) {
    return handleRouteError(error);
  }
}
