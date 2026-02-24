const API_BASE = "http://localhost:8000/api";

const API = {
  async getStats() {
    const res = await fetch("http://localhost:8000/api/activity/summary", {
      headers: { Authorization: `Bearer ${localStorage.token}` },
    });
    return res.json();
  },

  async getState() {
    const [audit, queries] = await Promise.all([
      fetch("http://localhost:8000/api/activity/recent", {
        headers: { Authorization: `Bearer ${localStorage.token}` },
      }).then((r) => r.json()),

      fetch("http://localhost:8000/api/queries", {
        headers: { Authorization: `Bearer ${localStorage.token}` },
      }).then((r) => r.json()),
    ]);

    return { audit, queries };
  },
};

// const BASE_URL = "http://localhost:8000";

// export const API = {
//   upload: `${BASE_URL}/upload`,
//   preprocess: (id) => `${BASE_URL}/preprocess/${id}`,
//   ocr: (id) => `${BASE_URL}/ocr/${id}`,
//   retrieve: (id) => `${BASE_URL}/retrieve/${id}`,
//   documents: `${BASE_URL}/documents`,
// };
