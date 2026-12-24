import { API_USERS } from '@/consts/urls';
import {
  emptyResponse,
  getAuthHeaders,
  handleRouteError,
  rejectInvalidId,
} from '@/utils/fetch-route';
import axios from 'axios';

const BASE_URL = process.env.BASE_URL;

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const invalidId = rejectInvalidId(id);
  if (invalidId) {
    return invalidId;
  }
  const url = `${BASE_URL}${API_USERS}`;
  const { headers, errorResponse } = await getAuthHeaders();
  if (errorResponse) {
    return errorResponse;
  }
  try {
    const response = await axios.delete(`${url}/${id}`, { headers });
    if (response.status === 204) {
      return emptyResponse(204);
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
