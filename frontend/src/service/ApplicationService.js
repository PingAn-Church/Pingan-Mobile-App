import axios from "axios";
import { getAuthToken } from "./TokenService";
import { apiUrl } from "./apiConfig";

export const getAllApplications = async (page = 0, size = 20, status) => {
  try {
    const token = await getAuthToken();
    const response = await axios.get(apiUrl(`/api/applications`), {
      params: { page, size, status },
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data; // { success, data, pagination }
  } catch (error) {
    console.error("Error fetching applications:", error);
    return { success: false, data: [], pagination: { hasMore: false } };
  }
};

// The caller's own applications. Unlike getAllApplications this throws: an empty
// list and a failed request have to look different to someone checking whether
// their application went through.
export const getMyApplications = async (page = 0, size = 20, focusId) => {
  const token = await getAuthToken();
  const response = await axios.get(apiUrl(`/api/applications/mine`), {
    params: { page, size, focusId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data; // { success, data, pagination }
};

// Admin: set the status and the reply the applicant sees. Throws on failure.
export const updateApplicationStatus = async (id, status, adminNote) => {
  const token = await getAuthToken();
  const response = await axios.put(
    apiUrl(`/api/applications/${id}/status`),
    { status, adminNote },
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

export const createApplication = async (applicationData) => {
  try {
    const token = await getAuthToken();
    const response = await axios.post(
      apiUrl(`/api/applications`),
      applicationData,
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error creating application:", error);
    return null;
  }
};
