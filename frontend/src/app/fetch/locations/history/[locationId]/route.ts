import { API_LOCATION_HISTORY } from '@/consts/urls';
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
  { params }: { params: Promise<{ locationId: string }> }
) {
  const { locationId } = await params;
  const invalidId = rejectInvalidId(locationId);
  if (invalidId) {
    return invalidId;
  }
  const query = new URL(req.url).searchParams.toString();
  const url = `${BASE_URL}${API_LOCATION_HISTORY}/${locationId}${query ? `?${query}` : ''}`;
  const { headers, errorResponse } = await getAuthHeaders();
  if (errorResponse) {
    return errorResponse;
  }
  try {
    const response = await axios.get(url, { headers });
    const data = response.data;
    return jsonResponse(data, 200);
  } catch (error) {
    return handleRouteError(error);
  }
}
