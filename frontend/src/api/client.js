const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export class ApiClientError extends Error {
  constructor(message, { status, code, details = [] } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code || "REQUEST_ERROR";
    this.details = details;
  }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (res.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errObj = data?.error || {};
    throw new ApiClientError(
      errObj.message || `Request failed with status ${res.status}`,
      {
        status: res.status,
        code: errObj.code,
        details: errObj.details || [],
      }
    );
  }

  return data;
}

export const nfaApi = {
  validate(nfa, inputs) {
    const body = inputs !== undefined ? { nfa, inputs } : { nfa };
    return request("/nfa/validate/", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  table(nfa) {
    return request("/nfa/table/", {
      method: "POST",
      body: JSON.stringify({ nfa }),
    });
  },

  simulateStep(nfa, input) {
    return request("/nfa/simulate/step/", {
      method: "POST",
      body: JSON.stringify({ nfa, input }),
    });
  },

  simulateBatch(nfa, inputs) {
    return request("/nfa/simulate/batch/", {
      method: "POST",
      body: JSON.stringify({ nfa, inputs }),
    });
  },
};

export const projectsApi = {
  list() {
    return request("/projects/", { method: "GET" });
  },

  get(id) {
    return request(`/projects/${id}/`, { method: "GET" });
  },

  create({ name, description = "", nfa }) {
    return request("/projects/", {
      method: "POST",
      body: JSON.stringify({ name, description, nfa }),
    });
  },

  update(id, { name, description = "", nfa }) {
    return request(`/projects/${id}/`, {
      method: "PUT",
      body: JSON.stringify({ name, description, nfa }),
    });
  },

  patch(id, payload) {
    return request(`/projects/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id) {
    return request(`/projects/${id}/`, { method: "DELETE" });
  },
};
