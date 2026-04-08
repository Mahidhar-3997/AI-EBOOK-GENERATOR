import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../utils/api";
import { motion } from "framer-motion";
import {
  FaBook,
  FaDownload,
  FaEye,
  FaSpinner,
  FaMagic,
  FaTrash,
} from "react-icons/fa";

const Home = () => {
  const [formData, setFormData] = useState({
    title: "",
    topic: "",
    chapters: 5,
    template: "modern",
  });
  const [loading, setLoading] = useState(false);
  const [recentBooks, setRecentBooks] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    fetchRecentBooks();
  }, []);

  const fetchRecentBooks = async () => {
    try {
      const response = await api.get("/api/recent");
      setRecentBooks(response.data);
    } catch (err) {
      console.error("Error fetching recent books:", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/generate", formData);
      navigate(`/book/${response.data.id}`);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Failed to generate eBook. Please try again.",
      );
      setLoading(false);
    }
  };

  const handleDownload = async (bookId, title) => {
    try {
      const response = await api.get(`/api/download/${bookId}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${title}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Error downloading book:", err);
      alert("Failed to download book");
    }
  };

  const handleDelete = async (bookId, title) => {
    const ok = window.confirm(
      `Delete "${title}"?\n\nThis will remove it from the list and delete the generated files.`,
    );
    if (!ok) return;

    try {
      await api.delete(`/api/books/${bookId}`);
      await fetchRecentBooks();
    } catch (err) {
      console.error("Error deleting book:", err);
      alert(err.response?.data?.error || "Failed to delete book");
    }
  };

  const templates = [
    { value: "classic", label: "Classic" },
    { value: "modern", label: "Modern" },
    { value: "minimalist", label: "Minimalist" },
    { value: "elegant", label: "Elegant" },
    { value: "dark", label: "Dark" },
    { value: "colorful", label: "Colorful" },
    { value: "creative", label: "Creative" },
    { value: "professional", label: "Professional" },
  ];

  return (
    <div className="max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center mb-12">
        <h1 className="text-5xl font-bold mb-4 text-gradient">
          AI eBook Generator
        </h1>
        <p className="text-xl text-gray-600 dark:text-gray-300">
          Create professional eBooks powered by AI
        </p>
        <div className="mt-6 flex justify-center space-x-3">
          <button
            onClick={() => navigate("/")}
            className="btn-secondary text-sm">
            AI Generated Mode
          </button>
          <Link to="/editor" className="btn-primary text-sm">
            Create Your Own eBook
          </Link>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form Section */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="card p-8">
          <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
            Generate New eBook
          </h2>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Book Title
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="input-field"
                placeholder="Enter book title"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Topic/Subject
              </label>
              <textarea
                value={formData.topic}
                onChange={(e) =>
                  setFormData({ ...formData, topic: e.target.value })
                }
                className="input-field"
                rows="4"
                placeholder="Describe the topic or subject of your eBook..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Number of Chapters
              </label>
              <input
                type="number"
                value={formData.chapters}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    chapters: parseInt(e.target.value),
                  })
                }
                className="input-field"
                min="1"
                max="20"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Template Style
              </label>
              <select
                value={formData.template}
                onChange={(e) =>
                  setFormData({ ...formData, template: e.target.value })
                }
                className="input-field">
                {templates.map((template) => (
                  <option key={template.value} value={template.value}>
                    {template.label}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div className="bg-red-100 dark:bg-red-900 border border-red-400 text-red-700 dark:text-red-300 px-4 py-3 rounded">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center space-x-2">
              {loading ? (
                <>
                  <FaSpinner className="animate-spin" />
                  <span>Generating eBook...</span>
                </>
              ) : (
                <>
                  <FaMagic />
                  <span>Generate eBook</span>
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Recent Books Section */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="card p-8">
          <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
            Recent Books
          </h2>
          {recentBooks.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <FaBook className="text-5xl mx-auto mb-4 opacity-50" />
              <p>No books generated yet. Create your first eBook!</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-[600px] overflow-y-auto">
              {recentBooks.map((book) => (
                <motion.div
                  key={book.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border border-gray-200 dark:border-gray-600">
                  <h3 className="font-semibold text-lg text-gray-800 dark:text-white mb-2">
                    {book.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    {book.topic}
                  </p>
                  <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-3">
                    <span>{book.chapters} chapters</span>
                    <span>
                      {new Date(book.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => navigate(`/book/${book.id}`)}
                      className="btn-secondary flex items-center space-x-1 text-sm">
                      <FaEye />
                      <span>View</span>
                    </button>
                    <button
                      onClick={() => handleDownload(book.id, book.title)}
                      className="btn-secondary flex items-center space-x-1 text-sm">
                      <FaDownload />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={() => handleDelete(book.id, book.title)}
                      className="btn-secondary flex items-center space-x-1 text-sm text-red-600 dark:text-red-400 border-red-200 dark:border-red-800">
                      <FaTrash />
                      <span>Delete</span>
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Home;
