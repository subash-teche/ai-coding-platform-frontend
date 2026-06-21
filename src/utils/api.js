const API_BASE = 'http://localhost:5000/api';

const getHeaders = () => {
  const headers = {
    'Content-Type': 'application/json'
  };
  const token = localStorage.getItem('workspace_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (res) => {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Something went wrong');
  }
  return data;
};

export const api = {
  // Auth
  async login(email, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('workspace_token', data.token);
    }
    return data;
  },

  async signup(username, password, email) {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, email })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('workspace_token', data.token);
    }
    return data;
  },

  logout() {
    localStorage.removeItem('workspace_token');
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Projects
  async getProjects() {
    const res = await fetch(`${API_BASE}/projects`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async createProject(name, type) {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name, type })
    });
    return handleResponse(res);
  },

  async deleteProject(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async getProject(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async inviteMember(projectId, email) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/invite`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email })
    });
    return handleResponse(res);
  },

  // Files
  async getFiles(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/files`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async createFile(projectId, name, path, content = '') {
    const res = await fetch(`${API_BASE}/projects/${projectId}/files`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name, path, content })
    });
    return handleResponse(res);
  },

  async updateFile(projectId, fileId, updates) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/files/${fileId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(updates)
    });
    return handleResponse(res);
  },

  async deleteFile(projectId, fileId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/files/${fileId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Chat
  async getChat(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/chat`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async sendChatMessage(projectId, message) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/chat`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ message })
    });
    return handleResponse(res);
  },

  async runCodeReview(projectId) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/review`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({})
    });
    return handleResponse(res);
  }
};
