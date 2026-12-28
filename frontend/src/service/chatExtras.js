import axios from "axios";
import { getAuthToken } from "./TokenService";
import { apiUrl } from "./apiConfig";

export async function chatRequest(path, params, method = "get", data, signal) {
  const token = await getAuthToken();
  if (!token) throw new Error("Sign in required");
  const result = await axios({
    method, url: apiUrl("/chat/" + path), params, data, signal,
    timeout: path === "event-draft" ? 60000 : 15000,
    headers: { Authorization: `Bearer ${token}` },
  });
  return result.data;
}
